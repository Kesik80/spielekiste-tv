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

var LANG_MODELS = ['eleven_v3', 'eleven_flash_v2_5', 'eleven_turbo_v2_5'];
var PREMADE = [['CwhRBWXzGAHq8TQ4Fs17','Roger'],['FGY2WhTYpPnrIDTdsKH5','Laura'],['TX3LPaxmHKxFdv7VOQHJ','Liam'],['XrExE9yKIg1WjnnlVkGX','Matilda'],['bIHbv24MWmeRgasZH58o','Will'],['cgSgspJ2msm6clMCkdW9','Jessica'],['cjVigY5qzO86Huf0OWal','Eric'],['nPczCjzI2devNBz1zQrb','Brian'],['onwK4e9ZLuTAKqWW03F9','Daniel'],['pFZP5JQG7iQjIQuC4Bku','Lily'],['pqHfZKP75CvOlQylNhV4','Bill'],['21m00Tcm4TlvDq8ikWAM','Rachel']];

async function tts(text, s) {
  var model = String(s.model_id || 'eleven_multilingual_v2').replace(/[^a-z0-9_]/g, '');
  var v3 = model === 'eleven_v3', v4 = model.indexOf('eleven_v4') === 0;
  var st = num(s.stability, .5, 0, 1);
  if (v3) st = st < .25 ? 0 : st > .75 ? 1 : .5; // v3: nur 0 / 0.5 / 1
  var vs = { stability: st, similarity_boost: num(s.similarity_boost, .75, 0, 1) };
  if (!v4) { vs.style = num(s.style, 0, 0, 1); vs.use_speaker_boost = s.use_speaker_boost !== false; var sp = num(s.speed, 1, .7, 1.2); if (sp !== 1) vs.speed = sp; }
  var body = { text: text, model_id: model, voice_settings: vs };
  if (LANG_MODELS.indexOf(model) >= 0) body.language_code = 'de';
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
      var ks2 = keys(), seen = {}, list = [], errs = [];
      for (var vi = 0; vi < ks2.length; vi++) {
        try {
          var rr = await fetch(API + '/voices', { headers: { 'xi-api-key': ks2[vi] } });
          if (!rr.ok) { errs.push('…' + ks2[vi].slice(-4) + ': ' + rr.status); continue; }
          var dj = await rr.json();
          (dj.voices || []).forEach(function (v) { if (seen[v.voice_id]) return; seen[v.voice_id] = 1; list.push({ id: v.voice_id, name: v.name, category: v.category || '', labels: v.labels || {} }); });
        } catch (e) { errs.push(e.message); }
      }
      PREMADE.forEach(function (p) { if (!seen[p[0]]) { seen[p[0]] = 1; list.push({ id: p[0], name: p[1], category: 'premade', labels: {} }); } });
      list.sort(function (a, b) { return (a.category === 'premade' ? 0 : 1) - (b.category === 'premade' ? 0 : 1) || a.name.localeCompare(b.name); });
      if (errs.length) return json(res, 200, { voices: list, errors: errs });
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
