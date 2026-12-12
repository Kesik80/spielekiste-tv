// Spielekiste · Stimme: ElevenLabs-Sprachausgabe für die Spiele (Schlüssel bleiben auf dem Server)
// GET /api/stimme?id=z3            -> MP3 aus stimmen.json (nur bekannte Phrasen, lange im CDN-Cache)
// GET /api/stimme?text=..&pin=..   -> Vorschau mit eigenen Einstellungen (PIN nötig)
// GET /api/stimme?voices=1&pin=..  -> Stimmenliste;  ?check=1&pin=.. -> Schlüssel-Check
var DATA = require('../stimmen.json');
var API = 'https://api.elevenlabs.io/v1';

function keys() { return String(process.env.ELEVENLABS_API_KEYS || process.env.ELEVENLABS_API_KEY || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean); }
function json(res, code, obj) { res.statusCode = code; res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.setHeader('Cache-Control', 'no-store'); res.end(JSON.stringify(obj)); }
function num(v, d, lo, hi) { var n = parseFloat(v); if (!isFinite(n)) return d; return Math.min(hi, Math.max(lo, n)); }
function pinOk(q) { var p = process.env.STIMME_PIN; return !!p && String(q.pin || '') === p; }

async function withKeys(fn) {
  var ks = keys(), last = { status: 500, body: 'Kein ELEVENLABS_API_KEYS gesetzt' };
  for (var i = 0; i < ks.length; i++) {
    var r = await fn(ks[i]);
    if (r.ok) return r;
    last = { status: r.status, body: r.body || '' };
    if (r.status !== 401 && r.status !== 402 && r.status !== 429) break; // nur bei Key/Quota-Problemen den nächsten Schlüssel probieren
  }
  return { ok: false, status: last.status, body: last.body };
}

async function tts(text, s) {
  var model = String(s.model_id || 'eleven_multilingual_v2');
  var body = { text: text, model_id: model, voice_settings: { stability: num(s.stability, .5, 0, 1), similarity_boost: num(s.similarity_boost, .75, 0, 1), style: num(s.style, 0, 0, 1), speed: num(s.speed, 1, .7, 1.2), use_speaker_boost: s.use_speaker_boost !== false } };
  if (/flash|turbo/.test(model)) body.language_code = 'de';
  var voice = String(s.voice_id || '').replace(/[^A-Za-z0-9]/g, '');
  if (!voice) return { ok: false, status: 400, body: 'voice_id fehlt' };
  return withKeys(async function (key) {
    var r = await fetch(API + '/text-to-speech/' + voice + '?output_format=mp3_44100_64', { method: 'POST', headers: { 'xi-api-key': key, 'Content-Type': 'application/json', Accept: 'audio/mpeg' }, body: JSON.stringify(body) });
    if (!r.ok) return { ok: false, status: r.status, body: (await r.text()).slice(0, 300) };
    return { ok: true, buf: Buffer.from(await r.arrayBuffer()) };
  });
}

module.exports = async function (req, res) {
  try {
    var q = req.query || Object.fromEntries(new URL(req.url, 'http://x').searchParams);
    if (q.voices) {
      if (!pinOk(q)) return json(res, 401, { error: 'PIN falsch oder STIMME_PIN nicht gesetzt' });
      var rv = await withKeys(async function (key) { var r = await fetch(API + '/voices', { headers: { 'xi-api-key': key } }); return r.ok ? { ok: true, data: await r.json() } : { ok: false, status: r.status, body: await r.text() }; });
      if (!rv.ok) return json(res, 502, { error: 'ElevenLabs ' + rv.status, detail: rv.body });
      var list = (rv.data.voices || []).map(function (v) { return { id: v.voice_id, name: v.name, category: v.category || '', labels: v.labels || {} }; });
      list.sort(function (a, b) { return (a.category === 'premade' ? 0 : 1) - (b.category === 'premade' ? 0 : 1) || a.name.localeCompare(b.name); });
      return json(res, 200, { voices: list });
    }
    if (q.check) {
      if (!pinOk(q)) return json(res, 401, { error: 'PIN falsch oder STIMME_PIN nicht gesetzt' });
      var out = [], ks = keys();
      for (var i = 0; i < ks.length; i++) {
        var r = await fetch(API + '/user/subscription', { headers: { 'xi-api-key': ks[i] } });
        var row = { key: '…' + ks[i].slice(-4), status: r.status };
        if (r.ok) { var d = await r.json(); row.used = d.character_count; row.limit = d.character_limit; row.left = d.character_limit - d.character_count; row.tier = d.tier; }
        out.push(row);
      }
      return json(res, 200, { keys: out });
    }
    var text, s, preview = false;
    if (q.text) {
      if (!pinOk(q)) return json(res, 401, { error: 'PIN falsch oder STIMME_PIN nicht gesetzt' });
      text = String(q.text).slice(0, 300); s = Object.assign({}, DATA.settings, q); preview = true;
    } else {
      var p = DATA.phrases[String(q.id || '')];
      if (!p) return json(res, 404, { error: 'unbekannte Phrase' });
      text = p.text; s = Object.assign({}, DATA.settings, p.settings || {});
    }
    var t = await tts(text, s);
    if (!t.ok) return json(res, t.status === 401 || t.status === 402 || t.status === 429 ? 503 : 502, { error: 'ElevenLabs ' + t.status, detail: t.body });
    res.statusCode = 200;
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Cache-Control', preview ? 'no-store' : 'public, max-age=31536000, s-maxage=31536000, immutable');
    res.end(t.buf);
  } catch (e) { json(res, 500, { error: String(e && e.message || e) }); }
};
