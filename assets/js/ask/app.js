/* 국어하니 · 앉혀 놓고 묻기 화면과 해시 라우터. 화면 글은 copy.js(A.copy)에서만 온다.
   #/  (#/works)                첫 화면: 책등 → 인물
   #/shelf                     서고(옛 화면 목록)
   #/world                     만약에 놀이 첫 화면(#/w/<id> 는 그 세상). world.css 는 이때 불러온다
   #/ask/<seatId>              면접
   #/rec                       지난 기록 목록
   #/rec/<recId>               기록
   #/read/<workId>[?at=<pid>]  작품 읽기
   #/poem/<workId>             눌러서 읽는 시(poem/app.js). poem.css 는 이때 불러온다 */
(function () {
  var App = window.App;
  var A = App.ask;
  var C = A.copy;
  var h = App.h;
  var store = A.store;
  var app = document.getElementById('app');
  /* 붙든 말(anchor/held)을 그릴 때 한자 읽기를 단다 */
  function rb(a) {
    var id = a && (a.pid || a.passageId);
    return id ? A.rubyP(id, a.text) : a && a.text;
  }

  /* 첫 화면의 책등 차례(소설 넷, 시 여덟). 여기 없는 작품은 뒤에 붙고, 없는 id 는 건너뛴다 */
  A.order = ['unsu', 'mannyeon', 'dongbaek', 'bombom', 'seosi', 'jindallae', 'byeol', 'jahwasang', 'nim', 'cheongpodo', 'eomma', 'hyangsu'];

  var cleanups = [];
  var reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var coarse = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;

  /* ───────── 바닥 ───────── */
  function onLeave(fn) {
    cleanups.push(fn);
  }
  function leave() {
    var c = cleanups;
    cleanups = [];
    c.forEach(function (fn) {
      try {
        fn();
      } catch (e) {}
    });
  }
  function go(hash) {
    location.hash = hash;
  }
  function replace(hash) {
    location.replace(hash);
  }
  function fmtDate(ts) {
    return new Date(ts).toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' });
  }
  function fmtTime(ts) {
    return new Date(ts).toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' });
  }
  function mount(node, keepScroll) {
    app.innerHTML = '';
    app.appendChild(node);
    if (!keepScroll) window.scrollTo(0, 0);
  }
  function setTitle(t) {
    document.title = '국어하니' + (t ? ' · ' + t : '');
  }
  /* 첫 화면·서고·기록 위의 한 줄: 국어하니(첫 화면) · 내 기록 · 서고 */
  function siteHead() {
    return h(
      'header',
      { class: 'ak-site' },
      h('a', { class: 'ak-brand', href: 'index.html' }, (App.config && App.config.brand) || '국어하니'),
      h('nav', { class: 'ak-menu' }, h('a', { href: '#/rec' }, C.home.mine), h('a', { href: '#/shelf' }, C.home.more))
    );
  }
  function page(cls, kids) {
    return h('div', null, siteHead(), h('div', { class: 'ak-shell ' + cls }, kids));
  }
  /* 만약에·시 화면의 CSS 는 그 화면으로 갈 때만 읽는다 */
  var cssLoaded = {};
  function loadCss(name) {
    if (!cssLoaded[name]) {
      cssLoaded[name] = new Promise(function (resolve) {
        var l = document.createElement('link');
        l.rel = 'stylesheet';
        l.href = 'assets/css/' + name;
        l.onload = l.onerror = function () { resolve(); };
        document.head.appendChild(l);
        setTimeout(resolve, 4000);
      });
    }
    return cssLoaded[name];
  }
  function workOf(id) {
    return A.works.filter(function (w) { return w.id === id; })[0] || null;
  }
  function passage(pid) {
    for (var i = 0; i < A.works.length; i++) {
      var ps = A.works[i].passages;
      for (var j = 0; j < ps.length; j++) if (ps[j].id === pid) return { work: A.works[i], p: ps[j] };
    }
    return null;
  }
  function blankOf(work, id) {
    return (work.blanks || []).filter(function (b) { return b.id === id; })[0] || null;
  }

  /* ───────── 대목(지면) ───────── */
  /* 낱말 끝의 조사를 떼어 낱말만 칠한다 */
  var JOSA = ['으로', '에게', '까지', '부터', '처럼', '보다', '에서', '이다', '을', '를', '이', '가', '은', '는', '도', '의', '에', '와', '과', '로', '만', '야', '요', '며', '고'];
  function splitWord(t) {
    var m = t.match(/^([^가-힣]*)([가-힣]+)([^가-힣]*)$/);
    if (!m) return [t, '', ''];
    var core = m[2];
    var tail = '';
    /* 조사가 겹쳐 붙은 말(에게는, 에서도)은 낱말만 남을 때까지 뗀다 */
    for (var again = true; again; ) {
      again = false;
      for (var i = 0; i < JOSA.length; i++) {
        var j = JOSA[i];
        if (core.length - j.length >= (j.length > 1 ? 1 : 2) && core.slice(-j.length) === j) {
          tail = j + tail;
          core = core.slice(0, -j.length);
          again = true;
          break;
        }
      }
    }
    return [m[1], core, tail + m[3]];
  }
  /* 한 문단을 낱말로 나눠 누를 수 있게 한다. 누르면 hold({key, pid, text: 낱말}) */
  function wordsOf(work, par, pid, pi, hold) {
    var frag = document.createDocumentFragment();
    var wi = 0;
    par.split(/(\s+)/).forEach(function (tok) {
      if (!tok) return;
      if (/^\s+$/.test(tok)) {
        frag.appendChild(document.createTextNode(tok));
        return;
      }
      var sp = splitWord(tok);
      if (!sp[1]) {
        frag.appendChild(A.ruby(work, tok));
        return;
      }
      if (sp[0]) frag.appendChild(A.ruby(work, sp[0]));
      var key = pid + ':' + pi + ':' + wi++;
      var w = h('span', { class: 'ak-w', role: 'button', tabindex: '0', 'aria-pressed': 'false', dataset: { key: key } }, h('b', null, A.ruby(work, sp[1])));
      var fire = function () {
        hold({ key: key, pid: pid || null, text: sp[1] });
      };
      w.addEventListener('click', fire);
      w.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          fire();
        }
      });
      frag.appendChild(w);
      if (sp[2]) frag.appendChild(A.ruby(work, sp[2]));
    });
    return frag;
  }
  /* 문장 나누기: 마침표·물음표·느낌표와 그 뒤의 닫는 따옴표·꺾쇠 뒤. 운문은 한 행이 한 문장 */
  function sentences(par, verse) {
    if (verse) return [par];
    var m = par.match(/[^.?!]*[.?!]+[”’"')」』>]*|[^.?!]+$/g);
    if (!m || m.join('') !== par) return [par];
    return m;
  }

  /* hold 가 있으면 낱말을 누를 수 있다 */
  function textBlock(work, pid, paras, hold) {
    var verse = work.kind === 'verse';
    var box = h('div', { class: 'ak-text' + (verse ? ' verse' : '') });
    paras.forEach(function (par, pi) {
      var p = h('p', null);
      p.appendChild(hold ? wordsOf(work, par, pid, pi, hold) : A.ruby(work, par));
      box.appendChild(p);
    });
    return box;
  }

  function leaf(workId, pid, o) {
    o = o || {};
    var hit = passage(pid);
    if (!hit) return h('div');
    var el = h('figure', { class: 'ak-leaf' });
    el.appendChild(h('figcaption', { class: 'ak-where' }, hit.p.where, o.tag ? h('span', { class: 'ak-picked' }, o.tag) : null));
    el.appendChild(textBlock(hit.work, pid, hit.p.paras, o.hold));
    return el;
  }

  /* ───────── 첫 화면 ───────── */
  function orderedWorks() {
    var out = [];
    A.order.forEach(function (id) {
      var w = workOf(id);
      if (w && out.indexOf(w) < 0) out.push(w);
    });
    A.works.forEach(function (w) {
      if (out.indexOf(w) < 0) out.push(w);
    });
    return out;
  }
  function home() {
    setTitle('');
    var shelf = h('div', { class: 'ak-shelf' });
    var chars = h('div', { class: 'ak-chars', 'aria-live': 'polite' });
    orderedWorks().forEach(function (w, i) {
      var b = h(
        'button',
        { class: 'ak-spine ' + (w.kind === 'verse' ? 'v' : 'p'), type: 'button', 'aria-pressed': 'false', style: { width: 76 + ((i * 7) % 5) * 4 + 'px' } },
        h('span', { class: 't' }, w.t),
        h('span', { class: 'a' }, w.a)
      );
      b.addEventListener('click', function () {
        [].forEach.call(shelf.children, function (c) {
          c.classList.remove('sel');
          c.setAttribute('aria-pressed', 'false');
        });
        b.classList.add('sel');
        b.setAttribute('aria-pressed', 'true');
        chars.textContent = '';
        /* 해설지 자리는 사람들 뒤, 맨 끝에 */
        w.seats
          .filter(function (s) { return !s.notes; })
          .concat(w.seats.filter(function (s) { return s.notes; }))
          .forEach(function (s) {
            chars.appendChild(h('a', { class: 'ak-char', href: '#/ask/' + s.id }, s.name));
          });
      });
      shelf.appendChild(b);
    });
    var foot = null;
    if (typeof A.roomSlot === 'function') {
      var slot = A.roomSlot();
      if (slot) foot = h('footer', { class: 'ak-foot' }, slot);
    }
    mount(h('div', { class: 'ak-home' }, siteHead(), h('h1', { class: 'ak-askq' }, C.home.q), shelf, chars, foot));
  }

  /* ───────── 서고 ───────── */
  function shelfPage() {
    setTitle(C.home.more);
    var links = (App.nav && App.nav.shelf) || [];
    mount(
      page(
        'ak-shelfpage',
        [
          h('h1', null, C.home.more),
          h('ul', { class: 'ak-shelflist' }, links.map(function (l) {
            return h('li', null, h('a', { href: l.href }, l.label));
          }))
        ]
      )
    );
  }

  /* ───────── 면접 ───────── */
  function clip(t, n) {
    t = String(t || '');
    return t.length > n ? t.slice(0, n) + '…' : t;
  }
  function room(seatId, query) {
    var info = A.seatInfo(seatId);
    if (!info) return replace('#/');
    var work = info.work;
    var seat = info.seat;
    setTitle(seat.name);
    var rec = store.open(seatId);
    var held = null;
    var busy = false;
    var vis = A.visible(seatId); /* 이 자리가 알 수 있는 대목, 작품 차례대로 */
    /* 처음 놓인 대목. 기록에는 남기지 않는 임시 문답으로 다룬다(앞뒤·다른 대목 단추가 같은 길로 쓴다) */
    var introT = { intro: true, hits: seat.notes ? [] : (seat.intro || []).slice(), pi: [] };

    function setHeld(o) {
      if (held && o && held.key === o.key) o = null; // 같은 낱말을 다시 누르면 뗀다
      held = o;
      paintHeld();
    }
    function paintHeld() {
      var all = app.querySelectorAll('.ak-s, .ak-w');
      for (var i = 0; i < all.length; i++) {
        var on = !!held && all[i].dataset.key === held.key;
        all[i].classList.toggle('on', on);
        all[i].setAttribute('aria-pressed', on ? 'true' : 'false');
      }
      holdSlot.innerHTML = '';
      if (held) {
        holdSlot.appendChild(
          h('button', { class: 'ak-chip', type: 'button', onclick: function () { setHeld(null); ta.focus(); } }, C.room.holdChip.replace('{w}', clip(held.text, 16)))
        );
      }
    }

    var endBtn = h('button', { class: 'ak-endbtn', type: 'button', onclick: finish }, C.room.end);
    var top = h(
      'div',
      { class: 'ak-bar' },
      h('a', { class: 'ak-back', href: '#/works' }, C.room.toWorks),
      h('div', { class: 'ak-mid' }, h('span', { class: 'ak-name' }, seat.name), h('a', { class: 'ak-wname', href: '#/read/' + work.id }, work.t)),
      endBtn
    );

    var log = h('div', { class: 'ak-log', 'aria-live': 'polite', 'aria-relevant': 'additions' });
    var holdSlot = h('div', { class: 'ak-chiprow' });
    var sug = h('div', { class: 'ak-sug' });
    var ta = h('textarea', { rows: 1, placeholder: C.room.ph, 'aria-label': C.room.ph });
    /* 쓰던 물음은 작품을 읽고 오거나 새로 고쳐도 남는다(이 탭에서만). 보내면 지운다 */
    var draftKey = 'hani.v1.ask.draft.' + seatId;
    try {
      ta.value = sessionStorage.getItem(draftKey) || '';
    } catch (e) {}
    var send = h('button', { class: 'ak-send', type: 'button', disabled: true }, C.room.ask);
    var row = h('div', { class: 'row' }, ta);
    var mic = null;
    var recog = null;
    if (SR) {
      mic = h('button', { class: 'ak-mic', type: 'button' }, C.room.voice);
      row.appendChild(mic);
    }
    row.appendChild(send);
    var comp = h('div', { class: 'ak-comp' }, h('div', { class: 'ak-comp-in' }, sug, holdSlot, row));

    /* 선생님 물음: 교실 방에 들어와 있으면 묻는 화면 맨 위에 붉은 줄의 물음과 답 칸 하나. 답하면 그 면접 기록에 "선생님 물음 + 답"으로 남고 이 자리는 사라진다.
       초점은 물음 칸에 그대로 둔다(학생이 눌러야 간다) */
    var R = A.room;
    var tq = null;
    var tbox = h('div', { class: 'ak-tq ak-tbn', hidden: 'hidden' });
    var tph = h('span', { class: 'ak-tbn-ph' }); /* 자리 표시: 아래로 읽다가 물음 줄이 위로 사라지면 화면 맨 위에 붙어 뜬다 */
    function tqPlace() {
      tbox.classList.toggle('over', !tbox.hidden && tph.getBoundingClientRect().bottom < 0);
    }
    window.addEventListener('scroll', tqPlace, { passive: true });
    onLeave(function () { window.removeEventListener('scroll', tqPlace); });
    function paintTq() {
      tbox.textContent = '';
      if (!tq) {
        tbox.hidden = true;
        return;
      }
      var cur = tq;
      var tta = h('textarea', { rows: 2, placeholder: C.room.gapPh, 'aria-label': cur.q });
      var keepBtn = h('button', { class: 'ak-btn solid', type: 'button', onclick: function () {
        var v = tta.value.trim();
        if (!v) return;
        if (!rec) rec = store.add(seatId);
        var t = { q: cur.q, anchor: null, hits: [], pi: [], blank: null, gap: false, reading: v, teacher: true, tid: cur.id };
        rec.turns.push(t);
        store.save(rec);
        log.appendChild(renderTurn(t));
        R.handled(cur.id);
        tq = null;
        paintTq();
        pollTq();
      } }, C.room.gapSave);
      tbox.appendChild(h('span', { class: 'ak-tlab' }, A.copyRoom.join.teacher));
      tbox.appendChild(h('p', { class: 'ak-tq-q' }, cur.q));
      tbox.appendChild(h('div', { class: 'ak-gapbox' }, tta, h('div', { class: 'row' }, keepBtn)));
      tbox.hidden = false;
      tqPlace();
    }
    function pollTq() {
      if (!R || !R.active || !R.active()) return;
      R.inbox(function (list) {
        var t0 = list && list[0];
        if (!t0 || (tq && tq.id === t0.id)) return;
        tq = { id: t0.id, q: t0.q };
        paintTq();
        if (R.saw) R.saw(t0.id); /* 화면에 떴으니 본 것 */
        /* 아래로 읽고 있어도 물음이 안 보이는 일이 없게: 물음 칸에 쓰던 글이 없으면 맨 위로 올려 준다(초점은 옮기지 않는다) */
        if (!ta.value && document.activeElement !== ta && window.pageYOffset > 40) window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
      }, { own: true });
    }
    if (R && R.active && R.active()) {
      pollTq();
      /* 방을 15초마다 읽어 올 때마다 물음이 와 있는지 본다(읽어 온 그 차례에 뜬다) */
      var tqTimer = setInterval(pollTq, R.every());
      var tqOff = R.onTick ? R.onTick(pollTq) : null;
      onLeave(function () { clearInterval(tqTimer); if (tqOff) tqOff(); });
    }

    /* 처음 놓인 것 */
    /* 해설지의 문장들(idxs 가 없으면 전부). 누르면 그 말을 붙든다 */
    function noteList(idxs) {
      var ol = h('ol', { class: 'ak-notes' });
      seat.notes.forEach(function (n, i) {
        if (idxs && idxs.indexOf(i) < 0) return;
        var li = h('li', null);
        var s = h('span', { class: 'ak-s', role: 'button', tabindex: '0', 'aria-pressed': 'false', dataset: { key: 'note:' + i } }, n);
        var fire = function () { setHeld({ key: 'note:' + i, pid: null, text: n }); };
        s.addEventListener('click', fire);
        s.addEventListener('keydown', function (ev) {
          if (ev.key === 'Enter' || ev.key === ' ') {
            ev.preventDefault();
            fire();
          }
        });
        li.appendChild(s);
        ol.appendChild(li);
      });
      return ol;
    }
    if (seat.notes) {
      log.appendChild(h('p', { class: 'ak-notehead' }, C.room.noteHead));
      log.appendChild(noteList(null));
    }

    function shownIds() {
      var ids = introT.hits.slice();
      if (rec) rec.turns.forEach(function (t) { ids = ids.concat(t.hits); });
      return ids;
    }
    function persist(t) {
      if (!t.intro && rec) store.save(rec);
    }

    /* 문답 하나. 물음 줄은 먼저 놓고, 작품의 대목은 찾은 뒤에 채운다 */
    function turnHead(q, anchor) {
      var box = h('section', { class: 'ak-turn' });
      box.appendChild(h('div', { class: 'ak-q' }, anchor ? h('span', { class: 'held' }, rb(anchor)) : null, q));
      return box;
    }
    /* 대목 아래 단추 둘. 맨 마지막 문답에만 보인다(CSS) */
    function acts(box, t) {
      if (t.intro && t.hits.length >= vis.length) return null; // 시처럼 처음부터 다 놓인 것은 늘릴 것이 없다
      return h(
        'div',
        { class: 'ak-acts2' },
        h('button', { class: 'ak-act', type: 'button', onclick: function () { widen(box, t); } }, C.room.around),
        h('button', { class: 'ak-act', type: 'button', onclick: function () { other(box, t); } }, C.room.other)
      );
    }
    /* 앞뒤 대목: 놓인 대목의 바로 앞과 뒤를 더 놓는다 */
    function widen(box, t) {
      var ids = t.hits.slice();
      var pis = ids.map(function (x, k) { return t.pi && t.pi[k] != null ? t.pi[k] : 0; });
      var i = vis.indexOf(ids[0]);
      var j = vis.indexOf(ids[ids.length - 1]);
      var n0 = ids.length;
      if (i > 0 && ids.indexOf(vis[i - 1]) < 0) { ids.unshift(vis[i - 1]); pis.unshift(0); }
      if (j >= 0 && j < vis.length - 1 && ids.indexOf(vis[j + 1]) < 0) { ids.push(vis[j + 1]); pis.push(0); }
      if (ids.length === n0) return;
      t.hits = ids;
      t.pi = pis;
      t.last = false;
      t.back = false;
      persist(t);
      fillTurn(box, t);
    }
    /* 다른 대목: 이 물음에 닿는 다음 대목, 없으면 아직 안 나온 대목 하나 */
    function other(box, t) {
      var seen = shownIds().concat(t.hits);
      var ctx = { shown: seen, anchor: t.anchor ? { passageId: t.anchor.pid, text: t.anchor.text } : null, asked: [] };
      Promise.resolve(t.q ? A.find(seatId, t.q, ctx) : null).then(
        function (r) { return r; },
        function () { return null; }
      ).then(function (r) {
        var ids = r && !r.blank ? r.hits.map(function (x) { return x.id; }).filter(function (id) { return seen.indexOf(id) < 0; }) : [];
        if (!ids.length) {
          var pool = vis.filter(function (id) { return seen.indexOf(id) < 0; });
          if (!pool.length) pool = vis.filter(function (id) { return t.hits.indexOf(id) < 0; });
          if (!pool.length) return;
          ids = [pool[Math.floor(Math.random() * pool.length)]];
        }
        t.hits = [ids[0]];
        t.pi = [0];
        t.around = false;
        t.back = false;
        t.last = false;
        t.blank = null;
        t.notes = undefined;
        persist(t);
        fillTurn(box, t);
      });
    }
    function fillTurn(box, t) {
      var old = box.querySelector('.ak-ans');
      if (old) old.remove();
      var ans = h('div', { class: 'ak-ans' });
      box.appendChild(ans);
      if (t.intro) {
        t.hits.forEach(function (pid) { ans.appendChild(leaf(work.id, pid, { hold: setHeld })); });
        var ia = t.hits.length ? acts(box, t) : null;
        if (ia) ans.appendChild(ia);
        return;
      }
      /* b-exam(시험 말)·b-gap(따지는 말)은 작품의 빈자리 목록에 없는 엔진의 표시다 */
      var blank = t.blank ? blankOf(work, t.blank) || (t.blank === 'b-exam' || t.blank === 'b-gap' ? {} : null) : null;
      var picked = t.picked || [];
      if (t.notes && t.notes.length && seat.notes) {
        ans.appendChild(h('p', { class: 'ak-notehead' }, C.room.noteHead));
        ans.appendChild(noteList(t.notes));
        return;
      }
      if (t.back && t.hits.length) {
        ans.appendChild(h('p', { class: 'ak-notehead ak-around' }, C.room.back));
        ans.appendChild(leaf(work.id, t.hits[0], { hold: setHeld }));
        ans.appendChild(h('p', { class: 'ak-line' }, C.room.blank));
      } else if (t.hits.length) {
        if (t.last) ans.appendChild(h('p', { class: 'ak-notehead ak-around' }, C.room.last));
        if (t.around) ans.appendChild(h('p', { class: 'ak-notehead ak-around' }, C.room.around));
        t.hits.forEach(function (pid) {
          ans.appendChild(leaf(work.id, pid, { hold: setHeld }));
        });
      } else if (blank) {
        ans.appendChild(h('p', { class: 'ak-line' }, C.room.blank));
        if (blank.near) {
          ans.appendChild(h('p', { class: 'ak-notehead ak-around' }, C.room.near));
          ans.appendChild(leaf(work.id, blank.near, { hold: setHeld }));
        }
      } else if (!picked.length) {
        ans.appendChild(h('p', { class: 'ak-line' }, C.room.none));
      }
      picked.forEach(function (pid) {
        ans.appendChild(leaf(work.id, pid, { hold: setHeld, tag: C.room.picked }));
      });
      /* 이전 판에서 적어 둔 읽기는 그대로 보인다(새로 적는 칸은 없다) */
      if (t.reading && (t.gap || blank)) ans.appendChild(h('div', { class: 'ak-mine' }, h('span', { class: 'cap' }, C.rec.gaps), t.reading));
      if (!blank && !t.hits.length && !picked.length) {
        ans.appendChild(
          h(
            'div',
            { class: 'ak-acts2 keep' },
            h('button', { class: 'ak-act', type: 'button', onclick: function () { go('#/read/' + work.id + '?pick=1&rec=' + rec.id + '&t=' + rec.turns.indexOf(t)); } }, C.room.pick)
          )
        );
      } else if (t.hits.length) {
        var a2 = acts(box, t);
        if (a2) ans.appendChild(a2);
      }
    }
    function renderTurn(t) {
      if (t.teacher) {
        var tb = h('section', { class: 'ak-turn ak-turn-t' });
        tb.appendChild(h('div', { class: 'ak-q ak-q-t' }, h('span', { class: 'ak-tlab' }, A.copyRoom.join.teacher), t.q));
        tb.appendChild(h('div', { class: 'ak-mine' }, t.reading || ''));
        return tb;
      }
      var box = turnHead(t.q, t.anchor);
      fillTurn(box, t);
      return box;
    }

    if (!seat.notes) {
      var ibox = h('section', { class: 'ak-blk' });
      fillTurn(ibox, introT);
      log.appendChild(ibox);
    }
    if (rec) rec.turns.forEach(function (t) { log.appendChild(renderTurn(t)); });

    /* 묻기 */
    function sync() {
      send.disabled = busy || !ta.value.trim();
      try {
        if (ta.value) sessionStorage.setItem(draftKey, ta.value);
        else sessionStorage.removeItem(draftKey);
      } catch (e) {}
    }
    function fit() {
      ta.style.height = 'auto';
      ta.style.height = Math.min(ta.scrollHeight, 128) + 'px';
    }
    /* 물음 보기: 물음이 하나도 없을 때만 */
    function renderSug() {
      sug.textContent = '';
      if (rec && rec.turns.length) return;
      ((A.seeds || {})[seatId] || []).forEach(function (q) {
        sug.appendChild(
          h('button', { class: 'ak-sugbtn', type: 'button', onclick: function () {
            if (busy) return;
            var mine = ta.value; /* 쓰던 물음은 칸에 그대로 둔다 */
            setHeld(null);
            ta.value = q;
            submit();
            ta.value = mine;
            fit();
            sync();
          } }, q)
        );
      });
    }
    /* 새 문답: 물음 줄이 보이되, 끝이 물음 칸 위로 다 보이게 */
    function scrollTo(el) {
      var top = el.getBoundingClientRect().top + window.pageYOffset - 72;
      var bottom = el.getBoundingClientRect().bottom + window.pageYOffset + 16;
      var y = Math.max(top, bottom - (window.innerHeight - comp.offsetHeight));
      window.scrollTo({ top: Math.max(0, y), behavior: reduced ? 'auto' : 'smooth' });
    }
    function submit() {
      var q = ta.value.trim();
      if (!q || busy) return;
      busy = true;
      var anchor = held ? { pid: held.pid, text: held.text } : null;
      var ctx = {
        shown: shownIds(),
        anchor: anchor ? { passageId: anchor.pid, text: anchor.text } : null,
        asked: rec ? rec.turns.filter(function (x) { return !x.teacher; }).map(function (x) { return { q: x.q, hits: x.hits, pi: x.pi }; }) : []
      };
      var box = turnHead(q, anchor);
      log.appendChild(box);
      ta.value = '';
      fit();
      held = null;
      paintHeld();
      sync();
      scrollTo(box);
      /* 찾다가 실패해도(예외) 못 찾았을 때와 같은 안내가 나온다 */
      function done(r) {
        r = r || { hits: [], blank: null };
        if (!rec) rec = store.add(seatId);
        var t = {
          q: q,
          anchor: anchor,
          hits: (r.hits || []).map(function (x) { return x.id; }),
          pi: (r.hits || []).map(function (x) { return x.paraIdx && x.paraIdx.length ? x.paraIdx[0] : -1; }),
          around: !!r.around,
          blank: r.blank ? r.blank.id : null,
          back: !!r.back,
          last: !!r.last,
          notes: r.notes && r.notes.length ? r.notes : undefined,
          gap: false,
          reading: ''
        };
        rec.turns.push(t);
        store.save(rec);
        fillTurn(box, t);
        renderSug();
        busy = false;
        sync();
        if (!coarse && (!document.activeElement || document.activeElement === document.body || document.activeElement === send)) ta.focus();
        setTimeout(function () { scrollTo(box); }, 30);
      }
      var p;
      try {
        p = Promise.resolve(A.find(seatId, q, ctx));
      } catch (e) {
        p = Promise.reject(e);
      }
      p.then(done, function () { done(null); });
    }
    send.addEventListener('click', submit);
    ta.addEventListener('input', function () { sync(); fit(); });
    /* 마우스·키보드 기기: Enter 로 묻고 Shift+Enter 는 줄바꿈. 터치 기기: Enter 는 줄바꿈. 한글 조합 중에는 보내지 않는다 */
    ta.addEventListener('keydown', function (ev) {
      if (ev.key !== 'Enter' || ev.isComposing || ev.keyCode === 229) return;
      if (ev.ctrlKey || ev.metaKey || (!coarse && !ev.shiftKey)) {
        ev.preventDefault();
        submit();
      }
    });
    if (mic) {
      mic.addEventListener('click', function () {
        if (recog) {
          recog.stop();
          return;
        }
        recog = new SR();
        recog.lang = 'ko-KR';
        recog.interimResults = true;
        recog.continuous = true;
        var base = ta.value ? ta.value.replace(/\s+$/, '') + ' ' : '';
        recog.onresult = function (ev) {
          var tx = '';
          for (var i = 0; i < ev.results.length; i++) tx += ev.results[i][0].transcript;
          ta.value = base + tx;
          sync();
        };
        var end = function () {
          recog = null;
          mic.textContent = C.room.voice;
          mic.removeAttribute('aria-pressed');
        };
        recog.onend = end;
        recog.onerror = end;
        try {
          recog.start();
          mic.textContent = C.room.voiceStop;
          mic.setAttribute('aria-pressed', 'true');
        } catch (e) {
          end();
        }
      });
      onLeave(function () {
        if (recog) {
          try {
            recog.abort();
          } catch (e) {}
        }
      });
    }

    /* 끝내기: 물음이 없으면 빈 기록을 만들지 않고 첫 화면으로 */
    function finish() {
      if (!rec || !rec.turns.length) return go('#/');
      rec.done = true;
      store.save(rec);
      go('#/rec/' + rec.id);
    }

    mount(h('div', { class: 'ak-room' }, top, h('div', { class: 'ak-shell' }, tph, tbox, log), comp), !!rec);
    sync();
    fit();
    renderSug();
    if (rec && rec.turns.length) {
      var all = log.querySelectorAll('.ak-turn');
      var ti = parseInt((String(query || '').match(/(?:^|&)t=(\d+)/) || [])[1], 10);
      var tgt = all[isNaN(ti) ? all.length - 1 : Math.min(ti, all.length - 1)];
      if (tgt) setTimeout(function () { scrollTo(tgt); }, 30);
    }
  }

  /* ───────── 기록 ───────── */
  function seatName(r) {
    var i = A.seatInfo(r.seat);
    return i ? { name: i.seat.name, work: i.work.t, workId: i.work.id } : { name: r.seat, work: '', workId: '' };
  }
  function recList() {
    setTitle(C.home.past);
    var items = store.all().map(function (r) {
      var n = seatName(r);
      return h(
        'li',
        null,
        h(
          'a',
          { href: '#/rec/' + r.id },
          h('span', { class: 'nm' }, n.name),
          h('span', { class: 'sub' }, n.work),
          h('span', { class: 'sub' }, fmtDate(r.at) + ' ' + fmtTime(r.at)),
          h('span', { class: 'row2' }, h('span', { class: 'sub' }, r.turns.length + ''), r.turns.length ? h('span', { class: 'fq' }, (r.turns.filter(function (x) { return !x.teacher; })[0] || r.turns[0]).q) : null)
        )
      );
    });
    mount(page('ak-rec', [h('h1', null, C.home.past), items.length ? h('ul', { class: 'ak-list' }, items) : h('p', { class: 'ak-line' }, C.home.none)]));
  }

  function recPage(id) {
    var r = store.rec(id);
    if (!r) return replace('#/');
    var n = seatName(r);
    var info = A.seatInfo(r.seat);
    setTitle(C.rec.title);

    function firstLine(hit, pi) {
      var par = hit.p.paras[pi > 0 && pi < hit.p.paras.length ? pi : 0] || hit.p.paras[0] || '';
      var m = sentences(par, hit.work.kind === 'verse')[0] || par;
      return m.trim();
    }
    function whereLinks(t) {
      var out = [];
      var add = function (pid, picked, pi) {
        var hit = passage(pid);
        if (!hit) return;
        out.push(
          h(
            'span',
            { class: 'hit' },
            h('a', { href: '#/read/' + hit.work.id + '?at=' + pid }, hit.p.where),
            picked ? h('span', { class: 'ak-picked' }, C.room.picked) : null,
            h('span', { class: 'fs' }, A.ruby(hit.work, firstLine(hit, pi)))
          )
        );
      };
      t.hits.forEach(function (pid, i) { add(pid, false, t.pi && t.pi[i] != null ? t.pi[i] : 0); });
      (t.picked || []).forEach(function (pid) { add(pid, true, 0); });
      return out;
    }
    /* 같은 글의 물음은 하나로 묶는다(대목이 여럿이면 그 아래에 나란히) */
    function groupBy(turns) {
      var out = [];
      var byKey = {};
      turns.forEach(function (t) {
        var key = A.norm(t.q) + '|' + (t.anchor ? A.norm(t.anchor.text) : '');
        var g = byKey[key];
        if (!g) {
          g = byKey[key] = { first: t, turns: [] };
          out.push(g);
        }
        g.turns.push(t);
      });
      return out;
    }
    /* 학생이 적은 읽기를 맨 위에: '이 대목이 아니다' 를 누른 물음과 작품이 말하지 않은 곳 */
    var gapTurns = r.turns.filter(function (t) { return !t.teacher && (t.gap || t.blank); });
    var gaps = gapTurns.length
      ? [
          h('h2', null, C.rec.gaps),
          h(
            'ul',
            { class: 'ak-asked' },
            groupBy(gapTurns).map(function (g) {
              var t = g.first;
              var seen = {};
              var readings = [];
              g.turns.forEach(function (x) {
                var v = (x.reading || '').trim();
                if (v && !seen[v]) {
                  seen[v] = 1;
                  readings.push(v);
                }
              });
              return h(
                'li',
                null,
                t.anchor ? h('span', { class: 'held' }, rb(t.anchor)) : null,
                h('span', { class: 'qq' }, t.q),
                readings.length
                  ? readings.map(function (v) { return h('p', { class: 'ak-reading' }, v); })
                  : g.turns.some(function (x) { return x.blank; })
                    ? h('span', { class: 'at ak-faint' }, C.room.blank)
                    : null
              );
            })
          )
        ]
      : null;
    /* 물은 것: 읽기를 적은 물음은 위에 있으니 여기에는 다시 적지 않는다 */
    var askedTurns = r.turns.filter(function (t) { return !t.teacher && !(t.gap || t.blank); });
    var asked = askedTurns.length
      ? h(
          'ul',
          { class: 'ak-asked' },
          groupBy(askedTurns).map(function (g) {
            var t = g.first;
            var li = h('li', null);
            if (t.anchor) li.appendChild(h('span', { class: 'held' }, rb(t.anchor)));
            li.appendChild(h('span', { class: 'qq' }, t.q));
            var links = [];
            var seenAt = {};
            g.turns.forEach(function (x) {
              whereLinks(x).forEach(function (el) {
                var k = el.textContent;
                if (!seenAt[k]) {
                  seenAt[k] = 1;
                  links.push(el);
                }
              });
            });
            var noted = g.turns.some(function (x) { return x.notes && x.notes.length; });
            li.appendChild(links.length ? h('span', { class: 'at' }, links) : noted ? h('span', { class: 'at ak-faint' }, C.room.noteHead) : h('span', { class: 'at' }, C.rec.noAnswer));
            return li;
          })
        )
      : null;

    var teacherTurns = r.turns.filter(function (t) { return t.teacher; });
    var printNote = h('div', { class: 'ak-note-print' }, r.note || '');
    var note = h('textarea', { class: 'note', placeholder: C.rec.notePh, 'aria-label': C.rec.note });
    note.value = r.note || '';
    note.addEventListener('input', function () {
      r.note = note.value;
      printNote.textContent = note.value;
      store.save(r);
    });

    /* 같은 사람을 전에 앉힌 기록 */
    var prev = store
      .done(r.seat)
      .filter(function (x) { return x.at < r.at; })
      .pop();
    var cmp = null;
    if (prev) {
      var col = function (title, rr) {
        return h(
          'div',
          null,
          h('h3', null, title + ' · ' + fmtDate(rr.at)),
          h('ul', { class: 'ak-asked' }, groupBy(rr.turns).map(function (g) { return h('li', null, h('span', { class: 'qq' }, g.first.q)); }))
        );
      };
      cmp = h('div', { class: 'ak-cmp-wrap' }, h('div', { class: 'ak-cmp', style: { marginTop: '28px' } }, col(C.rec.prev, prev), col(C.rec.now, r)));
    }

    var delArmed = false;
    var delBtn = h(
      'button',
      {
        class: 'ak-btn tiny',
        type: 'button',
        onclick: function () {
          if (!delArmed) {
            delArmed = true;
            delBtn.classList.add('armed');
            delBtn.textContent = C.rec.delAsk;
            setTimeout(function () {
              delArmed = false;
              delBtn.classList.remove('armed');
              delBtn.textContent = C.rec.del;
            }, 4000);
            return;
          }
          store.remove(r.id);
          go('#/rec');
        }
      },
      C.rec.del
    );

    mount(
      page('ak-rec', [
        h('div', { class: 'ak-sign' }, h('span', null, C.rec.name)),
        h('h1', null, C.rec.title),
        h('p', { class: 'meta' }, n.name + (n.work ? ' · ' + n.work : '') + ' · ' + fmtDate(r.at)),
        gaps,
        asked ? h('h2', null, C.rec.asked) : null,
        asked,
        teacherTurns.length
          ? h('ul', { class: 'ak-asked ak-tqs' }, teacherTurns.map(function (t) {
              return h('li', null, h('span', { class: 'qq ak-q-t' }, h('span', { class: 'ak-tlab' }, A.copyRoom ? A.copyRoom.join.teacher : ''), t.q), h('p', { class: 'ak-reading' }, t.reading || ''));
            }))
          : null,
        h('h2', null, C.rec.note),
        note,
        printNote,
        cmp,
        h(
          'div',
          { class: 'ak-acts' },
          h('button', { class: 'ak-btn solid', type: 'button', onclick: function () { window.print(); } }, C.rec.print),
          h('a', { class: 'ak-btn line', href: '#/ask/' + r.seat }, C.rec.again),
          h('a', { class: 'ak-btn line', href: '#/works' }, C.rec.home),
          delBtn
        )
      ])
    );
    void info;
  }

  /* ───────── 작품 읽기 ───────── */
  function readPage(workId, query) {
    var w = workOf(workId);
    if (!w) return replace('#/');
    setTitle(w.t);
    var at = (query.match(/(?:^|&)at=([^&]+)/) || [])[1] || '';
    var pick = /(?:^|&)pick=1/.test(query);
    var pRec = pick ? store.rec((query.match(/(?:^|&)rec=([^&]+)/) || [])[1]) : null;
    var pIdx = parseInt((query.match(/(?:^|&)t=(\d+)/) || [])[1], 10);
    var pTurn = pRec && pRec.turns[pIdx] ? pRec.turns[pIdx] : null;
    if (pick && !pTurn) pick = false;
    var active = null;
    function attach(pid) {
      pTurn.picked = pTurn.picked || [];
      if (pTurn.picked.indexOf(pid) < 0) pTurn.picked.push(pid);
      store.save(pRec);
      replace('#/ask/' + pRec.seat + '?t=' + pIdx);
    }
    var verse = w.kind === 'verse';
    var body = h('div', { class: 'ak-text' + (verse ? ' verse' : '') });
    var target = null;
    w.passages.forEach(function (p) {
      var brk = (w.breaks || []).indexOf(p.id) > 0;
      var el = h('div', { class: 'ps' + (brk ? ' brk' : '') + (p.id === at ? ' at' : ''), dataset: { pid: p.id } });
      p.paras.forEach(function (par) {
        el.appendChild(h('p', null, A.ruby(w, par)));
      });
      if (p.id === at && !pick) target = el;
      if (pick) {
        el.classList.add('pickable');
        el.setAttribute('tabindex', '0');
        var choose = function () {
          if (active && active !== el) {
            active.classList.remove('on');
            var old = active.querySelector('.ak-attach');
            if (old) old.remove();
          }
          if (el.querySelector('.ak-attach')) return;
          active = el;
          el.classList.add('on');
          el.insertBefore(h('button', { class: 'ak-btn solid ak-attach', type: 'button', onclick: function (ev) { ev.stopPropagation(); attach(p.id); } }, C.read.attach), el.firstChild);
        };
        el.addEventListener('click', choose);
        el.addEventListener('keydown', function (ev) {
          if (ev.target === el && (ev.key === 'Enter' || ev.key === ' ')) {
            ev.preventDefault();
            choose();
          }
        });
      }
      body.appendChild(el);
    });
    function back() {
      if (history.length > 1) history.back();
      else go('#/');
    }
    /* 위에 붙어 다니는 가는 줄: 돌아가기 · 작품 이름 · 차례 */
    var toc = h(
      'div',
      { class: 'ak-toc', hidden: true, id: 'ak-toc' },
      w.passages.map(function (p) {
        return h(
          'button',
          {
            type: 'button',
            class: 'ak-btn',
            onclick: function () {
              toc.hidden = true;
              tocBtn.setAttribute('aria-expanded', 'false');
              var el = body.querySelector('[data-pid="' + p.id + '"]');
              if (el) window.scrollTo({ top: Math.max(0, el.getBoundingClientRect().top + window.pageYOffset - bar.offsetHeight - 14), behavior: 'auto' });
            }
          },
          p.where
        );
      })
    );
    var tocBtn = h(
      'button',
      {
        class: 'ak-btn',
        type: 'button',
        'aria-expanded': 'false',
        'aria-controls': 'ak-toc',
        onclick: function () {
          toc.hidden = !toc.hidden;
          tocBtn.setAttribute('aria-expanded', toc.hidden ? 'false' : 'true');
        }
      },
      C.read.list
    );
    var bar = h(
      'div',
      { class: 'ak-readbar' },
      h('div', { class: 'in' }, h('button', { class: 'ak-btn', type: 'button', onclick: back }, C.read.back), h('span', { class: 'wt' }, w.t), tocBtn),
      toc
    );
    mount(
      h(
        'div',
        { class: 'ak-shell ak-read' },
        bar,
        pick ? h('div', { class: 'ak-pickbar' }, h('div', { class: 'ak-q' }, pTurn.q), h('p', null, C.read.picking)) : null,
        h('h1', null, w.t),
        h('p', { class: 'by' }, w.a),
        App.poem && App.poem.reads && App.poem.reads[w.id] ? h('p', { class: 'ak-poemopen' }, h('a', { class: 'ak-poemlink', href: '#/poem/' + w.id }, App.poem.copy.open)) : null,
        body,
        h('p', { class: 'ak-src' }, w.src)
      ),
      !!target
    );
    if (target) {
      setTimeout(function () {
        var r = target.getBoundingClientRect();
        window.scrollTo({ top: Math.max(0, r.top + window.pageYOffset - (window.innerHeight - r.height) / 2), behavior: 'instant' });
      }, 30);
    }
  }

  /* ───────── 길잡이 ───────── */
  var seq = 0;
  function route() {
    leave();
    var mine = ++seq;
    var raw = location.hash.replace(/^#/, '') || '/';
    var q = raw.indexOf('?');
    var path = q >= 0 ? raw.slice(0, q) : raw;
    var query = q >= 0 ? raw.slice(q + 1) : '';
    var parts = path.split('/').filter(Boolean).map(decodeURIComponent);
    if (App.world && App.world.leave) App.world.leave();
    if (App.poem && App.poem.leave) App.poem.leave();
    /* 만약에('#/world', '#/w/…')와 눌러서 읽는 시('#/poem/…')는 자기 CSS 를 읽은 뒤에 그린다 */
    if ((parts[0] === 'world' || (parts[0] === 'w' && parts[1])) && App.world && App.world.route) {
      return loadCss('world.css').then(function () {
        if (mine === seq && !App.world.route(parts, query)) replace('#/');
      });
    }
    if (parts[0] === 'poem' && App.poem && App.poem.route) {
      return loadCss('poem.css').then(function () {
        if (mine === seq && !App.poem.route(parts, query)) replace('#/');
      });
    }
    if (parts[0] === 'shelf') return shelfPage();
    if (parts[0] === 'works') return home();
    if (parts[0] === 'ask' && parts[1]) return room(parts[1], query);
    if (parts[0] === 'rec') return parts[1] ? recPage(parts[1]) : recList();
    if (parts[0] === 'read' && parts[1]) return readPage(parts[1], query);
    if (parts.length) return replace('#/');
    home();
  }
  window.addEventListener('hashchange', route);
  route();
})();
