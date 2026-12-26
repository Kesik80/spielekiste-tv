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

function mp3Frames(buf) {
  const BR1 = [0,32,40,48,56,64,80,96,112,128,160,192,224,256,320,0];   // MPEG1 Layer III
  const BR2 = [0,8,16,24,32,40,48,56,64,80,96,112,128,144,160,0];       // MPEG2 / 2.5
  const SR = { 3: [44100,48000,32000], 2: [22050,24000,16000], 0: [11025,12000,8000] };
  const out = [];
  let i = 0;
  if (buf.length > 10 && buf[0] === 0x49 && buf[1] === 0x44 && buf[2] === 0x33) {   // ID3v2
    i = 10 + (((buf[6] & 0x7f) << 21) | ((buf[7] & 0x7f) << 14) | ((buf[8] & 0x7f) << 7) | (buf[9] & 0x7f));
  }
  while (i + 4 <= buf.length) {
    if (buf[i] !== 0xFF || (buf[i + 1] & 0xE0) !== 0xE0) { i++; continue; }
    const ver = (buf[i + 1] >> 3) & 3;      // 3 = MPEG1, 2 = MPEG2, 0 = MPEG2.5
    const layer = (buf[i + 1] >> 1) & 3;    // 1 = Layer III
    const brIdx = (buf[i + 2] >> 4) & 0xF;
    const srIdx = (buf[i + 2] >> 2) & 3;
    const pad = (buf[i + 2] >> 1) & 1;
    const sr = (SR[ver] || [])[srIdx];
    const br = (ver === 3 ? BR1[brIdx] : BR2[brIdx]) * 1000;
    if (layer !== 1 || ver === 1 || !sr || !br) { i++; continue; }
    const spf = ver === 3 ? 1152 : 576;
    const len = Math.floor(spf / 8 * br / sr) + pad;
    if (len < 24 || i + len > buf.length) { i++; continue; }
    // служебный кадр Xing/Info хранит длительность всего файла —
    // после обрезки она врала бы, поэтому такой кадр пропускаем
    const tag = buf.slice(i + 4, i + len).indexOf('Xing') >= 0 ||
                buf.slice(i + 4, i + len).indexOf('Info') >= 0;
    if (!(tag && out.length === 0)) out.push({ start: i, len: len, dur: spf / sr });
    i += len;
  }
  return out;
}

// Вырезать кусок по времени: от fromSec до cutSec, плюс тишина в конце.
// fromSec отрезает начало («Sieben» перед «plus»), cutSec — хвост («zwei»).
function mp3Cut(buf, cutSec, padSec, fromSec) {
  const fr = mp3Frames(buf);
  if (!fr.length) return buf;
  const from = Math.max(0, fromSec || 0);
  const to = cutSec > 0 ? cutSec : Infinity;

  let t = 0, first = -1, upto = fr[fr.length - 1].start + fr[fr.length - 1].len;
  for (let n = 0; n < fr.length; n++) {
    const end = t + fr[n].dur;
    if (first < 0 && end > from) first = n;        // кадр, где начинается нужное
    if (end >= to) { upto = fr[n].start + fr[n].len; break; }
    t = end;
  }
  if (first < 0) first = 0;
  const startAt = fr[first].start;
  if (upto <= startAt) return buf;

  // кадр тишины: тот же заголовок, тело в нулях
  const hush = Buffer.concat([buf.slice(fr[0].start, fr[0].start + 4), Buffer.alloc(fr[0].len - 4)]);
  const parts = [];
  // после обрезки начала декодеру нужен разгон: первые кадры опираются
  // на предыдущие, и без запаса в начале слышен щелчок
  if (first > 0) { parts.push(hush, hush); }
  parts.push(buf.slice(startAt, upto));
  const need = Math.max(0, Math.round((padSec || 0) / fr[0].dur));
  for (let n = 0; n < Math.min(need, 20); n++) parts.push(hush);
  return Buffer.concat(parts);
}

