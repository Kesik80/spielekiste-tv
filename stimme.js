/* Spielekiste · Stimme: lädt Sprachfiles der Spiele (api/stimme) und spielt sie ab */
(function () {
  var S = window.Stimme = { ready: false, data: null, cache: {}, cur: null, off: false };
  function h(s) { var x = 5381; for (var i = 0; i < s.length; i++) x = ((x << 5) + x + s.charCodeAt(i)) | 0; return (x >>> 0).toString(36); }
  function url(id) { var p = S.data.phrases[id], set = {}, k; for (k in S.data.settings) set[k] = S.data.settings[k]; for (k in (p.settings || {})) set[k] = p.settings[k]; return 'api/stimme?id=' + encodeURIComponent(id) + '&v=' + h(JSON.stringify([p.text, set])); }
  S.init = function (cb) {
    try {
      var x = new XMLHttpRequest(); x.open('GET', 'stimmen.json?t=' + Date.now());
      x.onload = function () { try { S.data = JSON.parse(x.responseText); S.ready = true; } catch (e) { } cb && cb(S.ready); };
      x.onerror = function () { cb && cb(false); }; x.send();
    } catch (e) { cb && cb(false); }
  };
  S.load = function (ids) {
    if (!S.ready) return;
    ids.forEach(function (id) {
      if (!S.data.phrases[id] || S.cache[id]) return;
      var a = new Audio(); a.preload = 'auto'; a.src = url(id);
      a.addEventListener('error', function () { if (S.cache[id] === a) delete S.cache[id]; });
      S.cache[id] = a;
    });
  };
  S.stop = function () { if (S.cur) { try { S.cur.pause(); S.cur.currentTime = 0; } catch (e) { } S.cur.onended = null; S.cur = null; } };
  S.say = function (id, done) {
    S.stop();
    if (S.off || !S.ready || !S.data.phrases[id]) { if (done) setTimeout(done, 1200); return; }
    S.load([id]);
    var a = S.cache[id], fin = false, tm;
    if (!a) { if (done) setTimeout(done, 1200); return; }
    function end() { if (fin) return; fin = true; clearTimeout(tm); if (S.cur === a) S.cur = null; a.onended = null; if (done) done(); }
    try { a.currentTime = 0; } catch (e) { }
    a.onended = end; S.cur = a;
    var p; try { p = a.play(); } catch (e) { end(); return; }
    if (p && p.catch) p.catch(function () { end(); });
    tm = setTimeout(end, 7000);
    a.addEventListener('error', end, { once: true });
  };
})();
