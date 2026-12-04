/* 면접 앱 (index.html, 해시 라우팅)
   #/             질문 하나
   #/q/<id>       그 질문
   #/list         질문 목록
   #/mock         모의 면접: 세 문항을 이어서. 다시 하기 없이 끝까지 간 뒤 한꺼번에 돌아본다.
   #/notes        내 노트: 나를 묻는 질문에 한 내 답을 모아 보고 고쳐 쓴다. 인쇄하고, 기록을 옮긴다.
   #/pair/<id>    면접관 화면: 묻는 사람이 들고 보는 화면
   #/work/<id>    문학 서고의 작품 하나를 두고 말하기(기록은 work-<id>)
   고등·중등은 처음 들어오면 덜 한 질문부터 바로 띄운다. 초등은 한 학기 이야기의 다음 장면으로 이어 가는 첫 화면(#/)을 둔다. */
(function () {
  var App = window.App;
  var h = App.h;
  var oral = App.oral;
  var main;
  var current = null;

  var LEVELS = [
    { key: 'high', name: '고등' },
    { key: '7-9', name: '중등' },
    { key: 'elem', name: '초등' },
  ];
  var GRADES = [
    { key: '5-6', name: '5~6학년' },
    { key: '3-4', name: '3~4학년' },
    { key: '1-2', name: '1~2학년' },
  ];
  var ALL_BANDS = ['high', '7-9', '5-6', '3-4', '1-2'];
  var ME = '나를 묻는 질문';
  var READ = '읽고 답하는 질문';
  var band = ALL_BANDS.indexOf(oral.pref.get('band')) >= 0 ? oral.pref.get('band') : 'high';

  function isElem(b) {
    b = b || band;
    return b !== 'high' && b !== '7-9';
  }
  function levelOf(b) {
    return isElem(b) ? 'elem' : b;
  }

  function setBand(b) {
    band = b;
    oral.pref.set('band', b);
    /* 초등 학년군과 마지막 고·중 선택을 따로 기억한다(초등에서 모의 면접을 누르면 마지막 고·중 문항으로 한다) */
    if (isElem(b)) oral.pref.set('elem', b);
    else oral.pref.set('upper', b);
    drawBand();
  }

  /* 모의 면접이 쓰는 학교급: 초등이면 마지막으로 고른 고등 · 중등 */
  function upperBand() {
    if (!isElem()) return band;
    return oral.pref.get('upper') === '7-9' ? '7-9' : 'high';
  }

  function page() {
    return location.hash.replace(/^#\/?/, '').split('/')[0];
  }

  function afterBandChange() {
    var p = page();
    if (p === 'list') renderList();
    else if (p === 'notes') renderNotes();
    else if (p === 'pair') {
      var q = pick(null);
      if (q) location.hash = '#/pair/' + q.id;
    } else if (isElem()) {
      if (location.hash === '#/' || location.hash === '') renderElemHome();
      else location.hash = '#/';
    } else {
      var n = pick(null);
      if (n) location.hash = '#/q/' + n.id;
    }
  }

  function drawBand() {
    var el = document.getElementById('iv-band');
    el.innerHTML = '';
    LEVELS.forEach(function (b) {
      var on = b.key === levelOf(band);
      el.appendChild(
        h(
          'button',
          {
            type: 'button',
            role: 'tab',
            class: on ? 'is-on' : '',
            'aria-selected': on ? 'true' : 'false',
            onclick: function () {
              if (on) return;
              setBand(b.key === 'elem' ? (GRADES.some(function (g) { return g.key === oral.pref.get('elem'); }) ? oral.pref.get('elem') : '5-6') : b.key);
              afterBandChange();
            },
          },
          b.name
        )
      );
    });
    /* 초등이면 학년군을 한 번 더 고른다 */
    var sub = document.querySelector('.iv-sub');
    var old = document.getElementById('iv-grade');
    if (old) old.remove();
    if (isElem()) {
      var row = h('div', { class: 'iv-grade', id: 'iv-grade', role: 'tablist', 'aria-label': '학년' });
      GRADES.forEach(function (g) {
        var on = g.key === band;
        row.appendChild(
          h(
            'button',
            {
              type: 'button',
              role: 'tab',
              class: on ? 'is-on' : '',
              'aria-selected': on ? 'true' : 'false',
              onclick: function () {
                if (on) return;
                setBand(g.key);
                afterBandChange();
              },
            },
            g.name
          )
        );
      });
      sub.appendChild(row);
    }
  }

  function isMe(q) {
    return q.type === '나';
  }

  function isScene(q) {
    return q.type === '장면';
  }

  /* 학교급의 질문(고등 · 중등은 둘 모두에 해당하는 나를 묻는 질문 포함, 초등은 그 학년군 것만) */
  function poolOf(bd) {
    return App.interviews.filter(function (q) {
      var b = App.interviewBand(q);
      return b === bd || (b === 'all' && !isElem(bd));
    });
  }
  function pool() {
    return poolOf(band);
  }

  /* 학기 차례로 놓은 장면들 */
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
    var log = oral.log.all();
    var i = cur ? list.indexOf(cur) : -1;
    var rot = list.slice(i + 1).concat(list.slice(0, i + 1));
    if (cur) rot = rot.filter(function (q) {
      return q !== cur;
    });
    if (!rot.length) return cur;
    for (var k = 0; k < rot.length; k++) if (!log[rot[k].id]) return rot[k];
    return rot[0];
  }

  /* 다음 질문으로 가는 해시(초등 장면은 이야기 차례, 나머지는 덜 한 질문) */
  function nextHash(q) {
    var n = isScene(q) ? nextScene(q) : pick(q);
    return '#/q/' + (n || q).id;
  }

  /* 덜 한 질문 가운데 하나 */
  function pick(except, from) {
    var log = oral.log.all();
    var list = (from || pool()).filter(function (q) {
      return q !== except;
    });
    if (!list.length) return except || (from || pool())[0];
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

  function clear() {
    if (current && current.destroy) current.destroy();
    current = null;
    if (App.tts) App.tts.stop();
    main.innerHTML = '';
    window.scrollTo(0, 0);
  }

  function where(q) {
    var u = q.unit && App.unitById(q.unit);
    return u ? { text: App.semName(u, true) + ' · ' + u.title, href: 'handbook.html#/u/' + u.id } : null;
  }

  /* 하니는 면접관 자리에 앉는다 */
  function seat(q, other) {
    var w = where(q);
    var arc = isScene(q) && App.interviewArcs[q.semKey];
    return h(
      'div',
      { class: 'iv-seat' + (isScene(q) ? ' is-scene' : '') },
      isScene(q) ? null : h('span', { class: 'iv-hani', html: App.cat.head({ mood: 'smile' }) }),
      h('p', { class: 'iv-where' }, h('span', null, isMe(q) ? ME : arc ? arc.title : q.type), w ? h('a', { href: w.href }, w.text) : null),
      other ? h('a', { class: 'iv-where-right', href: other.href }, other.text) : null
    );
  }

  /* ───────── 질문 하나 ───────── */
  function renderOne(q) {
    clear();
    var b = App.interviewBand(q);
    if (b !== 'all' && b !== band) setBand(b);
    document.title = q.title + ' — ' + App.config.brand;
    main.appendChild(seat(q, { href: '#/pair/' + q.id, text: '면접관 화면' }));
    var box = h('div');
    main.appendChild(box);
    current = oral.mount(box, q, {
      onNext: function () {
        location.hash = nextHash(q);
      },
    });
  }

  /* 질문이 이어진 단원 파일 하나만 불러온 뒤 그린다(제목 링크에 쓴다) */
  function withUnit(q, fn) {
    if (!q.unit || App.unitById(q.unit)) return fn();
    var m = /^(d+-d)-/.exec(q.unit);
    App.loadUnitFiles(m ? [m[1]] : [], fn);
  }

  /* ───────── 목록 ───────── */
  function unitOrder(q) {
    var m = /^(\d+)-(\d)-(\d+)/.exec(q.id);
    return m ? Number(m[1]) * 10000 + Number(m[2]) * 1000 + Number(m[3]) : 0;
  }

  /* 초등 목록: 학기마다 이야기 이름 아래 장면 카드들, 그다음 나를 묻는 질문 */
  function renderElemList() {
    var log = oral.log.all();
    var all = pool();
    var scenes = all.filter(isScene);
    var mes = all.filter(isMe);
    var doneN = scenes.filter(function (q) {
      return log[q.id];
    }).length;
    main.appendChild(h('p', { class: 'iv-stat' }, h('span', null, '장면 ', h('b', null, doneN + ' / ' + scenes.length)), mes.length ? h('span', null, ME + ' ', h('b', null, mes.filter(function (q) { return log[q.id]; }).length + ' / ' + mes.length)) : null));
    var next = nextScene(null);
    App.semesters
      .filter(function (sm) {
        return sm.band === band;
      })
      .forEach(function (sm) {
        var list = scenes.filter(function (q) {
          return q.semKey === sm.key;
        }).sort(function (a, b) {
          return unitOrder(a) - unitOrder(b);
        });
        if (!list.length) return;
        var arc = App.interviewArcs[sm.key];
        main.appendChild(h('h2', { class: 'iv-arc' }, h('span', null, arc ? arc.title : sm.name), arc ? h('small', null, sm.name) : null));
        main.appendChild(
          h(
            'div',
            { class: 'iv-cards' },
            list.map(function (q) {
              var rec = log[q.id];
              return h(
                'a',
                { href: '#/q/' + q.id, class: 'iv-card' + (rec ? ' is-done' : '') + (q === next ? ' is-next' : '') },
                h('span', { class: 'iv-card-pic', html: App.scenes.art(q.scene && q.scene.place) }),
                h('span', { class: 'iv-card-title' }, q.title),
                rec ? h('span', { class: 'iv-card-mark', 'aria-label': '했어요' }, '✓') : null
              );
            })
          )
        );
      });
    if (mes.length) {
      main.appendChild(h('h2', { class: 'iv-group' }, ME));
      main.appendChild(
        h(
          'ul',
          { class: 'iv-list' },
          mes.map(function (q) {
            var rec = log[q.id];
            return h('li', null, h('a', { href: '#/q/' + q.id, class: rec ? 'is-done' : '' }, h('span', { class: 'iv-list-title' }, q.title), h('span', { class: 'iv-list-meta' }, rec ? rec.count + '회' : '')));
          })
        )
      );
    }
    main.appendChild(
      h(
        'p',
        { class: 'iv-print' },
        h('a', { href: 'print.html?band=' + band, target: '_blank', rel: 'noopener' }, '질문 카드 인쇄'),
        ' · ',
        h('a', { href: 'print.html?band=' + band + '&key=1', target: '_blank', rel: 'noopener' }, '선생님용')
      )
    );
  }

  function renderList() {
    clear();
    document.title = '질문 — ' + App.config.brand;
    if (isElem()) return renderElemList();
    var log = oral.log.all();
    var all = pool();
    var mes = all.filter(isMe);
    var reads = all.filter(function (q) {
      return !isMe(q);
    });
    function done(list) {
      return list.filter(function (q) {
        return log[q.id];
      }).length;
    }
    main.appendChild(
      h(
        'p',
        { class: 'iv-stat' },
        h('span', null, ME + ' ', h('b', null, done(mes) + ' / ' + mes.length)),
        h('span', null, READ + ' ', h('b', null, done(reads) + ' / ' + reads.length)),
        h('span', null, '모의 면접 ', h('b', null, oral.mocks.all().length + '번'))
      )
    );

    function item(q) {
      var rec = log[q.id];
      return h(
        'li',
        null,
        h('a', { href: '#/q/' + q.id, class: rec ? 'is-done' : '' }, h('span', { class: 'iv-list-title' }, q.title), h('span', { class: 'iv-list-meta' }, rec ? rec.count + '회' : isMe(q) ? '' : q.type))
      );
    }

    main.appendChild(h('h2', { class: 'iv-group' }, ME));
    main.appendChild(h('ul', { class: 'iv-list' }, mes.map(item)));

    var groups = {};
    var order = [];
    reads
      .slice()
      .sort(function (a, b) {
        return unitOrder(a) - unitOrder(b);
      })
      .forEach(function (q) {
        if (!groups[q.semKey]) {
          groups[q.semKey] = [];
          order.push(q.semKey);
        }
        groups[q.semKey].push(q);
      });
    main.appendChild(h('h2', { class: 'iv-group' }, READ));
    order.forEach(function (key) {
      main.appendChild(h('h3', { class: 'iv-sem' }, App.semName(key)));
      main.appendChild(h('ul', { class: 'iv-list' }, groups[key].map(item)));
    });
    main.appendChild(
      h(
        'p',
        { class: 'iv-print' },
        h('a', { href: 'print.html?band=' + band, target: '_blank', rel: 'noopener' }, '질문 카드 인쇄'),
        ' · ',
        h('a', { href: 'print.html?band=' + band + '&key=1', target: '_blank', rel: 'noopener' }, '선생님용')
      )
    );
  }

  /* ───────── 초등 첫 화면: 한 학기 이야기를 이어서 ───────── */
  function renderElemHome() {
    clear();
    document.title = App.config.brand + ' — ' + App.config.tagline;
    var next = nextScene(null);
    if (!next) {
      var any = pool()[0];
      if (any) return location.replace('#/q/' + any.id);
      main.appendChild(h('p', { class: 'iv-home-maru' }, h('a', { href: 'maru.html' }, '하니네 마루')));
      return;
    }
    var log = oral.log.all();
    var sem = App.semester(next.semKey);
    var arc = App.interviewArcs[next.semKey];
    var mine = sceneList().filter(function (q) {
      return q.semKey === next.semKey;
    });
    var dots = h(
      'ol',
      { class: 'iv-dots', 'aria-label': '이야기 차례' },
      mine.map(function (q) {
        return h('li', { class: (log[q.id] ? 'is-done' : '') + (q === next ? ' is-next' : '') });
      })
    );
    var started = Object.keys(log).length > 0;
    main.appendChild(
      h(
        'div',
        { class: 'iv-home' },
        h('a', { class: 'iv-home-pic', href: '#/q/' + next.id, 'aria-label': next.title, html: App.scenes.art(next.scene && next.scene.place) }),
        h('h1', { class: 'iv-home-title' }, arc ? arc.title : sem ? sem.name : ''),
        dots,
        h('a', { class: 'btn coral iv-home-go', href: '#/q/' + next.id }, started ? '이어서 하기' : '시작하기'),
        h('p', { class: 'iv-home-maru' }, h('a', { href: 'maru.html' }, '하니네 마루'))
      )
    );
  }

  /* ───────── 면접관 화면 ───────── */
  function renderPair(q) {
    clear();
    var b = App.interviewBand(q);
    if (b !== 'all' && b !== band) setBand(b);
    document.title = '면접관 · ' + q.title + ' — ' + App.config.brand;
    main.appendChild(seat(q, { href: '#/q/' + q.id, text: '혼자 하기' }));

    if (isScene(q) && q.scene) main.appendChild(h('p', { class: 'sc-setup', html: App.fmt(q.scene.setup || '') }));
    if (q.passage) main.appendChild(h('details', { class: 'iv-pair-pass', open: true }, h('summary', null, '제시문'), oral.passageBox(q.passage)));
    main.appendChild(h('p', { class: 'or-q', html: App.fmt(q.q) }));

    var t0 = 0;
    var sec = 0;
    var timer = null;
    var clock = h('b', null, oral.mmss(q.time));
    var sw = h('button', { type: 'button', class: 'iv-pair-clock', onclick: toggle }, h('span', null, '답변 시작'), clock);
    function toggle() {
      if (timer) {
        clearInterval(timer);
        timer = null;
        sec = Math.round((Date.now() - t0) / 1000);
        sw.firstChild.textContent = '다시 재기';
        sw.classList.remove('is-live');
        clock.textContent = oral.mmss(sec);
        return;
      }
      t0 = Date.now();
      sw.firstChild.textContent = '답변 끝';
      sw.classList.add('is-live');
      sw.classList.remove('is-over');
      timer = setInterval(function () {
        var left = q.time - (Date.now() - t0) / 1000;
        clock.textContent = oral.mmss(left);
        sw.classList.toggle('is-over', left < 0);
      }, 250);
    }
    main.appendChild(sw);

    main.appendChild(oral.lookBlock(q));

    if (q.follow.length) {
      main.appendChild(
        h(
          'div',
          { class: 'iv-pair-follow' },
          h('p', { class: 'or-label' }, '꼬리 질문'),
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
    main.appendChild(h('textarea', { class: 'or-answer', rows: 3, placeholder: '끝나고 해 줄 한마디', 'aria-label': '한마디' }));

    main.appendChild(
      h(
        'div',
        { class: 'or-acts' },
        h('span'),
        h(
          'button',
          {
            type: 'button',
            class: 'btn',
            onclick: function () {
              if (timer) toggle();
              if (sec) oral.log.save(q.id, sec);
              location.hash = '#/pair/' + (isScene(q) ? nextScene(q) : pick(q)).id;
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

  /* ───────── 모의 면접 ───────── */
  function mockSet() {
    var up = poolOf(upperBand());
    var mes = up.filter(isMe);
    var reads = up.filter(function (q) {
      return !isMe(q);
    });
    var withPassage = reads.filter(function (q) {
      return q.passage;
    });
    var a = pick(null, mes);
    var b = pick(null, withPassage.length ? withPassage : reads);
    var c = pick(a, mes);
    return [a, b, c].filter(Boolean);
  }

  function renderMock() {
    clear();
    document.title = '모의 면접 — ' + App.config.brand;
    var sess = oral.session(false);
    var cap = null;
    var dead = false;
    current = {
      destroy: function () {
        dead = true;
        if (cap) cap.destroy();
        cap = null;
        sess.destroy();
      },
    };

    var set = mockSet();
    var results = [];

    function screen() {
      if (App.tts) App.tts.stop();
      main.innerHTML = '';
      window.scrollTo(0, 0);
    }

    function intro() {
      screen();
      var mp = oral.modePicker();
      main.appendChild(
        h(
          'div',
          { class: 'iv-mock-intro' },
          h('h1', null, '모의 면접'),
          h(
            'ol',
            null,
            set.map(function (q) {
              return h('li', null, isMe(q) ? ME : READ, h('small', null, oral.mmss(q.time)));
            })
          ),
          h('div', { class: 'or-start' }, h('button', { type: 'button', class: 'btn coral', onclick: function () { sess.wantVideo = oral.wantsVideo(); step(0); } }, '시작'), mp)
        )
      );
    }

    /* 질문을 소리로 읽어 주고 답하기 버튼을 둔다 */
    function ask(host, text, time, label, go, qEl) {
      if (App.tts && App.tts.supported) App.tts.speak(App.plain(text), { el: qEl, rate: 0.95 });
      host.appendChild(
        h('div', { class: 'or-start' }, h('button', { type: 'button', class: 'or-mic', 'aria-label': label, onclick: go }, h('span', { class: 'or-mic-dot' }), h('b', null, oral.mmss(time))))
      );
    }

    function step(i) {
      if (dead) return;
      if (i >= set.length) return summary();
      var q = set[i];
      var res = { q: q };
      results.push(res);
      screen();
      main.appendChild(h('p', { class: 'iv-mock-step' }, i + 1 + ' / ' + set.length, h('span', null, isMe(q) ? ME : q.type)));
      if (q.passage) main.appendChild(oral.passageBox(q.passage));
      var qEl = h('p', { class: 'or-q', html: App.fmt(q.q) });
      main.appendChild(qEl);
      var stage = h('div', { class: 'or-stage' });
      main.appendChild(stage);

      ask(stage, q.q, q.time, '답변 시작', function () {
        stage.innerHTML = '';
        cap = oral.capture(stage, sess, { time: q.time, onDone: gotMain });
      }, qEl);

      function gotMain(r) {
        cap = null;
        if (dead) return;
        res.main = r;
        if (!q.follow.length) return step(i + 1);
        res.fq = q.follow[Math.floor(Math.random() * q.follow.length)];
        stage.innerHTML = '';
        var fEl = h('p', { class: 'or-fq-q', html: App.fmt(res.fq) });
        var sub = h('div', { class: 'or-fq-stage' });
        stage.appendChild(h('div', { class: 'or-fq' }, fEl, sub));
        ask(sub, res.fq, oral.FOLLOW_TIME, '꼬리 질문 답하기', function () {
          sub.innerHTML = '';
          cap = oral.capture(sub, sess, {
            time: oral.FOLLOW_TIME,
            compact: true,
            onDone: function (fr) {
              cap = null;
              if (dead) return;
              res.follow = fr;
              step(i + 1);
            },
          });
        }, fEl);
      }
    }

    function summary() {
      screen();
      sess.close();
      document.title = '모의 면접 돌아보기 — ' + App.config.brand;
      var total = results.reduce(function (n, r) {
        return n + r.main.sec + (r.follow ? r.follow.sec : 0);
      }, 0);
      oral.mocks.add({
        ids: results.map(function (r) {
          return r.q.id;
        }),
        sec: total,
      });
      results.forEach(function (r) {
        oral.log.save(r.q.id, r.main.sec + (r.follow ? r.follow.sec : 0));
        if (r.main.text) oral.notes.set(r.q.id, r.main.text);
      });
      main.appendChild(h('div', { class: 'iv-mock-intro' }, h('h1', null, '모의 면접 돌아보기'), h('p', { class: 'or-used' }, oral.mmss(total))));
      results.forEach(function (r, i) {
        var q = r.q;
        var sec = h('section', { class: 'iv-sum' });
        sec.appendChild(h('p', { class: 'iv-mock-step' }, i + 1 + ' / ' + results.length, h('span', null, isMe(q) ? ME : q.type), h('a', { href: '#/q/' + q.id }, '이 질문 다시')));
        sec.appendChild(h('p', { class: 'or-q', html: App.fmt(q.q) }));
        sec.appendChild(oral.turnBlock(r.main));
        if (r.fq) sec.appendChild(h('div', { class: 'or-fq' }, oral.turnBlock(r.follow || { sec: 0, text: '' }, r.fq)));
        sec.appendChild(oral.lookBlock(q));
        var sample = oral.sampleBlock(q);
        if (sample) sec.appendChild(sample);
        main.appendChild(sec);
      });
      main.appendChild(h('div', { class: 'or-acts' }, h('a', { class: 'btn small ghost', href: '#/list' }, '질문'), h('button', { type: 'button', class: 'btn', onclick: renderMock }, '한 번 더')));
    }

    intro();
  }

  /* ───────── 내 노트 ───────── */
  function download(name, text) {
    var blob = new Blob([text], { type: 'application/json' });
    var a = h('a', { href: URL.createObjectURL(blob), download: name });
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 500);
  }

  var PREFIX = ((App.config && App.config.storageKey) || 'hani.v1');
  var IV = PREFIX + '.interview';

  function backupTools() {
    var status = h('p', { class: 'iv-status', role: 'status' });
    function say(msg) {
      status.textContent = msg;
    }
    function raw(key, fallback) {
      try {
        var v = JSON.parse(localStorage.getItem(key));
        return v == null ? fallback : v;
      } catch (e) {
        return fallback;
      }
    }
    function out() {
      download(
        '국어하니-기록-' + new Date().toISOString().slice(0, 10) + '.json',
        JSON.stringify({ app: 'hani', version: 1, savedAt: new Date().toISOString(), data: App.store.get(), interview: raw(IV, {}), interviewAnswers: raw(IV + '.answers', {}), interviewMocks: raw(IV + '.mocks', []), pref: raw(PREFIX + '.pref', {}) }, null, 1)
      );
      say('기록 파일을 내려받았어요.');
    }
    var fileIn = h('input', {
      type: 'file',
      accept: 'application/json,.json',
      hidden: true,
      onchange: function (e) {
        var f = e.target.files && e.target.files[0];
        if (!f) return;
        var r = new FileReader();
        r.onload = function () {
          try {
            var obj = JSON.parse(r.result);
            if (!obj || (obj.app !== 'hani' && obj.app !== 'gugeo-hani') || !obj.data || typeof obj.data !== 'object') throw new Error('형식');
            var d = obj.data;
            if (Array.isArray(d) || (d.units != null && (typeof d.units !== 'object' || Array.isArray(d.units))) || (d.marks != null && !Array.isArray(d.marks)) || (d.kv != null && (typeof d.kv !== 'object' || Array.isArray(d.kv))) || (d.maru != null && (typeof d.maru !== 'object' || Array.isArray(d.maru)))) throw new Error('형식');
            if (!confirm('지금 이 기기의 기록을 불러온 파일의 기록으로 바꿀까요?')) {
              e.target.value = '';
              return;
            }
            localStorage.setItem(PREFIX, JSON.stringify(obj.data));
            if (obj.interview && typeof obj.interview === 'object') localStorage.setItem(IV, JSON.stringify(obj.interview));
            if (obj.interviewAnswers && typeof obj.interviewAnswers === 'object') localStorage.setItem(IV + '.answers', JSON.stringify(obj.interviewAnswers));
            if (Array.isArray(obj.interviewMocks)) localStorage.setItem(IV + '.mocks', JSON.stringify(obj.interviewMocks));
            if (obj.pref && typeof obj.pref === 'object' && !Array.isArray(obj.pref)) localStorage.setItem(PREFIX + '.pref', JSON.stringify(obj.pref));
            say('불러왔어요.');
            setTimeout(function () {
              location.reload();
            }, 600);
          } catch (err) {
            say('국어하니 기록 파일이 아니에요.');
          }
          e.target.value = '';
        };
        r.readAsText(f);
      },
    });
    function wipe() {
      if (!confirm('이 기기에 저장된 기록(질문 기록, 내 답, 모의 면접, 공책 진도, 서재, 방탈출, 실전 풀이, 마루)을 모두 지울까요? 되돌릴 수 없어요.')) return;
      App.store.reset();
      try {
        localStorage.removeItem(IV);
        localStorage.removeItem(IV + '.answers');
        localStorage.removeItem(IV + '.mocks');
        /* 옛 저장 이름이 남아 있으면 다음에 열 때 되살아나므로 함께 지운다 */
        Object.keys(localStorage).forEach(function (k) {
          if (k.indexOf('gugeo-ragdoll.v1') === 0) localStorage.removeItem(k);
        });
      } catch (e) {}
      renderNotes();
    }
    return h(
      'div',
      { class: 'iv-backup' },
      h('button', { type: 'button', class: 'btn small ghost', onclick: out }, '기록 내려받기'),
      h('button', { type: 'button', class: 'btn small ghost', onclick: function () { fileIn.click(); } }, '기록 불러오기'),
      h('button', { type: 'button', class: 'btn small ghost', onclick: wipe }, '기록 지우기'),
      fileIn,
      status
    );
  }

  function renderNotes() {
    clear();
    document.title = '내 노트 — ' + App.config.brand;
    var notes = oral.notes.all();
    var list = App.interviews.filter(function (q) {
      if (!isMe(q)) return false;
      var b = App.interviewBand(q);
      return b === band || (b === 'all' && !isElem()) || notes[q.id];
    });
    var filled = list.filter(function (q) {
      return notes[q.id];
    }).length;
    main.appendChild(
      h(
        'div',
        { class: 'iv-mock-intro iv-notes-head' },
        h('h1', null, '내 노트'),
        h('p', { class: 'iv-notes-tools' }, h('b', null, filled + ' / ' + list.length), ' ', h('button', { type: 'button', class: 'or-text-link', onclick: function () { window.print(); } }, '인쇄'))
      )
    );
    list.forEach(function (q) {
      var n = notes[q.id];
      var saved = h('small', { class: 'iv-note-saved' }, n ? oral.dayText(n.at) : '');
      var ta = h('textarea', { class: 'or-answer iv-note-text', rows: n ? Math.min(12, Math.max(4, Math.ceil(n.text.length / 38))) : 3, placeholder: '', 'aria-label': q.title + ' 내 답' }, n ? n.text : '');
      var t = null;
      ta.addEventListener('input', function () {
        clearTimeout(t);
        saved.textContent = '…';
        t = setTimeout(function () {
          oral.notes.set(q.id, ta.value);
          saved.textContent = ta.value.trim() ? '저장됨' : '';
        }, 500);
      });
      main.appendChild(
        h(
          'section',
          { class: 'iv-note' + (n ? '' : ' is-empty') },
          h('p', { class: 'iv-mock-step' }, h('span', null, q.title), saved, h('a', { href: '#/q/' + q.id }, '말로 답하기')),
          h('p', { class: 'or-fq-q', html: App.fmt(q.q) }),
          ta
        )
      );
    });
    main.appendChild(backupTools());
  }

  /* ───────── 문학 서고의 작품으로 말하기 ───────── */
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

  /* 갈래에 맞는 질문 틀. 시와 이야기는 묻는 말이 다르다. 예시 답은 두지 않는다. */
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
    if (!w) {
      location.hash = '#/list';
      return;
    }
    clear();
    var frames = workFrames(w);
    if (k == null) k = Math.floor(Math.random() * frames.length);
    k = k % frames.length;
    document.title = w.t + ' — ' + App.config.brand;
    var item = { id: 'work-' + id, type: '작품', title: w.t, q: frames[k].q, time: 90, points: [], look: '', follow: frames[k].follow, prep: 0 };
    main.appendChild(
      h(
        'div',
        { class: 'iv-seat iv-work' },
        h('span', { class: 'iv-hani', html: App.cat.head({ mood: 'smile' }) }),
        h('p', { class: 'iv-where' }, h('span', null, '「' + w.t + '」'), h('span', { class: 'iv-work-by' }, w.a)),
        h('a', { class: 'iv-where-right', href: 'archive.html#w=' + id }, '작품 카드')
      )
    );
    var box = h('div');
    main.appendChild(box);
    current = oral.mount(box, item, {
      onNext: function () {
        renderWork(id, k + 1);
      },
    });
  }

  var routeSeq = 0;

  function route() {
    var seq = ++routeSeq;
    var p = location.hash.replace(/^#\/?/, '').split('/');
    if (p[0] === 'work' && p[1]) {
      var wid = decodeURIComponent(p[1]);
      return loadWorks(function () {
        if (seq === routeSeq) renderWork(wid);
      });
    }
    var al = App.interviewAlias || {};
    var one = (p[0] === 'q' || p[0] === 'pair') && (App.interviewById(p[1]) || (al[p[1]] && App.interviewById(al[p[1]])));
    if (one && !App.interviewById(p[1])) return location.replace('#/' + p[0] + '/' + one.id);
    if (one)
      return withUnit(one, function () {
        if (seq !== routeSeq) return;
        if (p[0] === 'q') renderOne(one);
        else renderPair(one);
      });
    route2(p);
  }

  function route2(p) {
    if (p[0] === 'list') return renderList();
    if (p[0] === 'mock') return renderMock();
    if (p[0] === 'notes') return renderNotes();
    if (isElem()) return renderElemHome();
    var first = pick(null);
    if (first) location.replace('#/q/' + first.id);
  }

  document.addEventListener('DOMContentLoaded', function () {
    main = document.getElementById('iv-main');
    App.applyBrand();
    App.mountYarns();
    drawBand();
    App.loadInterviews(function () {
      route();
      window.addEventListener('hashchange', route);
    });
  });
})();