var LANG_MODELS = ['eleven_v3', 'eleven_flash_v2_5', 'eleven_turbo_v2_5'];
var PREMADE = [['Xb7hH8MSUJpSbSDYk0k2','Alice'],['hpp4J3VqNfWAUOO0d1Us','Bella'],['CwhRBWXzGAHq8TQ4Fs17','Roger'],['FGY2WhTYpPnrIDTdsKH5','Laura'],['TX3LPaxmHKxFdv7VOQHJ','Liam'],['XrExE9yKIg1WjnnlVkGX','Matilda'],['bIHbv24MWmeRgasZH58o','Will'],['cgSgspJ2msm6clMCkdW9','Jessica'],['cjVigY5qzO86Huf0OWal','Eric'],['nPczCjzI2devNBz1zQrb','Brian'],['onwK4e9ZLuTAKqWW03F9','Daniel'],['pFZP5JQG7iQjIQuC4Bku','Lily'],['pqHfZKP75CvOlQylNhV4','Bill']];

async function tts(text, s) {
  var model = String(s.model_id || 'eleven_multilingual_v2').replace(/[^a-z0-9_]/g, '');
  var v3 = model === 'eleven_v3', v4 = model.indexOf('eleven_v4') === 0;
  var st = num(s.stability, .5, 0, 1);
  if (v3) st = st < .25 ? 0 : st > .75 ? 1 : .5; // v3: nur 0 / 0.5 / 1
  var vs = { stability: st, similarity_boost: num(s.similarity_boost, .75, 0, 1) };
  if (!v4) { vs.style = num(s.style, 0, 0, 1); vs.use_speaker_boost = s.use_speaker_boost !== false && String(s.use_speaker_boost) !== 'false'; var sp = num(s.speed, 1, .7, 1.2); if (sp !== 1) vs.speed = sp; }
  // Kurze Wörter ("elf") liest das Modell sonst englisch: ein deutsches Vorwort wird mitgesprochen und danach aus dem MP3 geschnitten (wie in YEVA)
  var led = String(s.lead || '').replace(/[^\p{L}\p{M} -]/gu, '').trim().slice(0, 30);
  var plain = String(text).replace(/[^\p{L}\p{M}]+/gu, ' ').trim();
  // Stimmungs-Hinweise wie in YEVA, z. B. "[cheerful] [friendly]": nur v3/v4 verstehen sie, laut gelesen werden sie nicht
  var tags = (v3 || v4) ? (String(s.tags || '').match(/\[[\p{L} ]{1,40}\]/gu) || []).slice(0, 4).join(' ') : '';
  var useLead = !!led && (plain.split(' ').length <= 2 || String(s.lead_all) === '1' || s.lead_all === true);
  if (useLead) led = led.charAt(0).toUpperCase() + led.slice(1);
  var head = String(text);
  if (String(s.raw) === '1') { // ohne Schlusspunkt, Zahlwort klein: genau so schickt es YEVA
    head = head.replace(/\s*[.…]+\s*$/, '');
    if (/^(null|eins|zwei|drei|vier|fünf|sechs|sieben|acht|neun|zehn|elf|zwölf|\p{L}+zehn|zwanzig)(\s|$)/iu.test(head)) head = head.charAt(0).toLowerCase() + head.slice(1);
  }
  var body = { text: (tags ? tags + ' ' : '') + (useLead ? led + ' ' + head : head), model_id: model, voice_settings: vs };
  var sd = parseInt(s.seed, 10);
  if (isFinite(sd) && sd >= 0) body.seed = Math.min(4294967295, sd);
  if (LANG_MODELS.indexOf(model) >= 0) body.language_code = /^[a-z]{2}$/.test(String(s.lang || '')) ? s.lang : 'de';
  else if (v4 && /^[a-z]{2}$/.test(String(s.lang || ''))) body.language_code = s.lang; // Ukrainisch ausdrücklich ansagen, sonst rät v4 bei kurzen Wörtern Russisch; Deutsch bleibt wie in YEVA ohne Angabe
  var voice = String(s.voice_id || '').replace(/[^A-Za-z0-9]/g, '');
  if (!voice) return { ok: false, status: 400, body: 'voice_id fehlt' };
  return withKeys(async function (key) {
    var go = function () { return fetch(API + '/text-to-speech/' + voice + (useLead ? '/with-timestamps' : '') + '?output_format=mp3_44100_128', { method: 'POST', headers: { 'xi-api-key': key, 'Content-Type': 'application/json', Accept: useLead ? 'application/json' : 'audio/mpeg' }, body: JSON.stringify(body) }); };
    var r = await go();
    if (!r.ok && body.language_code && v4 && (r.status === 400 || r.status === 422)) { // falls das Modell die Sprachangabe doch ablehnt
      var why = await r.text();
      if (!/language/i.test(why)) return { ok: false, status: r.status, body: why.slice(0, 300) };
      delete body.language_code; r = await go();
    }
    if (!r.ok) return { ok: false, status: r.status, body: (await r.text()).slice(0, 300) };
    if (!useLead) return { ok: true, buf: Buffer.from(await r.arrayBuffer()) };
    var j = await r.json();
    var raw = Buffer.from(j.audio_base_64 || j.audio_base64 || '', 'base64');
    var al = j.alignment || j.normalized_alignment || {};
    var chars = al.characters || [], starts = al.character_start_times_seconds || [], ends = al.character_end_times_seconds || [];
    var from = 0;
    if (chars.length && starts.length === chars.length && ends.length === chars.length) {
      var spoken = chars.join(''), li = spoken.indexOf(led), wi = li >= 0 ? spoken.indexOf(head, li + led.length) : -1;
      if (wi < 0 && li >= 0 && spoken.length > head.length) wi = spoken.length - head.length; // Schreibweise im Timing weicht ab
      if (wi >= 1) {
        var ws = starts[wi], le = wi >= 2 ? ends[wi - 2] : 0;
        from = Math.max(le + 0.01, ws - 0.12);
        if (!(from < ws)) from = Math.max(0, ws - 0.02);
        if (from < 0.02) from = 0;
      }
    }
    return { ok: true, buf: from > 0 ? mp3Cut(raw, 0, 0.3, from) : raw };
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
          (dj.voices || []).forEach(function (v) { if (seen[v.voice_id]) return; seen[v.voice_id] = 1; list.push({ id: v.voice_id, name: v.name, category: v.category || '', labels: v.labels || {}, langs: (v.verified_languages || []).map(function (x) { return String((x && (x.locale || x.language)) || x || '').toLowerCase().slice(0, 2); }) }); });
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
    // Verlauf von ElevenLabs: schon bezahlte Aufnahmen zurückholen, kostet keine Zeichen
    if (q.hist || q.hist_id) {
      if (!pinOk(q)) return json(res, 401, { error: 'PIN falsch oder STIMME_PIN nicht gesetzt' });
      var hk = keys();
      if (q.hist_id) {
        var ki = parseInt(q.k, 10), hid = String(q.hist_id).replace(/[^A-Za-z0-9_-]/g, '');
        if (!hk[ki] || !hid) return json(res, 400, { error: 'hist_id/k fehlt' });
        var ha = await fetch(API + '/history/' + hid + '/audio', { headers: { 'xi-api-key': hk[ki] } });
        if (!ha.ok) return json(res, 502, { error: 'ElevenLabs ' + ha.status, detail: (await ha.text()).slice(0, 200) });
        res.statusCode = 200; res.setHeader('Content-Type', 'audio/mpeg'); res.setHeader('Cache-Control', 'no-store');
        return res.end(Buffer.from(await ha.arrayBuffer()));
      }
      var since = Math.floor(num(q.since, Date.now() / 1000 - 172800, 0, 4e9)), errs3 = [];
      var parts = await Promise.all(hk.map(async function (key, k) {
        try {
          var hr = await fetch(API + '/history?page_size=1000&date_after_unix=' + since, { headers: { 'xi-api-key': key } });
          if (!hr.ok) { errs3.push('…' + key.slice(-4) + ': ' + hr.status); return []; }
          return ((await hr.json()).history || []).filter(function (x) { return x.text && x.date_unix >= since; }).map(function (x) { return { id: x.history_item_id, k: k, t: x.date_unix, voice_id: x.voice_id, voice: x.voice_name, model_id: x.model_id, settings: x.settings || {}, text: x.text }; });
        } catch (e) { errs3.push('…' + key.slice(-4) + ': ' + e.message); return []; }
      }));
      return json(res, 200, { items: [].concat.apply([], parts), errors: errs3, keys: hk.length });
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
