/* 국어하니 · 뜻으로 대목 찾기(서버 임베딩) 연결 조각.
   App.ask.remote(workId, q) → Promise<{ranks:[{id, s}]}|null>
   서버가 없거나 느리거나(2.5초) 한도에 닿으면 null 이다. 그러면 엔진은 낱말 찾기로 간다.
   처음 한 번 /api/health 로 서버가 있는지 보고, 없으면 그 뒤로는 부르지 않는다. */
(function (root) {
  var App = (root.App = root.App || {});
  var A = (App.ask = App.ask || {});
  var TIMEOUT = 2500;
  /* 서버 뜻 찾기 스위치. /api/find 는 벡터가 비어 있어 늘 실패하니 꺼 둔다(켜려면 true 로, 벡터를 채운 뒤) */
  A.remoteOn = false;
  var up = null; // null: 아직 모름, true/false

  function apiBase() {
    var host = (root.location && root.location.hostname) || '';
    if (host === 'korean-hani.pages.dev' || /\.korean-hani\.pages\.dev$/.test(host) || host === 'localhost' || host === '127.0.0.1') return '';
    return 'https://korean-hani.pages.dev';
  }

  function withTimeout(p, ms) {
    return new Promise(function (resolve) {
      var t = setTimeout(function () { resolve(null); }, ms);
      p.then(
        function (v) { clearTimeout(t); resolve(v); },
        function () { clearTimeout(t); resolve(null); }
      );
    });
  }

  function check() {
    if (up !== null) return Promise.resolve(up);
    if (typeof fetch !== 'function') return Promise.resolve((up = false));
    return withTimeout(
      fetch(apiBase() + '/api/health').then(function (r) { return r.ok ? r.json() : null; }),
      TIMEOUT
    ).then(function (j) {
      up = !!(j && j.ok);
      return up;
    });
  }

  A.remote = function (workId, q) {
    q = String(q || '').trim();
    if (!A.remoteOn || !workId || !q) return Promise.resolve(null);
    return check().then(function (ok) {
      if (!ok) return null;
      return withTimeout(
        fetch(apiBase() + '/api/find', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ work: workId, q: q.slice(0, 200) })
        }).then(function (r) { return r.ok ? r.json() : null; }),
        TIMEOUT
      ).then(function (j) {
        if (!j || !j.ok || !Array.isArray(j.ranks) || !j.ranks.length) return null;
        return { ranks: j.ranks };
      });
    });
  };
})(typeof window !== 'undefined' ? window : globalThis);
