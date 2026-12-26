// Spielekiste · Stimmen ins Repo schreiben (ein Commit für alle Dateien -> nur ein Vercel-Deploy)
// POST ?act=index&pin=      -> { idx }   aktueller stimmen/index.json aus dem Repo
// POST ?act=blob&pin=       -> { sha }   body { b64 }
// POST ?act=meta&pin=       -> { meta }  stimmen/meta.json (womit jede Stimme erzeugt wurde)
// POST ?act=commit&pin=     -> { commit } body { files:[{path,sha}], idxPatch:{id:hash}, phrasePatch, metaPatch:{id:{voice,model,...}}, message }
// Env: GITHUB_TOKEN (Contents: Read & Write), STIMME_PIN, optional GITHUB_REPO (Standard Kesik80/spielekiste-tv), GITHUB_BRANCH (main)
function out(res, code, obj) { res.statusCode = code; res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.setHeader('Cache-Control', 'no-store'); res.end(JSON.stringify(obj)); }
module.exports = async function (req, res) {
  try {
    var q = req.query || {};
    var pin = process.env.STIMME_PIN;
    if (!pin) return out(res, 500, { error: 'STIMME_PIN nicht gesetzt' });
    if (String(q.pin || '') !== pin) return out(res, 401, { error: 'falscher PIN' });
    var tok = process.env.GITHUB_TOKEN;
    if (!tok) return out(res, 500, { error: 'GITHUB_TOKEN nicht gesetzt (Vercel → Environment Variables)' });
    var repo = process.env.GITHUB_REPO || 'Kesik80/spielekiste-tv', branch = process.env.GITHUB_BRANCH || 'main';
    var gh = async function (path, method, body) {
      var r = await fetch('https://api.github.com/repos/' + repo + path, { method: method || 'GET', headers: { Authorization: 'Bearer ' + tok, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'Content-Type': 'application/json', 'User-Agent': 'spielekiste-stimme' }, body: body ? JSON.stringify(body) : undefined });
      var t = await r.text(), j = null; try { j = JSON.parse(t); } catch (e) { }
      if (!r.ok) { var e = new Error('GitHub ' + r.status + ': ' + ((j && j.message) || t.slice(0, 150))); e.status = r.status; throw e; }
      return j;
    };
    var body = req.body; if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = {}; } } body = body || {};
    var readIdx = async function () { try { var f = await gh('/contents/stimmen/index.json?ref=' + encodeURIComponent(branch)); return JSON.parse(Buffer.from(f.content, 'base64').toString('utf8')); } catch (e) { if (e.status === 404) return {}; throw e; } };
    var readMeta = async function () { try { var f = await gh('/contents/stimmen/meta.json?ref=' + encodeURIComponent(branch)); return JSON.parse(Buffer.from(f.content, 'base64').toString('utf8')); } catch (e) { if (e.status === 404) return {}; throw e; } };
    if (q.act === 'index') return out(res, 200, { idx: await readIdx() });
    if (q.act === 'meta') return out(res, 200, { meta: await readMeta() });
    if (q.act === 'blob') {
      if (!body.b64 || String(body.b64).length > 3000000) return out(res, 400, { error: 'b64 fehlt oder zu gross' });
      var b = await gh('/git/blobs', 'POST', { content: body.b64, encoding: 'base64' });
      return out(res, 200, { sha: b.sha });
    }
    if (q.act === 'commit') {
      var files = (body.files || []).filter(function (f) { return /^stimmen\/[A-Za-z0-9_]+\.mp3$/.test(f.path) && /^[0-9a-f]{40}$/.test(f.sha); });
      if (!files.length && !Object.keys(body.phrasePatch || {}).length) return out(res, 400, { error: 'keine Dateien' });
      var idx = await readIdx(), patch = body.idxPatch || {}, k;
      for (k in patch) if (/^[A-Za-z0-9_]+$/.test(k)) idx[k] = String(patch[k]).slice(0, 20);
      var extra = [];
      var mp = body.metaPatch || {}, mpk = Object.keys(mp);
      if (mpk.length) {
        var meta = await readMeta();
        mpk.forEach(function (id) {
          if (!/^[A-Za-z0-9_]+$/.test(id) || !mp[id] || typeof mp[id] !== 'object') return;
          var m = {}, src = mp[id];
          ['text', 'voice', 'voice_id', 'model_id', 'lead', 'lang', 'tags', 'at'].forEach(function (k) { if (typeof src[k] === 'string') m[k] = src[k].slice(0, k === 'text' ? 300 : k === 'tags' ? 200 : 100); });
          ['stability', 'similarity_boost', 'style', 'speed'].forEach(function (k) { if (typeof src[k] === 'number' && isFinite(src[k])) m[k] = src[k]; });
          if (typeof src.use_speaker_boost === 'boolean') m.use_speaker_boost = src.use_speaker_boost;
          if (typeof src.lead_all === 'boolean') m.lead_all = src.lead_all;
          if (src.raw) m.raw = 1;
          if (src.seed !== undefined && src.seed !== null && src.seed !== '') m.seed = String(src.seed).slice(0, 20);
          meta[id] = m;
        });
        var mb = await gh('/git/blobs', 'POST', { content: Buffer.from(JSON.stringify(meta)).toString('base64'), encoding: 'base64' });
        extra.push({ path: 'stimmen/meta.json', mode: '100644', type: 'blob', sha: mb.sha });
      }
      var pp = body.phrasePatch || {}, ppk = Object.keys(pp);
      if (ppk.length) {
        var sf = await gh('/contents/stimmen.json?ref=' + encodeURIComponent(branch)), sj = JSON.parse(Buffer.from(sf.content, 'base64').toString('utf8'));
        ppk.forEach(function (id) {
          if (!/^[A-Za-z0-9_]+$/.test(id) || !sj.phrases[id]) return;
          var np = pp[id] || {}, ph = sj.phrases[id];
          if (typeof np.text === 'string' && np.text.trim()) ph.text = np.text.trim().slice(0, 300);
          if (np.settings && typeof np.settings === 'object') { var ns = {}; Object.keys(np.settings).forEach(function (k) { if (/^[a-z_]+$/.test(k)) ns[k] = np.settings[k]; }); if (Object.keys(ns).length) ph.settings = ns; else delete ph.settings; }
        });
        var sb = await gh('/git/blobs', 'POST', { content: Buffer.from(JSON.stringify(sj, null, 1)).toString('base64'), encoding: 'base64' });
        extra.push({ path: 'stimmen.json', mode: '100644', type: 'blob', sha: sb.sha });
      }
      var ib = await gh('/git/blobs', 'POST', { content: Buffer.from(JSON.stringify(idx)).toString('base64'), encoding: 'base64' });
      var ref = await gh('/git/ref/heads/' + encodeURIComponent(branch)), head = ref.object.sha;
      var hc = await gh('/git/commits/' + head);
      var tree = files.map(function (f) { return { path: f.path, mode: '100644', type: 'blob', sha: f.sha }; });
      tree.push({ path: 'stimmen/index.json', mode: '100644', type: 'blob', sha: ib.sha });
      extra.forEach(function (x) { tree.push(x); });
      var nt = await gh('/git/trees', 'POST', { base_tree: hc.tree.sha, tree: tree });
      var msg = String(body.message || 'Озвучка: ' + files.length + ' mp3 в stimmen/').slice(0, 200) + '\n\nCo-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>';
      var nc = await gh('/git/commits', 'POST', { message: msg, tree: nt.sha, parents: [head] });
      await gh('/git/refs/heads/' + encodeURIComponent(branch), 'PATCH', { sha: nc.sha });
      return out(res, 200, { commit: nc.sha, files: files.length });
    }
    out(res, 400, { error: 'act?' });
  } catch (e) { out(res, 502, { error: e.message }); }
};
