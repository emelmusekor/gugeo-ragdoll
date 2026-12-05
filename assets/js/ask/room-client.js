/* 국어하니 · 학생 쪽 교실 방 조각.
   App.ask.roomSlot() : 첫 화면 맨 아래 작은 줄에 들어갈 요소(서버가 없으면 안 보인다)
   App.ask.onSave(rec): store.js 가 기록을 저장할 때 부른다. 방에 들어가 있으면 묶어서 서버로 보낸다.
   App.world.onSave(w): "만약에" 세상이 저장될 때(world/store.js 의 put). 방에 들어온 뒤에 지었거나 고친 세상 최근 셋을 같은 묶음에 실어 보낸다.
   App.ask.room: "만약에" 화면이 선생님 물음을 받는 자리({active, every, inbox(cb), handled(id)}).
   App.ask.roomConf: 시험에서 기다리는 시간을 줄이는 숨은 설정 { debounce, minGap, worldGap, urgentWait, urgentGap, firstWait, inboxEvery, deskPoll(선생님 화면, 불러오기 전에), watchEvery, watchWait, watchGap, watchMax, askWait }.
   선생님이 모두 뽑기를 누르면 방에 "지금 걷는다"가 적히고(1분), 학생은 15초마다 읽는 그 답에서 보면 올릴 것이 있을 때만 간격과 상관없이 곧 한 번 올린다(번호마다 한 번).
   선생님이 크게 보는 학생이 나이면(방을 15초마다 읽어 알아낸다) 새 답·고쳐 쓴 글을 15초 간격으로 올린다(한 방에 여덟 번까지). 모두에게 묻기가 온 뒤 3분 안에 그 물음에 답하면 간격과 상관없이 곧 한 번 올린다.
   방 정보는 localStorage `hani.v1.askJoin` = { code, name, sid, at }. 12시간 지나면 스스로 지운다. */
