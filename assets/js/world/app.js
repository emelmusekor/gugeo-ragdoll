/* 국어하니 · "만약에" 놀이 화면. 화면 글은 lines.js(App.world.copy)에서만 온다.
   #/                 첫 화면
   #/w/<id>           짓는 화면
   #/w/<id>/page      세상 화면
   ask 의 길잡이가 App.world.leave() 와 App.world.route(parts, query) 를 먼저 부른다. */
(function () {
  var App = window.App;
  var W = App.world;
  var C = W.copy;
  var E = W.engine;
  var S = W.store;
  var h = App.h;
  var app = document.getElementById('app');

  var reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var coarse = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  var micDead = false; // 시작하다 실패하거나 권한이 막히면 그 화면이 열려 있는 동안 말로 하기 단추를 감춘다

  /* 옛 화면으로 가는 작은 줄(ask 첫 화면 맨 아래에 있던 것과 같은 이름) */
  var OLD = [
    { href: 'seat.html', label: '자리' },
    { href: 'handbook.html', label: '국어 공책' },
    { href: 'archive.html', label: '문학 서고' },
    { href: 'escape.html', label: '방탈출' },
    { href: 'exam.html', label: '수능 지문' },
    { href: 'maru.html', label: '낱말 놀이' },
    { href: 'talk.html', label: '하니와 말하기' }
  ];
  /* 벽에서 두 칸을 차지하는 물건 */
  /* 짧은 글을 크게 보이는 물건: 답이 서른 자를 넘으면 그 물건 안에서 글 단계를 하나 낮추고 왼쪽 정렬한다(클래스 ww-lg) */
  var BIGTEXT = { nametag: 1, price: 1, cover: 1, calendar: 1, sign: 1, ad: 1 };
  var LONG_AT = 30;
  function isLong(it) {
    return !!it && !it.hole && !!BIGTEXT[E.drawKind(it)] && Array.from(String(E.bodyOf(it).a || '')).length > LONG_AT;
  }
  var WIDE = { news: 1, law: 1, letter: 1, history: 1, postcard: 1, diary: 1, calendar: 1, ad: 1, price: 1, song: 1, menu: 1, greet: 1, nag: 1, dict: 1, scene: 1, job: 1, warn: 1, school: 1, excerpt: 1, plain: 1 };   // 휴대폰의 두 칸 벽에서 한 줄을 다 쓰는 물건(글이 한 낱말씩 꺾이지 않게)

  /* ───────── 바닥 ───────── */
  var cleanups = [];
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
    document.body.classList.remove('ww-on');
    micDead = false;
  }
  /* 열려 있는 답 칸에서 초점을 잃은 채(빈 곳을 눌러서) 글을 치면 그 글이 어디에도 안 들어간다. 초점이 본문 자리에 있을 때 글자 키가 오면 열린 답 칸으로 초점을 옮긴다 */
  function openFld() {
    var fld = document.querySelector('.ww-sheet textarea, .ww-sheet input.ww-fld, .ww-zone .ww-ask textarea');
    return fld && !fld.disabled && fld.offsetParent ? fld : null;
  }
  document.addEventListener('keydown', function (ev) {
    if (!document.body.classList.contains('ww-on') || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    if (ev.isComposing || ev.keyCode === 229) return;   // 한글 입력기가 쓰는 중이면 건드리지 않는다
    var ae = document.activeElement;
    if (ae && ae !== document.body && ae !== document.documentElement) return;
    if (!(ev.key && ev.key.length === 1) && ev.key !== 'Process') return;
    var fld = openFld();
    if (!fld) return;
    try { fld.focus({ preventScroll: true }); } catch (e) {}
  }, true);
  /* 답 칸이 열려 있는데 초점이 문서(body)로 빠지면 글자 키를 기다리지 않고 바로 답 칸으로 되돌린다(다른 칸·단추·링크로 간 것은 그대로) */
  document.addEventListener('focusout', function (ev) {
    if (!document.body.classList.contains('ww-on') || !ev.target || !/^(TEXTAREA|INPUT)$/.test(ev.target.tagName)) return;
    setTimeout(function () {
      if (!document.body.classList.contains('ww-on') || !document.hasFocus()) return;
      var ae = document.activeElement;
      if (ae && ae !== document.body && ae !== document.documentElement) return;
      var fld = openFld();
      if (fld) try { fld.focus({ preventScroll: true }); } catch (e) {}
    }, 0);
  }, true);
  function go(hash) {
    location.hash = hash;
  }
  function mount(node) {
    app.innerHTML = '';
    app.appendChild(node);
    window.scrollTo(0, 0);
    document.body.classList.add('ww-on');
  }
  function setTitle(t) {
    document.title = '국어하니' + (t ? ' · ' + t : '');
  }
  function brand() {
    return h('a', { class: 'ww-brand', href: '#/' }, (App.config && App.config.brand) || '국어하니');
  }
  function later(fn, ms) {
    var t = setTimeout(fn, ms);
    onLeave(function () { clearTimeout(t); });
    return t;
  }
  /* 칸을 살짝 흔든다(문구 없이) */
  function bad(el) {
    el.classList.remove('ww-bad');
    void el.offsetWidth;
    el.classList.add('ww-bad');
    setTimeout(function () { el.classList.remove('ww-bad'); }, 700);
  }
  /* 칸이 받지 않는 말(욕설)을 적었을 때: 흔들리고, 칸 아래에 안내 한 줄이 3초 보인다. host 는 안내를 붙일 칸 묶음 */
  var noteT = null;
  function refuse(el, host) {
    bad(el);
    var box = host || el;
    var old = document.querySelector('.ww-nope');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    clearTimeout(noteT);
    if (!box.parentNode) return;
    var n = h('p', { class: 'ww-nope', role: 'status' }, C.home.no);
    box.parentNode.insertBefore(n, box.nextSibling);
    noteT = setTimeout(function () {
      if (n.parentNode) n.parentNode.removeChild(n);
    }, 3000);
    onLeave(function () { clearTimeout(noteT); });
  }
  function cardOf(it) {
    var base = E.findCard(it.card);
    var c = { id: it.card, q: it.q, kind: it.kind };
    if (base && base.two) c.two = base.two.slice();
    if (it.parent) c.parent = it.parent;
    if (it.pair) c.clash = it.pair.slice();
    if (it.back && it.parent) c.again = it.parent;
    if (it.from) c.guest = it.from;
    if (it.fromItem) c.guestA = it.fromItem;
    return c;
  }
  /* 부딪치기 카드 위의 두 답(따옴표, 한 줄 말줄임, 물건 종류를 알 수 있게 작은 표시)과 손님 카드 위의 다른 세상의 한 줄 */
  /* swap(slot) 을 주면 두 답 조각을 저마다 누를 수 있다(누르면 그 답이 다음 후보로. 새 짝 [id, id] 를 돌려주고, 바꿀 것이 없으면 null).
     조각은 카드 단추 안에 있으니 누른 것이 카드를 고르는 것으로 번지지 않게 한다 */
  function pairLines(w, ids, cls, swap, alt) {
    var box = h('span', { class: 'ww-pair' + (cls ? ' ' + cls : '') });
    ids = (ids || []).slice();
    function paint() {
      box.innerHTML = '';
      ids.forEach(function (id, slot) {
        var it = E.byId(w, id);
        if (!it || it.hole || !it.a) return;
        var t = (W.kinds[it.kind] || {}).label;
        /* 바꿀 후보가 있는 조각만 눌러 바꿀 수 있어 보인다(작은 테두리, 오른쪽 끝의 ⇄). 두 줄까지 다 보이고 그래도 넘치면 말줄임 */
        var other = alt || E.swapPair;
        var can = !!swap && other(w, ids, slot).join('|') !== ids.join('|');
        var pq = h('span', { class: 'ww-pq' + (can ? ' ww-swap' : ''), dataset: { kind: it.kind } }, t ? h('i', { class: 'ww-pk' }, t) : null, h('span', { class: 'ww-pt' }, quote(it.why ? E.bodyOf(it).a : it.a, 120)));
        if (can) {
          /* 조각의 글과 카드의 나머지는 어디를 눌러도 그 카드를 고른다. 조각을 바꾸는 것은 ⇄ 표시뿐 */
          var sw = h('span', { class: 'ww-sw', role: 'button', tabindex: '0' }, '⇄');
          var turn = function (ev) {
            ev.stopPropagation();
            ev.preventDefault();
            var np = swap(slot);
            if (!np || np.join('|') === ids.join('|')) return;
            ids = np.slice();
            paint();
            /* 마흔셋째: 눌러서 바꿨고 같은 카드에 답 칸이 열려 있으면 초점은 답 칸으로 돌아간다(자판으로 바꿨으면 ⇄ 에 그대로) */
            var fld = null;
            if (ev.type === 'click') {
              for (var up = box.parentNode, lv = 0; up && !fld && lv < 6; up = up.parentNode, lv++) fld = up.querySelector ? up.querySelector('.ww-fld') : null;
            }
            if (fld) {
              fld.focus({ preventScroll: true });
              return;
            }
            var again = box.children[slot] && box.children[slot].querySelector('.ww-sw');
            if (again) again.focus({ preventScroll: true });
          };
          sw.addEventListener('click', turn);
          sw.addEventListener('keydown', function (ev) {
            if (ev.key === 'Enter' || ev.key === ' ') turn(ev);
            else ev.stopPropagation();
          });
          pq.appendChild(sw);
        }
        box.appendChild(pq);
      });
    }
    paint();
    return box.firstChild ? box : null;
  }
  function guestLine(id, cls, ans, kind) {
    var g = id ? S.get(id) : null;
    if (!g) return null;
    var line = h('span', { class: 'ww-gl' + (cls ? ' ' + cls : '') }, C.home.lead + ' ' + clip(g.if, 40));
    if (!ans) return line;
    var t = (W.kinds[kind] || {}).label;
    var q = h('span', { class: 'ww-pair ww-gq' + (cls ? ' ' + cls : '') }, h('span', { class: 'ww-pq', dataset: { kind: kind || '' } }, t ? h('i', { class: 'ww-pk' }, t) : null, h('span', { class: 'ww-pt' }, quote(ans, 40))));
    return h('span', { class: 'ww-gbox' }, line, q);
  }
  /* 다시 물기 카드 위의 옛 답 하나: 누르면 다음 후보 답으로 */
  function againAlt(w, ids) {
    return [E.swapAgain(w, ids[0])];
  }
  function topNode(w, c, swap) {
    if (c.clash) return pairLines(w, c.clash, '', swap);
    if (c.again) return pairLines(w, [c.again], '', swap, againAlt);
    if (c.guest) return guestLine(c.guest, '', c.guestA, c.guestK);
    return null;
  }
  /* 빈 곳을 채우기로 열 때 위에 같이 보일 것: 받아 주는 물음이 열리면 막혔던 원래 물음, 원래 물음이 열리면 그 줄기의 바로 앞 답(있으면) */
  function fillEcho(w, it) {
    var p = it && it.parent ? E.byId(w, it.parent) : null;
    if (!p) return '';
    if (p.hole) return p.q ? quote(p.q, 60) : '';
    return !p.hole && p.a ? quote(p.why || p.a, 40) : '';
  }
  /* 방금 한 답을 카드 위에 작게 보일 때: 따옴표 속 한 줄, 길면 말줄임 */
  function clip(s, n) {
    var a = Array.from(String(s == null ? '' : s).replace(/\s+/g, ' ').trim());
    return a.length > n ? a.slice(0, n).join('') + '…' : a.join('');
  }
  function quote(s, n) {
    return '“' + clip(s, n) + '”';
  }
  /* 물고 늘어지는 카드가 문 답(그 앞 물건의 답). 없으면 '' */
  function echoOf(w, card) {
    if (!card || !card.bite || !card.parent) return '';
    var p = E.byId(w, card.about || card.parent);   // about: 앞선 답에서 낱말을 가져온 물음이면 그 옛 답
    /* 받아 주는 물음(rescue)은 막혔던 원래 물음 글을 같은 자리에 같은 생김새로 놓는다(마흔셋째) */
    if (card.from === 'rescue' && p && p.hole) return p.q ? quote(p.q, 60) : '';
    /* 원문을 다시 보니, 아까 답에서 고치고 싶은 데가 있어?(la-fix): 고쳐질 답은 원문을 찾기 전의 답(방금 답의 부모)이다 */
    if (card.id === 'la-fix' && p && p.parent) {
      var fixed = E.byId(w, p.parent);
      if (fixed && !fixed.hole && fixed.a) p = fixed;
    }
    /* 방금 답의 마지막 글: 왜냐면이 있으면 그것 */
    return p && !p.hole && p.a ? quote(p.why || p.a, 40) : '';
  }
  /* 칸을 넘기 전에 남은 글자 수(스무 자 아래일 때만, 숫자만) */
  function counted(el, max, cls) {
    var n = h('span', { class: 'ww-cnt', 'aria-hidden': 'true' });
    var upd = function () {
      /* 붙여 넣어 넘친 글은 잘라 낸다 */
      if (Array.from(el.value).length > max) el.value = E.cut(el.value, max);
      var left = max - Array.from(el.value).length;
      if (left < 20) {
        n.textContent = String(Math.max(left, 0));
        n.classList.add('on');
      } else {
        n.textContent = '';
        n.classList.remove('on');
      }
    };
    el.addEventListener('input', upd);
    var box = h('div', { class: 'ww-fw' + (cls ? ' ' + cls : '') }, el, n);
    box.upd = upd;
    return box;
  }
  function blocked(t) {
    return !!(W.words && W.words.blocked(t));
  }
  function visible(el) {
    var r = el.getBoundingClientRect();
    if (r.top < 8 || r.bottom > window.innerHeight - 8) {
      el.scrollIntoView({ block: 'center', behavior: reduced ? 'auto' : 'smooth' });
    }
  }

  /* 벽: 좁은 것과 넓은 것이 섞여도 빈틈이 덜 나게, 물건마다 키에 맞춰 줄 수를 준다(4px 줄). 인쇄에서는 안 쓴다 */
  var ROW = 4;
  var GAPY = 26;
  /* 학생의 벽: 빈 곳은 가장 새 것 하나만 보인다(E.wallHidden). 줄기 안에서 보이는 첫 물건은 실 없이 맨 앞으로 */
  function paintHoles(wall) {
    var w = wall.__fold;
    if (!w) return;
    var hid = E.wallHidden(w);
    var gs = wall.children;
    for (var g = 0; g < gs.length; g++) {
      var os = gs[g].children;
      var seen = false;
      for (var k = 0; k < os.length; k++) {
        var o = os[k];
        if (!o.classList || !o.classList.contains('ww-o')) continue;
        var off = !!hid[parseInt(o.dataset.i, 10)];
        o.classList.toggle('ww-off', off);
        o.classList.toggle('ww-lead', !off && !seen);
        if (!off) seen = true;
      }
      gs[g].classList.toggle('ww-off', !seen);
    }
  }
  function fit(wall) {
    paintHoles(wall);
    var kids = wall.children;
    for (var i = 0; i < kids.length; i++) {
      var k = kids[i];
      var dy = parseFloat(k.style.getPropertyValue('--dy')) || 0;
      var v = 'span ' + Math.max(1, Math.ceil((k.offsetHeight + dy + GAPY) / ROW));
      if (k.style.gridRowEnd !== v) k.style.gridRowEnd = v;
    }
  }
  function watchWall(wall) {
    fit(wall);
    if (window.ResizeObserver) {
      var ro = new ResizeObserver(function () { fit(wall); });
      ro.observe(wall);
      onLeave(function () { ro.disconnect(); });
    }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { fit(wall); });
  }
  /* 물건이 답 칸 자리에서 벽으로 내려앉는다(0.6초). from 은 답 칸이 있던 자리 */
  function descend(node, from) {
    if (reduced || !from || !node.animate) return;
    var to = node.getBoundingClientRect();
    var dx = from.left + from.width / 2 - (to.left + to.width / 2);
    var dy = from.top + from.height / 2 - (to.top + to.height / 2);
    var cs = getComputedStyle(node);
    var rot = parseFloat(cs.getPropertyValue('--rot')) || 0;
    var sc = parseFloat(cs.getPropertyValue('--sc')) || 1;
    var at = function (x, y, r, k, o) {
      return { opacity: o, transform: 'translate(' + x + 'px,' + y + 'px) rotate(' + r + 'deg) scale(' + k + ')' };
    };
    var a = node.animate(
      [
        Object.assign(at(dx, dy, rot + 7, sc * 0.55, 0), { offset: 0 }),
        Object.assign(at(dx * 0.82, dy * 0.82, rot + 4, sc * 0.75, 1), { offset: 0.16 }),
        Object.assign(at(0, 3, rot, sc * 1.04, 1), { offset: 0.82 }),
        Object.assign(at(0, 0, rot, sc, 1), { offset: 1 })
      ],
      { duration: 600, easing: 'cubic-bezier(0.3, 0.7, 0.35, 1)' }
    );
    void a;
  }

  /* ───────── 물건 ───────── */
  function lab(kind, cls) {
    var t = (W.kinds[kind] || {}).label;
    return t ? h('span', { class: cls || 'ww-lab' }, t) : null;
  }
  function tx(t, cls) {
    return h('p', { class: cls || 'ww-tx' }, t);
  }
  var LABELED = { news: 1, price: 1, job: 1, warn: 1, law: 1, menu: 1, museum: 1, calendar: 1, nametag: 1, ad: 1, sign: 1, school: 1, letter: 1, history: 1 };   // 앞면에 머리말이 따로 보이는 물건
  /* 물건 앞면. 글은 모두 textContent 로 들어간다 */
  function face(it) {
    var k = E.drawKind(it);   // 짧아야 하는 물건에 긴 답이 들어왔으면 쪽지로 그린다(저장된 kind 는 그대로)
    /* 왜? 를 받은 물건은 답과 왜냐면이 한 글로 이어져 본문 자리에 들어간다 */
    var body = E.bodyOf(it);
    var a = body.a;
    /* 머리말(딱지)을 따로 보이는 물건에서 답 첫머리가 그 머리말과 겹치면(`제1조` 물건에 `제1조 …`) 한 번만 보인다 */
    if (LABELED[k]) a = E.stripLabel(k, a);
    var out = [];
    switch (k) {
      case 'news':
        out.push(lab(k, 'ww-tag'), h('div', { class: 'ww-band' }, tx(a)));
        break;
      case 'dict':
        out.push(
          h('p', { class: 'ww-hd' }, h('b', { class: 'ww-w' }, '「' + a + '」')),
          body.a2 ? h('p', { class: 'ww-df' }, h('span', { class: 'ww-n' }, '1.'), body.a2) : null
        );
        break;
      case 'proverb':
        var f = E.scrollFit(Array.from(a).length);
        out.push(
          h('span', { class: 'ww-rod' }),
          h('div', { class: 'ww-cloth' }, h('div', { class: 'ww-paper' }, h('p', { class: 'ww-vt', style: { fontSize: f.fs + 'px', height: f.h + 'px' } }, a))),
          h('span', { class: 'ww-rod' })
        );
        break;
      case 'price':
        out.push(h('span', { class: 'ww-eyelet' }), lab(k), tx(a), h('span', { class: 'ww-bar' }));
        break;
      case 'job':
        out.push(h('div', { class: 'ww-head' }, W.kinds.job.label), tx(a), h('div', { class: 'ww-tabs' }, [1, 2, 3, 4, 5].map(function () { return h('span'); })));
        break;
      case 'warn':
        out.push(h('div', { class: 'ww-head' }, h('span', { class: 'ww-tri' }, '!'), W.kinds.warn.label), tx(a));
        break;
      case 'law':
        var lh = E.lawHead(a);   // 답이 다른 조 번호로 시작하면 그것이 머리말
        out.push(h('p', { class: 'ww-tx' }, h('b', { class: 'ww-art' }, lh ? lh.head : W.kinds.law.label), ' ' + (lh ? lh.rest : a)));
        break;
      case 'menu':
        out.push(
          h('div', { class: 'ww-head' }, W.kinds.menu.label),
          h('ul', { class: 'ww-rows' }, E.menuRows(a).map(function (r) { return h('li', null, r); }))
        );
        break;
      case 'diary':
        out.push(
          E.hasDate(a) ? h('div', { class: 'ww-date' }, [C.diary.m, C.diary.d, C.diary.w].map(function (t) { return h('span', null, h('i'), t); })) : null,
          h('div', { class: 'ww-sky', 'aria-hidden': 'true' }, h('em'), h('em'), h('em'), h('em')),
          tx(a)
        );
        break;
      case 'museum':
        out.push(
          h('div', { class: 'ww-stage', 'aria-hidden': 'true' }, h('span', { class: 'ww-dome' }), h('span', { class: 'ww-pedestal' })),
          h('div', { class: 'ww-plate' }, h('span', { class: 'ww-no', 'aria-hidden': 'true' }), lab(k), tx(a))
        );
        break;
      case 'postcard':
        out.push(
          h('div', { class: 'ww-msg' }, tx(a)),
          h('div', { class: 'ww-addr' }, h('span', { class: 'ww-stamp' }), h('span', { class: 'ww-mark' }), h('i'), h('i'), h('i'))
        );
        break;
      case 'song':
        var notes = h('div', { class: 'ww-staff', 'aria-hidden': 'true' });
        [[12, 3], [30, 2], [48, 1], [66, 2], [84, 0]].forEach(function (p) {
          notes.appendChild(h('span', { class: 'ww-note', style: { left: p[0] + '%', '--y': p[1] } }));
        });
        out.push(notes, tx(a));
        break;
      case 'calendar':
        out.push(h('div', { class: 'ww-cap' }, h('span', { class: 'ww-ring' }), lab(k), h('span', { class: 'ww-ring' })), tx(a));
        break;
      case 'nametag':
        var ns = E.nameSplit(a);   // 앞쪽 열네 자 안에서 문장이 끊기면 그 앞이 이름, 나머지는 그 아래 작은 글
        out.push(h('div', { class: 'ww-band' }, lab(k, 'ww-lab'), h('span', { class: 'ww-slot' })), ns ? tx(ns.name, 'ww-tx ww-nm ww-nm1') : tx(a, 'ww-tx ww-nm'));
        if (ns) out.push(tx(ns.rest, 'ww-nr'));
        break;
      case 'cover':
        var cn = Array.from(a).length;
        out.push(
          h('span', { class: 'ww-spine', 'aria-hidden': 'true' }),
          h('span', { class: 'ww-gold top', 'aria-hidden': 'true' }),
          h('p', cn > LONG_AT ? { class: 'ww-cvt' } : { class: 'ww-cvt', style: { fontSize: (cn <= 14 ? 22 : 18) + 'px' } }, a),
          h('span', { class: 'ww-cvby', 'aria-hidden': 'true' }),
          h('span', { class: 'ww-gold bot', 'aria-hidden': 'true' })
        );
        break;
      case 'scene':
        /* 필름 한 칸: 답은 그 장면의 자막. art 는 나중에 그림이 들어올 자리 */
        out.push(
          h(
            'div',
            { class: 'ww-film' },
            h('span', { class: 'ww-perf', 'aria-hidden': 'true' }),
            h('div', { class: 'ww-frame' }, h('span', { class: 'ww-pic-art', 'aria-hidden': 'true' }), h('p', { class: 'ww-cap' }, a)),
            h('span', { class: 'ww-perf', 'aria-hidden': 'true' })
          )
        );
        break;
      case 'excerpt':
        /* 책에서 찢지 않고 접어 둔 한 쪽: 답에 형광펜 밑줄 */
        out.push(
          h('span', { class: 'ww-dogear', 'aria-hidden': 'true' }),
          h('p', { class: 'ww-pgtx' }, h('mark', { class: 'ww-hi' }, a)),
          h('span', { class: 'ww-pgno', 'aria-hidden': 'true' })
        );
        break;
      case 'ad':
      case 'sign':
      case 'school':
      case 'letter':
      case 'history':
        out.push(lab(k), tx(a));
        break;
      default: /* greet nag plain */
        /* 쪽지(옆 사람이 물은 것, 선생님 물음, 서버 물음의 답)는 그 물음을 윗줄에 작게 */
        if (k === 'plain' && it.q) out.push(h('p', { class: 'ww-pql' + (it.by === 'teacher' ? ' ww-pql-t' : '') }, clip(it.q, 40)));
        out.push(tx(a));
    }
    if (body.a2 && k !== 'dict') out.push(tx(body.a2, 'ww-tx ww-tx2'));
    return out;
  }

  function flip(el) {
    var on = el.classList.contains('ww-flipped');
    var set = function () {
      el.classList.toggle('ww-flipped', !on);
      el.setAttribute('aria-pressed', on ? 'false' : 'true');
    };
    if (reduced) return set();
    el.classList.add('ww-turning');
    setTimeout(function () {
      set();
      el.classList.remove('ww-turning');
      el.classList.add('ww-turnin');
      setTimeout(function () { el.classList.remove('ww-turnin'); }, 180);
    }, 130);
  }

  /* 물건 위에 작게 붙는 것: 부딪친 두 답(두 줄), 손님이 온 다른 세상의 한 줄(누르면 그 세상으로) */
  function tagsOf(w, it) {
    var box = null;
    if (it.pair || it.pairText) {
      var lines = [];
      /* 교실 방의 선생님 화면에는 그 학생의 다른 물건이 없을 수 있어, 올라온 pairText 가 있으면 그것을 쓴다 */
      var texts = Array.isArray(it.pairText) ? it.pairText.slice(0, 2) : [];
      if (!texts.length && it.pair) {
        it.pair.forEach(function (id) {
          var p = E.byId(w, id);
          if (p && !p.hole && p.a) texts.push(p.why ? E.bodyOf(p).a : p.a);
        });
      }
      texts.forEach(function (t) { if (t) lines.push(h('span', { class: 'ww-tg' }, clip(t, 30))); });
      if (lines.length) box = h('span', { class: 'ww-tags ww-tags-pair' }, lines);
    }
    if (it.from || it.fromIf || it.fromItem) {
      var g = it.from ? S.get(it.from) : null;
      var lead = g ? g.if : it.fromIf;
      var kids = [];
      if (g) {
        var a = h('a', { class: 'ww-tg ww-tg-go', href: '#/w/' + g.id + '/page' }, C.home.lead + ' ' + clip(lead, 30));
        a.addEventListener('click', function (ev) { ev.stopPropagation(); });
        a.addEventListener('keydown', function (ev) { ev.stopPropagation(); });
        kids.push(a);
      } else if (lead) kids.push(h('span', { class: 'ww-tg' }, C.home.lead + ' ' + clip(lead, 30)));
      if (it.fromItem) kids.push(h('span', { class: 'ww-tg ww-tg-q' }, '“' + clip(it.fromItem, 30) + '”'));
      if (kids.length) box = h('span', { class: 'ww-tags' }, kids);
    }
    return box;
  }

  /* 벽에 붙는 물건 하나. o: { born, onHole(i) } */
  function objectNode(w, it, i, o) {
    o = o || {};
    var j = E.jitter(w.id, i);
    var lg = isLong(it);
    var dk = E.drawKind(it);
    var split = !it.hole && dk === 'nametag' && !!E.nameSplit(E.bodyOf(it).a);
    var cls = 'ww-o ww-k-' + dk + (it.hole ? ' ww-hole' : '') + (lg ? ' ww-lg' : '') + (split ? ' ww-split' : '') + ((WIDE[dk] || lg) ? ' wide' : '') + (o.born && !reduced ? ' ww-born' : '');
    var el = h('div', {
      class: cls,
      role: 'button',
      tabindex: '0',
      dataset: { i: String(i), kind: dk },
      style: { '--rot': String(j.rot), '--sc': String(j.sc), '--dy': String(j.dy) }
    });
    var inner = h('div', { class: 'ww-in' });
    var tags = it.hole ? null : tagsOf(w, it);
    if (tags) el.appendChild(tags);
    if (it.hole) {
      inner.appendChild(h('div', { class: 'ww-f' }, lab(it.kind, 'ww-hl'), h('span', { class: 'ww-hole-cap' }, C.page.holes), h('span', { class: 'ww-hole-go' }, C.page.fill)));
      el.appendChild(inner);
      if (it.parent) el.appendChild(h('span', { class: 'ww-pin', 'aria-hidden': 'true' }));
      var open = function () { if (o.onHole) o.onHole(i); };
      el.addEventListener('click', open);
      el.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          open();
        }
      });
      return el;
    }
    inner.appendChild(h('div', { class: 'ww-f' }, face(it)));
    var back = h('div', { class: 'ww-b' }, h('span', { class: 'ww-bl' }, C.page.asked), h('p', { class: 'ww-bq' }, it.q));
    /* 세상 화면의 벽: 뒤집은 쪽 윗줄 끝에서 내 답을 고쳐 쓸 수 있다(그 칸은 위에 뜬다. 단추의 누름·키는 물건을 뒤집지 않는다) */
    if (o.fix && o.fix.wall) {
      var fxb = h('button', { class: 'ww-bfix', type: 'button' }, C.page.fix);
      fxb.addEventListener('click', function (ev) { ev.stopPropagation(); o.fix.wall(i); });
      fxb.addEventListener('keydown', function (ev) { ev.stopPropagation(); });
      back.insertBefore(h('div', { class: 'ww-bh' }, back.firstChild, fxb), back.firstChild);
    }
    inner.appendChild(back);
    el.appendChild(inner);
    if (it.parent) el.appendChild(h('span', { class: 'ww-pin', 'aria-hidden': 'true' }));
    el.setAttribute('aria-pressed', 'false');
    el.addEventListener('click', function () { flip(el); });
    el.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        flip(el);
      }
    });
    el.addEventListener('animationend', function (ev) {
      if (ev.target === el) el.classList.remove('ww-born');
    });
    return el;
  }

  /* 줄기: 물고 늘어진 답은 그 앞 물건에 달린다. 묶음 하나가 벽의 한 칸. 묶음마다 물건 자리(w.items 의 번호) 목록 */
  function groups(w) {
    return E.groups(w);
  }
  function groupNode(w, idxs, o) {
    var wide = idxs.some(function (i) { return WIDE[E.drawKind(w.items[i])] || isLong(w.items[i]); });
    var g = h('div', { class: 'ww-g' + (wide ? ' wide' : ''), style: { '--dy': String(E.jitter(w.id, idxs[0]).dy) } });
    idxs.forEach(function (i, k) {
      g.appendChild(objectNode(w, w.items[i], i, o && k ? Object.assign({}, o, { born: o.born }) : o));
    });
    return g;
  }

  function wallNode(w, o) {
    var wall = h('div', { class: 'ww-wall' });
    if (o && o.fold) wall.__fold = w;
    var gs = groups(w);
    for (var k = gs.length - 1; k >= 0; k--) wall.appendChild(groupNode(w, gs[k], o));
    return wall;
  }
  /* 새 물건을 벽에 붙인다: 물고 늘어진 답이면 그 묶음에, 아니면 새 묶음으로 */
  function attach(w, wall, item, idx, o) {
    var node = objectNode(w, item, idx, o);
    var par = item.parent ? E.byId(w, item.parent) : null;
    var pnode = par ? wall.querySelector('[data-i="' + w.items.indexOf(par) + '"]') : null;
    if (pnode && pnode.parentNode && pnode.parentNode.classList.contains('ww-g')) {
      var g = pnode.parentNode;
      g.appendChild(node);
      if (WIDE[E.drawKind(item)] || isLong(item)) g.classList.add('wide');
    } else {
      var ng = h('div', { class: 'ww-g' + ((WIDE[E.drawKind(item)] || isLong(item)) ? ' wide' : ''), style: { '--dy': String(E.jitter(w.id, idx).dy) } }, node);
      wall.insertBefore(ng, wall.firstChild);
    }
    return node;
  }
  /* 구멍을 채운 물건으로 바꿔 놓는다 */
  function swapNode(wall, i, node) {
    var old = wall.querySelector('[data-i="' + i + '"]');
    if (old && old.parentNode) old.parentNode.replaceChild(node, old);
  }

  /* 물음과 답을 차례대로 적은 목록: 줄기마다 여는 물음과 답, 그 아래 들여 써서 물고 늘어진 물음과 답. 구멍은 물음만 옅게 */
  /* 내 답을 그 자리에서 고쳐 쓰는 칸(쓴 글이 들어 있다. 두 칸 답은 두 칸, 왜냐면이 있으면 그 칸도). o: { saved(i), close() }.
     넣기(Enter)로 저장, Esc 나 칸 밖은 그만둔다(글이 바뀌었으면 그대로 둔다). 빈 글은 저장되지 않는다. 앞 글은 it.was 에 쌓인다 */
  var fixOpen = null; // { el, dirty(), cancel() } 한 번에 하나
  function fixNode(w, i, o) {
    var it = w.items[i];
    var card = E.findCard(it.card);
    var two = card && card.two ? card.two : it.a2 ? ['', ''] : null;
    var hasWhy = typeof it.why === 'string' && it.why !== '';
    var mk = function (kind, val, ph) {
      var f = kind === 'in'
        ? h('input', { type: 'text', class: 'ww-fld', maxlength: String(E.MAX_ANSWER), autocomplete: 'off' })
        : h('textarea', { class: 'ww-fld', rows: '2', maxlength: String(E.MAX_ANSWER) });
      if (ph) {
        f.placeholder = ph;
        f.setAttribute('aria-label', ph);
      } else f.setAttribute('aria-label', C.page.fix);
      f.value = val || '';
      return f;
    };
    var f1 = two ? mk('in', it.a, two[0]) : null;
    var ta = mk('ta', two ? it.a2 : it.a, two ? two[1] : C.play.ph);
    ta.rows = two ? 2 : 3;
    var wy = hasWhy ? mk('ta', it.why, C.play.whyPh) : null;
    var boxes = [f1, ta, wy].filter(Boolean).map(function (f) {
      var b = counted(f, E.MAX_ANSWER);
      b.upd();
      return b;
    });
    var keep = function (ev) { ev.preventDefault(); };
    var put = h('button', { class: 'ww-btn solid', type: 'button', onmousedown: keep }, C.play.put);
    var form = h('div', { class: 'ww-fixf' }, boxes, h('div', { class: 'ww-row' }, put));
    var start = JSON.stringify([f1 ? f1.value : null, ta.value, wy ? wy.value : null]);
    var dirty = function () { return JSON.stringify([f1 ? f1.value : null, ta.value, wy ? wy.value : null]) !== start; };
    function done() {
      document.removeEventListener('mousedown', outside, true);
      if (fixOpen && fixOpen.el === form) fixOpen = null;
    }
    function cancel() {
      if (dirty()) return false;
      done();
      o.close();
      return true;
    }
    function outside(ev) {
      if (!form.isConnected) return done();
      if (form.contains(ev.target) || (ev.target.closest && ev.target.closest('.ww-nope'))) return;
      cancel();
    }
    function submit() {
      if (put.disabled) return;
      var vals = f1 ? { a: f1.value, a2: ta.value } : { a: ta.value };
      if (wy) vals.why = wy.value;
      var first = f1 || ta;
      var fs = [f1, ta, wy].filter(Boolean);
      for (var k = 0; k < fs.length; k++) {
        if (blocked(fs[k].value)) return refuse(fs[k], boxes[k]);
      }
      if (!E.tidy(first.value)) return bad(first);
      if (wy && !E.tidy(wy.value)) return bad(wy);
      var r = E.rewrite(it, vals);
      if (r === null) return bad(first);
      if (r === false) {
        done();
        return o.close();
      }
      put.disabled = true;
      done();
      S.put(w, it, i);
      o.saved(i);
    }
    put.addEventListener('click', submit);
    [f1, ta, wy].filter(Boolean).forEach(function (f) {
      f.addEventListener('keydown', function (ev) {
        if (ev.key === 'Escape') {
          ev.stopPropagation();
          cancel();
          return;
        }
        if (ev.key !== 'Enter' || ev.isComposing || ev.keyCode === 229) return;
        if (f === f1) {
          ev.preventDefault();
          ta.focus();
        } else if (ev.ctrlKey || ev.metaKey || (!coarse && !ev.shiftKey)) {
          ev.preventDefault();
          submit();
        }
      });
    });
    if (fixOpen && fixOpen.el !== form && fixOpen.el.isConnected && !fixOpen.cancel()) return null;
    fixOpen = { el: form, dirty: dirty, cancel: cancel };
    document.addEventListener('mousedown', outside, true);
    onLeave(done);
    form.focusFirst = function () {
      try {
        var f = f1 || ta;
        f.focus();
        f.select();   // 든 글이 모두 선택된 채 초점이 간다
      } catch (e) {}
    };
    return form;
  }
  /* 목록·글에서 답 아래의 고쳐 쓰기: 누르면 그 답이 그 자리에서 칸으로 바뀐다 */
  function fixButton(w, i, o, blk, la, wasLine) {
    var btn = h('button', { class: 'ww-btn tiny ww-fix', type: 'button', dataset: { i: String(i) } }, C.page.fix);
    btn.addEventListener('click', function (ev) {
      ev.stopPropagation();
      var form = fixNode(w, i, {
        saved: o.fix.saved,
        close: function () {
          if (form.parentNode === blk) blk.replaceChild(la, form);
          if (wasLine) wasLine.hidden = false;
          btn.hidden = false;
          try { btn.focus({ preventScroll: true }); } catch (e) {}
        }
      });
      if (!form) return;
      blk.replaceChild(form, la);
      if (wasLine) wasLine.hidden = true;
      btn.hidden = true;
      form.focusFirst();
    });
    return btn;
  }
  function listGroup(w, g, o) {
    {
      var li = h('li', { class: 'ww-ls' });
      var rest = null; // 첫 물음 아래의 들여쓰기는 한 겹: 그 안에서 물음과 답이 차례로 내려간다
      g.forEach(function (i, k) {
        var it = w.items[i];
        var blk = h('div', { class: 'ww-lb' + (it.hole ? ' hole' : '') + (it.by === 'teacher' ? ' ww-lt' : '') }, pairLines(w, it.pair, 'ww-lp'), it.from ? guestLine(it.from, 'ww-lp', it.fromItem, '') : null, h('p', { class: 'ww-lq' }, it.q));
        if (!it.hole) {
          var bd = E.bodyOf(it);
          var was = E.wasOf(it);
          var wasLine = was ? h('p', { class: 'ww-lw' }, was) : null;
          var la = h('p', { class: 'ww-la' }, bd.a2 ? bd.a + ' — ' + bd.a2 : bd.a);
          if (o && o.print) {
            /* 뽑는 종이: 고친 답은 옛 글을 모두(고친 차례대로) 줄 그어 위에 */
            wasLine = null;
            (Array.isArray(it.was) ? it.was : was ? [was] : []).forEach(function (t) { blk.appendChild(h('p', { class: 'ww-lw' }, String(t))); });
          }
          if (wasLine) blk.appendChild(wasLine);
          blk.appendChild(la);
          /* 고쳐 쓰기는 답 글 끝에 같은 줄로 여리게 붙는다 */
          if (o && o.fix) la.appendChild(fixButton(w, i, o, blk, la, wasLine));
        }
        if (k) {
          if (!rest) {
            rest = h('div', { class: 'ww-ln' });
            li.appendChild(rest);
          }
          rest.appendChild(blk);
        } else li.appendChild(blk);
      });
    }
    return li;
  }
  function listNode(w, o) {
    var ol = h('ol', { class: 'ww-list' });
    groups(w).forEach(function (g) { ol.appendChild(listGroup(w, g, o)); });
    return ol;
  }

  /* 글로 읽기: 물음을 걷어 내고 답만 이은 글 한 편(E.essay). 문단을 누르면 그 줄기의 물음과 답이 아래에 작게 펼쳐진다. 교실 방(선생님 화면)도 같이 쓴다 */
  function textNode(w, o) {
    o = o || {};
    var opened = (o.open || []).slice();
    var es = E.essay(w, C.home.lead);
    var art = h('article', { class: 'ww-text' }, h('h1', { class: 'ww-text-t' }, es.title));
    if (es.sub) art.appendChild(h('p', { class: 'ww-text-s' }, es.sub));
    var body = h('div', { class: 'ww-text-b' });
    es.paras.forEach(function (pa, pn) {
      var more = null;
      /* 짧은 답 앞에는 그 물음이 작고 옅은 글로 붙는다(문단 위의 첫 물음과 같으면 겹치지 않게 뺀다) */
      var kids = [];
      (pa.parts || []).forEach(function (pt, k) {
        if (k) kids.push(' ');
        if (pt.short && pt.q && !(k === 0 && pt.q === pa.lead)) kids.push(h('span', { class: 'ww-tqi' }, pt.q), ' ');
        kids.push(pt.t);
      });
      var para = h('p', { class: 'ww-tpp', tabindex: '0', role: 'button', 'aria-expanded': 'false' }, kids.length ? kids : pa.text);
      function toggle() {
        var on = !more;
        if (on) {
          more = h('ol', { class: 'ww-tpm' }, listGroup(w, pa.g, o));
          para.parentNode.appendChild(more);
        } else {
          more.parentNode.removeChild(more);
          more = null;
        }
        para.setAttribute('aria-expanded', on ? 'true' : 'false');
        para.classList.toggle('open', on);
        opened = opened.filter(function (x) { return x !== pn; });
        if (on) opened.push(pn);
        if (o.onToggle) o.onToggle(opened.slice());
      }
      para.addEventListener('click', toggle);
      para.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          toggle();
        }
      });
      /* 문단 위에는 그 줄기의 첫 물음 한 줄만(부딪친 두 답·지난 세상의 한 줄은 글에 이미 있어 다시 적지 않는다) */
      var rootIt = w.items[pa.root];
      /* 선생님 물음에 답한 것이 문단이 되면 그 물음 한 줄에 붉은 줄(벽의 쪽지와 같은 표시) */
      var lead = pa.lead ? h('div', { class: 'ww-tpl' }, h('p', { class: 'ww-tpq' + (rootIt && rootIt.by === 'teacher' ? ' ww-tpq-t' : '') }, pa.lead)) : null;
      body.appendChild(h('div', { class: 'ww-tp' }, lead, para));
      if (opened.indexOf(pn) >= 0) {
        opened = opened.filter(function (x) { return x !== pn; });
        toggle();
      }
    });
    art.appendChild(body);
    return art;
  }

  /* ───────── 답 칸 ───────── */
  /* 물음 하나를 크게 놓고 답을 받는다. 아주 짧은 답이면 왜? 를 한 번 묻는다(그 위에 원래 물음과 방금 한 답을 작게).
     o: { by, echo(물고 늘어진 카드면 방금 답 한 줄), init({a, a2} 쓰던 글), onType(a, a2), read({href, label} 작품 읽기 링크),
          onPut(vals, why), onSkip() } */
  function panel(w, card, o) {
    var two = card.two;
    var stage = 'ans';
    var vals = null;
    var echo = h('div', { class: 'ww-echo' });
    function setEcho(lines) {
      echo.innerHTML = '';
      lines.forEach(function (t, i) {
        var cls = i ? 'ww-ea' : 'ww-eq';
        if (Array.isArray(t)) { cls = t[1]; t = t[0]; }
        if (t) echo.appendChild(h('p', { class: cls }, t));
      });
      echo.hidden = !echo.firstChild;
    }
    setEcho(o.echo ? ['', o.echo] : []);
    if (o.top) {
      echo.appendChild(o.top);
      echo.hidden = false;
    }
    var q = h('p', { class: 'ww-q' }, card.q);
    var f1 = two ? h('input', { type: 'text', class: 'ww-fld', placeholder: two[0], maxlength: String(E.MAX_ANSWER), 'aria-label': two[0], autocomplete: 'off' }) : null;
    var ta = h('textarea', {
      class: 'ww-fld',
      rows: two ? '2' : '3',
      placeholder: two ? two[1] : C.play.ph,
      maxlength: String(E.MAX_ANSWER),
      'aria-label': two ? two[1] : C.play.ph
    });
    var b1 = f1 ? counted(f1, E.MAX_ANSWER) : null;
    var b2 = counted(ta, E.MAX_ANSWER);
    /* 단추를 눌러도 칸이 초점을 잃지 않게(휴대폰에서 키보드가 닫히지 않는다) */
    var keep = function (ev) { ev.preventDefault(); };
    var put = h('button', { class: 'ww-btn solid', type: 'button', onclick: submit, onmousedown: keep }, C.play.put);
    var skip = h('button', { class: 'ww-btn', type: 'button', onclick: skipIt, onmousedown: keep }, C.play.skip);
    var row = h('div', { class: 'ww-row' }, put);
    var mic = null;
    var recog = null;
    var last = ta;
    if (SR && !micDead) {
      mic = h('button', { class: 'ww-btn line ww-mic', type: 'button' }, C.play.say);
      row.appendChild(mic);
    }
    row.appendChild(skip);
    if (o.read) row.appendChild(h('a', { class: 'ww-btn ww-read', href: o.read.href }, o.read.label));
    /* 칸이 둘이면 칸마다 무엇을 적는지 딱지가 늘 보인다(lines 의 그 낱말 그대로) */
    var l1 = two ? h('p', { class: 'ww-fl' }, two[0]) : null;
    var l2 = two ? h('p', { class: 'ww-fl' }, two[1]) : null;
    if (two) {
      f1.removeAttribute('placeholder');
      ta.removeAttribute('placeholder');
    }
    var el = h('div', { class: 'ww-ask' + (two ? ' ww-two' : '') + (o.cls ? ' ' + o.cls : '') }, echo, q, l1, b1, l2, b2, row);
    if (o.init) {
      if (f1) {
        f1.value = E.cut(o.init.a || '', E.MAX_ANSWER);
        ta.value = E.cut(o.init.a2 || '', E.MAX_ANSWER);
      } else ta.value = E.cut(o.init.a || '', E.MAX_ANSWER);
      if (b1) b1.upd();
      b2.upd();
    }
    var typed = function () {
      if (!el.isConnected) return;   // 치워진 칸(말로 하기가 아직 도는 것)이 쓰던 글을 덮어쓰지 않게
      if (stage === 'ans' && o.onType) o.onType(f1 ? f1.value : ta.value, f1 ? ta.value : '');
    };
    ta.addEventListener('input', typed);
    if (f1) f1.addEventListener('input', typed);
    el.pristine = function () {
      return stage === 'ans' && !ta.value && !(f1 && f1.value);
    };

    function finish(v, why) {
      put.disabled = true;
      skip.disabled = true;
      if (recog) {
        try { recog.abort(); } catch (e) {}
      }
      o.onPut(v, why);
    }
    function skipIt() {
      if (stage === 'why') return finish(vals, '');
      put.disabled = true;
      skip.disabled = true;
      if (recog) {
        try { recog.abort(); } catch (e) {}
      }
      o.onSkip();
    }
    function submit() {
      if (put.disabled) return;
      if (stage === 'why') {
        if (card.id === 'side' && E.echoesQ(card.q, ta.value)) return bad(ta);
        if (blocked(ta.value)) return refuse(ta, b2);
        /* 왜? 에 "그냥"·"몰라"·웃음뿐인 말을 적으면 건너뛴 것과 같다(그 말이 다음 물음에 옛 답으로 보이지 않게) */
        if (E.rescueText(ta.value)) return finish(vals, '');
        return finish(vals, ta.value);
      }
      var a = E.tidy(f1 ? f1.value : ta.value);
      var a2 = f1 ? E.tidy(ta.value) : '';
      if (!a) {
        /* `...` 처럼 마침표·말줄임뿐인 답도 "몰라"와 같게 받는다(구멍으로 남고 받아 주는 물음이 이어진다) */
        var raw = String(f1 ? f1.value : ta.value).trim();
        if (raw && o.rescued && o.rescued({ a: raw })) return finish({ a: raw, a2: '' });
        return bad(f1 || ta);
      }
      /* 옆 사람이 적은 물음 글이 답 칸에 그대로 들어가는 길은 없다(물음을 또 쳤을 때) */
      if (card.id === 'side' && (E.echoesQ(card.q, a) || (a2 && E.echoesQ(card.q, a2)))) return bad(f1 || ta);
      if (blocked(a)) return refuse(f1 || ta, b1 || b2);
      if (a2 && blocked(a2)) return refuse(ta, b2);
      /* "몰라"만 적은 답은 구멍으로 남으니 왜? 를 묻지 않는다 */
      if (o.rescued && o.rescued({ a: a })) return finish({ a: a, a2: a2 });
      if (E.needsWhy(w, a, a2, card)) {
        vals = { a: a, a2: a2 };
        stage = 'why';
        /* 받아 주는 물음에 짧게 답해 왜? 가 붙을 때도 막혔던 원래 물음이 위에 계속 보인다(마흔셋째) */
        setEcho((o.echo && (card.from === 'rescue' || o.keepEcho) ? [[o.echo, 'ww-ea']] : []).concat([[card.q, 'ww-eq'], [quote(a2 ? a + ' / ' + a2 : a, 40), 'ww-ea']]));
        q.textContent = C.play.why;
        if (b1) b1.hidden = true;
        if (l1) l1.hidden = true;
        if (l2) l2.hidden = true;
        ta.value = '';
        b2.upd();
        ta.placeholder = C.play.whyPh;
        ta.setAttribute('aria-label', C.play.whyPh);
        ta.focus();
        return;
      }
      finish({ a: a, a2: a2 });
    }
    function key(ev, first) {
      if (ev.key !== 'Enter' || ev.isComposing || ev.keyCode === 229) return;
      if (first) {
        ev.preventDefault();
        ta.focus();
        return;
      }
      if (ev.ctrlKey || ev.metaKey || (!coarse && !ev.shiftKey)) {
        ev.preventDefault();
        submit();
      }
    }
    ta.addEventListener('keydown', function (ev) { key(ev, false); });
    ta.addEventListener('focus', function () { last = ta; });
    if (f1) {
      f1.addEventListener('keydown', function (ev) { key(ev, true); });
      f1.addEventListener('focus', function () { last = f1; });
    }
    if (mic) {
      mic.addEventListener('click', function () {
        if (recog) return recog.stop();
        var tgt = stage === 'why' ? ta : last;
        recog = new SR();
        recog.lang = 'ko-KR';
        recog.interimResults = true;
        recog.continuous = true;
        var base = tgt.value ? tgt.value.replace(/\s+$/, '') + ' ' : '';
        recog.onresult = function (ev) {
          var t = '';
          if (!tgt.isConnected) {
            try { recog.abort(); } catch (e) {}
            return;
          }
          for (var i = 0; i < ev.results.length; i++) t += ev.results[i][0].transcript;
          tgt.value = (base + t).slice(0, E.MAX_ANSWER);
          tgt.dispatchEvent(new Event('input'));
        };
        var dead = function () {
          micDead = true;
          document.querySelectorAll('.ww-mic').forEach(function (m) { m.hidden = true; });
        };
        var end = function () {
          recog = null;
          mic.textContent = C.play.say;
          mic.removeAttribute('aria-pressed');
        };
        recog.onend = end;
        recog.onerror = function (ev) {
          end();
          var e = ev && ev.error;
          if (e === 'not-allowed' || e === 'service-not-allowed' || e === 'audio-capture' || e === 'language-not-supported') dead();
        };
        try {
          recog.start();
          mic.textContent = C.play.sayStop;
          mic.setAttribute('aria-pressed', 'true');
        } catch (e) {
          end();
          dead();
        }
      });
      onLeave(function () {
        if (recog) {
          try { recog.abort(); } catch (e) {}
        }
      });
    }
    el.focusFirst = function (keepPlace) {
      try {
        var tf = f1 || ta;
        tf.focus({ preventScroll: keepPlace || coarse });
        if (keepPlace && !f1 && tf.value) tf.setSelectionRange(tf.value.length, tf.value.length);   // 든 글이 있으면 커서는 끝에
      } catch (e) {}
    };
    return el;
  }

  /* ───────── 작품에서 시작하는 만약에 ───────── */
  function workName(id) {
    var ws = (App.ask && App.ask.works) || [];
    for (var i = 0; i < ws.length; i++) if (ws[i].id === id) return ws[i].t;
    return '';
  }
  function startLit(work, entry) {
    var mine = S.all().filter(function (w) { return w.lit === entry.id && E.answered(w) < E.DONE_AT; })[0];
    var w = mine || S.add(entry.if, { lit: entry.id, work: work });
    go('#/w/' + w.id);
  }
  /* 이 작품의 "만약에" 짓기로(눌러서 읽는 시 끝에서 쓴다): 짓다 만 세상이 있으면 그리로, 없으면 첫 한 줄로 새로 연다. 작품 세상이 없는 작품이면 아무것도 안 한다 */
  W.startWork = function (workId) {
    var g = (W.lit || []).filter(function (x) { return x.work === workId; })[0];
    if (!g || !g.ifs.length) return false;
    startLit(g.work, g.ifs[0]);
    return true;
  };
  /* 작품 목록 화면에서 작품 묶음 끝에 붙는 한 줄 둘 */
  W.litSlot = function (workId) {
    var g = (W.lit || []).filter(function (x) { return x.work === workId; })[0];
    if (!g || !g.ifs.length) return null;
    return h(
      'ul',
      { class: 'ww-lit' },
      g.ifs.map(function (e) {
        return h('li', null, h('button', { class: 'ww-lit-b', type: 'button', onclick: function () { startLit(g.work, e); } }, h('span', { class: 'ww-lit-l' }, C.home.lead), ' ', h('span', { class: 'ww-lit-t' }, e.if)));
      })
    );
  };
  /* 짓는 화면·세상 화면 제목 위: 작품 이름과 작품 읽기 */
  function workLine(w) {
    var t = w.lit ? workName(w.work) : '';
    if (!t) return null;
    var rd = App.ask && App.ask.copy && App.ask.copy.home && App.ask.copy.home.read;
    return h('p', { class: 'ww-wk' }, h('span', { class: 'ww-wk-n' }, '「' + t + '」'), rd ? h('a', { class: 'ww-wk-a', href: '#/read/' + w.work }, rd) : null);
  }

  /* ───────── 첫 화면 ───────── */
  function home() {
    setTitle('');
    var input = h('input', { type: 'text', class: 'ww-line', placeholder: C.home.ph, maxlength: String(E.MAX_IF), 'aria-label': C.home.lead, autocomplete: 'off', spellcheck: 'false' });
    var lastSeed = '';
    function start() {
      var v = E.ifLine(input.value);
      if (!v) {
        bad(input);
        input.focus({ preventScroll: true });
        return;
      }
      if (blocked(v)) return refuse(input, fieldBox);
      var w = S.add(v);
      go('#/w/' + w.id);
    }
    input.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter' && !ev.isComposing && ev.keyCode !== 229) {
        ev.preventDefault();
        start();
      }
    });
    var seed = h('button', {
      class: 'ww-btn',
      type: 'button',
      onclick: function () {
        /* 처음 것도 그때그때 다르게: 시각도 섞어 뽑고, 이미 지은 세상의 씨앗은 뒤로 */
        var mix = function () { return (Math.random() + (Date.now() % 9973) / 9973) % 1; };
        lastSeed = E.seed(lastSeed, mix, S.all().map(function (x) { return x.if; }));
        input.value = lastSeed;
        input.dispatchEvent(new Event('input'));
        /* 채우기만 하고 멈추지 않게: 지어 보기 단추로 초점을 옮기고 단추가 한 번 또렷해진다 */
        go1.focus({ preventScroll: true });
        go1.classList.remove('ww-ping');
        void go1.offsetWidth;
        go1.classList.add('ww-ping');
        setTimeout(function () { go1.classList.remove('ww-ping'); }, 1100);
      }
    }, C.home.seed);
    var go1 = h('button', { class: 'ww-btn solid', type: 'button', onclick: start }, C.home.go);
    var fieldBox = counted(input, E.MAX_IF, 'ww-fw-line');

    var mine = S.all();
    var list = null;
    if (mine.length) {
      list = h(
        'section',
        { class: 'ww-mine' },
        h('h2', null, C.home.mine),
        h(
          'ul',
          null,
          mine.map(function (w) {
            var n = Math.min(w.items.length, 12);
            var dots = h('span', { class: 'ww-dots', 'aria-hidden': 'true' });
            for (var i = 0; i < n; i++) dots.appendChild(h('i'));
            return h('li', null, h('a', { href: w.items.length ? '#/w/' + w.id + '/page' : '#/w/' + w.id }, h('span', { class: 'ln' }, w.lit && workName(w.work) ? h('span', { class: 'ww-wk-s' }, '「' + workName(w.work) + '」') : null, w.name ? h('b', { class: 'ww-nm-s' }, w.name) : null, w.name ? ' · ' : null, w.if), dots));
          })
        )
      );
    }

    var foot = h('footer', { class: 'ak-foot ww-foot' });
    foot.appendChild(h('a', { class: 'ww-others', href: '#/works' }, C.home.others));
    var A = App.ask;
    /* 작품 속 사람에게 물은 기록이 있으면 첫 화면에서도 바로 간다(글은 면접 쪽의 것 그대로) */
    var pastT = A && A.copy && A.copy.home && A.copy.home.past;
    if (pastT && A.store && A.store.all && A.store.all().length) foot.appendChild(h('a', { class: 'ww-others', href: '#/rec' }, pastT));
    foot.appendChild(
      h(
        'details',
        { class: 'ww-more' },
        h('summary', null, C.home.more),
        h(
          'span',
          { class: 'ww-olds' },
          OLD.map(function (l) {
            return h('a', { class: 'ak-link', href: l.href }, l.label);
          })
        )
      )
    );
    if (A && typeof A.roomSlot === 'function') {
      var slot = A.roomSlot();
      if (slot) foot.appendChild(slot);
    }

    mount(
      h(
        'div',
        { class: 'ww-shell ww-home' },
        h('div', { class: 'ww-hero' }, h('h1', { class: 'ww-lead' }, C.home.lead), h('div', { class: 'ww-field' }, fieldBox, h('div', { class: 'ww-row' }, go1, seed))),
        list,
        foot
      )
    );
    input.focus({ preventScroll: true });
    /* 교실 방: 선생님 물음이 와 있으면 가장 최근 세상 줄 옆에 붉은 점 하나(글 없이) */
    var R = App.ask && App.ask.room;
    if (list && R && R.active()) {
      var alive = true;
      onLeave(function () { alive = false; });
      R.inbox(function (asks) {
        var a = alive && asks.length ? list.querySelector('li a') : null;
        if (a && !a.querySelector('.ww-tdot')) a.appendChild(h('i', { class: 'ww-tdot', 'aria-hidden': 'true' }));
      });
    }
  }

  /* ───────── 이름 ───────── */
  /* 이름 칸 하나(20자), 붙이기, 그냥 두기. 욕설은 걸러진다. 빈 칸은 이름 없이 넘어간 것으로 친다. skipOk: 빈 칸·그냥 두기가 넘어가는 뜻(처음 붙일 때)이면 true, 고칠 때는 그대로 두는 뜻 */
  function nameForm(w, done, first, init, onType) {
    var input = h('input', { type: 'text', class: 'ww-fld ww-nmf', placeholder: C.play.namePh, maxlength: '20', 'aria-label': C.play.name, autocomplete: 'off', spellcheck: 'false' });
    var box = counted(input, 20);
    if (init != null) {
      input.value = E.cut(init, 20);
      box.upd();
    } else if (w.name) {
      input.value = w.name;
      box.upd();
    }
    if (onType) input.addEventListener('input', function () { onType(input.value); });
    var keep = function (ev) { ev.preventDefault(); };
    function save() {
      var v = E.tidy(input.value, 20);
      if (v && blocked(v)) return refuse(input, box);
      if (!v && !first) return done(); // 고치다가 비우면 그대로 둔다
      S.setName(w, v);
      done();
    }
    function skip() {
      if (first) S.setName(w, '');
      done();
    }
    input.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter' && !ev.isComposing && ev.keyCode !== 229) {
        ev.preventDefault();
        save();
      } else if (ev.key === 'Escape' && !first) {
        ev.stopPropagation();
        skip();
      }
    });
    var el = h(
      'div',
      { class: 'ww-ask ww-nameq' },
      h('p', { class: 'ww-q' }, C.play.name),
      box,
      h('div', { class: 'ww-row' }, h('button', { class: 'ww-btn solid', type: 'button', onclick: save, onmousedown: keep }, C.play.nameGo), h('button', { class: 'ww-btn', type: 'button', onclick: skip, onmousedown: keep }, C.play.nameSkip))
    );
    el.focusFirst = function () {
      try { input.focus({ preventScroll: coarse }); } catch (e) {}
    };
    return el;
  }

  /* ───────── 짓는 화면 ───────── */
  function titleNode(w, cls) {
    return h('h1', { class: 'ww-title ' + (cls || '') }, h('span', { class: 'ww-tl' }, C.home.lead), ' ', h('span', { class: 'ww-tt' }, w.if));
  }
  /* 세상 화면의 제목: 이름이 있으면 이름이 크게(누르면 고친다), 그 아래에 만약에 … 한 줄이 작게 */
  function pageTitle(w) {
    if (!w.name) return titleNode(w, 'big');
    var holder = h('div', { class: 'ww-named' });
    function paint() {
      holder.innerHTML = '';
      holder.appendChild(
        h(
          'h1',
          { class: 'ww-title big ww-nmh' },
          h('button', { class: 'ww-nmb', type: 'button', onclick: edit, 'aria-label': w.name }, w.name)
        )
      );
      holder.appendChild(h('p', { class: 'ww-nsub' }, h('span', { class: 'ww-tl' }, C.home.lead), ' ', h('span', null, w.if)));
    }
    function edit(init) {
      holder.innerHTML = '';
      openSet(w.id, { k: 'nameEdit', v: typeof init === 'string' ? init : w.name });
      var f = nameForm(w, function () { openSet(w.id, null); paint(); setTitle(w.name || w.if); }, false, typeof init === 'string' ? init : null, function (v) { openSet(w.id, { k: 'nameEdit', v: v }); });
      holder.appendChild(f);
      f.focusFirst();
    }
    holder.reopen = edit;
    paint();
    return holder;
  }

  /* 쓰던 글: 세상마다 sessionStorage 에 둔다(새로 고침이나 작품 읽고 돌아와도 그 물음과 글이 그대로) */
  function draftKey(id) {
    return 'hani.v1.world.draft.' + id;
  }
  function draftGet(id) {
    try {
      var o = JSON.parse(window.sessionStorage.getItem(draftKey(id)) || 'null');
      return o && o.c && typeof o.c.id === 'string' && typeof o.c.q === 'string' ? o : null;
    } catch (e) {
      return null;
    }
  }
  function draftSet(id, o) {
    try {
      if (o) window.sessionStorage.setItem(draftKey(id), JSON.stringify(o));
      else window.sessionStorage.removeItem(draftKey(id));
    } catch (e) {}
  }
  /* 열려 있는 칸(이름 칸·구멍 칸): 화면이 다시 불려도(탭이 되살아나거나 기기가 화면 설정을 바꿔 새로 고침될 때) 그 칸이 그대로 열리게 sessionStorage 에 적어 둔다 */
  function openGet(id) {
    try {
      var o = JSON.parse(window.sessionStorage.getItem('hani.v1.world.open.' + id) || 'null');
      return o && typeof o.k === 'string' ? o : null;
    } catch (e) {
      return null;
    }
  }
  function openSet(id, o) {
    try {
      if (o) window.sessionStorage.setItem('hani.v1.world.open.' + id, JSON.stringify(o));
      else window.sessionStorage.removeItem('hani.v1.world.open.' + id);
    } catch (e) {}
  }
  /* 세상 화면에서 보고 있던 모양(물음과 답·글)과 펼쳐 둔 문단도 같이 */
  function viewGet(id) {
    try {
      var o = JSON.parse(window.sessionStorage.getItem('hani.v1.world.view.' + id) || 'null');
      return o && (o.v === 'list' || o.v === 'text') ? o : null;
    } catch (e) {
      return null;
    }
  }
  function viewSet(id, o) {
    try {
      if (o) window.sessionStorage.setItem('hani.v1.world.view.' + id, JSON.stringify(o));
      else window.sessionStorage.removeItem('hani.v1.world.view.' + id);
    } catch (e) {}
  }
  /* 세상 화면에서 선생님 물음 카드를 눌렀을 때: 그 물음을 짓는 화면에 넘긴다(sessionStorage). 짓는 화면이 한 번 읽고 지운다 */
  function tqKey(id) {
    return 'hani.v1.world.tq.' + id;
  }
  function tqPut(id, list) {
    try {
      window.sessionStorage.setItem(tqKey(id), JSON.stringify(list.slice(0, 5).map(function (t) { return { id: t.id, q: t.q }; })));
    } catch (e) {}
  }
  function tqTake(id) {
    try {
      var raw = window.sessionStorage.getItem(tqKey(id));
      window.sessionStorage.removeItem(tqKey(id));
      var a = JSON.parse(raw || 'null');
      return Array.isArray(a) ? a.filter(function (t) { return t && typeof t.id === 'string' && typeof t.q === 'string'; }) : [];
    } catch (e) {
      return [];
    }
  }
  /* 세상 화면에서 빈 곳의 채우기를 눌렀을 때: 어느 물건인지(id)를 짓는 화면에 넘긴다. 짓는 화면이 한 번 읽고 지운다 */
  function fillKey(id) {
    return 'hani.v1.world.fillat.' + id;
  }
  function fillPut(id, itemId) {
    try {
      window.sessionStorage.setItem(fillKey(id), String(itemId));
    } catch (e) {}
  }
  function fillTake(id) {
    try {
      var v = window.sessionStorage.getItem(fillKey(id));
      window.sessionStorage.removeItem(fillKey(id));
      return v || '';
    } catch (e) {
      return '';
    }
  }
  /* 저장하는 카드 모양(선생님 카드는 저장하지 않는다) */
  function plain(c) {
    var o = { id: c.id, tier: c.tier || 0, q: c.q, kind: c.kind };
    ['two', 'poke', 'ai', 'bite', 'from', 'parent', 'about', 'forId', 'clash', 'again', 'guest', 'guestA', 'guestK'].forEach(function (k) {
      if (c[k] != null && c[k] !== false) o[k] = c[k];
    });
    return o;
  }

  function build(w) {
    setTitle(w.if);
    var wall = wallNode(w, { onHole: openFill, fold: true });
    var zone = h('div', { class: 'ww-zone' });
    var sheet = null;
    var gone = false;
    onLeave(function () { gone = true; });
    function lastItem() {
      return w.items[w.items.length - 1] || null;
    }

    /* 서버가 지은 물음. ai: 방금 한 답을 문 것(그 답이 그대로일 때만 쓴다. 늦게 온 것은 버린다),
       startAi: 세상을 시작할 때 청한 것(방금 답이 없다. 첫 셋이나 그다음 셋에 한 번만 놓이고, 안 고르면 사라진다) */
    var ai = null;
    var startAi = null;
    var aiN = 0;
    w.items.forEach(function (it) {
      var m = /^ai-(\d+)$/.exec(it.card);
      if (m) aiN = Math.max(aiN, +m[1]);
    });
    function ask(last) {
      var forId = E.wantsAi(w);
      if (forId == null || !W.poke || !W.conf || !W.conf.poke) return;
      W.poke(w, last ? { q: last.q, a: last.a } : null).then(function (r) {
        if (gone || !r) return;
        var cl = lastItem();
        if ((cl ? cl.id : '') !== forId) return;
        aiN++;
        var c = { id: 'ai-' + aiN, tier: 0, q: r.q, kind: r.kind, ai: true, forId: forId };
        if (forId) {
          ai = c;
          swapIn();
        } else {
          startAi = c;
          placeStart();
        }
      });
    }

    /* 지금 답을 쓰는 중인가(고른 물음이 열려 있거나, 열린 칸에 글이 있거나, 구멍 칸이 열려 있다) */
    var cur = null; // { panel, card, chosen }
    function busy() {
      return !!sheet || !!(cur && (cur.chosen || (cur.panel && !cur.panel.pristine())));
    }
    /* 셋이 이미 깔려 있는데 방금 답을 문 서버 물음이 늦게 왔다: 칸이 비어 있으면 첫 장으로 놓는다(after 였으면 그것을 대신한다) */
    function swapIn() {
      var last = lastItem();
      if (!ai || !last || ai.forId !== last.id || busy() || !E.freshQ(w, ai.q)) return;
      var b = E.biteOf(ai, last, 'ai');
      var i0 = shown[0] && shown[0].teacher ? 1 : 0;
      var c0 = shown[i0];
      if (c0 && c0.bite) {
        if (c0.from !== 'after' && c0.from !== 'hook' && c0.from !== 'next') return;   // 서버 물음은 hook·next·after 를 대신한다
        shown[i0] = b;
      } else {
        shown = shown.filter(function (c) { return c.teacher || c.kind !== b.kind; });
        shown.splice(i0, 0, b);
        if (shown.length > 3) shown.length = 3;
      }
      ai = null;
      var had = zone.contains(document.activeElement);
      paintCards({ focus: had });
    }
    function placeStart() {
      if (!startAi || busy()) return;
      var c = copyAi(startAi);
      shown = shown.filter(function (x) { return x.teacher || x.kind !== c.kind; });
      var i0 = shown[0] && shown[0].teacher ? 1 : 0;
      if (shown[i0] && shown[i0].bite) i0++;
      shown.splice(i0, 0, c);
      if (shown.length > 3) shown.length = 3;
      startAi = null;
      paintCards({ focus: zone.contains(document.activeElement) });
    }
    function copyAi(c) {
      return { id: c.id, tier: 0, q: c.q, kind: c.kind, ai: true, poke: true };
    }

    /* 교실 방: 선생님이 보낸 물음은 카드 셋의 첫 장이다(물고 늘어지는 카드보다 먼저. 크게 뜨되 답 칸은 미리 열지 않는다). 처리한 것은 다시 받지 않는다 */
    var tq = tqTake(w.id); // 세상 화면에서 선생님 물음 카드를 눌러 왔으면 그 물음이 이미 와 있다
    function withTeacher(list) {
      var out = list.filter(function (c) { return !c.teacher; });
      if (tq[0]) out = [{ id: 't-' + tq[0].id, tier: 0, q: tq[0].q, kind: 'plain', teacher: true, tid: tq[0].id }].concat(out).slice(0, 3);
      return out;
    }
    function handledBy(c) {
      if (!c.teacher) return;
      tq = tq.filter(function (t) { return t.id !== c.tid; });
      if (App.ask && App.ask.room) App.ask.room.handled(c.tid);
    }

    /* 새로 고침해도 깔려 있던 셋이 그대로: 세상에 저장해 둔다 */
    function restoreShown() {
      var sv = w.shown;
      if (!sv || sv.n !== w.items.length || !Array.isArray(sv.cards) || !sv.cards.length) return null;
      var last = lastItem();
      var used = {};
      w.items.forEach(function (it) { used[it.card] = 1; });
      var ok = sv.cards.every(function (c) {
        return c && c.id && c.q && W.kinds[c.kind] && !used[c.id] && (!c.bite || (last && (c.parent === last.id || (c.about && c.about === c.parent))));
      });
      /* 짝이 지금 규칙에 안 맞는 낡은 부딪치기 카드는 빼고 다른 카드로 채운다 */
      return ok ? E.fixShown(w, sv.cards.map(plain), { others: S.all() }) : null;
    }
    function persistShown() {
      E.laid(w, shown);   // 깔린 부딪치기 카드를 적어 둔다: 한 묶음에만 깔리고, 앞 짝의 답은 다음 짝에서 쉰다
      w.shown = { n: w.items.length, cards: shown.filter(function (c) { return !c.teacher; }).map(plain) };
      S.save();
    }
    var shown = restoreShown() || E.deal(w, { others: S.all() });
    if (tq.length) shown = withTeacher(shown);

    function count() {
      return w.items.length;
    }
    function rowNode(mode) {
      var row = h('div', { class: 'ww-tools' });
      if (shown.length) {
        row.appendChild(h('button', { class: 'ww-btn', type: 'button', onclick: other }, C.play.other));
      }
      if (mode !== 'side') row.appendChild(h('button', { class: 'ww-btn', type: 'button', onclick: paintSide }, C.play.ask));
      var n = count();
      var done = h('a', { class: 'ww-btn ww-done' + (n >= E.DONE_AT ? ' ready' : ''), href: '#/w/' + w.id + '/page', onclick: finishIt }, C.play.done);
      if (!n) {
        done.setAttribute('aria-disabled', 'true');
        done.removeAttribute('href');
        done.tabIndex = -1;
      }
      row.appendChild(done);
      return row;
    }
    /* 여기까지: 답이 셋 이상이고 이름이 아직 없으면(그리고 건너뛴 적이 없으면) 그 자리에서 물음 하나. 벽은 그대로 보인다 */
    function finishIt(ev) {
      if (E.answered(w) < 3 || w.name || w.named === false) return;
      ev.preventDefault();
      paintName(null);
    }
    function paintName(init) {
      zone.innerHTML = '';
      zone.className = 'ww-zone ww-open ww-naming';
      cur = { chosen: true };
      openSet(w.id, { k: 'name', v: init == null ? '' : init });
      var form = nameForm(w, function () { openSet(w.id, null); go('#/w/' + w.id + '/page'); }, true, init == null ? null : init, function (v) { openSet(w.id, { k: 'name', v: v }); });
      zone.appendChild(form);
      form.focusFirst();
    }
    /* 고르지 않은 물고 늘어지는 물음은 사라진다(다음 셋에 다시 나오지 않는다) */
    function vanish(chosen, byOther) {
      /* 새 묶음이 깔리면서 치워지는 셋: 두 번 깔리고도 안 고른 카드는 물러난다(w.worn). 부딪치기·손님도 같다(두 번째에 물러남).
         다른 물음 으로 넘긴 것은 따로 w.passed */
      E.wear(w, shown, chosen);
      var gone2 = shown.filter(function (b) { return (b.bite || (byOther && (b.clash || b.again || b.guest))) && b.id !== chosen; }).map(function (b) { return b.id; });
      if (gone2.length) w.passed = (w.passed || []).concat(gone2).slice(-40);
      S.save();
    }
    /* 부딪치기 카드 위의 두 답 가운데 하나를 다음 후보로 바꾼다. 바꾼 짝은 깔린 셋과 쓰던 글에도 적어 새로 고침해도 그대로 */
    function swapClash(c, slot) {
      var np = E.swapPair(w, c.clash, slot);
      if (np.join('|') === c.clash.join('|')) return null;
      c.clash = np;
      shown.forEach(function (x) { if (x.id === c.id) x.clash = np.slice(); });
      persistShown();
      var d = draftGet(w.id);
      if (d && d.c && d.c.id === c.id) {
        d.c = plain(c);
        draftSet(w.id, d);
      }
      return np;
    }
    /* 다시 물기 카드 위의 옛 답을 다음 후보로 바꾼다(깔린 셋과 쓰던 글에도 적는다) */
    function swapAgainCard(c) {
      var np = E.swapAgain(w, c.again);
      if (np === c.again) return null;
      c.again = np;
      shown.forEach(function (x) { if (x.id === c.id) x.again = np; });
      persistShown();
      var d = draftGet(w.id);
      if (d && d.c && d.c.id === c.id) {
        d.c = plain(c);
        draftSet(w.id, d);
      }
      return [np];
    }
    function topOf(c) {
      return topNode(w, c, c.clash ? function (slot) { return swapClash(c, slot); } : c.again ? function () { return swapAgainCard(c); } : null);
    }
    /* 다른 물음: 셋 다 바뀐다 */
    function other() {
      vanish('', true);
      draftSet(w.id, null);
      shown = withTeacher(E.redeal(w, shown, { ai: ai || startAi, others: S.all() }));
      if (ai && shown.some(function (c) { return c.id === ai.id; })) ai = null;
      if (startAi && shown.some(function (c) { return c.id === startAi.id; })) startAi = null;
      paintCards();
    }
    function cardBtn(c, i, o) {
      o = o || {};
      var ec = o.mini ? '' : echoOf(w, c);
      return h(
        'button',
        {
          class: 'ww-card' + (c.poke || c.bite ? ' ww-poke' : '') + (c.clash || c.again ? ' ww-clash' : '') + (c.again ? ' ww-again' : '') + (c.guest ? ' ww-guest' : '') + (c.bite ? ' ww-bite' : '') + (c.teacher ? ' ww-teacher' : '') + (o.mini ? ' ww-mini' : '') + (o.big ? ' ww-big' : '') + (reduced || o.mini || o.big ? '' : ' ww-deal'),
          type: 'button',
          style: { '--i': String(i) },
          dataset: { id: c.id },
          onclick: function () { choose(c); }
        },
        c.teacher ? h('span', { class: 'ww-tlab' }, App.ask.copyRoom.join.teacher) : null,
        ec ? h('span', { class: 'ww-echo-s' }, ec) : null,
        topOf(c),
        h('span', null, c.q)
      );
    }
    /* 카드 셋을 깐다.
       물고 늘어지는 물음이 첫 장이면 고르는 단계 없이 곧바로 크게 뜨고 답 칸이 열려 있다. 나머지 둘은 그 아래 작게.
       선생님 물음이 첫 장이면 그것이 크게 뜨되 카드로 둔다. 그 밖에는 같은 크기 셋 */
    /* 이 세상에서 쓰던 답 글이 남아 있는가(선생님 물음이 와도 그 글을 건드리지 않으려고) */
    function writingNow() {
      var d = draftGet(w.id);
      return !!(d && d.n === w.items.length && (d.a || d.a2));
    }
    /* 마흔일곱째: 줄기가 끝나 카드 셋이 깔릴 때 그 위에, 방금 답을 옅은 따옴표로 한 줄 두고 손짓 단추 셋. 누르면 그 손짓의 물음이 이어 묻기처럼 크게 뜬다 */
    function movesNode() {
      var mv = E.moves(w);
      if (!mv) return null;
      var q = quote(mv.last.why || mv.last.a, 40);
      return h(
        'div',
        { class: 'ww-moves' },
        h('p', { class: 'ww-mvq' }, q),
        h('div', { class: 'ww-mvrow' }, mv.cards.map(function (c) {
          return h('button', { class: 'ww-mv', type: 'button', dataset: { id: c.id }, onclick: function () { choose(c); } }, c.label);
        }))
      );
    }
    function paintCards(o) {
      o = o || {};
      persistShown();
      zone.innerHTML = '';
      zone.className = 'ww-zone';
      cur = null;
      var lead = shown[0] && (shown[0].bite || shown[0].teacher) ? shown[0] : null;
      if (!lead) {
        var mvn = shown.length ? movesNode() : null;
        if (mvn) zone.appendChild(mvn);
        if (shown.length) {
          zone.appendChild(h('p', { class: 'ww-pick' }, E.answered(w) > 0 && C.play.pickNext ? C.play.pickNext : C.play.pick));
          zone.appendChild(h('div', { class: 'ww-cards' }, shown.map(function (c, i) { return cardBtn(c, i); })));
        }
      } else {
        zone.classList.add('ww-stem');
        if (lead.teacher && writingNow()) {
          /* 쓰던 답이 있으면 건드리지 않고 카드로 기다린다 */
          zone.appendChild(h('div', { class: 'ww-stemcard' }, cardBtn(lead, 0, { big: true })));
        } else {
          /* 선생님 물음은 누르지 않아도 바로 답 칸이 열린 채 뜬다 */
          var init = o.init && o.init.c && o.init.c.id === lead.id ? { a: o.init.a, a2: o.init.a2 } : null;
          if (!init && lead.id === 'la-fix') {   // 고쳐질 답의 지금 글을 미리 채워 둔다(그대로 넣으면 아무것도 안 바뀐다)
            var ft = E.fixText(w);
            if (ft) init = { a: ft, a2: '' };
          }
          var p = mkPanel(lead, 'card', init);
          cur = { panel: p, card: lead };
          zone.appendChild(p);
        }
        if (shown.length > 1) {
          var pit = lead.parent ? E.byId(w, lead.parent) : null;
          var longer = !!pit && E.depthOf(w, pit) >= 5;   // 줄기가 다섯째를 넘겼다
          zone.appendChild(h('div', { class: 'ww-minis' + (longer ? ' ww-long' : '') }, shown.slice(1).map(function (c, i) { return cardBtn(c, i, { mini: true }); })));
        }
      }
      zone.appendChild(rowNode('cards'));
      if (cur && o.focus) cur.panel.focusFirst(true);
    }
    function readLink(c) {
      var rd = App.ask && App.ask.copy && App.ask.copy.home && App.ask.copy.home.read;
      return w.lit && (c.kind === 'excerpt' || c.id === 'la-fix') && rd ? { href: '#/read/' + w.work, label: rd } : null;
    }
    /* 답 칸 하나. 쓰는 대로 sessionStorage 에 적어 둔다 */
    function mkPanel(c, by, init) {
      return panel(w, c, {
        echo: echoOf(w, c),
        top: topOf(c) || (c.teacher ? h('span', { class: 'ww-tlab' }, App.ask.copyRoom.join.teacher) : null),
        cls: c.teacher ? 'ww-t' : '',
        init: init,
        read: readLink(c),
        onType: function (a, a2) {
          if (!c.teacher) draftSet(w.id, { n: w.items.length, c: plain(c), by: by || 'card', a: a, a2: a2 });
        },
        rescued: function (v) { return !c.teacher && E.rescueOf(w, c, v) !== null; },
        onPut: function (vals, why) {
          handledBy(c);
          draftSet(w.id, null);
          if (c.id === 'la-fix') return fixPrev(vals);
          var who = c.teacher ? 'teacher' : by;
          /* "몰라" 같은 말뿐인 답: 적은 글은 버리고 구멍으로 남긴다. 이어 낼 rescue 물음이 있으면 구멍에 적어 두어 다음 첫 장이 된다 */
          var rs = c.teacher ? null : E.rescueOf(w, c, vals);
          commit(rs === null ? E.make(c, vals, why, who) : E.hole(c, who, rs));
        },
        onSkip: function () {
          handledBy(c);
          draftSet(w.id, null);
          if (c.id === 'la-fix') return fixPrev(null);
          /* `모르겠어` 단추도 "몰라"라고 적은 것과 같다: 구멍으로 남기고 rescue 물음이 그 자리에서 이어진다 */
          var rs2 = c.teacher ? null : E.rescueSkip(w, c);
          commit(E.hole(c, c.teacher ? 'teacher' : by, rs2 || ''));
        }
      });
    }
    /* 작은 카드나 카드 셋에서 하나를 골랐다: 그 물음과 답 칸(물고 늘어지는 물음은 사라진다) */
    function choose(c, by, init) {
      zone.innerHTML = '';
      zone.className = 'ww-zone ww-open';
      var p = mkPanel(c, by, init);
      cur = { panel: p, card: c, chosen: true };
      zone.appendChild(p);
      zone.appendChild(rowNode(by === 'side' ? 'side' : 'ask'));
      p.focusFirst(!!init);
      if (!init && !c.teacher) draftSet(w.id, { n: w.items.length, c: plain(c), by: by || 'card', a: '', a2: '' });
    }
    /* 옆 사람이 묻기를 누르기 직전에 바로 떠 있던(아직 답 안 한) 물음: 옆 사람 물음에 답한 뒤 작은 카드로 남는다 */
    var sideKept = null;
    function paintSide() {
      var lead0 = shown[0] && shown[0].bite && !shown[0].teacher ? shown[0] : null;
      sideKept = lead0;
      zone.innerHTML = '';
      zone.className = 'ww-zone ww-open';
      draftSet(w.id, null);
      cur = { chosen: true };
      var ti = h('input', { type: 'text', class: 'ww-fld', placeholder: C.play.askPh, maxlength: '80', 'aria-label': C.play.askPh, autocomplete: 'off' });
      var tbox = counted(ti, 80);
      var go1 = function () {
        var v = E.tidy(ti.value, 80);
        if (!v) return bad(ti);
        if (blocked(v)) return refuse(ti, tbox);
        choose({ id: 'side', tier: 0, q: v, kind: 'plain' }, 'side');
      };
      ti.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter' && !ev.isComposing && ev.keyCode !== 229) {
          ev.preventDefault();
          go1();
        }
      });
      zone.appendChild(h('div', { class: 'ww-ask ww-side' }, tbox, h('div', { class: 'ww-row' }, h('button', { class: 'ww-btn solid', type: 'button', onclick: go1 }, C.play.askGo))));
      zone.appendChild(rowNode('side'));
      ti.focus({ preventScroll: coarse });
    }
    /* 세상 화면에서 빈 곳의 채우기를 눌러 왔다: 그 빈 곳의 물음이 바로 뜬 채 답 칸이 열린다. 채우면 벽의 그 빈 틀이 답으로 바뀐다 */
    function fillHole(i, init) {
      var it = w.items[i];
      if (!it || !it.hole) return false;
      var c = cardOf(it);
      var by = it.by;
      var hit = wall.querySelector('[data-i="' + i + '"]');
      if (hit) hit.classList.add('ww-filling');
      openSet(w.id, { k: 'fillat', i: i, a: init ? init.a : '', a2: init ? init.a2 : '' });
      zone.innerHTML = '';
      zone.className = 'ww-zone ww-open';
      var p = panel(w, c, {
        echo: echoOf(w, c) || fillEcho(w, it),
        keepEcho: !!(it.parent && (E.byId(w, it.parent) || {}).hole),
        top: topNode(w, c),
        init: init,
        onType: function (a, a2) { openSet(w.id, { k: 'fillat', i: i, a: a, a2: a2 }); },
        onPut: function (vals, why) {
          var from = p.getBoundingClientRect();
          var ni = E.make(c, vals, why, by);
          S.put(w, ni, i);
          openSet(w.id, null);
          var node = objectNode(w, ni, i, { onHole: openFill });
          swapNode(wall, i, node);
          cur = null;
          paintCards({ focus: false });
          fit(wall);
          descend(node, from);
        },
        onSkip: function () {
          openSet(w.id, null);
          if (hit) hit.classList.remove('ww-filling');
          cur = null;
          paintCards({ focus: false });
        }
      });
      cur = { panel: p, card: c, chosen: true };
      zone.appendChild(p);
      zone.appendChild(rowNode('ask'));
      p.focusFirst(!!init);
      return true;
    }
    /* 원문을 다시 보니, 아까 답에서 고치고 싶은 데가 있어?(la-fix): 답하면 그 앞 답(원문을 찾기 전의 답)이 고쳐 쓴 것으로 바뀐다(옛 글은 was 에).
       la-fix 자체는 벽에 따로 붙지 않는다. 빈 답·아니·없어·몰라면 아무것도 안 바꾼다 */
    function fixPrev(vals) {
      E.noteFix(w);   // 이 답을 두고는 la-fix 가 다시 안 뜬다
      var r = vals ? E.applyFix(w, vals) : null;
      if (r) {
        S.put(w, r.it, r.i);
        swapNode(wall, r.i, objectNode(w, r.it, r.i, { onHole: openFill }));
      }
      vanish('la-fix');
      w.passed = (w.passed || []).concat('la-fix').slice(-40);
      S.save();
      ai = null;
      shown = withTeacher(E.deal(w, { ai: startAi, others: S.all() }));
      startAi = null;
      paintCards({ focus: true });
      fit(wall);
    }
    function commit(item) {
      var panelEl = zone.querySelector('.ww-ask');
      var from = panelEl ? panelEl.getBoundingClientRect() : null;
      S.put(w, item);
      var idx = w.items.length - 1;
      var node = attach(w, wall, item, idx, { onHole: openFill });
      /* 고르지 않은 물음은 사라진다. 다음 셋의 첫 장은 방금 한 답을 문다 */
      vanish(item.card);
      ai = null;
      shown = withTeacher(E.deal(w, { ai: startAi, others: S.all() }));
      startAi = null;
      if (sideKept && item.by === 'side' && !shown.some(function (c) { return c.id === sideKept.id; })) {
        var kc = { id: sideKept.id, tier: 0, q: sideKept.q, kind: sideKept.kind, poke: true };
        if (sideKept.ai) kc.ai = true;
        var at0 = shown[0] && (shown[0].bite || shown[0].teacher) ? 1 : 0;
        var rest = shown.filter(function (c, k) { return k < at0 || c.kind !== kc.kind; });
        rest.splice(at0, 0, kc);
        shown = rest.slice(0, 3);
      }
      sideKept = null;
      paintCards({ focus: true });
      fit(wall);
      descend(node, from);
      /* 물음이 같은 자리에 열렸으면 화면을 옮기지 않는다 */
      if (!(cur && cur.panel)) later(function () { visible(node); }, 30);
      ask(item);
      pollInbox();
    }
    /* 교실 방에 들어가 있으면 30초에 한 번(그리고 답을 넣은 직후) 내 앞으로 온 물음을 읽는다. 아무것도 쓰고 있지 않으면 조용히 첫 장을 바꾼다 */
    var R = App.ask && App.ask.room;
    /* 교실 방의 맨 위 붉은 줄에서 넣은 답(선생님 물음의 답)은 화면을 다시 그리지 않고 벽에만 붙인다 */
    function onOuterPut(ev) {
      var d = ev && ev.detail;
      if (gone || !d || d.world !== w.id) return;
      var fresh = S.get ? S.get(w.id) : null;
      if (fresh && fresh !== w && fresh.items) w.items = fresh.items;
      var idx = w.items.length - 1;
      var it = w.items[idx];
      if (!it || wall.querySelector('[data-i="' + idx + '"]')) return;
      attach(w, wall, it, idx, { onHole: openFill });
      paintHoles(wall);
      fit(wall);
    }
    window.addEventListener('hani:put', onOuterPut);
    onLeave(function () { window.removeEventListener('hani:put', onOuterPut); });
    function pollInbox() {
      if (gone || !R || !R.active()) return;
      R.inbox(function (list) {
        if (gone) return;
        var fresh = list.filter(function (x) { return !tq.some(function (t) { return t.id === x.id; }); });
        if (!fresh.length) return;
        tq = tq.concat(fresh);
        if (!busy()) {
          shown = withTeacher(shown);
          paintCards();
        }
      });
    }
    if (R && R.active()) {
      var iv = setInterval(pollInbox, R.every());
      onLeave(function () { clearInterval(iv); });
    }

    /* 구멍을 눌렀을 때: 그 물음과 답 칸 */
    function openFill(i) {
      closeSheet();
      var it = w.items[i];
      var c = cardOf(it);
      var by = it.by;
      var p = panel(w, c, {
        echo: echoOf(w, c),
        top: topNode(w, c),
        onPut: function (vals, why) {
          var from = p.getBoundingClientRect();
          var ni = E.make(c, vals, why, by);
          S.put(w, ni, i);
          var node = objectNode(w, ni, i, { onHole: openFill });
          swapNode(wall, i, node);
          closeSheet();
          fit(wall);
          descend(node, from);
        },
        onSkip: closeSheet
      });
      sheet = h('div', { class: 'ww-sheet', role: 'dialog', 'aria-modal': 'true' }, h('div', { class: 'ww-sheet-in' }, p));
      sheet.addEventListener('mousedown', function (ev) {
        if (ev.target === sheet) closeSheet();
      });
      document.body.appendChild(sheet);
      p.focusFirst();
    }
    function closeSheet() {
      if (sheet && sheet.parentNode) sheet.parentNode.removeChild(sheet);
      sheet = null;
    }
    onLeave(closeSheet);
    function esc(ev) {
      if (ev.key !== 'Escape') return;
      if (sheet) return closeSheet();
      if (cur && cur.chosen) {
        draftSet(w.id, null);
        paintCards();
      }
    }
    document.addEventListener('keydown', esc);
    onLeave(function () { document.removeEventListener('keydown', esc); });

    /* 쓰던 글이 있으면(새로 고침, 작품 읽고 돌아옴) 그 물음과 글을 그대로 연다 */
    var dr = draftGet(w.id);
    var reopen = null;
    if (dr && dr.n !== w.items.length) {
      draftSet(w.id, null);
      dr = null;
    }
    if (dr && !(shown[0] && shown[0].bite && shown[0].id === dr.c.id)) {
      reopen = dr;
      dr = null;
    }
    paintCards({ init: dr });
    mount(h('div', { class: 'ww-shell ww-build' }, h('div', { class: 'ww-top' }, brand()), workLine(w), titleNode(w), zone, wall));
    watchWall(wall);
    onLeave(function () { openSet(w.id, null); });
    var op = openGet(w.id);
    if (op && op.k === 'name' && !reopen && !(E.answered(w) < 3 || w.name || w.named === false)) paintName(typeof op.v === 'string' ? op.v : '');
    else if (op && op.k !== 'fillat') openSet(w.id, null);
    var fillId = fillTake(w.id);
    var fillIdx = -1;
    if (fillId) w.items.forEach(function (x, k) { if (x.id === fillId) fillIdx = k; });
    if (fillIdx < 0 && op && op.k === 'fillat' && w.items[op.i] && w.items[op.i].hole) fillIdx = op.i;
    if (fillIdx >= 0 && !reopen && fillHole(fillIdx, op && op.k === 'fillat' && op.i === fillIdx ? { a: op.a || '', a2: op.a2 || '' } : null)) {
      /* 빈 곳의 물음이 열렸다 */
    } else if (reopen) choose(reopen.c, reopen.by, { a: reopen.a, a2: reopen.a2 });
    else if (cur && cur.panel && !coarse) cur.panel.focusFirst(true);
    ask(lastItem());
    pollInbox();
  }

  /* 인쇄용 글 크기: 같은 글을 쪽 폭(160mm)으로 따로 놓고 재어, 12pt 에서 9pt 까지 줄여 가며 한 쪽(약 245mm)에 들어가는 크기를 고른다 */
  function printFit(art) {
    var probe = art.cloneNode(true);
    probe.className = 'ww-text ww-probe';
    var wide = Math.round(160 * 96 / 25.4);
    var room = 245 * 96 / 25.4;
    probe.style.cssText = 'position:absolute;left:-9999px;top:0;visibility:hidden;width:' + wide + 'px;max-width:none;padding:0;';
    art.parentNode.appendChild(probe);
    var pt = 12;
    for (; pt > 9; pt -= 0.5) {
      probe.style.fontSize = pt * 96 / 72 + 'px';
      if (probe.offsetHeight <= room) break;
    }
    art.parentNode.removeChild(probe);
    art.style.setProperty('--ww-tfs', pt + 'pt');
  }

  /* ───────── 세상 화면 ───────── */
  function page(w) {
    setTitle(w.name || w.if);
    /* 답을 고쳐 쓰면(앞 글은 it.was 에) 벽의 물건, 목록, 글이 모두 새 글로 바뀐다 */
    var fixo = { fix: { saved: function (i) { refreshAfterFix(i); } } };
    var wo = { onHole: goFill, fold: true, fix: { saved: fixo.fix.saved, wall: openFix } };
    var wall = wallNode(w, wo);
    var list = listNode(w, fixo);
    var sheet = null;
    onLeave(function () { openSet(w.id, null); });
    /* 교실 방의 맨 위 붉은 줄에서 넣은 답: 열린 창이 없으면 이 화면을 새로 그린다 */
    function onOuterPut(ev) {
      var d = ev && ev.detail;
      if (!d || d.world !== w.id || document.querySelector('.ww-sheet')) return;
      var fresh = S.get ? S.get(w.id) : null;
      page(fresh || w);
    }
    window.addEventListener('hani:put', onOuterPut);
    onLeave(function () { window.removeEventListener('hani:put', onOuterPut); });
    function refreshAfterFix(i) {
      var it = w.items[i];
      w.items.forEach(function (x, j) {
        if (j !== i && !(it && it.id && x.pair && x.pair.indexOf(it.id) >= 0)) return;
        swapNode(wall, j, objectNode(w, x, j, wo));
      });
      var nl = listNode(w, fixo);
      list.parentNode.replaceChild(nl, list);
      list = nl;
      if (text) {
        var nt = textNode(w, { open: openParas, onToggle: function (l) { openParas = l; keepView(); }, fix: fixo.fix });
        text.parentNode.replaceChild(nt, text);
        text = nt;
      }
      fit(wall);
      var btns = shell.querySelectorAll('.ww-fix[data-i="' + i + '"]');
      for (var k = 0; k < btns.length; k++) {
        if (btns[k].offsetParent) {
          btns[k].focus({ preventScroll: true });
          break;
        }
      }
    }
    /* 빈 곳의 채우기: 짓는 화면으로 가서 그 빈 곳의 물음이 바로 뜬 채 답 칸이 열린다 */
    function goFill(i) {
      var it = w.items[i];
      if (!it || !it.id) return;
      fillPut(w.id, it.id);
      go('#/w/' + w.id);
    }
    function openFill(i, init) {
      closeSheet();
      var it = w.items[i];
      var c = cardOf(it);
      var by = it.by;
      openSet(w.id, { k: 'fill', i: i, a: init ? init.a : '', a2: init ? init.a2 : '' });
      var p = panel(w, c, {
        echo: echoOf(w, c) || fillEcho(w, it),
        keepEcho: !!(it.parent && (E.byId(w, it.parent) || {}).hole),
        top: topNode(w, c),
        init: init,
        onType: function (a, a2) { openSet(w.id, { k: 'fill', i: i, a: a, a2: a2 }); },
        onPut: function (vals, why) {
          var from = p.getBoundingClientRect();
          var ni = E.make(c, vals, why, by);
          S.put(w, ni, i);
          var node = objectNode(w, ni, i, wo);
          swapNode(wall, i, node);
          var nl = listNode(w, fixo);
          list.parentNode.replaceChild(nl, list);
          list = nl;
          if (text) {
            text.parentNode.removeChild(text);
            text = null;
          }
          closeSheet();
          fit(wall);
          descend(node, from);
        },
        onSkip: closeSheet
      });
      sheet = h('div', { class: 'ww-sheet', role: 'dialog', 'aria-modal': 'true' }, h('div', { class: 'ww-sheet-in' }, p));
      sheet.addEventListener('mousedown', function (ev) {
        if (ev.target === sheet) closeSheet();
      });
      document.body.appendChild(sheet);
      p.focusFirst();
    }
    /* 벽 물건 뒤쪽의 고쳐 쓰기: 답 칸과 같은 자리(위에 뜬 칸)에서 고친다 */
    function openFix(i) {
      closeSheet();
      var form = fixNode(w, i, {
        saved: function (k) { closeSheet(); refreshAfterFix(k); },
        close: closeSheet
      });
      if (!form) return;
      sheet = h('div', { class: 'ww-sheet', role: 'dialog', 'aria-modal': 'true' }, h('div', { class: 'ww-sheet-in' }, form));
      document.body.appendChild(sheet);
      form.focusFirst();
    }
    function closeSheet() {
      if (sheet && sheet.parentNode) sheet.parentNode.removeChild(sheet);
      if (sheet) openSet(w.id, null);
      sheet = null;
    }
    onLeave(closeSheet);
    function esc(ev) {
      if (ev.key === 'Escape' && sheet) closeSheet();
    }
    document.addEventListener('keydown', esc);
    onLeave(function () { document.removeEventListener('keydown', esc); });

    var armed = false;
    var del = h('button', {
      class: 'ww-btn tiny',
      type: 'button',
      onclick: function () {
        if (!armed) {
          armed = true;
          del.classList.add('armed');
          later(function () {
            armed = false;
            del.classList.remove('armed');
          }, 4000);
          return;
        }
        S.remove(w.id);
        go('#/');
      }
    }, C.page.del);

    var title = pageTitle(w);
    var gone = false;
    onLeave(function () { gone = true; });
    var shell = h('div', { class: 'ww-shell ww-pagev' });
    var text = null;
    var view = 'wall';
    var openParas = [];
    onLeave(function () { viewSet(w.id, null); });
    function keepView() {
      viewSet(w.id, view === 'wall' ? null : { v: view, open: openParas });
    }
    /* 벽 · 물음과 답 · 글로 읽기 가운데 하나만 보인다. 보고 있는 것의 단추는 벽으로 */
    function setView(v) {
      view = v;
      keepView();
      shell.classList.toggle('ww-v-list', v === 'list');
      shell.classList.toggle('ww-v-text', v === 'text');
      if (v === 'text' && !text) {
        text = textNode(w, { open: openParas, onToggle: function (l) { openParas = l; keepView(); }, fix: fixo.fix });
        shell.insertBefore(text, list);
      }
      toggle.textContent = v === 'list' ? C.page.wall : C.page.list;
      toggleText.textContent = v === 'text' ? C.page.wall : C.page.text;
      if (v === 'wall') fit(wall);
    }
    var btns = E.pageButtons(w);
    var empty = btns.indexOf('list') < 0;
    var toggle = h('button', { class: 'ww-btn line', type: 'button', onclick: function () { setView(view === 'list' ? 'wall' : 'list'); } }, C.page.list);
    var toggleText = h('button', { class: 'ww-btn line', type: 'button', onclick: function () { setView(view === 'text' ? 'wall' : 'text'); } }, C.page.text);
    [
      h('div', { class: 'ww-name', 'aria-hidden': 'true' }, h('span', null, C.page.name), h('i')),
      h('div', { class: 'ww-top' }, brand()),
      workLine(w),
      title,
      wall,
      list,
      h(
        'div',
        { class: 'ww-acts' },
        /* 답이 하나도 없는 세상에는 뽑기·물음과 답·글로 읽기가 없다(더 짓기·새 세상·지우기만) */
        empty ? null : h('button', { class: 'ww-btn solid', type: 'button', onclick: function () { window.print(); } }, C.page.print),
        empty ? null : toggle,
        empty ? null : toggleText,
        h('a', { class: 'ww-btn line', href: '#/w/' + w.id }, C.page.more),
        h('a', { class: 'ww-btn line', href: '#/' }, C.page.again),
        del
      )
    ].forEach(function (n) { if (n) shell.appendChild(n); });
    mount(shell);
    watchWall(wall);
    /* 글을 뽑을 때는 한 쪽에 들어가게 글 크기를 맞춘다(넘치면 둘째 쪽) */
    /* 글로 읽기를 보고 있으면 그 글이 찍힌다. 벽·물음과 답을 보고 있으면 선생님이 받는 종이처럼 물음과 답의 짝으로 찍는다 */
    var paper = h('div', { class: 'ww-pp' });
    shell.insertBefore(paper, list.nextSibling);
    function beforePrint() {
      if (text && view === 'text') printFit(text);
      else {
        paper.innerHTML = '';
        paper.appendChild(listNode(w, { print: true }));
        shell.classList.add('ww-printpaper');
      }
    }
    function afterPrint() {
      if (text) text.style.removeProperty('--ww-tfs');
      shell.classList.remove('ww-printpaper');
      paper.innerHTML = '';
    }
    window.addEventListener('beforeprint', beforePrint);
    window.addEventListener('afterprint', afterPrint);
    onLeave(function () {
      window.removeEventListener('beforeprint', beforePrint);
      window.removeEventListener('afterprint', afterPrint);
    });
    var vw = empty ? null : viewGet(w.id);
    if (vw) {
      openParas = Array.isArray(vw.open) ? vw.open : [];
      setView(vw.v);
    }
    /* 교실 방: 여기까지 한 뒤에 선생님 물음이 오면 단추 줄 위에 카드로 뜬다. 누르면 더 짓기에서 그 물음이 바로 뜬 채 답 칸이 열린다 */
    var R = App.ask && App.ask.room;
    var tcard = null;
    function teacherCard(asks) {
      if (gone || !asks.length || (tcard && tcard.isConnected)) return;
      var t0 = asks[0];
      var c = { id: 't-' + t0.id, tier: 0, q: t0.q, kind: 'plain', teacher: true, tid: t0.id };
      /* 맨 위, 제목 바로 아래에 붉은 물음과 답 칸. 답하면 벽에 붙고 이 자리는 사라진다 */
      function done(item) {
        var from = tcard ? tcard.getBoundingClientRect() : null;
        if (R) R.handled(t0.id);
        if (tcard && tcard.parentNode) tcard.parentNode.removeChild(tcard);
        tcard = null;
        if (!item) return;
        S.put(w, item);
        var idx = w.items.length - 1;
        var node = attach(w, wall, item, idx, wo);
        var nl = listNode(w, fixo);
        list.parentNode.replaceChild(nl, list);
        list = nl;
        if (text) {
          var nt = textNode(w, { open: openParas, onToggle: function (l) { openParas = l; keepView(); }, fix: fixo.fix });
          text.parentNode.replaceChild(nt, text);
          text = nt;
        }
        fit(wall);
        descend(node, from);
      }
      var p = panel(w, c, {
        top: h('span', { class: 'ww-tlab' }, App.ask.copyRoom.join.teacher),
        cls: 'ww-t',
        onPut: function (vals, why) { done(E.make(c, vals, why, 'teacher')); },
        onSkip: function () { done(E.hole(c, 'teacher')); }
      });
      tcard = h('div', { class: 'ww-tpage ww-tpanel' }, p);
      title.parentNode.insertBefore(tcard, title.nextSibling);
    }
    if (R && R.active()) {
      R.inbox(teacherCard);
      var tiv = setInterval(function () { R.inbox(teacherCard); }, R.every());
      onLeave(function () { clearInterval(tiv); });
    }
    var op = openGet(w.id);
    if (op && op.k === 'fill' && w.items[op.i] && w.items[op.i].hole) openFill(op.i, { a: op.a || '', a2: op.a2 || '' });
    else if (op && op.k === 'nameEdit' && w.name && title.reopen) title.reopen(typeof op.v === 'string' ? op.v : '');
    else if (op) openSet(w.id, null);
    /* 표지 그림(art 가 켜져 있을 때만): 오면 제목 아래에 조용히 나타나고, 안 오면 아무것도 없다 */
    if (W.conf && W.conf.art && W.draw && w.items.length >= 7) {
      W.draw(w.if).then(function (blob) {
        if (gone || !blob) return;
        var url = URL.createObjectURL(blob);
        onLeave(function () { URL.revokeObjectURL(url); });
        var img = h('img', { class: 'ww-cover', src: url, alt: '' });
        img.addEventListener('load', function () { img.classList.add('on'); });
        title.parentNode.insertBefore(img, wall);
      });
    }
  }

  /* ───────── 길잡이 ───────── */
  function route(parts) {
    if (!parts.length) {
      leave();
      home();
      return true;
    }
    if (parts[0] === 'w' && parts[1]) {
      leave();
      var w = S.get(parts[1]);
      if (!w) {
        location.replace('#/');
        return true;
      }
      if (parts[2] === 'page') page(w);
      else build(w);
      return true;
    }
    return false;
  }

  W.leave = leave;
  W.route = route;
  W.objectNode = objectNode; // 견본 장면과 시험용
  W.render = { item: objectNode, wall: wallNode, fit: fit, text: textNode }; // 교실 방(선생님 화면)이 같은 모양으로 그린다
})();
