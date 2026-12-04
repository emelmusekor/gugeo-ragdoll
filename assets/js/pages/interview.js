/* 하니와 말로 주고받는 국어 (talk.html, 해시 라우팅)
   #/              집: 하니, 말 걸기, 다섯 줄기와 면접
   #/s/<줄기>      그 줄기의 대화 목록 (me show why read face)
   #/t/<문항 id>   대화 화면(옛 #/q/<id> 는 여기로 넘긴다)
   #/interview     면접: 하니가 면접관. 세 질문을 한 자리에서(옛 #/mock 은 여기로)
   #/voice         내 목소리(옛 #/notes 는 여기로) · #/voice/<대화 id>
   #/work/<id>     문학 서고의 작품을 같이 읽은 친구로 묻는다(기록 id 는 work-<id>)
   #/list          전체 목록 · #/pair/<id> 면접관 화면(사람이 직접 물을 때 들고 보는 화면) */
(function () {
  var App = window.App;
  var h = App.h;
  var memo = App.memo;
  var dlg = App.dialog;
  var main;
  var current = null;

  var BANDS = [
    { key: 'high', name: '고등' },
    { key: '7-9', name: '중등' },
    { key: '5-6', name: '초 5~6' },
    { key: '3-4', name: '초 3~4' },
    { key: '1-2', name: '초 1~2' },
  ];
  var ALL_BANDS = BANDS.map(function (b) {
    return b.key;
  });
  var ORDER = ['me', 'show', 'why', 'read', 'face'];
  var band = ALL_BANDS.indexOf(memo.pref.get('band')) >= 0 ? memo.pref.get('band') : 'high';

  function isElem(b) {
    b = b || band;
    return b !== 'high' && b !== '7-9';
  }
  function isScene(q) {
    return q.type === '장면';
  }
  function strandOf(q) {
    return App.strandOf(q);
  }
  function setBand(b) {
    band = b;
    memo.pref.set('band', b);
  }
  function go(hash) {
    location.hash = hash;
  }

  /* 학교급의 질문(고등 · 중등은 둘 모두에 해당하는 질문 포함, 초등은 그 학년군 것만) */
  function poolOf(bd) {
    return App.interviews.filter(function (q) {
      var b = App.interviewBand(q);
      return b === bd || (b === 'all' && !isElem(bd));
    });
  }
  function pool() {
    return poolOf(band);
  }
  function unitOrder(q) {
    var m = /^(\d+)-(\d)-(\d+)/.exec(q.id);
    return m ? Number(m[1]) * 10000 + Number(m[2]) * 1000 + Number(m[3]) : 0;
  }
  function sceneList() {
    return pool()
      .filter(isScene)
      .sort(function (a, b) {
        return unitOrder(a) - unitOrder(b);
      });
  }

  /* 이어서 할 장면: 지금 장면 다음부터 돌며 아직 안 한 첫 장면, 다 했으면 바로 다음 장면 */
  function nextScene(cur) {
    var list = sceneList();
    if (!list.length) return null;
    var log = memo.log.all();
    var i = cur ? list.indexOf(cur) : -1;
    var rot = list.slice(i + 1).concat(list.slice(0, i + 1));
    if (cur)
      rot = rot.filter(function (q) {
        return q !== cur;
      });
    if (!rot.length) return cur;
    for (var k = 0; k < rot.length; k++) if (!log[rot[k].id]) return rot[k];
    return rot[0];
  }

  /* 덜 한 질문 가운데 하나 */
  function pick(except, from) {
    var log = memo.log.all();
    var list = (from || pool()).filter(function (q) {
      return q !== except;
    });
    if (!list.length) return null;
    var least = Math.min.apply(
      null,
      list.map(function (q) {
        return (log[q.id] || {}).count || 0;
      })
    );
    var cand = list.filter(function (q) {
      return ((log[q.id] || {}).count || 0) === least;
    });
    return cand[Math.floor(Math.random() * cand.length)];
  }

  /* 줄기를 돌아가며 아직 안 한 것 하나 (초등 장면은 이야기 차례) */
  function nextTalk(fromQ) {
    if (isElem() && sceneList().length) {
      var s = nextScene(fromQ && isScene(fromQ) ? fromQ : null);
      if (s) return s;
    }
    var last = fromQ ? strandOf(fromQ) : memo.pref.get('lastStrand');
    var start = ORDER.indexOf(last) + 1;
    var log = memo.log.all();
    var all = pool();
    for (var k = 0; k < ORDER.length; k++) {
      var key = ORDER[(start + k) % ORDER.length];
      var fresh = all.filter(function (q) {
        return strandOf(q) === key && !log[q.id] && q !== fromQ;
      });
      if (fresh.length) return fresh[Math.floor(Math.random() * fresh.length)];
    }
    return pick(fromQ);
  }
  function talkHash(q) {
    var n = nextTalk(q) || q;
    return '#/t/' + n.id;
  }

  function clear() {
    if (current && current.destroy) current.destroy();
    current = null;
    if (App.tts) App.tts.stop();
    main.innerHTML = '';
    window.scrollTo(0, 0);
  }

  /* ───────── 학교급 고르기(작게) ───────── */
  function bandChips(onChange) {
    return h(
      'div',
      { class: 'iv-bands', role: 'tablist', 'aria-label': '학교급' },
      BANDS.map(function (b) {
        var on = b.key === band;
        return h(
          'button',
          {
            type: 'button',
            role: 'tab',
            class: on ? 'is-on' : '',
            'aria-selected': on ? 'true' : 'false',
            onclick: function () {
              if (on) return;
              setBand(b.key);
              onChange();
            },
          },
          b.name
        );
      })
    );
  }

  /* ───────── 잎이 돋는 그림 ───────── */
  function sprout(n) {
    var leaves = Math.min(n, 9);
    var s = '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 60 C32 46 31 34 32 ' + (n ? 8 : 40) + '" fill="none" stroke="#6aa98a" stroke-width="3" stroke-linecap="round"/>';
    if (!n) s += '<path d="M32 44 c-9 0 -14 -5 -14 -12 c9 0 14 5 14 12z M32 44 c9 0 14 -5 14 -12 c-9 0 -14 5 -14 12z" fill="#bcd9c8"/>';
    for (var i = 0; i < leaves; i++) {
      var y = 52 - i * 5.2;
      var left = i % 2 === 0;
      var d = left ? 'M32 ' + y + ' c-11 -1 -17 -8 -17 -15 c10 0 17 6 17 15z' : 'M32 ' + y + ' c11 -1 17 -8 17 -15 c-10 0 -17 6 -17 15z';
      s += '<path d="' + d + '" fill="' + (i % 3 === 0 ? '#74c3a0' : i % 3 === 1 ? '#8fd2b3' : '#5fb391') + '"/>';
    }
    if (n >= 10) s += '<circle cx="32" cy="7" r="4.5" fill="#e8604c"/>';
    return s + '</svg>';
  }

  /* 줄기마다 나눈 대화 수(진도 기록의 횟수를 줄기별로 더한다) */
  function strandCounts() {
    var log = memo.log.all();
    var c = { me: 0, show: 0, why: 0, read: 0, face: 0, interview: 0 };
    Object.keys(log).forEach(function (id) {
      var n = log[id].count || 0;
      if (/^work-/.test(id)) return (c.read += n);
      var q = App.interviewById(id);
      if (q) c[strandOf(q)] += n;
    });
    return c;
  }

  /* ───────── 집 ───────── */
  function renderHome() {
    clear();
    document.title = App.config.brand;
    var counts = strandCounts();
    var tiles = ORDER.concat(['interview']).map(function (key) {
      var leaf = h('span', { class: 'hm-leaf', html: sprout(counts[key]) });
      var t = h('a', { class: 'hm-tile' + (counts[key] ? ' has-leaf' : ''), href: key === 'interview' ? '#/interview' : '#/s/' + key }, leaf, h('b', null, App.strandName(key)));
      if (key === 'interview') {
        memo.voice.list().then(function (l) {
          var n = l.filter(function (c) {
            return c.strand === 'interview';
          }).length;
          leaf.innerHTML = sprout(n);
        }, function () {});
      }
      return t;
    });
    var hero = h(
      'div',
      { class: 'hm-hero' },
      h('div', { class: 'hm-hani', html: App.cat.sit({ mood: 'smile', live: true, state: 'idle', class: 'hani' }) }),
      h('button', { type: 'button', class: 'hm-go', onclick: function () { var q = nextTalk(null); if (q) go('#/t/' + q.id); } }, '말 걸기')
    );
    main.appendChild(h('div', { class: 'hm' }, hero, h('div', { class: 'hm-tiles' }, tiles), bandChips(renderHome)));
  }

  /* ───────── 줄기 목록 ───────── */
  function where(q) {
    var arc = isScene(q) && App.interviewArcs[q.semKey];
    return arc ? arc.title : '';
  }

  function leafMark(on) {
    return h('span', { class: 'st-mark' + (on ? ' is-on' : ''), html: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19 C5 11 11 5 19 5 C19 13 13 19 5 19z" fill="currentColor"/></svg>' });
  }

  function itemRow(q, log) {
    var rec = log[q.id];
    var w = where(q);
    return h('a', { class: 'st-item' + (rec ? ' is-done' : ''), href: '#/t/' + q.id }, leafMark(!!rec), h('span', { class: 'st-title' }, q.title), w ? h('small', null, w) : null);
  }

  function strandBlock(key, log) {
    var list = pool()
      .filter(function (q) {
        return strandOf(q) === key;
      })
      .sort(function (a, b) {
        return unitOrder(a) - unitOrder(b);
      });
    return list.length ? h('div', { class: 'st-list' }, list.map(function (q) { return itemRow(q, log); })) : h('p', { class: 'st-empty' }, '—');
  }

  function renderStrand(key) {
    if (ORDER.indexOf(key) < 0) return go('#/');
    clear();
    document.title = App.strandName(key) + ' — ' + App.config.brand;
    var log = memo.log.all();
    main.appendChild(h('div', { class: 'st' }, h('h1', { class: 'st-h' }, App.strandName(key)), strandBlock(key, log), bandChips(function () { renderStrand(key); })));
  }

  function renderList() {
    clear();
    document.title = '목록 — ' + App.config.brand;
    var log = memo.log.all();
    var wrap = h('div', { class: 'st' });
    ORDER.forEach(function (key) {
      wrap.appendChild(h('h2', { class: 'st-h2' }, h('a', { href: '#/s/' + key }, App.strandName(key))));
      wrap.appendChild(strandBlock(key, log));
    });
    wrap.appendChild(bandChips(renderList));
    wrap.appendChild(
      h(
        'p',
        { class: 'st-print' },
        h('a', { href: 'print.html?band=' + band, target: '_blank', rel: 'noopener' }, '질문 카드'),
        ' · ',
        h('a', { href: 'print.html?band=' + band + '&key=1', target: '_blank', rel: 'noopener' }, '선생님용')
      )
    );
    main.appendChild(wrap);
  }

  /* ───────── 대화 화면 ───────── */
  function mountTalk(eps, opts) {
    clear();
    current = dlg.mount(main, eps, opts);
  }

  function renderTalk(q) {
    var b = App.interviewBand(q);
    if (b !== 'all' && b !== band) setBand(b);
    document.title = q.title + ' — ' + App.config.brand;
    memo.pref.set('lastStrand', strandOf(q));
    var ep = dlg.episode(q, { band: band });
    mountTalk([ep], {
      onNext: function () {
        go(talkHash(q));
      },
      onClose: function () {
        go('#/');
      },
    });
  }

  /* 질문 하나를 보여 주기 전에 이어진 단원 파일을 불러 둔다(끝 화면에 단원 이름이 필요하다) */
  function withUnit(q, fn) {
    var m = q.unit && !App.unitById(q.unit) ? /^(\d+-\d)-/.exec(q.unit) : null;
    if (!m) return fn();
    App.loadUnitFiles([m[1]], fn);
  }

  /* ───────── 면접: 나를 묻는 질문 하나 + 다른 줄기 둘 ───────── */
  function interviewSet() {
    var all = pool();
    var mes = all.filter(function (q) {
      return strandOf(q) === 'me';
    });
    var first = pick(null, mes) || pick(null, all);
    var rest = ['show', 'why', 'read', 'face'];
    var order = App.shuffle(rest);
    var set = [first];
    var log = memo.log.all();
    order.forEach(function (key) {
      if (set.length >= 3) return;
      var cand = all.filter(function (q) {
        return strandOf(q) === key && set.indexOf(q) < 0;
      });
      if (!cand.length) return;
      var least = Math.min.apply(
        null,
        cand.map(function (q) {
          return (log[q.id] || {}).count || 0;
        })
      );
      var c = cand.filter(function (q) {
        return ((log[q.id] || {}).count || 0) === least;
      });
      set.push(c[Math.floor(Math.random() * c.length)]);
    });
    while (set.length < 3 && all.length > set.length) {
      var more = pick(null, all.filter(function (q) { return set.indexOf(q) < 0; }));
      if (!more) break;
      set.push(more);
    }
    return set.filter(Boolean);
  }

  function renderInterview() {
    document.title = '면접 — ' + App.config.brand;
    var set = interviewSet();
    if (!set.length) return go('#/');
    var seen = 0;
    function ready() {
      if (++seen < set.length) return;
      var eps = set.map(function (q) {
        return dlg.episode(q, { band: band, strand: 'interview', maxTurns: 2, role: '면접관' });
      });
      mountTalk(eps, {
        nextLabel: '한 번 더',
        onNext: renderInterview,
        onClose: function () {
          go('#/');
        },
      });
    }
    set.forEach(function (q) {
      withUnit(q, ready);
    });
  }

  /* ───────── 문학 서고의 작품: 같이 읽은 친구로 묻는다 ───────── */
  var WORK_FILES = ['literature', 'literature-2', 'literature-3'];
  function loadWorks(done) {
    if (App.lit) return done();
    var left = WORK_FILES.length;
    WORK_FILES.forEach(function (f) {
      var sc = document.createElement('script');
      sc.src = 'assets/js/data/' + f + '.js';
      sc.async = false;
      sc.onload = sc.onerror = function () {
        if (--left === 0) done();
      };
      document.head.appendChild(sc);
    });
  }

  /* 갈래에 맞는 묻는 틀. 시와 이야기는 묻는 말이 다르다. */
  function workFrames(w) {
    var verse = App.lit.isVerse(w);
    var t = '「' + w.t + '」';
    var who = verse ? '말하는 이' : '인물';
    var part = verse ? '구절' : '장면';
    return [
      {
        q: t + '에서 가장 마음에 남은 ' + part + '은 무엇이고, 왜 그런가요?',
        follow: ['그 ' + part + '에서 ' + who + '는 어떤 마음이었을까요?', '그 ' + part + '이 작품 전체에서 어떤 구실을 한다고 보나요?'],
      },
      {
        q: t + '의 ' + who + '에게 하나만 물을 수 있다면 무엇을 묻고 싶은가요?',
        follow: ['그렇게 묻고 싶은 까닭은 무엇인가요?', '그 ' + who + '라면 뭐라고 답할 것 같나요?'],
      },
      {
        q: t + '을 친구에게 권한다면 어떻게 소개하겠어요?',
        follow: ['어떤 친구에게 특히 권하고 싶은가요?', '작품에서 한 대목만 고른다면 어디를 읽어 주고 싶은가요?'],
      },
    ].map(function (f) {
      f.q = f.q.replace('」을 ', '」를 ');
      return f;
    });
  }

  function renderWork(id, k) {
    var w = App.lit && App.lit.work(id);
    if (!w) return go('#/');
    var frames = workFrames(w);
    if (k == null) k = Math.floor(Math.random() * frames.length);
    k = k % frames.length;
    document.title = w.t + ' — ' + App.config.brand;
    var lines = [w.sum];
    if (w.theme) lines.push('주제: ' + w.theme);
    (w.lines || []).slice(0, 8).forEach(function (l) {
      lines.push(l);
    });
    var item = {
      id: 'work-' + id,
      type: '작품',
      strand: 'read',
      band: band,
      title: w.t,
      q: frames[k].q,
      follow: frames[k].follow,
      look: '',
      passage: { title: '「' + w.t + '」', by: w.a, lines: lines.filter(Boolean) },
    };
    var ep = dlg.episode(item, { band: band, strand: 'read', role: '같이 읽은 친구' });
    mountTalk([ep], {
      onNext: function () {
        renderWork(id, k + 1);
      },
      onClose: function () {
        history.length > 1 ? history.back() : go('#/');
      },
    });
  }

  /* ───────── 면접관 화면(사람이 직접 물을 때) ───────── */
  function renderPair(q) {
    clear();
    var b = App.interviewBand(q);
    if (b !== 'all' && b !== band) setBand(b);
    document.title = '면접관 · ' + q.title + ' — ' + App.config.brand;
    var w = q.unit && App.unitById(q.unit);
    var arc = where(q);
    main.appendChild(
      h(
        'div',
        { class: 'pr' },
        h('p', { class: 'pr-head' }, h('span', null, arc || App.strandName(strandOf(q))), h('a', { href: '#/t/' + q.id }, '혼자 하기')),
        w ? h('p', { class: 'pr-unit' }, h('a', { href: 'handbook.html#/u/' + w.id }, App.semName(w, true) + ' · ' + w.title)) : null
      )
    );
    var wrap = main.firstChild;
    if (isScene(q) && q.scene) wrap.appendChild(h('p', { class: 'pr-setup', html: App.fmt(q.scene.setup || '') }));
    if (q.passage) wrap.appendChild(h('details', { class: 'pr-pass', open: true }, h('summary', null, '제시문'), dlg.passageBox(q.passage)));
    wrap.appendChild(h('p', { class: 'pr-q', html: App.fmt(q.q) }));

    var t0 = 0;
    var sec = 0;
    var timer = null;
    var clock = h('b', null, memo.mmss(q.time));
    var sw = h('button', { type: 'button', class: 'pr-clock', onclick: toggle }, h('span', null, '답변 시작'), clock);
    function toggle() {
      if (timer) {
        clearInterval(timer);
        timer = null;
        sec = Math.round((Date.now() - t0) / 1000);
        sw.firstChild.textContent = '다시 재기';
        sw.classList.remove('is-live');
        clock.textContent = memo.mmss(sec);
        return;
      }
      t0 = Date.now();
      sw.firstChild.textContent = '답변 끝';
      sw.classList.add('is-live');
      sw.classList.remove('is-over');
      timer = setInterval(function () {
        var left = q.time - (Date.now() - t0) / 1000;
        clock.textContent = (left < 0 ? '+' : '') + memo.mmss(Math.abs(left));
        sw.classList.toggle('is-over', left < 0);
      }, 250);
    }
    wrap.appendChild(sw);
    wrap.appendChild(dlg.lookBlock(q));
    if (q.follow.length) {
      wrap.appendChild(
        h(
          'div',
          { class: 'pr-follow' },
          h('p', { class: 'pr-label' }, '꼬리 질문'),
          h(
            'ol',
            null,
            q.follow.map(function (f) {
              return h('li', { html: App.fmt(f) });
            })
          )
        )
      );
    }
    wrap.appendChild(h('textarea', { class: 'pr-note', rows: 3, placeholder: '끝나고 해 줄 한마디', 'aria-label': '한마디' }));
    wrap.appendChild(
      h(
        'div',
        { class: 'pr-acts' },
        h(
          'button',
          {
            type: 'button',
            class: 'btn',
            onclick: function () {
              if (timer) toggle();
              if (sec) memo.log.save(q.id, sec);
              var n = isScene(q) ? nextScene(q) : pick(q);
              go('#/pair/' + (n || q).id);
            },
          },
          '다음 질문'
        )
      )
    );
    current = {
      destroy: function () {
        if (timer) clearInterval(timer);
      },
    };
  }

  /* ───────── 길잡이 ───────── */
  var routeSeq = 0;

  function route() {
    var seq = ++routeSeq;
    var p = location.hash.replace(/^#\/?/, '').split('/');
    var head = p[0];
    if (head === 'mock') return location.replace('#/interview');
    if (head === 'notes') return location.replace('#/voice');
    if (head === 'work' && p[1]) {
      var wid = decodeURIComponent(p[1]);
      return loadWorks(function () {
        if (seq === routeSeq) renderWork(wid);
      });
    }
    if (head === 'q' || head === 't' || head === 'pair') {
      var al = App.interviewAlias || {};
      var id = decodeURIComponent(p[1] || '');
      var one = App.interviewById(id) || (al[id] && App.interviewById(al[id]));
      if (!one) return go('#/');
      if (head === 'q') return location.replace('#/t/' + one.id);
      if (!App.interviewById(id)) return location.replace('#/' + head + '/' + one.id);
      return withUnit(one, function () {
        if (seq !== routeSeq) return;
        if (head === 't') renderTalk(one);
        else renderPair(one);
      });
    }
    if (head === 's') return renderStrand(p[1]);
    if (head === 'interview') return renderInterview();
    if (head === 'voice') {
      clear();
      document.title = '내 목소리 — ' + App.config.brand;
      current = App.voicePage.render(main, p[1] ? decodeURIComponent(p[1]) : '');
      return;
    }
    if (head === 'list') return renderList();
    renderHome();
  }

  document.addEventListener('DOMContentLoaded', function () {
    main = document.getElementById('iv-main');
    App.applyBrand();
    App.mountYarns();
    App.loadInterviews(function () {
      route();
      window.addEventListener('hashchange', route);
    });
  });
})();
