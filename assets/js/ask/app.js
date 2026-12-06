/* 국어하니 · 앉혀 놓고 묻기 화면과 해시 라우터. 화면 글은 copy.js(A.copy)에서만 온다.
   #/                          첫 화면
   #/ask/<seatId>              면접
   #/rec                       지난 기록 목록
   #/rec/<recId>               기록
   #/read/<workId>[?at=<pid>]  작품 읽기
   #/poem/<workId>             눌러서 읽는 시(poem/app.js) */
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

  /* 첫 화면의 작품 차례. 여기 없는 작품은 뒤에 붙고, 없는 id 는 건너뛴다 */
  A.order = ['eomma', 'mannyeon', 'hyangsu', 'dongbaek', 'jindallae', 'bombom', 'cheongpodo', 'unsu', 'byeol', 'nim', 'jahwasang', 'seosi'];

  var cleanups = [];
  var reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var coarse = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;

  /* 옛 화면으로 가는 작은 줄. 이름은 예전 첫 화면에 있던 그대로 */
  var OLD = [
    { href: 'seat.html', label: '자리' },
    { href: 'handbook.html', label: '국어 공책' },
    { href: 'archive.html', label: '문학 서고' },
    { href: 'escape.html', label: '방탈출' },
    { href: 'exam.html', label: '수능 지문' },
    { href: 'maru.html', label: '낱말 놀이' },
    { href: 'talk.html', label: '하니와 말하기' }
  ];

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
  /* 기기에서 문장을 한 번이라도 붙들어 봤는지 */
  function seenHold() {
    try {
      return !!localStorage.getItem('hani.v1.askSeen');
    } catch (e) {
      return false;
    }
  }
  function markHold() {
    try {
      localStorage.setItem('hani.v1.askSeen', '1');
    } catch (e) {}
  }
  function mount(node, keepScroll) {
    app.innerHTML = '';
    app.appendChild(node);
    if (!keepScroll) window.scrollTo(0, 0);
  }
  function setTitle(t) {
    document.title = '국어하니' + (t ? ' · ' + t : '');
  }
  function brand() {
    return h('a', { class: 'ak-brand', href: '#/' }, (App.config && App.config.brand) || '국어하니');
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

  /* 문장 나누기: 마침표·물음표·느낌표와 그 뒤의 닫는 따옴표·꺾쇠 뒤. 운문은 한 행이 한 문장 */
  function sentences(par, verse) {
    if (verse) return [par];
    var m = par.match(/[^.?!]*[.?!]+[”’"')」』>]*|[^.?!]+$/g);
    if (!m || m.join('') !== par) return [par];
    return m;
  }

  /* ───────── 대목(지면) ───────── */
  /* ctx: { work, onHold(held)|null, getHeld() }. 붙들 수 있는 문장은 누르면 붙든다 */
  function textBlock(work, pid, paras, hold, o) {
    o = o || {};
    var verse = work.kind === 'verse';
    var box = h('div', { class: 'ak-text' + (verse ? ' verse' : '') });
    var kids = [];
    paras.forEach(function (par, pi) {
      var p = h('p', null);
      sentences(par, verse).forEach(function (sent, si) {
        var key = (pid || o.keyPrefix || 'n') + ':' + pi + ':' + si;
        if (!hold) {
          p.appendChild(A.ruby(work, sent));
          return;
        }
        var s = h('span', { class: 'ak-s', role: 'button', tabindex: '0', title: C.room.hold, 'aria-pressed': 'false', dataset: { key: key } }, A.ruby(work, sent));
        var fire = function () {
          hold({ key: key, pid: pid || null, text: sent.trim() });
        };
        s.addEventListener('click', fire);
        s.addEventListener('keydown', function (ev) {
          if (ev.key === 'Enter' || ev.key === ' ') {
            ev.preventDefault();
            fire();
          }
        });
        p.appendChild(s);
      });
      kids.push(p);
      box.appendChild(p);
    });
    box.kids = kids;
    return box;
  }

  function leaf(workId, pid, o) {
    o = o || {};
    var hit = passage(pid);
    if (!hit) return h('div');
    var work = hit.work;
    var p = hit.p;
    var el = h('figure', { class: 'ak-leaf' + (o.join ? ' join' : '') });
    el.appendChild(h('figcaption', { class: 'ak-where' }, p.where, o.tag ? h('span', { class: 'ak-picked' }, o.tag) : null));
    var tools = h('div', { class: 'ak-tools' });
    var n = p.paras.length;
    var tb;
    if (o.fold) {
      /* 접힌 꼴: 방금 그 문단의 첫 문장만. 누르면 대목 전체 */
      var par0 = p.paras[o.pi > 0 && o.pi < n ? o.pi : 0] || p.paras[0] || '';
      var first = (sentences(par0, work.kind === 'verse')[0] || par0).trim();
      tb = textBlock(work, pid, [first], o.hold, { keyPrefix: pid + '~' });
      el.appendChild(tb);
      var unfold = h(
        'button',
        {
          class: 'ak-btn',
          type: 'button',
          onclick: function () {
            var full = textBlock(work, pid, p.paras, o.hold, {});
            el.replaceChild(full, tb);
            tb = full;
            unfold.remove();
          }
        },
        C.room.more
      );
      tools.appendChild(unfold);
      if (!o.noLink) tools.appendChild(h('a', { class: 'ak-link', href: '#/read/' + work.id + '?at=' + pid }, C.room.inBook));
      el.appendChild(tools);
      return el;
    }
    tb = textBlock(work, pid, p.paras, o.hold, {});
    el.appendChild(tb);
    /* 대목 전체가 600자 이하이거나, 물음과 맞닿은 문단을 고를 근거가 없으면(pi < 0) 접지 않는다 */
    if (n >= 4 && p.paras.join('').length > 600 && o.pi != null && o.pi >= 0) {
      var lo = Math.max(0, o.pi - 1);
      var hi = Math.min(n - 1, o.pi + 1);
      tb.kids.forEach(function (k, i) {
        if (i < lo || i > hi) k.hidden = true;
      });
      var more = h(
        'button',
        {
          class: 'ak-btn',
          type: 'button',
          onclick: function () {
            tb.kids.forEach(function (k) { k.hidden = false; });
            more.remove();
          }
        },
        C.room.more
      );
      tools.appendChild(more);
    }
    if (!o.noLink) tools.appendChild(h('a', { class: 'ak-link', href: '#/read/' + work.id + '?at=' + pid }, C.room.inBook));
    el.appendChild(tools);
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
    var works = orderedWorks().map(function (w) {
      var sec = h(
        'section',
        { class: 'ak-work' },
        h(
          'div',
          { class: 'ak-work-head' },
          h('h2', null, w.t),
          h('span', { class: 'by' }, w.a),
          h('a', { class: 'ak-link', href: '#/read/' + w.id }, C.home.read)
        ),
        h(
          'div',
          { class: 'ak-seats' },
          /* 해설지 자리는 사람들 뒤, 맨 끝에 */
          w.seats.filter(function (s) { return !s.notes; }).concat(w.seats.filter(function (s) { return s.notes; })).map(function (s) {
            return h(
              'a',
              { class: 'ak-seat' + (s.notes ? ' note' : ''), href: '#/ask/' + s.id },
              h('span', { class: 'nm' }, s.name, s.sub ? h('span', { class: 'sb' }, s.sub) : null),
              s.line ? h('span', { class: 'ln' }, s.line) : null
            );
          })
        )
      );
      var ls = App.world && App.world.litSlot ? App.world.litSlot(w.id) : null;
      if (ls) sec.appendChild(ls);
      return sec;
    });
    var foot = h('footer', { class: 'ak-foot' });
    if (store.all().length) foot.appendChild(h('a', { class: 'ak-link', href: '#/rec' }, C.home.past));
    foot.appendChild(
      h(
        'details',
        { class: 'ak-more' },
        h('summary', null, C.home.more),
        h('span', { class: 'ak-olds' }, OLD.map(function (l) {
          return h('a', { class: 'ak-link', href: l.href }, l.label);
        }))
      )
    );
    if (typeof A.roomSlot === 'function') {
      var slot = A.roomSlot();
      if (slot) foot.appendChild(slot);
    }
    mount(h('div', { class: 'ak-shell ak-home' }, h('div', { class: 'ak-top' }, brand()), h('h1', null, C.home.title), works, foot));
  }

  /* ───────── 면접 ───────── */
  function room(seatId, query) {
    var info = A.seatInfo(seatId);
    if (!info) return replace('#/');
    var work = info.work;
    var seat = info.seat;
    setTitle(seat.name);
    var rec = store.open(seatId);
    var held = null;
    var busy = false;

    function setHeld(o) {
      if (held && o && held.key === o.key) o = null; // 같은 문장을 다시 누르면 뗀다
      held = o;
      if (o) {
        markHold();
        if (hint) {
          hint.remove();
          hint = null;
        }
      }
      paintHeld();
    }
    function paintHeld() {
      var all = app.querySelectorAll('.ak-s');
      for (var i = 0; i < all.length; i++) {
        var on = !!held && all[i].dataset.key === held.key;
        all[i].classList.toggle('on', on);
        all[i].setAttribute('aria-pressed', on ? 'true' : 'false');
      }
      holdSlot.innerHTML = '';
      if (held) {
        holdSlot.appendChild(
          h(
            'div',
            { class: 'ak-held' },
            h('div', { class: 'tx' }, h('b', null, C.room.hold), h('span', null, rb(held))),
            h('button', { type: 'button', 'aria-label': '×', onclick: function () { setHeld(null); ta.focus(); } }, '×')
          )
        );
      }
    }

    var flash = h('div', { class: 'ak-flash', role: 'status' });
    var hint = seenHold() ? null : h('p', { class: 'ak-hint' }, C.room.holdHint);
    var endBtn = h('button', { class: 'ak-btn', type: 'button', onclick: finish }, C.room.end);
    var top = h(
      'div',
      { class: 'ak-top' },
      h('div', { class: 'grow' }, h('span', { class: 'ak-name' }, seat.name), h('span', { class: 'ak-wname' }, work.t)),
      h('a', { class: 'ak-link', href: '#/read/' + work.id }, C.room.read),
      endBtn
    );

    var log = h('div', { class: 'ak-log', 'aria-live': 'polite', 'aria-relevant': 'additions' });
    var holdSlot = h('div');
    var ta = h('textarea', { rows: 2, placeholder: C.room.ph, 'aria-label': C.room.ph });
    var send = h('button', { class: 'ak-btn solid', type: 'button', disabled: true }, C.room.ask);
    var row = h('div', { class: 'row' });
    var mic = null;
    var recog = null;
    if (SR) {
      mic = h('button', { class: 'ak-btn line', type: 'button' }, C.room.voice);
      row.appendChild(mic);
    }
    row.appendChild(send);
    var comp = h('div', { class: 'ak-comp' }, h('div', { class: 'ak-comp-in' }, flash, holdSlot, ta, row));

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
        var s = h('span', { class: 'ak-s', role: 'button', tabindex: '0', title: C.room.hold, 'aria-pressed': 'false', dataset: { key: 'note:' + i } }, n);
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
      if (hint) log.appendChild(hint);
    } else {
      (seat.intro || []).forEach(function (pid, i) {
        log.appendChild(leaf(work.id, pid, { hold: setHeld, pi: 0, join: i > 0, noLink: i < seat.intro.length - 1 }));
      });
      if (hint) log.appendChild(hint);
    }

    function shownIds() {
      var ids = seat.notes ? [] : (seat.intro || []).slice();
      if (rec) rec.turns.forEach(function (t) { ids = ids.concat(t.hits); });
      return ids;
    }

    /* 문답 하나. 물음 줄은 먼저 놓고, 작품의 대목은 찾은 뒤에 채운다 */
    function turnHead(q, anchor) {
      var box = h('section', { class: 'ak-turn' });
      box.appendChild(h('div', { class: 'ak-q' }, anchor ? h('span', { class: 'held' }, rb(anchor)) : null, q));
      return box;
    }
    function fillTurn(box, t) {
      /* b-exam(시험 말)·b-gap(따지는 말)은 작품의 빈자리 목록에 없는 엔진의 표시다 */
      var blank = t.blank ? blankOf(work, t.blank) || (t.blank === 'b-exam' || t.blank === 'b-gap' ? {} : null) : null;
      var picked = t.picked || [];
      if (t.notes && t.notes.length && seat.notes) {
        box.appendChild(h('p', { class: 'ak-notehead' }, C.room.noteHead));
        box.appendChild(noteList(t.notes));
        return;
      }
      if (t.back && t.hits.length) {
        box.appendChild(h('p', { class: 'ak-notehead ak-around' }, C.room.back));
        box.appendChild(leaf(work.id, t.hits[0], { hold: setHeld, pi: t.pi && t.pi[0] != null ? t.pi[0] : 0, fold: true }));
        box.appendChild(h('p', { class: 'ak-line' }, C.room.blank));
      } else if (t.hits.length) {
        if (t.last) box.appendChild(h('p', { class: 'ak-notehead ak-around' }, C.room.last));
        if (t.around) box.appendChild(h('p', { class: 'ak-notehead ak-around' }, C.room.around));
        t.hits.forEach(function (pid, i) {
          box.appendChild(leaf(work.id, pid, { hold: setHeld, pi: t.pi && t.pi[i] != null ? t.pi[i] : 0 }));
        });
      } else if (blank) {
        box.appendChild(h('p', { class: 'ak-line' }, C.room.blank));
        if (blank.near) {
          box.appendChild(h('p', { class: 'ak-notehead', style: { margin: '12px 0 0 14px' } }, C.room.near));
          box.appendChild(leaf(work.id, blank.near, { hold: setHeld, pi: 0 }));
        }
      } else if (!picked.length) {
        box.appendChild(h('p', { class: 'ak-line' }, C.room.none));
      }
      picked.forEach(function (pid) {
        box.appendChild(leaf(work.id, pid, { hold: setHeld, pi: 0, tag: C.room.picked }));
      });
      var pickBtn = null;
      if (!blank) {
        pickBtn = h(
          'button',
          {
            class: 'ak-btn',
            type: 'button',
            onclick: function () {
              go('#/read/' + work.id + '?pick=1&rec=' + rec.id + '&t=' + rec.turns.indexOf(t));
            }
          },
          C.room.pick
        );
      }
      /* 대목이 나온 답에도 처음부터 내 읽기를 적는 길이 있다: '이 대목이 아니다' 곁에 '작품이 말하지 않은 곳으로 남기기'(둘 다 같은 읽기 칸을 연다) */
      var found = t.hits.length || picked.length;
      box.appendChild(gapArea(t, !!blank, found ? C.room.gap : C.room.noneKeep, pickBtn, found && !blank ? C.room.noneKeep : null));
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

    function gapArea(t, isBlank, label, pickBtn, label2) {
      var wrap = h('div', { class: 'ak-gapwrap' });
      var pair = label === C.room.noneKeep;
      var editing = isBlank;
      function paint() {
        wrap.innerHTML = '';
        var saved = isBlank ? !!t.reading : t.gap;
        if (saved && !(isBlank && editing && !t.reading)) {
          wrap.appendChild(h('div', { class: 'ak-mine' }, h('span', { class: 'cap' }, C.rec.gaps), t.reading || ''));
          if (pickBtn) wrap.appendChild(h('div', { class: 'ak-tools', style: { marginLeft: '14px' } }, pickBtn));
          return;
        }
        if (editing) {
          var gta = h('textarea', { placeholder: C.room.gapPh, 'aria-label': C.room.gapPh });
          gta.value = t.reading || '';
          var keep = h(
            'button',
            {
              class: 'ak-btn solid',
              type: 'button',
              onclick: function () {
                var v = gta.value.trim();
                if (isBlank && !v) return;
                t.reading = v;
                if (!isBlank) t.gap = true;
                store.save(rec);
                editing = false;
                paint();
              }
            },
            C.room.gapSave
          );
          if (isBlank) {
            gta.addEventListener('input', function () {
              t.reading = gta.value;
              store.save(rec);
            });
          }
          /* 물음 칸에 가리지 않게 */
          gta.addEventListener('focus', function () {
            setTimeout(function () { ensureVisible(gta.parentNode); }, 250);
          });
          wrap.appendChild(h('div', { class: 'ak-gapbox' }, gta, h('div', { class: 'row' }, keep)));
          if (pickBtn) wrap.appendChild(h('div', { class: 'ak-tools', style: { marginLeft: '14px' } }, pickBtn));
          return;
        }
        var row = h('div', { class: 'ak-tools' + (pair ? ' pair' : '') + (label === C.room.gap ? ' weak' : ''), style: { marginLeft: '14px' } });
        var openEdit = function () {
          editing = true;
          paint();
          /* 초점은 물음 칸에. 읽기 칸은 학생이 직접 눌러야 초점이 간다 */
          if (!coarse) ta.focus();
          ensureVisible(wrap);
        };
        row.appendChild(h('button', { class: 'ak-btn', type: 'button', onclick: openEdit }, label));
        if (label2) row.appendChild(h('button', { class: 'ak-btn', type: 'button', onclick: openEdit }, label2));
        if (pickBtn) row.appendChild(pickBtn);
        wrap.appendChild(row);
      }
      paint();
      return wrap;
    }

    if (rec) rec.turns.forEach(function (t) { log.appendChild(renderTurn(t)); });

    /* 묻기 */
    function sync() {
      send.disabled = busy || !ta.value.trim();
    }
    /* 물음 칸이 아래에 붙어 있으니, 그 위로 다 보이게 한다 */
    function ensureVisible(el) {
      var limit = window.innerHeight - comp.offsetHeight - 12;
      var r = el.getBoundingClientRect();
      var by = 0;
      if (r.bottom > limit) by = r.bottom - limit;
      if (r.top - by < 8) by = r.top - 8;
      if (by) window.scrollBy({ top: by, behavior: reduced ? 'auto' : 'smooth' });
    }
    /* 새 문답: 물음 줄이 보이되, 끝이 물음 칸 위로 다 보이게 */
    function scrollTo(el) {
      var top = el.getBoundingClientRect().top + window.pageYOffset - 12;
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
      held = null;
      paintHeld();
      sync();
      scrollTo(box);
      A.find(seatId, q, ctx).then(
        function (r) {
          if (!rec) rec = store.add(seatId);
          var t = {
            q: q,
            anchor: anchor,
            hits: r.hits.map(function (x) { return x.id; }),
            pi: r.hits.map(function (x) { return x.paraIdx && x.paraIdx.length ? x.paraIdx[0] : -1; }),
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
          busy = false;
          sync();
          if (!coarse && (!document.activeElement || document.activeElement === document.body || document.activeElement === send)) ta.focus();
          setTimeout(function () { scrollTo(box); }, 30);
        },
        function () {
          busy = false;
          sync();
        }
      );
    }
    send.addEventListener('click', submit);
    ta.addEventListener('input', sync);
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

    var emptyTimer = null;
    function finish() {
      if (!rec || !rec.turns.length) {
        flash.textContent = C.room.empty;
        clearTimeout(emptyTimer);
        emptyTimer = setTimeout(function () { flash.textContent = ''; }, 2600);
        return;
      }
      rec.done = true;
      store.save(rec);
      go('#/rec/' + rec.id);
    }
    onLeave(function () { clearTimeout(emptyTimer); });

    mount(h('div', { class: 'ak-shell' }, top, tph, tbox, log, comp), !!rec);
    sync();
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
    mount(
      h(
        'div',
        { class: 'ak-shell ak-rec' },
        h('div', { class: 'ak-top' }, brand()),
        h('h1', null, C.home.past),
        h('ul', { class: 'ak-list' }, items)
      )
    );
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
            delBtn.style.color = '#9a2f22';
            delBtn.style.textDecorationColor = '#9a2f22';
            setTimeout(function () {
              delArmed = false;
              delBtn.style.color = '';
              delBtn.style.textDecorationColor = '';
            }, 4000);
            return;
          }
          store.remove(r.id);
          go('#/');
        }
      },
      C.rec.del
    );

    mount(
      h(
        'div',
        { class: 'ak-shell ak-rec' },
        h('div', { class: 'ak-top' }, brand()),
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
          h('a', { class: 'ak-btn line', href: App.world ? '#/works' : '#/' }, C.rec.home),
          delBtn
        )
      )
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
  function route() {
    leave();
    var raw = location.hash.replace(/^#/, '') || '/';
    var q = raw.indexOf('?');
    var path = q >= 0 ? raw.slice(0, q) : raw;
    var query = q >= 0 ? raw.slice(q + 1) : '';
    var parts = path.split('/').filter(Boolean).map(decodeURIComponent);
    /* 만약에 놀이(App.world)가 있으면 먼저 본다. 첫 화면('#/')과 '#/w/…' 는 그쪽 것이고, 작품 목록은 '#/works' 다 */
    if (App.world && App.world.leave) App.world.leave();
    if (App.poem && App.poem.leave) App.poem.leave();
    if (App.world && App.world.route && App.world.route(parts, query)) return;
    if (App.poem && App.poem.route && App.poem.route(parts, query)) return;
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
