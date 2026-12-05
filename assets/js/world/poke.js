/* 국어하니 · 만약에 · 서버가 지어 주는 캐묻는 물음 연결 조각.
   App.world.poke(world, last) → Promise<{ q, kind } | null>   last: { q, a } 방금 한 물음과 답(없으면 한 줄만 듣고 묻는다)
   서버가 없거나(처음 한 번 /api/health 로 본다) 4.5초가 넘거나 한도·걸러짐이면 null.
   한 세상에 여섯 번까지. 받은 글은 이 기기 밖에 남기지 않는다. */
(function (root) {
  var App = (root.App = root.App || {});
  var W = (App.world = App.world || {});
  var TIMEOUT = 4500;
  var PER_WORLD = 6;
  var asked = {};

  function cut(s, n) {
    return Array.from(String(s || '')).slice(0, n).join('');
  }

  W.poke = function (world, last) {
    if (!world || !W.conf || !W.conf.poke || !W.net || typeof fetch !== 'function') return Promise.resolve(null);
    if ((asked[world.id] || 0) >= PER_WORLD) return Promise.resolve(null);
    asked[world.id] = (asked[world.id] || 0) + 1;
    var its = world.items || [];
    var qs = its.slice(-12).map(function (it) { return cut(it.q, 80); });
    return W.net.up().then(function (ok) {
      if (!ok) return null;
      return W.net.timeout(
        fetch(W.net.base() + '/api/poke', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ if: cut(world.if, 60), last: last && last.a ? { q: cut(last.q, 60), a: cut(last.a, 60) } : undefined, asked: qs })
        }).then(function (r) { return r.ok ? r.json() : null; }),
        TIMEOUT
      ).then(function (j) {
        if (!j || !j.ok || typeof j.q !== 'string' || !j.q) return null;
        var q = cut(j.q.trim(), 60);
        return q ? { q: q, kind: W.engine.pokeKind(q) } : null;
      });
    }).catch(function () { return null; });
  };
})(typeof window !== 'undefined' ? window : globalThis);