(function (root) {
  var App = (root.App = root.App || {});
  var A = (App.ask = App.ask || {});
  var KEY = 'hani.v1.askJoin';
  var TTL = 12 * 3600 * 1000;
  var DEBOUNCE = 60000; // 마지막 저장 뒤 이만큼 지나면 한 번 보낸다(KV 쓰기 한도를 아끼려고)
  var MIN_GAP = 90000; // 보낸 뒤 이 안에는 다시 보내지 않는다(끝내기는 예외)
  var WORLD_GAP = 600000; // 세상만 보낼 때는 10분. 선생님이 크게 보는 학생과 모두에게 묻기의 답은 따로 곧 올라가니(아래), 그 밖의 학생은 느려도 된다. 한 반 서른 명이 40분이면 쓰기가 310번 안팎(KV 하루 한도 1,000). 걷기로 올린 학생은 그때부터 다시 10분을 센다
  var FIRST_WAIT = 5000; // 방에 들어온 뒤 첫 답은 이만큼 뒤에 바로 보낸다(선생님 화면이 비어 있는 시간을 줄이려고). 그 뒤로는 위의 아끼는 규칙
  var URGENT_WAIT = 15000; // 선생님 물음에 답한 저장과 고쳐 쓴 저장은 이만큼 뒤에, 보낸 뒤 URGENT_GAP 이 지났으면 보낸다(스무 개쯤이라 쓰기에 큰 몫이 아니다)
  var URGENT_GAP = 60000;
  var WATCH_EVERY = 15000; // 선생님이 지금 보는 학생이 누군지 읽는 주기(읽기 1번)
  var WATCH_WAIT = 3000; // 보이는 동안 저장 뒤 이만큼 모아서
  var WATCH_GAP = 15000; // 보낸 뒤 이 안에는 다시 보내지 않는다
  var WATCH_MAX = 8; // 한 학생이 방에서 이 길로 보내는 쓰기 수 한도(무료 쓰기 한도를 지키려고)
  var ASK_WAIT = 5000; // 모두에게 묻기 뒤 3분 안의 답은 이만큼 뒤에, 간격과 상관없이 한 번
  var ASK_WINDOW = 180000;
  var h = App.h;

  function conf(k, d) {
    var c = A.roomConf;
    return c && typeof c[k] === 'number' ? c[k] : d;
  }
  function C() {
    return A.copyRoom.join;
  }
  function apiBase() {
    var host = (root.location && root.location.hostname) || '';
    if (host === 'korean-hani.pages.dev' || /\.korean-hani\.pages\.dev$/.test(host) || host === 'localhost' || host === '127.0.0.1') return '';
    return null; // GitHub Pages 거울 같은 곳: 교실 방 없음
  }

  function load() {
    try {
      var o = JSON.parse(root.localStorage.getItem(KEY) || 'null');
      if (o && o.code && o.sid && o.name && Date.now() - o.at < TTL) return o;
      root.localStorage.removeItem(KEY);
    } catch (e) {}
    return null;
  }
  function store(o) {
    try {
      if (o) root.localStorage.setItem(KEY, JSON.stringify(o));
      else root.localStorage.removeItem(KEY);
    } catch (e) {}
  }
  function newSid() {
    var a = new Uint8Array(12);
    if (root.crypto && root.crypto.getRandomValues) root.crypto.getRandomValues(a);
    else for (var i = 0; i < a.length; i++) a[i] = Math.floor(Math.random() * 256);
    return Array.prototype.map.call(a, function (x) { return (x < 16 ? '0' : '') + x.toString(16); }).join('');
  }

  function post(body, keepalive) {
    return fetch('/api/room', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      keepalive: !!keepalive
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) { j.status = r.status; return j; });
    });
  }

  /* ───────── 기록 보내기 ───────── */
  var pending = {}; // recId → rec
  var timer = null;
  var lastSend = 0;
  var touched = []; // 방에 들어온 뒤 지었거나 고친 세상(가장 최근이 앞). 세상 객체 그대로 들고 있다가 보낼 때 복사한다
  var wdirty = false;
  var firstPending = false; // 방에 들어온 뒤 첫 답이 저장됐고 아직 보내지 않음
  var firstRec = false; // 작품 속 사람에게 묻는 새 기록의 첫 저장이 있고 아직 보내지 않음(선생님 화면의 학생 칸이 곧 바뀌게. 기록마다 한 번만 빨리 간다)
  var recSent = {};
  var fixUrgent = false; // 답을 고쳐 쓴 저장이 있음(보낸 것과 앞 글이 다르다)
  var WAS = 'hani.v1.askWas'; // 서버에 보낸 세상마다의 고친 자취 표. 새로 고침 뒤에도 고쳐 쓴 것이 옛 글로 남지 않게
  var watchMe = false; // 선생님이 지금 크게 보는 학생이 나다
  var fastN = 0; // 보이는 동안 이 길로 보낸 횟수
  var askUrgent = false; // 모두에게 묻기 뒤 3분 안에 그 물음에 답함(곧 한 번 보낸다)
  var why = ''; // 이번 보내기를 정한 규칙
  var acks = []; // 처리한(답했거나 건너뛴) 선생님 물음 번호. 다음 묶음에 실어 보낸다
  /* 아직 못 올린 세상의 번호를 적어 둔다. 학생이 새로 고치면 wdirty·touched 가 사라져, 그 뒤로 답을 더 안 쓴 학생의 마지막 답이
     걷기(모두 뽑기) 때도 안 올라가던 것을 막는다 */
  var DIRTY = 'hani.v1.askDirty';
  var saveN = 0; // 저장이 일어난 횟수. 보내는 사이에 새 저장이 있었는지 가린다
  function dirtyMark(ids) {
    var j = load();
    try {
      if (!j || !ids || !ids.length) root.localStorage.removeItem(DIRTY);
      else root.localStorage.setItem(DIRTY, JSON.stringify({ sid: j.sid, ids: ids.slice(0, 3) }));
    } catch (e) {}
  }
  function dirtyRead() {
    var j = load();
    try {
      var o = JSON.parse(root.localStorage.getItem(DIRTY) || 'null');
      if (o && j && o.sid === j.sid && Array.isArray(o.ids)) return o.ids;
    } catch (e) {}
    return [];
  }

  /* 답마다 가장 나중에 쓰거나 고친 때(선생님 화면의 카드가 "가장 나중에 쓴 답"을 고르려고). 저장된 표와 달라진 답에만 지금 때를 적는다 */
  var ATS = 'hani.v1.askAt';
  function atTable() {
    try { return JSON.parse(root.localStorage.getItem(ATS) || 'null') || {}; } catch (e) { return {}; }
  }
  function sigOf(it) {
    var t = String(it.a || '') + '|' + String(it.a2 || '');
    var n = 0;
    for (var i = 0; i < t.length; i++) n = (n * 31 + t.charCodeAt(i)) | 0;
    return t.length + ':' + n;
  }
  function stamp(w) {
    var tb = atTable();
    var known = Object.keys(tb).some(function (k) { return k.indexOf(w.id + ':') === 0; });
    var now = Date.now();
    var items = w.items || [];
    items.forEach(function (it, i) {
      if (!it.id || it.hole) return;
      var k = w.id + ':' + it.id;
      var sg = sigOf(it);
      if (tb[k] && tb[k].s === sg) return;
      if (tb[k] || known || i === items.length - 1) tb[k] = { s: sg, t: now };
      else tb[k] = { s: sg, t: 0 };
    });
    var ks = Object.keys(tb);
    if (ks.length > 400) ks.slice(0, ks.length - 400).forEach(function (k) { delete tb[k]; });
    try { root.localStorage.setItem(ATS, JSON.stringify(tb)); } catch (e) {}
  }
  function pendingIds() {
    return Object.keys(pending);
  }
  function hasWork(noSaw) {
    return pendingIds().length > 0 || wdirty || acks.length > 0 || (!noSaw && unsentSaw().length > 0);
  }
  /* 화면에서 본 선생님 물음 번호. 본 것이 새로 생기면 다음 올리기에 실어 보낸다(이것 때문에 따로 올리지는 않는다. 걷기 때는 올릴 것으로 친다).
     `hani.v1.askSaw` = { sid, ids:[본 것], sent:[올린 것] } */
  var SAWK = 'hani.v1.askSaw';
  function sawObj() {
    var j = load();
    var o = null;
    try { o = JSON.parse(root.localStorage.getItem(SAWK) || 'null'); } catch (e) {}
    if (!o || !j || o.sid !== (j && j.sid) || !Array.isArray(o.ids)) o = { sid: j ? j.sid : '', ids: [], sent: [] };
    if (!Array.isArray(o.sent)) o.sent = [];
    return o;
  }
  function unsentSaw() {
    if (!load()) return [];
    var o = sawObj();
    return o.ids.filter(function (id) { return o.sent.indexOf(id) < 0; });
  }
  function markSaw(id) {
    if (!id || !load()) return;
    var o = sawObj();
    if (o.ids.indexOf(id) >= 0) return;
    o.ids = o.ids.concat(id).slice(-40);
    try { root.localStorage.setItem(SAWK, JSON.stringify(o)); } catch (e) {}
  }
  function sentSaw(ids) {
    if (!ids || !ids.length || !load()) return;
    var o = sawObj();
    o.sent = o.sent.concat(ids.filter(function (id) { return o.sent.indexOf(id) < 0; })).slice(-40);
    try { root.localStorage.setItem(SAWK, JSON.stringify(o)); } catch (e) {}
  }
  function packWorld(w) {
    var atTb = atTable();
    var o = { id: w.id, if: w.if, at: w.at, items: (w.items || []).slice(-40).map(function (it) {
      var x = { id: it.id, card: it.card, q: it.q, kind: it.kind, a: it.a, a2: it.a2 || '', hole: !!it.hole, by: it.by };
      var ae = atTb[w.id + ':' + it.id];
      if (ae && ae.t) x.at = ae.t;
      if (typeof it.why === 'string') x.why = it.why;
      if (it.parent) x.parent = it.parent;
      /* 고쳐 쓴 답은 앞 글의 마지막 하나만(120자) */
      var wasArr = Array.isArray(it.was) ? it.was : [];
      if (wasArr.length) x.was = Array.from(String(wasArr[wasArr.length - 1])).slice(0, 120).join('');
      /* 두 번 넘게 고친 답: 옛 글들(고친 차례, 셋까지)도. 한 번만 고쳤으면 was 하나로 충분하다 */
      if (wasArr.length > 1) x.wasAll = wasArr.slice(-3).map(function (t) { return Array.from(String(t)).slice(0, 120).join(''); });
      /* 선생님 화면에는 다른 세상이 없으니 부딪친 답 둘과 손님이 온 세상의 한 줄·그 답을 글로 같이 올린다(60자) */
      var T = root.App && root.App.world;
      var cut60 = function (s) { return Array.from(String(s || '')).slice(0, 60).join(''); };
      if (it.pair && it.pair.length === 2) {
        var pt = it.pair.map(function (id) {
          var p = (w.items || []).filter(function (o) { return o.id === id; })[0];
          return p && !p.hole && p.a ? cut60(T && T.engine ? T.engine.bodyOf(p).a : p.a) : '';
        });
        if (pt[0] || pt[1]) x.pairText = pt;
      }
      if (it.from) {
        var g = T && T.store ? T.store.get(it.from) : null;
        if (g && g.if) x.fromIf = cut60(g.if);
        if (it.fromItem) x.fromItem = cut60(it.fromItem);
      }
      return x;
    }) };
    if (w.name) o.name = String(w.name).slice(0, 20);
    if (w.lit && w.work) o.work = String(w.work).slice(0, 24); /* 작품에서 시작한 세상: 작품 번호(선생님 화면이 이름을 찾는다) */
    while (JSON.stringify(o).length > 12000 && o.items.length > 1) o.items.shift();
    return o;
  }
  function wasSig(w) {
    return (w.items || []).map(function (it) {
      var a = Array.isArray(it.was) ? it.was : typeof it.was === 'string' ? [it.was] : [];
      return a.length ? it.id + ':' + a.length + ':' + String(a[a.length - 1]).slice(0, 20) : '';
    }).join('|').replace(/^\|+|\|+$/g, '');
  }
  function wasTable(set) {
    try {
      var o = JSON.parse(root.localStorage.getItem(WAS) || 'null') || {};
      if (set) {
        Object.keys(set).forEach(function (k) { o[k] = set[k]; });
        var ks = Object.keys(o);
        if (ks.length > 12) ks.slice(0, ks.length - 12).forEach(function (k) { delete o[k]; });
        root.localStorage.setItem(WAS, JSON.stringify(o));
      }
      return o;
    } catch (e) { return {}; }
  }
  function flush(keepalive) {
    clearTimeout(timer);
    timer = null;
    var j = load();
    if (!j) { pending = {}; touched = []; acks = []; wdirty = false; firstPending = false; fixUrgent = false; return; }
    var ids = pendingIds();
    var sw = unsentSaw().slice(0, 10);
    if (!ids.length && !wdirty && !acks.length && !sw.length) return;
    lastSend = Date.now();
    var n0 = saveN;
    if (why === 'watch') fastN++;
    if (why === 'ask') askUrgent = false;
    /* 세상과 받아 본 물음 번호는 첫 요청에 같이 실린다(기록이 없으면 그것만) */
    var extra = null;
    if (wdirty || acks.length || sw.length) {
      extra = { worlds: touched.slice(0, 3).map(packWorld), ack: acks.slice(0, 10), saw: sw };
      wdirty = false;
      fixUrgent = false;
      if (touched.length) {
        var sent = {};
        touched.slice(0, 3).forEach(function (w) { sent[w.id] = wasSig(w); });
        wasTable(sent);
        if (firstPending) { firstPending = false; if (!j.fs) { j.fs = 1; store(j); } }
      }
    }
    var sentAcks = extra ? extra.ack.slice() : [];
    if (extra) acks = acks.slice(sentAcks.length);
    var fail = function () {
      if (extra) {
        wdirty = true;
        acks = sentAcks.concat(acks);
      }
    };
    var done = function (r) {
      if (r.ok && extra) sentSaw(extra.saw);
      if (r.ok && extra && saveN === n0) dirtyMark(null);
      if (r.status === 404) { store(null); pending = {}; touched = []; acks = []; wdirty = false; firstPending = false; fixUrgent = false; watchMe = false; askUrgent = false; fastN = 0; refresh(); }
      else if (!r.ok && r.status >= 500) fail();
    };
    if (!ids.length) {
      post({ op: 'put', code: j.code, sid: j.sid, name: j.name, worlds: extra.worlds, ack: extra.ack, saw: extra.saw }, keepalive).then(done, fail);
      return;
    }
    firstRec = false;
    ids.forEach(function (id, n) {
      var rec = pending[id];
      delete pending[id];
      recSent[id] = 1;
      var body = { op: 'put', code: j.code, sid: j.sid, name: j.name, rec: rec };
      if (extra && !n) { body.worlds = extra.worlds; body.ack = extra.ack; body.saw = extra.saw; }
      post(body, keepalive).then(
        function (r) {
          if (r.ok && extra && !n) sentSaw(extra.saw);
          if (r.ok && extra && !n && saveN === n0) dirtyMark(null);
          if (r.status === 404) done(r);
          else if (!r.ok && r.status >= 500) { pending[id] = pending[id] || rec; if (extra && !n) fail(); }
        },
        function () { pending[id] = pending[id] || rec; if (extra && !n) fail(); }
      );
    });
  }
  function plan(done) {
    if (done) return flush(false);
    clearTimeout(timer);
    var wait;
    why = '';
    if (firstPending || firstRec) wait = conf('firstWait', FIRST_WAIT);
    else if (askUrgent) { wait = conf('askWait', ASK_WAIT); why = 'ask'; }
    else if (watchMe && fastN < conf('watchMax', WATCH_MAX)) { wait = Math.max(conf('watchWait', WATCH_WAIT), lastSend + conf('watchGap', WATCH_GAP) - Date.now()); why = 'watch'; }
    else if (acks.length || fixUrgent) wait = Math.max(conf('urgentWait', URGENT_WAIT), lastSend + conf('urgentGap', URGENT_GAP) - Date.now());
    else wait = Math.max(conf('debounce', DEBOUNCE), lastSend + (pendingIds().length ? conf('minGap', MIN_GAP) : conf('worldGap', WORLD_GAP)) - Date.now());
    timer = setTimeout(function () { flush(false); }, wait);
  }

  A.onSave = function (rec) {
    if (!rec || !rec.id || !load()) return;
    if (!recSent[rec.id]) firstRec = true;
    /* 필요한 것만 복사한다(서버가 다시 자르지만 보내는 양도 줄인다) */
    pending[rec.id] = {
      id: rec.id,
      seat: rec.seat,
      at: rec.at,
      up: Date.now(), /* 마지막으로 저장한 때: 선생님 화면이 그 학생이 가장 최근에 한 것이 면접인지 안다 */
      done: !!rec.done,
      turns: (rec.turns || []).map(function (t) {
        var o = { q: t.q, anchor: t.anchor || null, hits: t.hits || [], picked: t.picked || [], blank: t.blank || null, gap: !!t.gap, reading: t.reading || '' };
        if (t.teacher) { o.teacher = true; if (t.tid) o.tid = t.tid; }
        return o;
      }),
      note: rec.note || ''
    };
    plan(!!rec.done);
  };

  /* "만약에" 세상이 저장될 때(답을 넣을 때, 고쳐 쓸 때). 방에 들어온 뒤 첫 답은 5초 뒤에, 고쳐 쓴 것은 15초 뒤에, 나머지는 마지막 저장 뒤 60초·보낸 뒤 5분 */
  var W = (App.world = App.world || {});
  W.onSave = function (w) {
    if (!w || !w.id || !load()) return;
    var j = load();
    touched = [w].concat(touched.filter(function (x) { return x.id !== w.id; })).slice(0, 3);
    stamp(w);
    wdirty = true;
    saveN++;
    dirtyMark(touched.map(function (x) { return x.id; }));
    if (!j.fs && w.items && w.items.length) firstPending = true;
    /* 고쳐 쓴 답: 서버에 보낸 것과 앞 글이 다르면 선생님 물음에 답한 저장처럼 곧 보낸다(고치는 일은 드물다) */
    var sig = wasSig(w);
    if (sig && wasTable()[w.id] !== sig) fixUrgent = true;
    plan(false);
  };

  /* ───────── 선생님 물음 받기 ───────── */
  var SEEN = 'hani.v1.askSeen';
  function seenSet() {
    var j = load();
    try {
      var o = JSON.parse(root.localStorage.getItem(SEEN) || 'null');
      if (o && j && o.sid === j.sid && Array.isArray(o.ids)) return o.ids;
    } catch (e) {}
    return [];
  }
  var ALLQ = 'hani.v1.askAll';
  function sameAll(all) {
    try {
      var o = JSON.parse(root.localStorage.getItem(ALLQ) || 'null');
      var j = load();
      if (o && j && o.sid === j.sid && o.id !== all.id && o.q === all.q && Math.abs((all.t || 0) - (o.t || 0)) < 300000) return true;
    } catch (e) {}
    return false;
  }
  /* 방을 읽어 온 답에서: 선생님이 지금 보는 학생이 나인가, 모두에게 묻기 물음이 있는가 */
  var ALLAT = 'hani.v1.askAllAt';
  var askShown = ''; // 첫 화면에 붉은 글로 보이는 선생님 물음
  var allId = '';
  var allSeenAt = 0;
  function loadAllAt() {
    try {
      var o = JSON.parse(root.localStorage.getItem(ALLAT) || 'null');
      var j = load();
      if (o && j && o.sid === j.sid) { allId = o.id; allSeenAt = o.t; }
    } catch (e) {}
  }
  loadAllAt();
  /* 선생님이 걷기를 적으면(모두 뽑기 직전) 올릴 것이 있는 학생만 간격과 상관없이 곧 한 번 올린다. 번호마다 한 번 */
  var COLLECT = 'hani.v1.askCollect';
  var collectId = '';
  (function () {
    try {
      var o = JSON.parse(root.localStorage.getItem(COLLECT) || 'null');
      var j = load();
      if (o && j && o.sid === j.sid) collectId = o.id;
    } catch (e) {}
  })();
  function applyServer(o) {
    var j = load();
    if (!j || !o) return;
    if (o.collect && o.collect !== collectId) {
      collectId = o.collect;
      try { root.localStorage.setItem(COLLECT, JSON.stringify({ sid: j.sid, id: collectId })); } catch (e) {}
      if (hasWork()) { why = 'collect'; flush(false); }
    }
    var w = !!(o.watch && o.watch === j.sid);
    if (w !== watchMe) {
      watchMe = w;
      if (!w) fastN = 0;
      if (hasWork(true)) plan(false);
    }
    var all = o.all;
    if (all && all.id && all.q) {
      if (all.id !== allId) {
        allId = all.id;
        allSeenAt = Date.now();
        try { root.localStorage.setItem(ALLAT, JSON.stringify({ sid: j.sid, id: allId, t: allSeenAt })); } catch (e) {}
      }
      /* 화면(문서)이 있으면 선생님 물음은 맨 위 붉은 줄(아래 banner)로 뜬다. 첫 화면 아래 작은 줄에는 따로 두지 않는다 */
      var q = !bannerMode() && seenSet().indexOf(all.id) < 0 ? all.q : '';
      if (q !== askShown) { askShown = q; refresh(); }
    }
  }
  /* 방을 읽어 온 것(가장 최근 하나). 15초마다 읽는 이 한 번이 선생님 물음·걷기·보는 학생을 모두 실어 온다 */
  var lastRead = null;
  var tickFns = [];
  function gotRead(o) {
    lastRead = { t: Date.now(), o: o };
    applyServer(o);
    tickFns.slice().forEach(function (f) { try { f(); } catch (e) {} });
    if (bannerMode()) reconcileSoon();
  }
  var wtimer = null;
  function readNow() {
    var j = load();
    if (!j) return Promise.resolve(null);
    return fetch('/api/room?code=' + encodeURIComponent(j.code) + '&sid=' + encodeURIComponent(j.sid)).then(
      function (r) {
        if (r.status === 404) { store(null); refresh(); return null; }
        return r.json().then(function (o) { gotRead(o); return o; }, function () { return null; });
      },
      function () { return null; }
    );
  }
  /* 15초마다 방을 한 번 읽는다(읽기 2번: 방 기록과 내 물음 상자). 선생님 물음은 읽어 온 그 차례에 화면에 뜬다 */
  function watchTick() {
    if (!load() || (root.document && root.document.hidden)) return;
    readNow();
  }
  function watchStart() {
    clearInterval(wtimer);
    wtimer = setInterval(watchTick, conf('watchEvery', WATCH_EVERY));
    watchTick();
  }
  if (root.document && root.document.addEventListener) root.document.addEventListener('visibilitychange', function () { if (!root.document.hidden && load() && wtimer) watchTick(); });

  /* 아직 처리하지 않은 선생님 물음(내 앞으로 온 것 먼저, 모두에게 묻기는 뒤). 받은 물음은 다시 만들지 않는다: 모두에게 묻기는 글이 같고 5분 안이면 같은 것 */
  function pendingFrom(o, mark) {
    var j = load();
    if (!j || !o) return [];
    var seen = seenSet();
    var list = (o.asks || []).filter(function (x) { return x && x.id && x.q && seen.indexOf(x.id) < 0; }).map(function (x) { return { id: x.id, q: x.q }; });
    var all = o.all;
    if (all && all.id && all.q && seen.indexOf(all.id) < 0 && !sameAll(all)) {
      list.push({ id: all.id, q: all.q });
      if (mark) { try { root.localStorage.setItem(ALLQ, JSON.stringify({ sid: j.sid, id: all.id, q: all.q, t: all.t || 0 })); } catch (e) {} }
    }
    return list;
  }

  /* ───────── 선생님 물음 줄(banner) ─────────
     읽어 온 그 차례에 화면 맨 위("만약에 + 한 줄" 아래)에 붉은 줄의 물음과 답 칸을 얹는다. 쓰던 글·초점·열려 있던 물음은 건드리지 않고 답 칸에 초점도 주지 않는다.
     답하면 가장 가까운 세상(주소의 세상, 없으면 가장 최근 세상)의 벽에 선생님 물음의 답으로 붙고 이 줄은 사라진다. 세상이 아직 없으면 물음만 보인다.
     면접 화면(#/ask/)은 자기 칸(app.js)이 있어서 여기서는 그리지 않는다. 본 물음 번호는 다음 올리기에 실린다 */
  var bn = null;
  var bnId = '';
  var bph = null;
  var bnTimer = null;
  var bnWatch = false;
  function bannerMode() {
    return !!(root.document && root.document.getElementById && root.document.getElementById('app') && typeof h === 'function');
  }
  function inInterview() {
    return /^#\/ask\//.test((root.location && root.location.hash) || '');
  }
  function worldApi() {
    var T = root.App && root.App.world;
    return T && T.store && T.engine ? T : null;
  }
  function targetWorld() {
    var T = worldApi();
    if (!T) return null;
    var m = /#\/w\/([^/?]+)/.exec((root.location && root.location.hash) || '');
    var w = m ? T.store.get(m[1]) : null;
    return w || T.store.all()[0] || null;
  }
  function anchorOf() {
    var app = root.document.getElementById('app');
    if (!app) return null;
    var t = app.querySelector('.ww-named') || app.querySelector('h1.ww-title');
    if (t && t.parentNode) return { parent: t.parentNode, before: t.nextSibling };
    var shell = app.firstElementChild;
    if (!shell) return { parent: app, before: null };
    var first = shell.firstElementChild;
    if (first && /(^|\s)(ak-top|ww-top)(\s|$)/.test(first.className || '')) return { parent: shell, before: first.nextSibling };
    return { parent: shell, before: shell.firstChild };
  }
  function removeBanner() {
    if (bn && bn.parentNode) bn.parentNode.removeChild(bn);
    if (bph && bph.parentNode) bph.parentNode.removeChild(bph);
    bn = null;
    bph = null;
    bnId = '';
  }
  function buildBanner(t0) {
    var T = worldApi();
    var play = (T && T.copy && T.copy.play) || {};
    var box = h('div', { class: 'ak-tq ak-tbn', id: 'ak-tbn', role: 'region', 'aria-label': t0.q, dataset: { tid: t0.id } });
    box.appendChild(h('span', { class: 'ak-tlab' }, C().teacher));
    box.appendChild(h('p', { class: 'ak-tq-q' }, t0.q));
    if (targetWorld()) {
      var ta = h('textarea', { rows: 2, placeholder: play.ph || '', 'aria-label': t0.q });
      var note = h('p', { class: 'ak-tbn-no', hidden: 'hidden' });
      var finish = function (item) {
        var w = targetWorld();
        if (!w) return;
        T.store.put(w, item);
        /* 세상 화면은 다시 그리지 않고 벽에만 붙인다(쓰던 글이 지워지지 않게). 듣는 쪽은 world/app.js */
        try { root.dispatchEvent(new CustomEvent('hani:put', { detail: { world: w.id } })); } catch (e) {}
        A.room.handled(t0.id);
        removeBanner();
        reconcile();
      };
      var put = h('button', { class: 'ak-btn solid', type: 'button', onclick: function () {
        var v = ta.value.trim();
        if (!v) { ta.focus(); return; }
        if (T.words && T.words.blocked && T.words.blocked(v)) {
          note.textContent = (T.copy && T.copy.home && T.copy.home.no) || '';
          note.hidden = false;
          return;
        }
        var c = { id: 't-' + t0.id, tier: 0, q: t0.q, kind: 'plain', teacher: true, tid: t0.id };
        finish(T.engine.make(c, { a: v }, undefined, 'teacher'));
      } }, play.put || '');
      var skip = h('button', { class: 'ak-btn line', type: 'button', onclick: function () {
        var c = { id: 't-' + t0.id, tier: 0, q: t0.q, kind: 'plain', teacher: true, tid: t0.id };
        finish(T.engine.hole(c, 'teacher'));
      } }, play.skip || '');
      box.appendChild(h('div', { class: 'ak-gapbox' }, ta, note, h('div', { class: 'row' }, skip, put)));
    }
    return box;
  }
  /* 맨 위 자리에 붙어 있는지 보고, 아니면 붙인다. 열린 창(.ww-sheet)이 덮거나 위로 스크롤돼 안 보이면 화면 맨 위에 붙어 뜬다 */
  function place() {
    if (!bn) return;
    var doc = root.document;
    if (!bn.isConnected || !bph || !bph.isConnected) {
      var at = anchorOf();
      if (!at) return;
      if (!bph) bph = doc.createElement('span');
      bph.className = 'ak-tbn-ph';
      at.parent.insertBefore(bph, at.before);
      at.parent.insertBefore(bn, bph.nextSibling);
    }
    var over = !!doc.querySelector('.ww-sheet') || bph.getBoundingClientRect().bottom < 0;
    if (bn.classList.contains('over') !== over) bn.classList.toggle('over', over);
  }
  function reconcile() {
    if (!bannerMode()) return;
    var doc = root.document;
    var j = load();
    var list = j && !inInterview() && lastRead ? pendingFrom(lastRead.o, false) : [];
    if (!list.length) return removeBanner();
    var t0 = list[0];
    if (!bn || bnId !== t0.id) {
      var typing = bn && bn.querySelector('textarea') && bn.querySelector('textarea').value;
      if (bn && typing && bnId && pendingFrom(lastRead.o, false).some(function (x) { return x.id === bnId; })) return place(); /* 쓰던 칸은 그대로 */
      removeBanner();
      bn = buildBanner(t0);
      bnId = t0.id;
      pendingFrom(lastRead.o, true);
      markSaw(t0.id);
    }
    place();
    if (!bnWatch) {
      bnWatch = true;
      var again = function () { clearTimeout(bnTimer); bnTimer = setTimeout(function () { if (bn) place(); }, 60); };
      if (root.MutationObserver) {
        var app = doc.getElementById('app');
        if (app) new root.MutationObserver(again).observe(app, { childList: true });
        new root.MutationObserver(again).observe(doc.body, { childList: true });
      }
      root.addEventListener('scroll', again, { passive: true });
      root.addEventListener('hashchange', function () { setTimeout(reconcile, 80); });
    }
  }
  var rcTimer = null;
  function reconcileSoon() {
    clearTimeout(rcTimer);
    rcTimer = setTimeout(reconcile, 120);
  }

  A.room = {
    active: function () { return !!load(); },
    every: function () { return conf('inboxEvery', 30000); },
    /* 면접 화면 같은 자기 칸이 있는 곳이 읽어 온 때마다 부르는 함수(되돌리는 것은 그만두는 함수) */
    onTick: function (fn) {
      tickFns.push(fn);
      return function () { tickFns = tickFns.filter(function (f) { return f !== fn; }); };
    },
    /* 화면에서 본 선생님 물음의 번호(다음 올리기에 실린다) */
    saw: markSaw,
    /* 내 앞으로 온 물음 가운데 아직 처리하지 않은 것을 cb([{id,q}]) 로. 읽기만 한다.
       화면(문서)이 있을 때 세상 쪽이 부르면 빈 목록이다: 선생님 물음은 맨 위 붉은 줄이 맡는다. 자기 칸이 있는 면접 화면은 { own: true } 로 부른다 */
    inbox: function (cb, opt) {
      var j = load();
      if (!j) return cb([]);
      var own = !!(opt && opt.own);
      if (bannerMode() && !own) return cb([]);
      if (bannerMode() && lastRead && Date.now() - lastRead.t < 8000) {
        var o0 = lastRead.o;
        return setTimeout(function () { cb(pendingFrom(o0, true)); }, 0);
      }
      fetch('/api/room?code=' + encodeURIComponent(j.code) + '&sid=' + encodeURIComponent(j.sid)).then(
        function (r) {
          if (r.status === 404) { store(null); refresh(); return cb([]); }
          return r.json().then(
            function (o) {
              gotRead(o);
              cb(pendingFrom(o, true));
            },
            function () { cb([]); }
          );
        },
        function () { cb([]); }
      );
    },
    /* 답했거나 건너뛴 물음: 다시 받지 않고, 다음 묶음에 실어 서버에서 치운다 */
    handled: function (id) {
      var j = load();
      if (!j || !id) return;
      var ids = seenSet().concat(id).slice(-40);
      try { root.localStorage.setItem(SEEN, JSON.stringify({ sid: j.sid, ids: ids })); } catch (e) {}
      markSaw(id); /* 답했거나 건너뛴 것은 본 것이다 */
      /* 모두에게 묻기 물음('a' 로 시작)은 학생 앞의 편지함에 없으니 서버에 치우라고 보내지 않는다(쓰기를 아낀다) */
      if (id.charAt(0) !== 'a' && acks.indexOf(id) < 0) {
        acks.push(id);
        if (hasWork(true)) plan(false); /* 받아 본 번호가 생겼으니 올리는 때를 다시 잡는다(선생님 물음에 답한 저장은 15초 규칙) */
      }
      /* 모두에게 묻기에 답한 것은 3분 안이면 간격을 무시하고 한 번 곧 올린다 */
      if (id.charAt(0) === 'a' && id === allId && Date.now() - allSeenAt < ASK_WINDOW) {
        askUrgent = true;
        if (hasWork(true)) plan(false);
      }
      if (askShown && id === allId) { askShown = ''; refresh(); }
    }
  };

  if (root.addEventListener) {
    root.addEventListener('pagehide', function () { if (hasWork()) flush(true); });
    if (root.document) root.document.addEventListener('visibilitychange', function () { if (root.document.hidden && hasWork()) flush(true); });
  }

  /* ───────── 첫 화면의 작은 줄 ───────── */
  var slotEl = null;
  var open = false;
  var msg = '';
  var up = null;
  var draft = { code: '', name: '' }; // 틀렸을 때 쓴 것을 지우지 않는다

  function style() {
    if (root.document.getElementById('ak-room-style')) return;
    var s = root.document.createElement('style');
    s.id = 'ak-room-style';
    s.textContent =
      '.ak-roomslot{display:inline-flex;flex-wrap:wrap;align-items:center;gap:6px 10px}' +
      '.ak-roomslot.open{flex:1 1 100%;margin-top:8px}' +
      '.ak-roomslot form{display:flex;flex-wrap:wrap;gap:8px;align-items:center}' +
      '.ak-roomslot input{font:inherit;font-size:15px;min-height:38px;padding:0 10px;border:1px solid var(--ak-ink,#221e1b);background:var(--ak-leaf,#fbf8f0);color:inherit;border-radius:2px}' +
      '.ak-roomslot input.c{width:7em}.ak-roomslot input.n{width:9em}' +
      '.ak-roomslot .nt,.ak-roomslot .ms{flex:1 1 100%;margin:0;font-size:13px;color:var(--ak-ink3,#8a8076)}' +
      '.ak-roomslot .ms{color:var(--ak-red,#9a2f22)}' +
      '.ak-roomslot .ak-roomask{flex:1 1 100%;margin:0;font-size:15px;line-height:1.5;color:var(--ak-red,#9a2f22);overflow-wrap:anywhere}';
    root.document.head.appendChild(s);
  }

  function refresh() {
    if (!slotEl) return;
    slotEl.textContent = '';
    var c = C();
    var j = load();
    slotEl.className = 'ak-roomslot' + ((open && !j) || (j && askShown) ? ' open' : '');
    if (j) {
      slotEl.appendChild(h('span', { class: 'ak-link', style: { textDecoration: 'none' } }, c.inRoom.replace('{code}', j.code).replace('{name}', j.name)));
      slotEl.appendChild(h('button', { type: 'button', class: 'ak-btn tiny', onclick: leave }, c.leave));
      if (askShown) slotEl.appendChild(h('p', { class: 'ak-roomask', id: 'ak-roomask' }, askShown));
      return;
    }
    if (!open) {
      slotEl.appendChild(h('button', { type: 'button', class: 'ak-link', onclick: function () { open = true; msg = ''; refresh(); var i = slotEl.querySelector('input'); if (i) i.focus(); } }, c.open));
      return;
    }
    var code = h('input', { class: 'c', type: 'text', inputmode: 'numeric', maxlength: '5', autocomplete: 'off', placeholder: c.code, 'aria-label': c.code, value: draft.code });
    /* 눌러서 들어가면 든 글이 모두 선택된다(이미 들어가 있는 칸을 다시 누르면 커서만 놓는다) */
    var codeWas = false;
    code.addEventListener('mousedown', function () { codeWas = root.document.activeElement === code; });
    code.addEventListener('click', function () { if (!codeWas) code.select(); });
    /* 빠르게 치는 학생의 첫 자리가 지워지지 않게: 초점이 간 뒤 글이 이미 바뀌었으면 전체 선택을 걸지 않는다 */
    code.addEventListener('focus', function () {
      var v0 = code.value;
      setTimeout(function () { if (root.document.activeElement === code && !codeWas && code.value === v0) code.select(); }, 0);
    });
    code.addEventListener('input', function () { draft.code = code.value; });
    var name = h('input', { class: 'n', type: 'text', maxlength: '12', autocomplete: 'off', placeholder: c.name, 'aria-label': c.name, value: draft.name });
    var form = h('form', { onsubmit: function (e) { e.preventDefault(); join(code.value.replace(/\D/g, ''), name.value.trim()); } },
      code, name, h('button', { type: 'submit', class: 'ak-btn line' }, c.enter));
    slotEl.appendChild(form);
    if (msg) slotEl.appendChild(h('p', { class: 'ms' }, msg));
    slotEl.appendChild(h('p', { class: 'nt' }, c.notice));
  }

  /* 들어오자마자 이름만 한 번 보낸다(세상이 없어도). 선생님 화면에 그 학생의 칸이 바로 생긴다. 실패하면 3초 뒤 한 번 더 */
  function hello(j, n) {
    post({ op: 'put', code: j.code, sid: j.sid, name: j.name, worlds: [] }).then(
      function (r) { if (!r.ok && r.status >= 500 && n < 2) setTimeout(function () { var c = load(); if (c && c.sid === j.sid) hello(j, n + 1); }, 3000); },
      function () { if (n < 2) setTimeout(function () { var c = load(); if (c && c.sid === j.sid) hello(j, n + 1); }, 3000); }
    );
  }
  function join(code, name) {
    var c = C();
    draft = { code: code, name: name };
    if (code.length !== 5 || !name) { msg = c.wrong; return refresh(); }
    post({ op: 'join', code: code }).then(
      function (r) {
        if (r.ok) {
          var nj = { code: code, name: name.slice(0, 12), sid: newSid(), at: Date.now() };
          store(nj);
          open = false;
          msg = '';
          askShown = '';
          allId = '';
          hello(nj, 0);
          watchStart();
        } else msg = r.error === 'no_room' ? c.wrong : c.fail;
        refresh();
      },
      function () { msg = c.fail; refresh(); }
    );
  }
  function leave() {
    store(null);
    pending = {};
    touched = [];
    acks = [];
    wdirty = false;
    firstPending = false;
    fixUrgent = false;
    watchMe = false;
    askUrgent = false;
    fastN = 0;
    askShown = '';
    lastRead = null;
    removeBanner();
    clearTimeout(timer);
    try { root.localStorage.removeItem(DIRTY); } catch (e) {}
    open = false;
    refresh();
  }

  /* 면접 화면이나 새로 고친 화면에서도 선생님 물음·걷기를 받도록, 들어와 있으면 첫 화면을 거치지 않아도 읽기를 시작한다 */
  if (root.document && load() && apiBase() !== null && typeof fetch === 'function') watchStart();
  /* 새로 고친 뒤: 못 올린 세상이 적혀 있으면 다시 올릴 것으로 잡는다(세상 저장소가 뜬 다음에) */
  if (load() && typeof setTimeout === 'function') {
    setTimeout(function () {
      var ids = dirtyRead();
      var st = App.world && App.world.store;
      if (!ids.length || !st || typeof st.get !== 'function' || !load()) return;
      var ws = ids.map(function (id) { return st.get(id); }).filter(function (w) { return w && w.id; });
      if (!ws.length) return dirtyMark(null);
      touched = ws.concat(touched.filter(function (x) { return ids.indexOf(x.id) < 0; })).slice(0, 3);
      wdirty = true;
      plan(false);
    }, 0);
  }

  /* 서버가 있는 곳에서만 나타난다 */
  A.roomSlot = function () {
    if (!root.document || apiBase() === null || typeof fetch !== 'function') return null;
    style();
    if (!load() && !open) {
      var m = /[?&]room=(\d{1,5})(?:&|#|$)/.exec((root.location && root.location.search) || '');
      if (m) { draft.code = m[1]; open = true; }
    }
    if (load() && !wtimer) watchStart();
    slotEl = h('span', { class: 'ak-roomslot', style: { display: 'none' } });
    refresh();
    var show = function () {
      if (!up) return;
      slotEl.style.display = '';
      if (open && !load() && draft.code) { var i = slotEl.querySelector('input.n'); if (i) i.focus(); }
    };
    if (up !== null) show();
    else {
      fetch('/api/health').then(function (r) { return r.ok ? r.json() : null; }).then(
        function (j) { up = !!(j && j.ok); show(); },
        function () { up = false; }
      );
    }
    return slotEl;
  };
})(typeof window !== 'undefined' ? window : globalThis);
