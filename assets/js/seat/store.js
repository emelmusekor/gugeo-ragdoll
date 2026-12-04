/* 국어하니 · 자리의 기록. localStorage `hani.v1.seat` = { cards: [], rounds: [] }
   카드: { id, seat, kind, fields:{}, at, upd }   판: engine.toRound() 에 { id, at } 을 더한 것(60개까지) */
(function (root) {
  var App = (root.App = root.App || {});
  var E = (App.seat = App.seat || {});
  var KEY = 'hani.v1.seat';
  var MAX_ROUNDS = 60;
  var mem = null;

  function blank() {
    return { cards: [], rounds: [], drafts: {} };
  }
  function load() {
    if (mem) return mem;
    var o = null;
    try {
      var raw = root.localStorage && root.localStorage.getItem(KEY);
      if (raw) o = JSON.parse(raw);
    } catch (e) {}
    if (!o || typeof o !== 'object') o = blank();
    if (!Array.isArray(o.cards)) o.cards = [];
    if (!Array.isArray(o.rounds)) o.rounds = [];
    if (!o.drafts || typeof o.drafts !== 'object' || Array.isArray(o.drafts)) o.drafts = {};
    mem = o;
    return mem;
  }
  function save() {
    try {
      root.localStorage.setItem(KEY, JSON.stringify(load()));
    } catch (e) {}
  }
  function uid(p) {
    return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }

  var store = {
    cards: function (seat) {
      return load().cards.filter(function (c) {
        return !seat || c.seat === seat;
      });
    },
    card: function (id) {
      return load().cards.filter(function (c) {
        return c.id === id;
      })[0] || null;
    },
    saveCard: function (card) {
      var d = load();
      var now = Date.now();
      if (!card.id) {
        card.id = uid('c');
        card.at = now;
        d.cards.push(card);
      } else {
        var i = d.cards.map(function (c) { return c.id; }).indexOf(card.id);
        if (i >= 0) d.cards[i] = card;
        else d.cards.push(card);
      }
      card.upd = now;
      save();
      return card;
    },
    removeCard: function (id) {
      var d = load();
      d.cards = d.cards.filter(function (c) { return c.id !== id; });
      d.rounds = d.rounds.filter(function (r) { return r.cardId !== id; });
      Object.keys(d.drafts).forEach(function (k) {
        if (k.indexOf(id + ':') === 0) delete d.drafts[k];
      });
      save();
    },
    /* 이 카드의 판. 오래된 것부터 */
    rounds: function (cardId) {
      return load().rounds
        .filter(function (r) { return r.cardId === cardId; })
        .sort(function (a, b) { return a.at - b.at; });
    },
    round: function (id) {
      return load().rounds.filter(function (r) { return r.id === id; })[0] || null;
    },
    addRound: function (r) {
      var d = load();
      r.id = uid('r');
      r.at = Date.now();
      d.rounds.push(r);
      if (d.rounds.length > MAX_ROUNDS) {
        d.rounds.sort(function (a, b) { return a.at - b.at; });
        d.rounds = d.rounds.slice(d.rounds.length - MAX_ROUNDS);
      }
      save();
      return r;
    },
    saveRound: function (r) {
      save();
      return r;
    },
    /* 진행 중인 판(초안): 답할 때마다 저장하고, 끝나거나 그만두면 지운다 */
    draft: function (key) {
      return load().drafts[key] || null;
    },
    setDraft: function (key, run) {
      load().drafts[key] = run;
      save();
    },
    clearDraft: function (key) {
      if (load().drafts[key]) {
        delete load().drafts[key];
        save();
      }
    },
    lastAt: function (cardId) {
      var rs = store.rounds(cardId);
      return rs.length ? rs[rs.length - 1].at : 0;
    },
    /* 시험용 */
    reset: function () {
      mem = blank();
      save();
    },
    KEY: KEY,
    MAX_ROUNDS: MAX_ROUNDS
  };

  E.store = store;
})(typeof window !== 'undefined' ? window : globalThis);
