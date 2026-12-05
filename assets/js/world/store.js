/* 국어하니 · "만약에" 놀이의 기록. localStorage `hani.v1.world` = { worlds: [] } (40개까지)
   world: { id, if:'비 대신 솜사탕이 내린다면', at, items:[{ id, card, q, kind, a, a2, why, hole, by:'card'|'side'|'ai', parent }] }
   name(20자)은 붙였을 때만, named:false 는 이름을 안 붙이고 넘어갔다는 표시. pair:[물건 id 둘] 는 부딪치기 답, from:세상 id 는 손님 답.
   parent 는 물고 늘어진 답에만 있다(줄기의 바로 앞 물건 id). id 가 없던 옛 세상은 읽을 때 붙인다.
   답할 때마다 저장하므로 새로 고침하거나 뒤로 갔다 와도 이어진다. 다른 hani.v1* 는 건드리지 않는다. */
(function (root) {
  var App = (root.App = root.App || {});
  var W = (App.world = App.world || {});
  var KEY = 'hani.v1.world';
  var MAX = 40;
  var MAX_ITEMS = 60;
  var mem = null;

  function load() {
    if (mem) return mem;
    var o = null;
    try {
      var raw = root.localStorage && root.localStorage.getItem(KEY);
      if (raw) o = JSON.parse(raw);
    } catch (e) {}
    if (!o || typeof o !== 'object' || !Array.isArray(o.worlds)) o = { worlds: [] };
    o.worlds = o.worlds.filter(function (w) {
      return w && typeof w.id === 'string' && typeof w.if === 'string' && Array.isArray(w.items);
    });
    o.worlds.forEach(function (w) {
      if (W.engine) W.engine.fixIds(w);
    });
    mem = o;
    return mem;
  }
  function save() {
    try {
      root.localStorage.setItem(KEY, JSON.stringify(load()));
    } catch (e) {}
  }
  function uid() {
    return 'w' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }

  W.store = {
    all: function () {
      return load().worlds.slice().sort(function (a, b) { return b.at - a.at; });
    },
    get: function (id) {
      return load().worlds.filter(function (w) { return w.id === id; })[0] || null;
    },
    add: function (line, extra) {
      var d = load();
      var w = { id: uid(), if: line, at: Date.now(), items: [] };
      if (extra && extra.lit) {
        w.lit = extra.lit;
        w.work = extra.work;
      }
      d.worlds.push(w);
      if (d.worlds.length > MAX) {
        d.worlds.sort(function (a, b) { return a.at - b.at; });
        d.worlds = d.worlds.slice(d.worlds.length - MAX);
      }
      save();
      return w;
    },
    /* 물건을 벽에 붙인다. 자리를 주면(구멍 채우기) 그 자리를 바꾼다 */
    put: function (w, item, at) {
      if (typeof at === 'number' && w.items[at]) {
        if (!item.id) item.id = w.items[at].id;
        if (w.items[at].parent && !item.parent) item.parent = w.items[at].parent;
        w.items[at] = item;
      } else if (w.items.length < MAX_ITEMS) {
        if (!item.id && W.engine) item.id = W.engine.newId(w);
        w.items.push(item);
      }
      save();
      if (typeof W.onSave === 'function') {
        try { W.onSave(w); } catch (e) {} // 교실 방(ask/room-client.js)이 세상을 올린다
      }
      return item;
    },
    save: save,
    /* 세상 이름(20자). 빈 이름이면 이름 없이 넘어간 것으로 적는다(named:false, 다시 묻지 않는다) */
    setName: function (w, name) {
      name = String(name == null ? '' : name).replace(/\s+/g, ' ').trim();
      name = Array.from(name).slice(0, 20).join('').trim();
      if (name) {
        w.name = name;
        delete w.named;
      } else if (!w.name) {
        w.named = false;
      }
      save();
      if (typeof W.onSave === 'function') {
        try { W.onSave(w); } catch (e) {}
      }
      return w.name || '';
    },
    remove: function (id) {
      var d = load();
      d.worlds = d.worlds.filter(function (w) { return w.id !== id; });
      save();
    },
    /* 시험용: 메모리를 비우고 저장소에서 다시 읽는다(새로 고침 흉내), 모두 지운다 */
    reload: function () {
      mem = null;
    },
    reset: function () {
      mem = { worlds: [] };
      save();
    },
    KEY: KEY,
    MAX: MAX,
    MAX_ITEMS: MAX_ITEMS
  };
})(typeof window !== 'undefined' ? window : globalThis);
