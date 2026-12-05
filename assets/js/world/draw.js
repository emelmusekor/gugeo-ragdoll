/* 국어하니 · 만약에 · 표지 그림 연결 조각.
   App.world.draw(text) → Promise<Blob|null>
   서버가 없거나 느리거나(15초) 한도·걸러짐이면 null 이다. 그러면 화면은 그림 없이 간다.
   처음 한 번 /api/health 로 서버가 있는지 보고, 없으면 그 뒤로는 부르지 않는다.
   같은 글은 이 기기 IndexedDB(hani.v1.worldArt)에 30장까지 두고 다시 부르지 않는다. */
(function (root) {
  var App = (root.App = root.App || {});
  var W = (App.world = App.world || {});
  var TIMEOUT = 15000;
  var HEALTH_TIMEOUT = 2500;
  var KEEP = 30;
  var DB_NAME = 'hani.v1.worldArt';
  var STORE = 'art';
  var up = null;
  var dbp = null;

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

  /* 서버가 있는지는 한 번만 묻는다(동시에 부르는 곳이 여럿이어도 한 번). 없다고 나오면 이 탭에서는 5분 동안 다시 묻지 않는다(콘솔에 404 가 쌓이지 않게) */
  var DOWN_KEY = 'hani.v1.world.apidown';
  var pending = null;
  function downRecently() {
    try {
      var t = +root.sessionStorage.getItem(DOWN_KEY);
      return !!t && Date.now() - t < 300000;
    } catch (e) {
      return false;
    }
  }
  function check() {
    if (up !== null) return Promise.resolve(up);
    if (typeof fetch !== 'function' || downRecently()) return Promise.resolve((up = false));
    if (pending) return pending;
    pending = withTimeout(
      fetch(apiBase() + '/api/health').then(function (r) { return r.ok ? r.json() : null; }),
      HEALTH_TIMEOUT
    ).then(function (j) {
      up = !!(j && j.ok);
      pending = null;
      if (!up) {
        try { root.sessionStorage.setItem(DOWN_KEY, String(Date.now())); } catch (e) {}
      }
      return up;
    });
    return pending;
  }

  function openDB() {
    if (dbp) return dbp;
    dbp = new Promise(function (resolve) {
      try {
        if (!root.indexedDB) return resolve(null);
        var req = root.indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = function () {
          req.result.createObjectStore(STORE, { keyPath: 'key' });
        };
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { resolve(null); };
        req.onblocked = function () { resolve(null); };
      } catch (e) {
        resolve(null);
      }
    });
    return dbp;
  }

  function reqP(r) {
    return new Promise(function (resolve) {
      r.onsuccess = function () { resolve(r.result); };
      r.onerror = function () { resolve(null); };
    });
  }

  function norm(text) {
    return String(text || '').replace(/\s+/g, ' ').trim().slice(0, 80);
  }

  function getSaved(key) {
    return openDB().then(function (db) {
      if (!db) return null;
      return reqP(db.transaction(STORE, 'readonly').objectStore(STORE).get(key)).then(function (row) {
        return row && row.blob ? row.blob : null;
      });
    }).catch(function () { return null; });
  }

  function save(key, blob) {
    return openDB().then(function (db) {
      if (!db) return;
      var st = db.transaction(STORE, 'readwrite').objectStore(STORE);
      st.put({ key: key, at: Date.now(), blob: blob });
      return reqP(st.getAll()).then(function (all) {
        all = (all || []).sort(function (a, b) { return a.at - b.at; });
        for (var i = 0; i < all.length - KEEP; i++) st.delete(all[i].key);
      });
    }).catch(function () {});
  }

  /* poke.js 와 같이 쓴다: 서버가 있는지는 한 번만 묻는다 */
  W.net = { base: apiBase, up: check, timeout: withTimeout };

  W.draw = function (text) {
    var key = norm(text);
    if (!key) return Promise.resolve(null);
    return getSaved(key).then(function (hit) {
      if (hit) return hit;
      return check().then(function (ok) {
        if (!ok) return null;
        return withTimeout(
          fetch(apiBase() + '/api/draw', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text: key })
          }).then(function (r) {
            var ct = r.headers.get('Content-Type') || '';
            return r.ok && ct.indexOf('image/') === 0 ? r.blob() : null;
          }),
          TIMEOUT
        ).then(function (blob) {
          if (!blob || !blob.size) return null;
          save(key, blob);
          return blob;
        });
      });
    });
  };
})(typeof window !== 'undefined' ? window : globalThis);
