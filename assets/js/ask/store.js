/* 국어하니 · 앉혀 놓고 묻기의 기록. localStorage `hani.v1.ask` = { recs: [] } (60개까지)
   rec: { id, seat, at, done, turns:[{ q, anchor:{pid,text}|null, hits:[pid], pi:[문단 번호], blank:id|null, gap:true|false, reading:'' }], note:'' }
   done 이 false 인 것이 진행 중인 판이다. 물을 때마다 저장하고, 새로 고침해도 이어진다. */
(function (root) {
  var App = (root.App = root.App || {});
  var A = (App.ask = App.ask || {});
  var KEY = 'hani.v1.ask';
  var MAX = 60;
  var mem = null;

  function load() {
    if (mem) return mem;
    var o = null;
    try {
      var raw = root.localStorage && root.localStorage.getItem(KEY);
      if (raw) o = JSON.parse(raw);
    } catch (e) {}
    if (!o || typeof o !== 'object' || !Array.isArray(o.recs)) o = { recs: [] };
    mem = o;
    return mem;
  }
  function save(rec) {
    try {
      root.localStorage.setItem(KEY, JSON.stringify(load()));
    } catch (e) {}
    /* 교실 방 같은 곳에 기록을 보내는 조각이 붙는 자리 */
    if (rec && typeof A.onSave === 'function') {
      try {
        A.onSave(rec);
      } catch (e) {}
    }
  }
  function uid() {
    return 'k' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }

  A.store = {
    all: function () {
      return load().recs.slice().sort(function (a, b) { return b.at - a.at; });
    },
    rec: function (id) {
      return load().recs.filter(function (r) { return r.id === id; })[0] || null;
    },
    /* 그 자리에서 아직 끝내지 않은 가장 최근 판 */
    open: function (seat) {
      var l = load().recs.filter(function (r) { return r.seat === seat && !r.done && r.turns.length; });
      l.sort(function (a, b) { return b.at - a.at; });
      return l[0] || null;
    },
    /* 같은 자리의 끝난 기록(오래된 것부터) */
    done: function (seat) {
      return load().recs
        .filter(function (r) { return r.seat === seat && r.done; })
        .sort(function (a, b) { return a.at - b.at; });
    },
    add: function (seat) {
      var d = load();
      var r = { id: uid(), seat: seat, at: Date.now(), done: false, turns: [], note: '' };
      d.recs.push(r);
      if (d.recs.length > MAX) {
        d.recs.sort(function (a, b) { return a.at - b.at; });
        d.recs = d.recs.slice(d.recs.length - MAX);
      }
      save(r);
      return r;
    },
    save: save,
    remove: function (id) {
      var d = load();
      d.recs = d.recs.filter(function (r) { return r.id !== id; });
      save();
    },
    /* 시험용 */
    reset: function () {
      mem = { recs: [] };
      save();
    },
    KEY: KEY,
    MAX: MAX
  };
})(typeof window !== 'undefined' ? window : globalThis);
