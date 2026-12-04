/* 기록 저장.
   App.memo.log     { 문항 id: { count, last, sec } }  대화를 마칠 때마다 갱신(진도 표시)
   App.memo.notes   옛 내 답 글 { 문항 id: { text, at } }  (읽기·지우기만 쓴다)
   App.memo.mocks   옛 모의 면접 기록
   App.memo.pref    고른 값 { band, mode, ... }
   App.memo.voice   내 목소리: 대화 글은 IndexedDB(hani-voice)에, 차례별 소리 blob 도 같이.
                    소리는 가장 최근 40개 대화와 간직한(고정) 대화만 남긴다. IndexedDB 를 못 쓰면 글만 localStorage 에. */
(function () {
  var App = (window.App = window.App || {});

  var PREFIX = (App.config && App.config.storageKey) || 'hani.v1';
  var KEY = PREFIX + '.interview';

  function readJSON(key, fallback) {
    try {
      var v = JSON.parse(localStorage.getItem(key));
      return v == null ? fallback : v;
    } catch (e) {
      return fallback;
    }
  }
  function writeJSON(key, v) {
    try {
      localStorage.setItem(key, JSON.stringify(v));
    } catch (e) {}
  }
  function plainObject(v) {
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  }
  function aliases() {
    return App.interviewAlias || {};
  }

  /* ───────── 진도: { 문항 id: { count, last, sec } } ───────── */
  function readAll() {
    var raw = plainObject(readJSON(KEY, {}));
    var d = {};
    Object.keys(raw).forEach(function (id) {
      var r = plainObject(raw[id]);
      d[id] = { count: Number(r.count) || 0, last: Number(r.last) || 0, sec: Number(r.sec) || 0 };
    });
    /* 합치기 전의 id 로 남은 기록은 지금 id 에 더해서 읽는다 */
    var al = aliases();
    Object.keys(al).forEach(function (old) {
      if (!d[old]) return;
      var to = al[old];
      var t = d[to] || { count: 0, last: 0, sec: 0 };
      var o = d[old];
      d[to] = { count: t.count + o.count, last: Math.max(t.last, o.last), sec: o.last > t.last ? o.sec : t.sec };
      delete d[old];
    });
    return d;
  }
  var log = {
    all: readAll,
    get: function (id) {
      return readAll()[id] || null;
    },
    save: function (id, sec) {
      var raw = plainObject(readJSON(KEY, {}));
      var old = plainObject(raw[id]);
      raw[id] = { count: (Number(old.count) || 0) + 1, last: Date.now(), sec: sec };
      writeJSON(KEY, raw);
    },
  };

  /* ───────── 옛 내 답: { 문항 id: { text, at } } ───────── */
  var NOTE_KEY = KEY + '.answers';
  var notes = {
    all: function () {
      var raw = plainObject(readJSON(NOTE_KEY, {}));
      var d = {};
      Object.keys(raw).forEach(function (id) {
        var n = plainObject(raw[id]);
        if (typeof n.text === 'string' && n.text) d[id] = { text: n.text, at: Number(n.at) || 0 };
      });
      var al = aliases();
      Object.keys(al).forEach(function (old) {
        if (!d[old]) return;
        var to = al[old];
        if (!d[to] || d[to].at < d[old].at) d[to] = d[old];
        delete d[old];
      });
      return d;
    },
  };

  /* ───────── 옛 모의 면접: [{ at, ids, sec }] ───────── */
  var MOCK_KEY = KEY + '.mocks';
  var mocks = {
    all: function () {
      var l = readJSON(MOCK_KEY, []);
      return Array.isArray(l) ? l : [];
    },
  };

  /* ───────── 고른 값 ───────── */
  var PREF_KEY = PREFIX + '.pref';
  var pref = {
    get: function (k) {
      return plainObject(readJSON(PREF_KEY, {}))[k];
    },
    set: function (k, v) {
      var d = plainObject(readJSON(PREF_KEY, {}));
      d[k] = v;
      writeJSON(PREF_KEY, d);
    },
  };

  /* ───────── 내 목소리 ───────── */
  var DB_NAME = 'hani-voice';
  var LS_KEY = PREFIX + '.voice';
  var KEEP_AUDIO = 40;
  var dbp = null;

  function openDB() {
    if (dbp) return dbp;
    dbp = new Promise(function (resolve, reject) {
      try {
        if (!window.indexedDB) return reject(new Error('no idb'));
        var req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = function () {
          var db = req.result;
          if (!db.objectStoreNames.contains('convs')) db.createObjectStore('convs', { keyPath: 'id' });
          if (!db.objectStoreNames.contains('clips')) {
            var cs = db.createObjectStore('clips', { keyPath: 'key' });
            cs.createIndex('conv', 'conv', { unique: false });
          }
        };
        req.onsuccess = function () {
          resolve(req.result);
        };
        req.onerror = function () {
          reject(req.error || new Error('idb'));
        };
        req.onblocked = function () {
          reject(new Error('blocked'));
        };
      } catch (e) {
        reject(e);
      }
    });
    /* 한 번 실패하면 다음에도 같은 결과라서 그대로 둔다(글만 localStorage 에) */
    return dbp;
  }
  function wrap(req) {
    return new Promise(function (resolve, reject) {
      req.onsuccess = function () {
        resolve(req.result);
      };
      req.onerror = function () {
        reject(req.error);
      };
    });
  }
  function txDone(tx) {
    return new Promise(function (resolve, reject) {
      tx.oncomplete = function () {
        resolve();
      };
      tx.onerror = tx.onabort = function () {
        reject(tx.error);
      };
    });
  }

  function lsList() {
    var l = readJSON(LS_KEY, []);
    return Array.isArray(l) ? l : [];
  }
  function lsWrite(l) {
    l.sort(function (a, b) {
      return b.at - a.at;
    });
    writeJSON(LS_KEY, l.slice(0, 120));
  }

  function newest(list) {
    return list.slice().sort(function (a, b) {
      return b.at - a.at;
    });
  }

  /* 오래된 대화의 소리를 지운다(글은 남긴다) */
  function prune(db) {
    return wrap(db.transaction('convs', 'readonly').objectStore('convs').getAll()).then(function (all) {
      var order = newest(all);
      var drop = order.slice(KEEP_AUDIO).filter(function (c) {
        return !c.pinned;
      });
      var tx = db.transaction('clips', 'readwrite');
      var idx = tx.objectStore('clips').index('conv');
      drop.forEach(function (c) {
        idx.openKeyCursor(IDBKeyRange.only(c.id)).onsuccess = function (e) {
          var cur = e.target.result;
          if (cur) {
            tx.objectStore('clips').delete(cur.primaryKey);
            cur.continue();
          }
        };
      });
      return txDone(tx);
    });
  }

  var voice = {
    /* conv: { id, epId, title, band, strand, at, turns:[{who,text,clip?}], keep, pinned }, clips: [{ i, blob, mime }] */
    save: function (conv, clips) {
      return openDB().then(
        function (db) {
          var tx = db.transaction(['convs', 'clips'], 'readwrite');
          tx.objectStore('convs').put(conv);
          (clips || []).forEach(function (c) {
            if (c && c.blob) tx.objectStore('clips').put({ key: conv.id + '|' + c.i, conv: conv.id, i: c.i, blob: c.blob, mime: c.mime || c.blob.type || '' });
          });
          return txDone(tx).then(function () {
            return prune(db).catch(function () {});
          });
        },
        function () {
          var l = lsList().filter(function (c) {
            return c.id !== conv.id;
          });
          l.push(conv);
          lsWrite(l);
        }
      );
    },
    list: function () {
      return openDB().then(
        function (db) {
          return wrap(db.transaction('convs', 'readonly').objectStore('convs').getAll()).then(newest);
        },
        function () {
          return newest(lsList());
        }
      );
    },
    get: function (id) {
      return voice.list().then(function (l) {
        for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i];
        return null;
      });
    },
    /* [{ i, blob, mime }] — 소리가 남아 있는 차례만 */
    clips: function (id) {
      return openDB().then(
        function (db) {
          return wrap(db.transaction('clips', 'readonly').objectStore('clips').index('conv').getAll(IDBKeyRange.only(id)));
        },
        function () {
          return [];
        }
      );
    },
    setPinned: function (id, on) {
      return openDB().then(
        function (db) {
          var tx = db.transaction('convs', 'readwrite');
          var st = tx.objectStore('convs');
          st.get(id).onsuccess = function (e) {
            var c = e.target.result;
            if (c) {
              c.pinned = !!on;
              st.put(c);
            }
          };
          return txDone(tx).then(function () {
            return prune(db).catch(function () {});
          });
        },
        function () {
          var l = lsList();
          l.forEach(function (c) {
            if (c.id === id) c.pinned = !!on;
          });
          lsWrite(l);
        }
      );
    },
    remove: function (id) {
      return openDB().then(
        function (db) {
          var tx = db.transaction(['convs', 'clips'], 'readwrite');
          tx.objectStore('convs').delete(id);
          var idx = tx.objectStore('clips').index('conv');
          idx.openKeyCursor(IDBKeyRange.only(id)).onsuccess = function (e) {
            var cur = e.target.result;
            if (cur) {
              tx.objectStore('clips').delete(cur.primaryKey);
              cur.continue();
            }
          };
          return txDone(tx);
        },
        function () {
          lsWrite(
            lsList().filter(function (c) {
              return c.id !== id;
            })
          );
        }
      );
    },
    clear: function () {
      try {
        localStorage.removeItem(LS_KEY);
      } catch (e) {}
      return openDB().then(
        function (db) {
          var tx = db.transaction(['convs', 'clips'], 'readwrite');
          tx.objectStore('convs').clear();
          tx.objectStore('clips').clear();
          return txDone(tx);
        },
        function () {}
      );
    },
    /* 내려받은 기록에서 불러오기: 글만, 이미 있는 id 는 건너뛴다 */
    importList: function (list) {
      return voice.list().then(function (have) {
        var ids = {};
        have.forEach(function (c) {
          ids[c.id] = 1;
        });
        var add = (Array.isArray(list) ? list : []).filter(function (c) {
          return c && typeof c.id === 'string' && !ids[c.id] && Array.isArray(c.turns);
        });
        return Promise.all(
          add.map(function (c) {
            c.turns = c.turns.map(function (t) {
              return { who: t.who === 'me' ? 'me' : 'hani', text: String(t.text || '') };
            });
            return voice.save(c, []);
          })
        ).then(function () {
          return add.length;
        });
      });
    },
  };

  function dayText(ms) {
    var d = new Date(ms);
    return d.getMonth() + 1 + '월 ' + d.getDate() + '일';
  }
  function mmss(s) {
    s = Math.max(0, Math.round(s));
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  }

  App.memo = { log: log, notes: notes, mocks: mocks, pref: pref, voice: voice, dayText: dayText, mmss: mmss, KEEP_AUDIO: KEEP_AUDIO };
})();
