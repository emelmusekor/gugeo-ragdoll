/* 국어하니 · 교실(선생님 화면). 방을 열고, 반 학생들의 물음이 모이는 것을 본다.
   방 정보는 localStorage `hani.v1.askRoom` = { code, key, at }. 학생 글은 모두 textContent 로만 놓는다. */
(function () {
  var App = window.App;
  var A = App.ask;
  var h = App.h;
  var C = A.copyRoom.desk;
  var CP = A.copy;
  var KEY = 'hani.v1.askRoom';
  var TTL = 12 * 3600 * 1000;
  var POLL = (A.roomConf && A.roomConf.deskPoll) || 15000; // 가져오는 주기. 서버가 10초 캐시한다.
  var WORLD = App.world || {};
  var root = document.getElementById('app');

  var st = { all: null, alls: [], pick: null, allOff: '', wwant: '', wmode: 'wall', allOpen: false, allText: '', sentAll: false, sentOne: false, fresh: {}, last: {}, polled: false, collecting: false, room: null, recs: [], worlds: [], tab: 'worlds', wbig: null, pokeText: '', view: 'seat', sid: null, big: null, gone: false, err: '', closing: false, sig: '' };
  var timer = null;
  var closeTimer = null;

  /* ───────── 작품 찾기 ───────── */
  var P = {};
  var SEAT = {};
  (A.works || []).forEach(function (w) {
    w.passages.forEach(function (p) { P[p.id] = p; });
    w.seats.forEach(function (s) { SEAT[s.id] = { name: s.name, sub: s.sub, work: w.t }; });
  });

  function loadRoom() {
    try {
      var o = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (o && o.code && o.key && Date.now() - o.at < TTL) return o;
      localStorage.removeItem(KEY);
    } catch (e) {}
    return null;
  }
  function saveRoom(o) {
    try {
      if (o) localStorage.setItem(KEY, JSON.stringify(o));
      else localStorage.removeItem(KEY);
    } catch (e) {}
  }

  function api(method, body, query) {
    var opt = { method: method, headers: {} };
    if (body) {
      opt.headers['Content-Type'] = 'application/json';
      opt.body = JSON.stringify(body);
    }
    if (method === 'GET' && st.room) opt.headers['X-Room-Key'] = st.room.key;
    return fetch('/api/room' + (query || ''), opt).then(function (r) {
      return r.json().catch(function () { return { ok: false }; }).then(function (j) { j.status = r.status; return j; });
    });
  }

  /* ───────── 가져오기 ───────── */
  function poll(fresh) {
    if (!st.room || st.gone) return Promise.resolve();
    return api('GET', null, '?code=' + encodeURIComponent(st.room.code) + (fresh === true ? '&fresh=1' : '')).then(
      function (j) {
        if (j.status === 404 || j.status === 403) return gone();
        if (!j.ok) return;
        var sig = JSON.stringify([j.recs, j.worlds || [], j.all || null]);
        /* 지난번 가져온 뒤 새 답이 온(또는 고쳐 쓴) 칸은 다음 가져올 때까지 테두리가 짙다 */
        var fresh = {};
        var last = {};
        (j.worlds || []).forEach(function (r) {
          var w = r.worlds && r.worlds[0];
          var s = w && w.items && w.items.length ? JSON.stringify(w.items) : '';
          last[r.sid] = s;
          if (st.polled && s && st.last[r.sid] !== s) fresh[r.sid] = 1;
        });
        var fk = Object.keys(fresh).sort().join();
        var same = sig === st.sig && fk === Object.keys(st.fresh).sort().join();
        st.fresh = fresh;
        st.last = last;
        st.polled = true;
        if (same) return;
        st.sig = sig;
        st.recs = j.recs;
        var ws = j.worlds || [];
        /* 크게 보는 학생은 더 자주 읽은 것(pollOne)이 이미 새것일 수 있다: 캐시된 옛 읽기로 되돌리지 않는다 */
        if (st.wbig && st.oneAt && st.oneAt[st.wbig] && Date.now() - st.oneAt[st.wbig] < 30000) {
          var cur = null;
          st.worlds.forEach(function (r) { if (r.sid === st.wbig) cur = r; });
          if (cur) ws = ws.map(function (r) { return r.sid === st.wbig ? cur : r; });
        }
        var prevBig = st.wbig ? worldOf(st.worlds, st.wbig) : null;
        st.worlds = ws;
        st.all = j.all || null;
        noteAll(st.all);
        if (st.wbig) noteNew(prevBig, worldOf(ws, st.wbig));
        draw();
      },
      function () {}
    );
  }
  /* 읽는 주기: 방을 연 지 5분 안이고 사람이 다섯이 안 될 때(수업 첫머리, 들어오는 학생 칸이 곧 생겨야 할 때)만 5초, 그 뒤는 15초.
     서버는 새 학생이 들어오면 읽기 캐시를 비우므로 5초마다 읽어도 list 는 읽을 때마다 한 번이다(첫머리 몇 분만 늘어난다) */
  function pollEvery() {
    var early = (A.roomConf && A.roomConf.deskEarly) || 5000;
    /* 방을 연 지 5분 안(수업 첫머리)에만: 작은 방을 열어 둔 채 오래 두어도 list 가 늘지 않게 */
    var head = st.room && Date.now() - (st.room.at || 0) < 300000;
    return head && headCount() < 5 ? Math.min(early, POLL) : POLL;
  }
  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(function () {
      var next = function () { if (st.room && !st.gone) schedule(); };
      if (document.hidden) return next();
      poll().then(next, next);
    }, pollEvery());
  }
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && st.room) poll();
  });

  /* 크게 보는 학생: 방에 "지금 보는 학생"을 적고(쓰기 한 번), 그 학생의 세상만 몇 초마다 가볍게 읽는다(읽기 1번, 캐시 없음) */
  var wtimer = null;
  var wsent = '';
  var oneTimer = null;
  var ONE = (A.roomConf && A.roomConf.deskOne) || 4000;
  function sendWatch() {
    var want = st.wwant;
    if (!st.room || want === wsent) return;
    var body = { op: 'watch', code: st.room.code, key: st.room.key, sid: want || null };
    api('POST', body).then(function (j) { if (j.ok) wsent = want; }, function () {});
  }
  function setWatch(sid) {
    st.wwant = sid;
    clearTimeout(wtimer);
    if (sid === wsent) return;
    wtimer = setTimeout(sendWatch, sid ? 1200 : 15000); /* 닫은 뒤 15초 안에 다른 학생을 열면 지우는 쓰기 없이 바로 바꾼다 */
  }
  /* 크게 보는 동안 새로 올라온(고쳐 쓴) 답: 그 답이 보이는 데로 내려가고 잠깐 테두리가 짙어진다 */
  function worldOf(list, sid) {
    var out = null;
    (list || []).forEach(function (r) { if (r.sid === sid) out = r; });
    return out;
  }
  function itemSigs(r) {
    var m = {};
    var w = r && r.worlds && r.worlds[0];
    ((w && w.items) || []).forEach(function (it) { if (it.id) m[it.id] = [it.a, it.a2, it.was, it.hole ? 1 : 0].join('|'); });
    return m;
  }
  function noteNew(before, after) {
    if (!after) return;
    var a = itemSigs(before);
    var b = itemSigs(after);
    var ids = Object.keys(b).filter(function (id) { return a[id] !== b[id] && !/^\|\|\|1$/.test(b[id]); });
    if (before && ids.length) {
      var texts = {};
      (after.worlds[0].items || []).forEach(function (it) { if (ids.indexOf(it.id) >= 0) texts[it.id] = String(it.a || '').slice(0, 8); });
      st.newIds = { sid: after.sid, ids: ids, texts: texts };
    }
  }
  function pollOne() {
    var sid = st.wbig;
    if (!st.room || !sid || st.gone) return Promise.resolve();
    return api('GET', null, '?code=' + encodeURIComponent(st.room.code) + '&sid=' + encodeURIComponent(sid) + '&one=1').then(function (j) {
      if (!j.ok || !j.one || st.wbig !== sid) return;
      var at = -1;
      st.worlds.forEach(function (r, i) { if (r.sid === sid) at = i; });
      if (at < 0) return;
      if (JSON.stringify(st.worlds[at]) === JSON.stringify(j.one)) return;
      noteNew(st.worlds[at], j.one);
      st.worlds[at] = j.one;
      (st.oneAt = st.oneAt || {})[sid] = Date.now();
      st.sig = '';
      draw();
    }, function () {});
  }
  function keepOne(on) {
    if (on && !oneTimer) oneTimer = setInterval(function () { if (!document.hidden) pollOne(); }, ONE);
    if (!on && oneTimer) { clearInterval(oneTimer); oneTimer = null; }
  }
  window.addEventListener('pagehide', function () {
    if (st.room && wsent) {
      try { fetch('/api/room', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op: 'watch', code: st.room.code, key: st.room.key, sid: null }) }); } catch (e) {}
    }
  });

  function gone() {
    saveRoom(null);
    st.room = null;
    st.gone = true;
    clearTimeout(timer);
    keepOne(false);
    wsent = '';
    draw();
  }

  function openRoom() {
    st.err = '';
    api('POST', { op: 'open' }).then(
      function (j) {
        if (!j.ok) { st.err = C.fail; return draw(); }
        st.room = { code: j.code, key: j.key, at: Date.now() };
        st.gone = false;
        saveRoom(st.room);
        st.recs = [];
        st.worlds = [];
        st.sig = '';
        st.fresh = {};
        st.last = {};
        st.polled = false;
        st.all = null;
        st.alls = [];
        st.pick = null;
        st.allOff = '';
        wsent = '';
        draw();
        schedule();
      },
      function () { st.err = C.fail; draw(); }
    );
  }

  function closeRoom() {
    if (!st.closing) {
      st.closing = true;
      clearTimeout(closeTimer);
      closeTimer = setTimeout(function () { st.closing = false; draw(); }, 4000);
      return draw();
    }
    var r = st.room;
    api('POST', { op: 'close', code: r.code, key: r.key }).then(function () {
      st.closing = false;
      st.big = null;
      gone();
    }, function () { st.closing = false; draw(); });
  }

  /* ───────── 낱개 ───────── */
  function seatName(id) {
    return SEAT[id] ? SEAT[id].name : '';
  }
  function when(at) {
    if (!at) return '';
    var d = new Date(at);
    var m = d.getMinutes();
    return d.getMonth() + 1 + '월 ' + d.getDate() + '일 ' + d.getHours() + ':' + (m < 10 ? '0' : '') + m;
  }
  function flat() {
    var out = [];
    st.recs.forEach(function (r) {
      (r.rec.turns || []).forEach(function (t, i) {
        if (t.q && !t.teacher) out.push({ sid: r.sid, name: r.name, seat: r.rec.seat, rec: r.rec, t: t, i: i });
      });
    });
    return out;
  }
  function people() {
    var m = {};
    var list = [];
    st.recs.forEach(function (r) {
      if (!m[r.sid]) { m[r.sid] = { sid: r.sid, name: r.name, recs: [], n: 0 }; list.push(m[r.sid]); }
      m[r.sid].recs.push(r.rec);
      m[r.sid].n += (r.rec.turns || []).length;
    });
    list.sort(function (a, b) { return a.name < b.name ? -1 : a.name > b.name ? 1 : 0; });
    return list;
  }
  function headCount() {
    var m = {};
    st.recs.forEach(function (r) { m[r.sid] = 1; });
    st.worlds.forEach(function (r) { m[r.sid] = 1; });
    return Object.keys(m).length;
  }

  /* ───────── 세상 ───────── */
  var WALL_W = 800; // 벽을 이 너비로 그린 뒤 줄이거나 키운다(학생 화면의 넓은 칸 배치 그대로)
  function wlist() {
    return st.worlds
      .filter(function (r) { return r.worlds && r.worlds[0] && r.worlds[0].items; })
      .sort(function (a, b) { return a.name < b.name ? -1 : a.name > b.name ? 1 : 0; });
  }
  /* 같은 그리는 함수(App.world.render)로 벽을 놓는다. 자리 잡은 뒤 줄 수를 맞춘다 */
  function wallOf(w) {
    var R = WORLD.render;
    var wall = R.wall(w, {});
    var fit = function () { R.fit(wall); };
    requestAnimationFrame(fit);
    setTimeout(fit, 250);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
    if (window.ResizeObserver) new ResizeObserver(fit).observe(wall);
    return wall;
  }
  function worldTitle(w, cls) {
    return h('h2', { class: cls }, h('span', { class: 'tl' }, WORLD.copy.home.lead), ' ', h('span', { class: 'tt' }, w.if));
  }
  /* 칸마다 글로: 이름, 만약에 한 줄, 가장 최근 답(물건 딱지와 함께). 작은 벽은 놓지 않는다(뒷자리에서 안 읽힘) */
  /* 가장 나중에 쓴(고친) 답: 때(at)가 있으면 때로, 없으면 놓인 차례로 */
  function latestOf(w) {
    var best = null;
    var bt = -1;
    var bi = -1;
    w.items.forEach(function (it, i) {
      if (it.hole || !it.a) return;
      var t = it.at || 0;
      if (!best || t > bt || (t === bt && i >= bi)) { best = it; bt = t; bi = i; }
    });
    return best;
  }
  /* 모두에게 물은 물음들(오래된 것부터, 여섯까지). 방 기록에는 가장 새 것만 있어서 이 화면이 본 것을 이 방 번호로 기억해 둔다.
     가장 새 것이 펼쳐져 있고, 앞의 것은 물음 글 한 줄로 접혀 있다가 누르면 그 물음의 답 모음이 된다(한 번에 하나만 펼친다) */
  var ALLS = 'hani.v1.askAlls';
  function loadAlls() {
    try {
      var o = JSON.parse(localStorage.getItem(ALLS) || 'null');
      if (o && st.room && o.code === st.room.code && Array.isArray(o.list)) st.alls = o.list.filter(function (x) { return x && x.id && x.q; }).slice(-6);
    } catch (e) {}
  }
  function noteAll(a) {
    if (!a || !a.id || !a.q) return;
    if (st.alls.some(function (x) { return x.id === a.id; })) return;
    st.alls.push({ id: a.id, q: a.q });
    st.alls = st.alls.slice(-6);
    try { if (st.room) localStorage.setItem(ALLS, JSON.stringify({ code: st.room.code, list: st.alls })); } catch (e) {}
  }
  /* 지금 펼쳐진 물음: 고른 것, 없으면 가장 새 것 */
  function askNow() {
    var pick = st.pick ? st.alls.filter(function (x) { return x.id === st.pick; })[0] : null;
    return pick || st.all || null;
  }
  /* 모두에게 물은 물음에 그 학생이 한 답(선생님 물음 카드의 번호는 't-' + 물음 번호) */
  function askOf(w) {
    var a = askNow();
    if (!a) return null;
    var hit = null;
    w.items.forEach(function (it) {
      if (it.by === 'teacher' && (it.card === 't-' + a.id || (!it.card && it.q === a.q))) hit = it;
    });
    return hit;
  }
  function askOn() {
    var a = askNow();
    return !!(a && st.allOff !== a.id);
  }
  function answerOf(it) {
    var bd = WORLD.engine.bodyOf(it);
    return bd.a2 ? bd.a + ' — ' + bd.a2 : bd.a;
  }
  function kindLabel(it) {
    var k = WORLD.kinds && WORLD.kinds[it.kind];
    return k && k.label ? k.label : '';
  }
  function tiles() {
    return st.worlds
      .filter(function (r) { return r.name; })
      .sort(function (a, b) { return a.name < b.name ? -1 : a.name > b.name ? 1 : 0; });
  }
  /* 모두에게 물은 물음에 면접 화면에서 답한 것(선생님 물음 turn 의 tid 가 그 물음 번호) */
  function askRecOf(sid) {
    var a = askNow();
    if (!a) return null;
    var hit = null;
    st.recs.forEach(function (r) {
      if (r.sid !== sid || !r.rec) return;
      (r.rec.turns || []).forEach(function (t) {
        if (t.teacher && t.reading && (t.tid === a.id || (!t.tid && t.q === a.q))) hit = t;
      });
    });
    return hit;
  }
  /* 그 학생이 가장 최근에 한 것이 작품 속 사람에게 묻기인가: 가장 나중에 올라온 면접 기록의 때(up, 없으면 at)가 세상의 가장 나중 답의 때보다 나중이면 그렇다.
     그러면 { rec, t(마지막으로 물은 물음의 번호) } 를 돌려준다 */
  function interviewOf(sid, w) {
    var best = null;
    st.recs.forEach(function (r) {
      if (r.sid !== sid || !r.rec) return;
      var ts = (r.rec.turns || []).filter(function (t) { return t && t.q && !t.teacher; });
      if (!ts.length) return;
      /* 세상도 있는 학생은 마지막으로 저장한 때(up)가 있는 기록만 견준다(옛 기록은 시작한 때뿐이라 견줄 수 없다) */
      var at = r.rec.up || (w && w.items ? 0 : r.rec.at) || 0;
      if (!best || at > best.at) best = { at: at, rec: r.rec, t: ts[ts.length - 1] };
    });
    if (!best || !best.at) return null;
    var wt = 0;
    if (w && w.items) {
      w.items.forEach(function (it) { if ((it.at || 0) > wt) wt = it.at; });
      if (!wt) wt = w.at || 0;
    }
    return best.at > wt ? best : null;
  }
  function openInterview(sid) {
    st.tab = 'asks';
    st.view = 'one';
    st.sid = sid;
    st.big = null;
    draw();
  }
  function worldTile(r) {
    var w0 = r.worlds && r.worlds[0];
    var w = w0 && w0.items ? w0 : null;
    var asking = askOn();
    var rt = asking ? askRecOf(r.sid) : null;
    var an = asking && w ? askOf(w) : null;
    var it = w ? (asking ? (an && !an.hole && an.a ? an : null) : latestOf(w)) : null;
    var answered = asking && !!(it || rt);
    var iv = answered ? null : interviewOf(r.sid, w);
    /* 작품 속 사람에게 묻는 중인 학생: 누구에게(사람 · 작품)와 마지막으로 물은 물음(읽기를 적었으면 읽기). 누르면 지금의 면접 보기로 */
    if (iv) {
      return h('li', null, h('button', { type: 'button', class: 'rm-wt rm-iv' + (asking ? ' rm-wait' : '') + (st.fresh[r.sid] ? ' fresh' : ''), dataset: { sid: r.sid }, onclick: function () { openInterview(r.sid); } },
        h('span', { class: 'rm-wn' }, (w && w.name ? w.name + ' · ' : '') + r.name),
        h('span', { class: 'rm-wi' }, seatHead(iv.rec.seat)),
        h('span', { class: 'rm-wa' }, h('span', { class: 'rm-at' }, iv.t.reading || iv.t.q))));
    }
    if (!w) {
      if (rt) return h('li', null, h('div', { class: 'rm-wt rm-here' }, h('span', { class: 'rm-wn' }, r.name), h('span', { class: 'rm-wa' }, h('span', { class: 'rm-at' }, rt.reading))));
      return h('li', null, h('div', { class: 'rm-wt rm-here' + (asking ? ' rm-wait' : '') }, h('span', { class: 'rm-wn' }, r.name), h('span', { class: 'rm-hi' }, C.here)));
    }
    var lab = it ? kindLabel(it) : '';
    if (asking && it) lab = '';
    var txt = it ? answerOf(it) : rt ? rt.reading : '';
    var skipped = asking && !it && !rt && !!(an && an.hole);
    var waiting = asking && !it && !rt && !skipped;
    return h('li', null, h('button', { type: 'button', class: 'rm-wt' + (st.fresh[r.sid] ? ' fresh' : '') + (waiting ? ' rm-wait' : ''), dataset: { sid: r.sid }, onclick: function () { st.wbig = r.sid; st.pokeText = ''; draw(); } },
      h('span', { class: 'rm-wn' }, (w.name ? w.name + ' · ' : '') + r.name),
      h('span', { class: 'rm-wi' }, WORLD.copy.home.lead + ' ' + w.if),
      txt ? h('span', { class: 'rm-wa' },
        it && it.by === 'teacher' && it.q && !asking ? h('span', { class: 'rm-tq' }, it.q) : null,
        lab ? h('span', { class: 'rm-ak' }, lab) : null,
        h('span', { class: 'rm-at' }, txt)) : skipped ? h('span', { class: 'rm-wa' }, h('span', { class: 'rm-hi' }, WORLD.copy.page.holes)) : null));
  }
  function worldsView() {
    var list = tiles();
    var wrap = h('div', { class: 'rm-wlist-wrap' }, allBar());
    if (!list.length) wrap.appendChild(h('p', { class: 'rm-empty' }, C.noWorlds));
    else wrap.appendChild(h('ul', { class: 'rm-wgrid' + (askOn() ? ' rm-asking' : '') }, list.map(worldTile)));
    return wrap;
  }
  /* 모두에게 묻기: 방에 있는 모든 학생에게 선생님 물음 하나(서버 쓰기는 한 번) */
  function flashSent(key) {
    st[key] = true;
    setTimeout(function () { st[key] = false; draw(); }, 3000);
  }
  function pokeAll(input, btn) {
    var q = input.value.trim();
    if (!q) return shake(input);
    btn.disabled = true;
    api('POST', { op: 'pokeAll', code: st.room.code, key: st.room.key, q: q }).then(
      function (j) {
        btn.disabled = false;
        if (!j.ok) return shake(input);
        st.allText = '';
        st.allOpen = false;
        st.all = { id: j.id, q: q.replace(/\s+/g, ' ').slice(0, 60), t: Date.now() };
        noteAll(st.all);
        st.pick = null;
        st.allOff = '';
        flashSent('sentAll');
        poll();
        draw();
      },
      function () { btn.disabled = false; shake(input); }
    );
  }
  function allBar() {
    var bar = h('div', { class: 'rm-all' });
    /* 모두에게 물은 물음들을 차례로: 펼쳐진 것은 붉은 글(누르면 여느 모음), 앞의 것은 물음 글 한 줄(누르면 그 물음의 답 모음) */
    var cur = askNow();
    var lines = st.alls.length ? st.alls : cur ? [cur] : [];
    lines.forEach(function (a) {
      if (cur && a.id === cur.id) {
        if (askOn()) bar.appendChild(h('button', { type: 'button', class: 'rm-askline', id: 'rm-askline', dataset: { id: a.id }, 'aria-expanded': 'true', onclick: function () { st.allOff = a.id; draw(); } }, a.q));
        else if (lines.length > 1) bar.appendChild(h('button', { type: 'button', class: 'rm-askline rm-askold', dataset: { id: a.id }, 'aria-expanded': 'false', onclick: function () { st.allOff = ''; st.pick = a.id; draw(); } }, a.q));
      } else {
        bar.appendChild(h('button', { type: 'button', class: 'rm-askline rm-askold', dataset: { id: a.id }, 'aria-expanded': 'false', onclick: function () { st.allOff = ''; st.pick = a.id; draw(); } }, a.q));
      }
    });
    bar.appendChild(h('button', { type: 'button', class: 'ak-btn ' + (st.allOpen ? 'solid' : 'line'), id: 'rm-all-open', 'aria-expanded': st.allOpen ? 'true' : 'false',
      onclick: function () { st.allOpen = !st.allOpen; draw(); var i = document.getElementById('rm-all-in'); if (i) i.focus(); } }, C.pokeAll));
    if (st.allOpen) {
      var input = h('input', { type: 'text', id: 'rm-all-in', class: 'rm-poke-in', maxlength: '60', autocomplete: 'off', placeholder: C.pokePh, 'aria-label': C.pokeAll, value: st.allText });
      input.addEventListener('input', function () { st.allText = input.value; });
      var send = h('button', { type: 'button', class: 'ak-btn solid', id: 'rm-all-go', onclick: function () { pokeAll(input, send); } }, C.send);
      bar.appendChild(h('form', { class: 'rm-poke rm-all-form', onsubmit: function (e) { e.preventDefault(); pokeAll(input, send); } }, input, send));
    }
    bar.appendChild(h('button', { type: 'button', class: 'ak-btn ' + (st.collecting ? 'solid' : 'line'), id: 'rm-print-all', 'aria-pressed': st.collecting ? 'true' : 'false',
      style: st.collecting ? { animationDuration: Math.round((waitMs() + 2000) / 100) / 10 + 's', animationDelay: -Math.round((Date.now() - (st.collectT0 || Date.now())) / 100) / 10 + 's' } : null, onclick: printAll }, C.printAll));
    if (st.sentAll) bar.appendChild(h('span', { class: 'rm-sent', id: 'rm-sent-all', role: 'status' }, C.sent));
    return bar;
  }

  function shake(el) {
    el.classList.remove('rm-shake');
    void el.offsetWidth;
    el.classList.add('rm-shake');
  }
  function poke(r, input, btn) {
    var q = input.value.trim();
    if (!q) return shake(input);
    btn.disabled = true;
    api('POST', { op: 'poke', code: st.room.code, key: st.room.key, sid: r.sid, q: q }).then(
      function (j) {
        btn.disabled = false;
        if (!j.ok) return shake(input);
        st.pokeText = '';
        input.value = '';
        r.asks = (r.asks || []).concat({ id: j.id, q: q });
        st.sig = '';
        flashSent('sentOne');
        draw();
        var again = document.getElementById('rm-poke-in');
        if (again) again.focus();
      },
      function () { btn.disabled = false; shake(input); }
    );
  }
  function wbigView() {
    var list = wlist();
    var at = -1;
    list.forEach(function (r, i) { if (r.sid === st.wbig) at = i; });
    if (at < 0) { st.wbig = null; return null; }
    var r = list[at];
    var w = r.worlds[0];
    var go = function (d) {
      var n = list[(at + d + list.length) % list.length];
      st.wbig = n.sid;
      st.pokeText = '';
      draw();
    };
    var close = function () { st.wbig = null; draw(); };
    var mode = st.wmode;
    var wall = mode === 'wall' ? wallOf(w) : null;
    var zoom = wall ? h('div', { class: 'rm-wz' }, h('div', { class: 'ww-shell rm-ww rm-wz-in' }, wall)) : null;
    var essay = mode === 'text' ? h('div', { class: 'ww-shell rm-wtext' }, WORLD.render.text(w)) : null;
    var qa = mode === 'list' ? listView(w) : null;
    var setMode = function (m) { return function () { st.wmode = m; draw(); }; };
    var place = function () {
      if (!wall) return;
      var k = Math.max(1, Math.min(2.6, (zoom.clientWidth || window.innerWidth - 80) / WALL_W));
      var inn = zoom.firstChild;
      var body = zoom.parentNode;
      /* 벽이 모자라도 화면 아래까지 벽이 이어지게 */
      if (body && body.clientHeight) wall.style.minHeight = Math.max(0, Math.floor((body.clientHeight - zoom.offsetTop - 44) / k)) + 'px';
      inn.style.transform = 'scale(' + k + ')';
      zoom.style.height = Math.ceil(inn.offsetHeight * k) + 'px';
      /* 벽이 깨지면(옆으로 넘치면) 벽 대신 물음과 답 보기가 먼저 열린다 */
      if (wall.scrollWidth > wall.clientWidth + 2 && st.wmode === 'wall') { st.wmode = 'list'; draw(); }
    };
    if (wall) {
      requestAnimationFrame(place);
      setTimeout(place, 300);
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(place);
      if (window.ResizeObserver) new ResizeObserver(place).observe(wall);
    }
    var input = h('input', { type: 'text', id: 'rm-poke-in', class: 'rm-poke-in', maxlength: '60', autocomplete: 'off', placeholder: C.pokePh, 'aria-label': C.poke, value: st.pokeText });
    input.addEventListener('input', function () { st.pokeText = input.value; });
    var send = h('button', { type: 'button', class: 'ak-btn solid', id: 'rm-poke-go', onclick: function () { poke(r, input, send); } }, C.send);
    var form = h('form', { class: 'rm-poke', onsubmit: function (e) { e.preventDefault(); poke(r, input, send); } }, h('label', { class: 'rm-poke-l', for: 'rm-poke-in' }, (C.pokeTo || C.poke).replace('{name}', r.name)), input, send);
    var asks = r.asks && r.asks.length ? h('ul', { class: 'rm-poke-q' }, r.asks.map(function (a) { return h('li', null, a.q); })) : null;
    return h('div', { class: 'rm-big rm-wbig', role: 'dialog', 'aria-label': C.big },
      h('div', { class: 'rm-bigbar' },
        h('button', { type: 'button', class: 'ak-btn line', id: 'rm-back', onclick: close }, C.back),
        h('span', { class: 'who', id: 'rm-who' }, (w.name ? w.name + ' · ' : '') + r.name),
        h('span', { class: 'rm-modes' }, [['wall', WORLD.copy.page.wall], ['list', WORLD.copy.page.list], ['text', WORLD.copy.page.text]].map(function (m) {
          return h('button', { type: 'button', class: 'ak-btn ' + (mode === m[0] ? 'solid' : 'line'), id: m[0] === 'text' ? 'rm-text' : 'rm-' + m[0], 'aria-pressed': mode === m[0] ? 'true' : 'false', onclick: setMode(m[0]) }, m[1]);
        })),
        h('span', { class: 'rm-nav' },
          h('button', { type: 'button', class: 'ak-btn line', id: 'rm-prev', 'aria-label': '‹', onclick: function () { go(-1); } }, '‹'),
          h('button', { type: 'button', class: 'ak-btn line', id: 'rm-next', 'aria-label': '›', onclick: function () { go(1); } }, '›'))),
      h('div', { class: 'rm-wbody' }, mode !== 'text' ? worldTitle(w, 'rm-wtitle') : null, readsOf(r.sid), essay || qa || zoom),
      h('div', { class: 'rm-wpoke' }, form, st.sentOne ? h('span', { class: 'rm-sent', id: 'rm-sent-one', role: 'status' }, C.sent) : null, asks));
  }
  /* 작품 속 사람에게 물은 학생의 읽기: 학생 화면의 기록과 같은 차례(읽기가 먼저). 크게 보기에서 물음과 답 위에 */
  function recsOf(sid) {
    return st.recs.filter(function (x) { return x.sid === sid && x.rec; }).map(function (x) { return x.rec; }).sort(function (a, b) { return a.at - b.at; });
  }
  function seatHead(seat) {
    return seatName(seat) + (SEAT[seat] ? ' · ' + SEAT[seat].work : '');
  }
  /* 선생님 물음에 면접 화면에서 답한 것: 붉은 막대의 물음과 그 답 */
  function teacherTurn(t, cls) {
    return h('div', { class: cls || 'rm-tt' }, h('p', { class: 'rm-tq' }, t.q), t.reading ? h('p', { class: 'rr' }, t.reading) : null);
  }
  function readsOf(sid) {
    var recs = recsOf(sid);
    var secs = [];
    recs.forEach(function (rec) {
      var rows = [];
      var tqs = [];
      (rec.turns || []).forEach(function (t) {
        if (t.teacher) tqs.push(teacherTurn(t));
        else if (isGap(t) && (t.reading || t.q)) rows.push(h('li', null, h('span', { class: 'rq' }, t.q), t.reading ? h('p', { class: 'rr' }, t.reading) : null));
      });
      if (!rows.length && !tqs.length && !rec.note) return;
      secs.push(h('section', { class: 'rm-rd' },
        h('h4', { class: 'rm-rwho' }, seatHead(rec.seat)),
        tqs,
        rows.length ? h('h3', null, CP.rec.gaps) : null, rows.length ? h('ul', null, rows) : null,
        rec.note ? h('h3', null, CP.rec.note) : null, rec.note ? h('p', { class: 'rr rn' }, rec.note) : null));
    });
    if (!secs.length) return null;
    return h('div', { class: 'rm-reads', id: 'rm-reads' }, secs);
  }
  /* 고쳐 쓴 답의 옛 글들: 두 번 넘게 고쳤으면 고친 차례로 모두(한 답 아래에만), 한 번이면 앞 글 하나 */
  function wasList(it) {
    if (Array.isArray(it.wasAll) && it.wasAll.length > 1) return it.wasAll;
    var one = WORLD.engine.wasOf(it);
    return one ? [one] : [];
  }
  /* 작품에서 시작한 세상에서 작품 대목을 찾으라고 한 물음(excerpt)의 답이 원문 대목이면 그 대목(올라오는 것은 답 글뿐이라 글을 원문과 견줘 찾는다) */
  function plain(s) {
    return String(s || '').replace(/[\s"'“”‘’「」『』.,!?…·\-~]/g, '');
  }
  function srcOf(w, it) {
    if (!w || !w.work || !it || it.kind !== 'excerpt' || it.hole) return null;
    var a = plain(it.a);
    if (a.length < 8) return null;
    var head = a.length >= 12 ? a.slice(0, 12) : a;
    var hit = null;
    (A.works || []).forEach(function (wk) {
      if (wk.id !== w.work || hit) return;
      wk.passages.forEach(function (p) {
        if (hit) return;
        (p.paras || []).forEach(function (para) {
          var t = plain(para);
          if (!hit && (t.indexOf(a) >= 0 || t.indexOf(head) >= 0)) hit = p;
        });
      });
    });
    return hit;
  }
  function srcLine(w, it, cls) {
    var p = srcOf(w, it);
    return p ? h('p', { class: cls }, (p.where ? p.where + ' · ' : '') + firstLineOf(p)) : null;
  }
  /* 물음과 답: 줄기마다 물음과 답, 고쳐 쓴 답은 앞 글이 줄 그어져 위에. 선생님 물음에 답한 것은 물음 곁에 붉은 줄 */
  function listView(w) {
    var E = WORLD.engine;
    var ol = h('ol', { class: 'ww-list rm-wqa' });
    E.groups(w).forEach(function (g) {
      var li = h('li', { class: 'ww-ls' });
      var into = li;
      g.forEach(function (i, k) {
        var it = w.items[i];
        var blk = h('div', { class: 'ww-lb' + (it.hole ? ' hole' : ''), dataset: { iid: it.id || '' } }, h('p', { class: 'ww-lq' + (it.by === 'teacher' ? ' rm-tq' : '') }, it.q));
        if (!it.hole) {
          wasList(it).forEach(function (t) { blk.appendChild(h('p', { class: 'ww-lw' }, t)); });
          blk.appendChild(h('p', { class: 'ww-la' }, answerOf(it)));
          var sl = srcLine(w, it, 'ww-lw rm-src');
          if (sl) blk.appendChild(sl);
        }
        if (k) {
          var wrap = h('div', { class: 'ww-ln' }, blk);
          into.appendChild(wrap);
          into = wrap;
        } else into.appendChild(blk);
      });
      ol.appendChild(li);
    });
    return h('div', { class: 'ww-shell ww-v-list rm-wtext rm-wlistbox' }, ol);
  }
  function paraBlock(pid) {
    var p = P[pid];
    if (!p) return null;
    return h('figure', { class: 'rm-pass' }, h('figcaption', null, p.where), p.paras.map(function (x) { return h('p', null, A.rubyP ? A.rubyP(pid, x) : x); }));
  }
  function answerNames(t) {
    var ids = (t.hits || []).concat(t.picked || []);
    var names = ids.map(function (id) { return P[id] ? P[id].where : ''; }).filter(Boolean);
    return names.length ? names.join(' / ') : CP.rec.noAnswer;
  }
  function isGap(t) {
    return !!(t.gap || t.blank);
  }

  /* ───────── 보기 ───────── */
  function qItem(x) {
    return h('li', null, h('button', { class: 'rm-q', type: 'button', onclick: function () { st.big = x; draw(); } },
      h('span', { class: 'q' }, x.t.q), h('span', { class: 'who' }, x.name)));
  }

  function bySeat() {
    var items = flat();
    if (!st.recs.length) return h('p', { class: 'rm-empty' }, C.empty);
    if (!items.length) return h('p', { class: 'rm-empty' }, C.empty);
    var order = [];
    var g = {};
    items.forEach(function (x) {
      if (!g[x.seat]) { g[x.seat] = []; order.push(x.seat); }
      g[x.seat].push(x);
    });
    return h('div', { class: 'rm-groups' }, order.map(function (sid) {
      var list = g[sid];
      var gaps = list.filter(function (x) { return isGap(x.t) && x.t.reading; });
      return h('section', { class: 'rm-group' },
        h('h2', null, seatName(sid) || sid),
        h('ul', { class: 'rm-qs' }, list.map(qItem)),
        gaps.length ? h('div', { class: 'rm-gaps' },
          h('h3', null, C.gaps),
          h('div', { class: 'rm-gapgrid' }, gaps.map(function (x) {
            return h('div', { class: 'rm-gap' }, h('div', { class: 'gq' }, x.t.q, h('span', { class: 'who' }, x.name)), h('div', { class: 'gr' }, x.t.reading));
          }))) : null);
    }));
  }

  function person() {
    var ps = people();
    if (!ps.length) return h('p', { class: 'rm-empty' }, C.empty);
    if (!st.sid || !ps.some(function (p) { return p.sid === st.sid; })) st.sid = ps[0].sid;
    var cur = ps.filter(function (p) { return p.sid === st.sid; })[0];
    var list = h('ul', { class: 'rm-people', 'aria-label': C.people }, ps.map(function (p) {
      return h('li', null, h('button', { type: 'button', class: p.sid === st.sid ? 'on' : '', 'aria-current': p.sid === st.sid ? 'true' : null,
        onclick: function () { st.sid = p.sid; draw(); } }, p.name));
    }));
    var recs = cur.recs.slice().sort(function (a, b) { return a.at - b.at; });
    var sheet = h('div', { class: 'rm-sheet' },
      h('div', { class: 'rm-sign' }),
      recs.map(function (rec) {
        var ts = (rec.turns || []).filter(function (t) { return !t.teacher; });
        var tqs = (rec.turns || []).filter(function (t) { return t.teacher; });
        var gaps = ts.filter(function (t) { return isGap(t) && t.reading; });
        return h('article', { class: 'rm-rec' },
          h('h2', null, cur.name, h('span', { class: 'sub' }, seatName(rec.seat) + (SEAT[rec.seat] ? ' · ' + SEAT[rec.seat].work : '') + ' · ' + when(rec.at))),
          h('h3', null, CP.rec.asked),
          ts.length ? h('ol', { class: 'rm-asked' }, ts.map(function (t, i) {
            return h('li', null,
              t.anchor && t.anchor.text ? h('div', { class: 'anc' }, t.anchor.text) : null,
              h('button', { type: 'button', class: 'q', onclick: function () { st.big = { sid: cur.sid, name: cur.name, seat: rec.seat, rec: rec, t: t, i: i }; draw(); } }, t.q),
              h('div', { class: 'at' }, answerNames(t)));
          })) : h('p', { class: 'rm-empty' }, C.empty),
          tqs.length ? h('div', { class: 'rm-tqs' }, tqs.map(function (t) { return teacherTurn(t); })) : null,
          gaps.length ? h('div', null, h('h3', null, CP.rec.gaps), gaps.map(function (t) {
            return h('div', { class: 'rm-gap' }, h('div', { class: 'gq' }, t.q), h('div', { class: 'gr' }, t.reading));
          })) : null,
          rec.note ? h('div', null, h('h3', null, CP.rec.note), h('div', { class: 'rm-note' }, rec.note)) : null);
      }));
    return h('div', { class: 'rm-one' }, list, h('div', { class: 'rm-main' },
      h('div', { class: 'rm-tools' }, h('button', { type: 'button', class: 'ak-btn line', onclick: function () { window.print(); } }, C.print)),
      sheet));
  }

  function bigView() {
    var x = st.big;
    var t = x.t;
    var pids = (t.hits || []).concat(t.picked || []);
    var close = function () { st.big = null; draw(); };
    return h('div', { class: 'rm-big', role: 'dialog', 'aria-label': C.big },
      h('div', { class: 'rm-bigbar' },
        h('button', { type: 'button', class: 'ak-btn line', id: 'rm-back', onclick: close }, C.back),
        h('span', { class: 'who' }, x.name + ' · ' + seatName(x.seat))),
      h('div', { class: 'rm-bigin' },
        t.reading ? h('div', { class: 'br' }, h('h3', null, CP.rec.gaps), h('p', null, t.reading)) : null,
        t.anchor && t.anchor.text ? h('div', { class: 'anc' }, t.anchor.text) : null,
        h('p', { class: 'bq' }, t.q),
        pids.length ? h('div', { class: 'bp' }, pids.map(paraBlock)) : h('p', { class: 'none' }, CP.rec.noAnswer)));
  }

  /* ───────── 모두 뽑기: 방에 모인 기록으로 학생마다 한 장 ───────── */
  function workTitle(id) {
    var t = '';
    (A.works || []).forEach(function (w) { if (w.id === id) t = w.t; });
    return t;
  }
  /* 대목의 첫 줄: 첫 문단의 첫 문장(길면 자른다) */
  function firstLineOf(p) {
    var para = String((p && p.paras && p.paras[0]) || '').trim();
    var end = para.length;
    for (var i = 0; i < para.length; i++) {
      var c = para.charAt(i);
      if ('.?!\u3002\u2026\n'.indexOf(c) >= 0 && (i + 1 >= para.length || para.charAt(i + 1) === ' ' || c === '\n')) { end = i + 1; break; }
    }
    var line = para.slice(0, end).trim();
    var chars = Array.from(line);
    return chars.length > 50 ? chars.slice(0, 50).join('') + '\u2026' : line;
  }
  function passOf(t) {
    var ids = (t.hits || []).concat(t.picked || []);
    var out = [];
    ids.forEach(function (id) {
      var p = P[id];
      if (p) out.push(h('p', { class: 'rp-pass' }, (p.where ? p.where + ' \u00b7 ' : '') + firstLineOf(p)));
    });
    return out;
  }
  function dateOf(at) {
    var d = new Date(at);
    return d.getFullYear() + '. ' + (d.getMonth() + 1) + '. ' + d.getDate() + '.';
  }
  /* 그 학생이 그 선생님 물음을 화면에서 본 것으로 치는가 */
  function sawIt(wr, it) {
    if (it.by !== 'teacher' || !wr || !Array.isArray(wr.saw)) return true;
    if (!it.hole && it.a) return true;
    var id = /^t-/.test(it.card || '') ? it.card.slice(2) : '';
    return !id || wr.saw.indexOf(id) >= 0;
  }
  function sheetOf(sid, name, day) {
    var E = WORLD.engine;
    var wr = null;
    st.worlds.forEach(function (r) { if (r.sid === sid) wr = r; });
    var sheet = h('section', { class: 'rp-sheet' }, h('h1', { class: 'rp-name' }, name, h('span', { class: 'rp-date' }, day)));
    ((wr && wr.worlds) || []).forEach(function (w0) {
      if (!w0 || !w0.items || !w0.if) return;
      /* 학생이 보지 못한 선생님 물음은 싣지 않는다(본 것 정보가 없는 옛 기록은 그대로. 답한 것은 본 것이다) */
      var w = Object.assign({}, w0, { items: w0.items.filter(function (it) { return sawIt(wr, it); }) });
      var wt = w.work ? workTitle(w.work) : '';
      sheet.appendChild(h('h2', { class: 'rp-if' }, wt ? h('span', { class: 'rp-wk' }, '\u300c' + wt + '\u300d') : null, (w.name ? w.name + ' \u00b7 ' : '') + WORLD.copy.home.lead + ' ' + w.if));
      var ol = h('ol', { class: 'rp-qa' });
      E.groups(w).forEach(function (g) {
        var li = h('li', null);
        var into = li;
        g.forEach(function (i, k) {
          var it = w.items[i];
          var blk = h('div', { class: 'rp-b' }, h('p', { class: 'rp-q' + (it.by === 'teacher' ? ' rp-t' : '') }, it.q));
          if (it.hole || !it.a) blk.appendChild(h('p', { class: 'rp-blank' }));
          else {
            wasList(it).forEach(function (t) { blk.appendChild(h('p', { class: 'rp-was' }, t)); });
            blk.appendChild(h('p', { class: 'rp-a' }, answerOf(it)));
            var sl = srcLine(w, it, 'rp-pass');
            if (sl) blk.appendChild(sl);
          }
          if (k) { var wrap = h('div', { class: 'rp-n' }, blk); into.appendChild(wrap); into = wrap; } else into.appendChild(blk);
        });
        ol.appendChild(li);
      });
      sheet.appendChild(ol);
    });
    /* 학생이 보았지만 답하지 않은 선생님 물음(건너뛰어 남은 빈 곳은 위의 물음과 답에 이미 있다): 물음만 쓰고 빈 줄 */
    (function () {
      if (!wr || !Array.isArray(wr.saw)) return;
      var qs = {};
      st.alls.forEach(function (a) { qs[a.id] = a.q; });
      if (st.all) qs[st.all.id] = st.all.q;
      st.worlds.forEach(function (r) { (r.asks || []).forEach(function (a) { qs[a.id] = a.q; }); });
      var have = {};
      (wr.worlds || []).forEach(function (w) { (w.items || []).forEach(function (it) { if (it.by === 'teacher' && /^t-/.test(it.card || '')) have[it.card.slice(2)] = 1; }); });
      recsOf(sid).forEach(function (rec) { (rec.turns || []).forEach(function (t) { if (t.teacher && t.tid) have[t.tid] = 1; }); });
      wr.saw.forEach(function (id) {
        if (!qs[id] || have[id]) return;
        sheet.appendChild(h('div', { class: 'rp-gap' }, h('p', { class: 'rp-q rp-t' }, qs[id]), h('p', { class: 'rp-blank' })));
      });
    })();
    recsOf(sid).forEach(function (rec) {
      var all = rec.turns || [];
      var tqs = all.filter(function (t) { return t.teacher; });
      var ts = all.filter(function (t) { return !t.teacher; });
      if (!all.length && !rec.note) return;
      sheet.appendChild(h('h2', { class: 'rp-if rp-who' }, seatHead(rec.seat)));
      tqs.forEach(function (t) { sheet.appendChild(h('div', { class: 'rp-gap' }, h('p', { class: 'rp-q rp-t' }, t.q), h('p', { class: 'rp-a' }, t.reading || ''))); });
      var gaps = ts.filter(function (t) { return isGap(t) && t.reading; });
      if (gaps.length) {
        sheet.appendChild(h('h3', { class: 'rp-h' }, CP.rec.gaps));
        gaps.forEach(function (t) { sheet.appendChild(h('div', { class: 'rp-gap' }, h('p', { class: 'rp-q' }, t.q), h('p', { class: 'rp-a' }, t.reading))); });
      }
      if (ts.length) {
        sheet.appendChild(h('h3', { class: 'rp-h' }, CP.rec.asked));
        sheet.appendChild(h('ol', { class: 'rp-asked' }, ts.map(function (t) { return h('li', null, t.q, passOf(t)); })));
      }
      if (rec.note) sheet.appendChild(h('div', null, h('h3', { class: 'rp-h' }, CP.rec.note), h('p', { class: 'rp-a' }, rec.note)));
    });
    return sheet;
  }
  function buildPrint() {
    var old = document.getElementById('rm-printall');
    if (old) old.remove();
    var seen = {};
    var people = [];
    var day = dateOf(Date.now());
    st.worlds.concat(st.recs).forEach(function (r) {
      if (!r.name || seen[r.sid]) return;
      seen[r.sid] = 1;
      people.push({ sid: r.sid, name: r.name });
    });
    people.sort(function (a, b) { return a.name < b.name ? -1 : a.name > b.name ? 1 : 0; });
    var box = h('div', { id: 'rm-printall', class: 'rm-printall' });
    people.forEach(function (p) {
      var sh = sheetOf(p.sid, p.name, day);
      if (sh.childNodes.length > 1) box.appendChild(sh);
    });
    document.body.appendChild(box);
    return box;
  }
  function printNow() {
    var box = buildPrint();
    if (!box.childNodes.length) { box.remove(); return; }
    document.body.classList.add('rm-printing');
    var done = function () {
      document.body.classList.remove('rm-printing');
      var b = document.getElementById('rm-printall');
      if (b) b.remove();
      window.removeEventListener('afterprint', done);
    };
    window.addEventListener('afterprint', done);
    window.print();
  }
  /* 학생마다의 올라온 것(세상·기록)을 줄여 쓴 표: 걷기 전과 견주어 새로 올린 학생을 안다 */
  function dataSigs() {
    var m = {};
    st.worlds.forEach(function (r) { m[r.sid] = JSON.stringify(r.worlds || []); });
    st.recs.forEach(function (r) { m[r.sid] = (m[r.sid] || '') + JSON.stringify(r.rec); });
    return m;
  }
  /* 모두 뽑기: 먼저 방에 "지금 걷는다"를 적는다(학생 쪽이 15초마다 읽는 답에서 보고 올릴 것이 있으면 한 번 올린다). 20초 뒤(들어온 학생이 모두 새로 올렸으면 더 일찍) 새로 읽어 종이를 낸다.
     그동안 단추는 눌린 채다. 걷기는 한 방에서 네 번까지, 넘으면 기다리지 않고 바로 낸다 */
  function waitMs() { return (A.roomConf && A.roomConf.collectWait) || 20000; }
  function stepMs() { return (A.roomConf && A.roomConf.collectStep) || 4000; }
  function printAll() {
    if (st.collecting || !st.room) return;
    st.collecting = true;
    st.collectT0 = Date.now();
    draw();
    var finish = function () {
      poll(true).then(function () {
        st.collecting = false;
        draw();
        printNow();
      });
    };
    poll(true).then(function () {
      var before = dataSigs();
      api('POST', { op: 'collect', code: st.room.code, key: st.room.key }).then(function (j) {
        if (!j.ok) return finish();
        var t0 = Date.now();
        var tick = function () {
          if (st.gone) { st.collecting = false; return; }
          setTimeout(function () {
            poll(true).then(function () {
              var now = dataSigs();
              var ids = Object.keys(now);
              var early = ids.length > 0 && ids.every(function (id) { return now[id] !== before[id]; });
              if (early || Date.now() - t0 >= waitMs()) { st.collecting = false; draw(); printNow(); } else tick();
            });
          }, Math.max(0, Math.min(stepMs(), waitMs() - (Date.now() - t0))));
        };
        tick();
      }, finish);
    });
  }

  /* ───────── 그리기 ───────── */
  /* 새로 올라온 답이 보이는 데로 내려가고, 그 답만 2초 테두리가 짙어졌다 돌아온다(움직임 줄이기면 내려가기만) */
  /* again(남은 ms): 테두리가 짙은 2초 사이에 화면이 다시 그려졌을 때. 새로 그려진 그 답에 남은 시간만큼 테두리를 다시 입히고 바로 그 자리로 간다 */
  function showNew(body, fresh, again) {
    var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var go = function () {
      var els = [];
      fresh.ids.forEach(function (id) {
        var e = body.querySelector('[data-iid="' + id + '"]');
        /* 벽에는 물건 번호가 없어서 답 글로 찾는다 */
        if (!e && fresh.texts[id]) {
          var os = body.querySelectorAll('.ww-o');
          for (var i = 0; i < os.length && !e; i++) if (os[i].textContent.indexOf(fresh.texts[id]) >= 0) e = os[i];
        }
        if (e) els.push(e);
      });
      var last = els[els.length - 1];
      if (last) {
        last.scrollIntoView({ block: 'center', behavior: reduced || again ? 'auto' : 'smooth' });
        if (!reduced) {
          els.forEach(function (e) { e.classList.add('rm-newans'); });
          setTimeout(function () { els.forEach(function (e) { e.classList.remove('rm-newans'); }); }, again || 2000);
        }
      } else body.scrollTo({ top: body.scrollHeight, behavior: reduced ? 'auto' : 'smooth' });
    };
    if (again) go();
    else setTimeout(go, 360); /* 벽이 자리를 잡은 뒤 */
  }
  function draw() {
    var keepScroll = window.scrollY;
    var focusId = document.activeElement && (document.activeElement.id === 'rm-poke-in' || document.activeElement.id === 'rm-all-in') ? document.activeElement.id : '';
    var keepFocus = !!focusId;
    var oldBody = root.querySelector('.rm-wbody');
    var keepTop = oldBody ? oldBody.scrollTop : 0;
    var shell = h('div', { class: 'rm-shell' + (st.room && st.tab === 'worlds' ? ' rm-wide' : '') });
    if (!st.room) {
      shell.appendChild(h('div', { class: 'rm-start' },
        h('h1', null, C.title),
        st.gone ? h('p', { class: 'rm-msg' }, C.gone) : null,
        st.err ? h('p', { class: 'rm-msg' }, st.err) : null,
        h('button', { type: 'button', class: 'ak-btn solid', id: 'rm-open', onclick: openRoom }, C.make)));
    } else {
      shell.appendChild(h('header', { class: 'rm-head' + (headCount() ? '' : ' rm-first') },
        h('div', { class: 'rm-codebox' },
          h('div', { class: 'rm-path', 'aria-label': C.code },
            h('span', { class: 'rm-host', id: 'rm-host' }, location.host),
            h('span', { class: 'rm-arr', 'aria-hidden': 'true' }, '›'),
            h('span', { class: 'rm-via', id: 'rm-works' }, A.copyRoom.join.works),
            h('span', { class: 'rm-arr', 'aria-hidden': 'true' }, '›'),
            h('span', { class: 'rm-via', id: 'rm-via' }, A.copyRoom.join.open),
            h('span', { class: 'rm-arr', 'aria-hidden': 'true' }, '›'),
            h('div', { class: 'rm-code', id: 'rm-code' }, st.room.code)),
          h('div', { class: 'rm-keep' }, C.keep)),
        h('div', { class: 'rm-stat' },
          h('span', null, C.people + ' ', h('b', null, String(headCount()))),
          h('button', { type: 'button', class: 'ak-btn ' + (st.closing ? 'solid rm-warn' : 'line'), id: 'rm-close', onclick: closeRoom }, st.closing ? C.again : C.close))));
      shell.appendChild(h('div', { class: 'rm-tabs rm-top', role: 'tablist' },
        ['worlds', 'asks'].map(function (v) {
          return h('button', { type: 'button', role: 'tab', id: 'rm-tab-' + v, class: st.tab === v ? 'on' : '', 'aria-selected': st.tab === v ? 'true' : 'false',
            onclick: function () { st.tab = v; draw(); } }, v === 'worlds' ? C.worlds : C.asks);
        })));
      if (st.tab === 'worlds') shell.appendChild(worldsView());
      else {
        shell.appendChild(h('div', { class: 'rm-tabs', role: 'tablist' },
          ['seat', 'one'].map(function (v) {
            return h('button', { type: 'button', role: 'tab', class: st.view === v ? 'on' : '', 'aria-selected': st.view === v ? 'true' : 'false',
              onclick: function () { st.view = v; draw(); } }, v === 'seat' ? C.bySeat : C.onePerson);
          })));
        shell.appendChild(st.view === 'seat' ? bySeat() : person());
      }
    }
    root.textContent = '';
    root.appendChild(shell);
    var wb = st.room && st.tab === 'worlds' && st.wbig ? wbigView() : null;
    var wantW = wb ? st.wbig : '';
    if (wantW !== st.wwant) setWatch(wantW);
    keepOne(!!wb);
    if (keepFocus && !wb && focusId === 'rm-all-in') {
      var ai = document.getElementById('rm-all-in');
      if (ai) { ai.focus(); try { ai.setSelectionRange(ai.value.length, ai.value.length); } catch (e) {} }
    }
    if (wb) {
      root.appendChild(wb);
      document.body.classList.add('rm-lock');
      var wbody = wb.querySelector('.rm-wbody');
      var same = st.wdrawn === st.wbig + '|' + st.wmode;
      st.wdrawn = st.wbig + '|' + st.wmode;
      var fresh = st.newIds && st.newIds.sid === st.wbig ? st.newIds : null;
      st.newIds = null;
      if (fresh) st.newHold = { f: fresh, until: Date.now() + 2360 };
      var hold = !fresh && st.newHold && st.newHold.f.sid === st.wbig && Date.now() < st.newHold.until - 200 ? st.newHold : null;
      if (wbody && same && !hold) {
        var back = function () { wbody.scrollTop = keepTop; };
        back();
        requestAnimationFrame(back);
        setTimeout(back, 330);
      }
      if (wbody && fresh) showNew(wbody, fresh);
      else if (wbody && hold) showNew(wbody, hold.f, hold.until - Date.now());
      if (keepFocus && focusId === 'rm-poke-in') {
        var pi = document.getElementById('rm-poke-in');
        if (pi) { pi.focus(); try { pi.setSelectionRange(pi.value.length, pi.value.length); } catch (e) {} }
      }
    } else if (st.big && st.tab === 'asks') {
      st.wdrawn = '';
      root.appendChild(bigView());
      document.body.classList.add('rm-lock');
      var b = document.getElementById('rm-back');
      if (b) b.focus();
    } else {
      document.body.classList.remove('rm-lock');
      window.scrollTo(0, keepScroll);
    }
  }

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && st.wbig) { st.wbig = null; draw(); return; }
    if (e.key === 'Escape' && st.big) { st.big = null; draw(); return; }
    if (st.wbig && (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !(e.target && e.target.tagName === 'INPUT')) {
      var b = document.getElementById(e.key === 'ArrowLeft' ? 'rm-prev' : 'rm-next');
      if (b) b.click();
    }
  });

  st.room = loadRoom();
  loadAlls();
  draw();
  if (st.room) {
    poll();
    schedule();
  }
  /* 시험용 */
  A.roomDesk = { state: st, poll: poll, pollOne: pollOne, buildPrint: buildPrint };
})();
