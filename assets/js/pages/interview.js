/* 첫 화면
   #/q/<id>     문제 하나 (혼자 말로 답하고 돌아보기)
   #/list       목록
   #/mock       모의 면접: 세 문항을 이어서, 꼬리 질문까지. 다시 하기 없이 끝까지 간 뒤 한꺼번에 돌아본다.
   #/notes      내 답변 노트: 나를 묻는 질문에 한 내 답을 모아 보고 고쳐 쓴다. 인쇄할 수 있다.
   #/pair/<id>  면접관 화면: 묻는 사람이 들고 보는 화면. 질문 · 보는 것 · 꼬리 질문 · 들으면서 표시.
   처음 들어오면 덜 푼 문제부터 바로 띄운다. */
(function () {
  var App = window.App;
  var h = App.h;
  var main;
  var current = null;

  var BANDS = [
    { key: 'high', name: '고등' },
    { key: '7-9', name: '중등' },
  ];
  var band = 'high';
  try {
    band = localStorage.getItem('iv-band') || 'high';
  } catch (e) {}

  function setBand(b) {
    band = b;
    try {
      localStorage.setItem('iv-band', b);
    } catch (e) {}
    drawBand();
  }

  function page() {
    return location.hash.replace(/^#\/?/, '').split('/')[0];
  }

  function drawBand() {
    var el = document.getElementById('iv-band');
    el.innerHTML = '';
    BANDS.forEach(function (b) {
      el.appendChild(
        h(
          'button',
          {
            type: 'button',
            role: 'tab',
            class: b.key === band ? 'is-on' : '',
            'aria-selected': b.key === band ? 'true' : 'false',
            onclick: function () {
              if (b.key === band) return;
              setBand(b.key);
              var p = page();
              if (p === 'list') renderList();
              else if (p === 'mock') renderMock();
              else if (p === 'pair') location.hash = '#/pair/' + pick(null).id;
              else location.hash = '#/q/' + pick(null).id;
            },
          },
          b.name
        )
      );
    });
  }

  function isSelf(q) {
    return q.kind === 'self';
  }

  /* 지금 학교급의 교과 질문 + 나를 묻는 질문 */
  function pool() {
    return App.interviews.filter(function (q) {
      var b = App.interviewBand(q);
      return b === band || b === 'all';
    });
  }

  /* 덜 푼 문제 가운데 하나 */
  function pick(except, from) {
    var log = App.oral.log.all();
    var list = (from || pool()).filter(function (q) {
      return q !== except;
    });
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
    var p = page();
    document.querySelectorAll('.iv-top-link').forEach(function (a) {
      a.classList.toggle('is-on', a.getAttribute('href') === '#/' + p);
    });
  }

  function where(q) {
    if (isSelf(q)) return { text: '나를 묻는 질문', href: '#/list' };
    var u = q.unit && App.unitById(q.unit);
    return u ? { text: App.semName(u, true) + ' · ' + u.title, href: 'handbook.html#/u/' + u.id } : null;
  }

  function whereLine(q, other) {
    var w = where(q);
    return h('p', { class: 'iv-where' }, h('span', null, q.type), w ? h('a', { href: w.href }, w.text) : null, other ? h('a', { class: 'iv-where-right', href: other.href }, other.text) : null);
  }

  /* ───────── 문제 하나 ───────── */
  function renderOne(q) {
    clear();
    var b = App.interviewBand(q);
    if (b !== 'all' && b !== band) setBand(b);
    document.title = q.title + ' — ' + App.config.brand;
    main.appendChild(whereLine(q, { href: '#/pair/' + q.id, text: '둘이서 하기' }));
    var box = h('div');
    main.appendChild(box);
    current = App.oral.mount(box, q, {
      onNext: function () {
        location.hash = '#/q/' + pick(q).id;
      },
    });
  }

  /* ───────── 목록 ───────── */
  function renderList() {
    clear();
    document.title = '목록 — ' + App.config.brand;
    var log = App.oral.log.all();

    main.appendChild(
      h(
        'a',
        { class: 'iv-mock-card', href: '#/mock' },
        h('b', null, '모의 면접'),
        h('span', null, '세 문항을 이어서. 꼬리 질문이 따라오고, 다시 하기는 없어요. 8분쯤 걸립니다.'),
        h('i', { 'aria-hidden': 'true' }, '→')
      )
    );

    var all = pool();
    function doneOf(list) {
      return list.filter(function (q) {
        return log[q.id];
      }).length;
    }
    var selfs = all.filter(isSelf);
    var subj = all.filter(function (q) {
      return !isSelf(q);
    });
    var noteCount = Object.keys(App.oral.notes.all()).filter(function (id) {
      var q = App.interviewById(id);
      return q && isSelf(q);
    }).length;
    main.appendChild(
      h(
        'div',
        { class: 'iv-stat' },
        h('span', null, '나를 묻는 질문 ', h('b', null, doneOf(selfs) + ' / ' + selfs.length)),
        h('span', null, '교과 질문 ', h('b', null, doneOf(subj) + ' / ' + subj.length)),
        h('span', null, '모의 면접 ', h('b', null, App.oral.mocks.all().length + '번')),
        h('a', { href: '#/notes' }, '내 답변 노트' + (noteCount ? ' ' + noteCount : '') + ' →')
      )
    );

    var groups = {};
    var order = [];
    all.forEach(function (q) {
      if (!groups[q.semKey]) {
        groups[q.semKey] = [];
        order.push(q.semKey);
      }
      groups[q.semKey].push(q);
    });
    order.forEach(function (key) {
      main.appendChild(h('h2', { class: 'iv-group' }, key === 'self' ? '나를 묻는 질문' : App.semName(key)));
      if (key === 'self') main.appendChild(h('p', { class: 'iv-group-note' }, '정해진 답이 없는 질문입니다. 아는 것이 아니라 사람을 봅니다.'));
      var ul = h('ul', { class: 'iv-list' });
      groups[key].forEach(function (q) {
        var rec = log[q.id];
        ul.appendChild(
          h(
            'li',
            null,
            h(
              'a',
              { href: '#/q/' + q.id, class: rec ? 'is-done' : '' },
              h('span', { class: 'iv-list-title' }, q.title),
              h('span', { class: 'iv-list-meta' }, rec ? (rec.total ? rec.got + '/' + rec.total : '해 봄') : q.type)
            )
          )
        );
      });
      main.appendChild(ul);
    });
    main.appendChild(h('p', { class: 'iv-print' }, h('a', { href: 'print.html?sheet=interview-' + band, target: '_blank', rel: 'noopener' }, '질문 카드 인쇄'), ' · ', h('a', { href: 'print.html?sheet=interview-' + band + '&key=1', target: '_blank', rel: 'noopener' }, '선생님용')));
  }

  /* ───────── 면접관 화면 ─────────
     AI가 받아 적지 못하는 것(눈, 태도, 흔들림)은 마주 앉은 사람만 본다. 묻는 사람이 쉽게 물을 수 있게 돕는 화면. */
  var HUMAN = ['눈을 보고 말했다', '첫마디에 답이 있었다', '자기 이야기가 나왔다', '끝을 맺었다', '꼬리 질문에 무너지지 않았다'];

  function renderPair(q) {
    clear();
    var b = App.interviewBand(q);
    if (b !== 'all' && b !== band) setBand(b);
    document.title = '면접관 화면 · ' + q.title + ' — ' + App.config.brand;
    main.appendChild(whereLine(q, { href: '#/q/' + q.id, text: '혼자 하기' }));
    main.appendChild(h('p', { class: 'iv-pair-banner' }, h('b', null, '면접관 화면'), ' 묻는 사람이 이 화면을 봅니다. 질문을 소리 내어 읽어 주고, 들으면서 표시하세요.'));

    if (q.passage) main.appendChild(h('details', { class: 'iv-pair-pass' }, h('summary', null, '제시문 — 답하는 사람에게 먼저 보여 주세요 (준비 ' + App.oral.mmss(q.prep) + ')'), App.oral.passageBox(q.passage)));
    main.appendChild(h('p', { class: 'or-q', html: App.fmt(q.q) }));

    /* 시계 */
    var t0 = 0;
    var sec = 0;
    var timer = null;
    var clock = h('b', null, App.oral.mmss(q.time));
    var sw = h('button', { type: 'button', class: 'iv-pair-clock', onclick: toggle }, h('span', null, '답변 시작'), clock);
    function toggle() {
      if (timer) {
        clearInterval(timer);
        timer = null;
        sec = Math.round((Date.now() - t0) / 1000);
        sw.firstChild.textContent = '다시 재기';
        sw.classList.remove('is-live');
        clock.textContent = App.oral.mmss(sec) + ' / ' + App.oral.mmss(q.time);
        return;
      }
      t0 = Date.now();
      sw.firstChild.textContent = '답변 끝';
      sw.classList.add('is-live');
      sw.classList.remove('is-over');
      timer = setInterval(function () {
        var left = q.time - (Date.now() - t0) / 1000;
        clock.textContent = App.oral.mmss(left);
        sw.classList.toggle('is-over', left < 0);
      }, 250);
    }
    main.appendChild(sw);

    if (q.look) main.appendChild(h('p', { class: 'or-look' }, h('b', null, '볼 것 '), q.look));

    var boxes = [];
    function checks(label, items, track) {
      var ul = h(
        'ul',
        { class: 'or-points' },
        items.map(function (t) {
          var cb = h('input', { type: 'checkbox' });
          if (track) boxes.push(cb);
          return h('li', null, h('label', null, cb, h('span', { html: App.fmt(t) })));
        })
      );
      main.appendChild(h('div', { class: 'or-check' }, h('p', { class: 'or-label' }, label), ul));
    }
    if (q.points.length)
      checks(
        isSelf(q) ? '들으면서 표시' : '답에 들어갔나요',
        q.points.map(function (p) {
          return p.text;
        }),
        true
      );

    if (q.follow.length) {
      main.appendChild(
        h(
          'div',
          { class: 'iv-pair-follow' },
          h('p', { class: 'or-label' }, '꼬리 질문 — 답을 듣고 골라서 물으세요'),
          h(
            'ol',
            null,
            q.follow.map(function (f) {
              return h('li', { html: App.fmt(f) });
            })
          ),
          h('p', { class: 'iv-pair-tip' }, '가장 좋은 꼬리 질문은 여기 없습니다. 방금 들은 말에서 궁금한 것을 물으세요. “왜요?”, “예를 들면요?”')
        )
      );
    }

    checks('마주 앉은 사람만 볼 수 있는 것', HUMAN, false);
    main.appendChild(h('textarea', { class: 'or-answer', rows: 3, placeholder: '끝나고 해 줄 한마디 (좋았던 것 하나, 고칠 것 하나)', 'aria-label': '한마디' }));

    var saved = false;
    function save() {
      if (timer) toggle();
      if (!q.points.length && !sec) return;
      var got = boxes.filter(function (c) {
        return c.checked;
      }).length;
      App.oral.log.save(q.id, { got: got, total: boxes.length, sec: sec }, saved);
      saved = true;
    }
    main.appendChild(
      h(
        'div',
        { class: 'or-acts' },
        h('span'),
        h('button', { type: 'button', class: 'btn', onclick: function () {
          save();
          location.hash = '#/pair/' + pick(q).id;
        } }, '다음 질문 →')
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
    var selfs = pool().filter(isSelf);
    var subj = pool().filter(function (q) {
      return !isSelf(q);
    });
    var withPassage = subj.filter(function (q) {
      return q.passage;
    });
    function of(types) {
      var l = selfs.filter(function (q) {
        return types.indexOf(q.type) >= 0;
      });
      return l.length ? l : selfs;
    }
    var a = pick(null, of(['동기', '읽기', '관심', '스피치']));
    var b = pick(null, withPassage.length ? withPassage : subj);
    var c = pick(a, of(['기여', '동료', '경험', 'AI']));
    return [a, b, c].filter(Boolean);
  }

  function renderMock() {
    clear();
    document.title = '모의 면접 — ' + App.config.brand;
    var urls = [];
    var cap = null;
    var waitTimer = null;
    var dead = false;
    current = {
      destroy: function () {
        dead = true;
        if (cap) cap.destroy();
        if (waitTimer) clearInterval(waitTimer);
        urls.forEach(function (u) {
          URL.revokeObjectURL(u);
        });
      },
    };

    var set = mockSet();
    var results = [];
    var voice = true;

    function screen() {
      if (App.tts) App.tts.stop();
      if (waitTimer) clearInterval(waitTimer);
      waitTimer = null;
      main.innerHTML = '';
      window.scrollTo(0, 0);
    }

    function intro() {
      screen();
      main.appendChild(
        h(
          'div',
          { class: 'iv-mock-intro' },
          h('h1', null, '모의 면접'),
          h(
            'ol',
            null,
            set.map(function (q) {
              return h('li', null, isSelf(q) ? '나를 묻는 질문' : '제시문을 읽고 답하는 질문', h('small', null, (q.passage ? '준비 ' + App.oral.mmss(q.prep) + ' · ' : '') + '답변 ' + App.oral.mmss(q.time)));
            })
          ),
          h('ul', { class: 'iv-mock-rules' }, h('li', null, '질문은 한 번 읽어 줍니다. 다 읽으면 바로 답변 시간이 흐릅니다.'), h('li', null, '답이 끝나면 꼬리 질문이 하나 따라옵니다.'), h('li', null, '다시 하기는 없습니다. 돌아보기는 다 끝난 뒤에 한꺼번에 합니다.')),
          h(
            'div',
            { class: 'or-start' },
            h('button', { type: 'button', class: 'btn coral', onclick: function () { voice = true; step(0); } }, '시작'),
            h('button', { type: 'button', class: 'or-text-link', onclick: function () { voice = false; step(0); } }, '글로 하기')
          )
        )
      );
    }

    /* 질문을 읽어 주고, 다 읽으면 go() */
    function readThen(text, el, go) {
      var gone = false;
      function once() {
        if (gone || dead) return;
        gone = true;
        go();
      }
      if (voice && App.tts && App.tts.supported) App.tts.speak(text, { el: el, rate: 0.95, onend: once });
      else setTimeout(once, 900);
      return once;
    }

    function step(i) {
      if (i >= set.length) return summary();
      var q = set[i];
      var res = { q: q };
      results.push(res);
      screen();
      main.appendChild(h('p', { class: 'iv-mock-step' }, i + 1 + ' / ' + set.length, h('span', null, q.type)));
      var stage = h('div', { class: 'or-stage' });

      function ask() {
        var qEl = h('p', { class: 'or-q', html: App.fmt(q.q) });
        main.appendChild(qEl);
        main.appendChild(stage);
        var skip = h('button', { type: 'button', class: 'or-text-link' }, '바로 답하기');
        stage.appendChild(h('div', { class: 'or-start' }, h('span', { class: 'or-hint' }, '질문을 듣는 중…'), skip));
        skip.onclick = readThen(q.q, qEl, function () {
          cap = App.oral.capture(stage, { time: q.time, voice: voice, onDone: gotMain });
        });
      }

      function gotMain(r) {
        cap = null;
        if (dead) return;
        if (r.audioUrl) urls.push(r.audioUrl);
        res.main = r;
        if (!q.follow.length) return step(i + 1);
        res.fq = q.follow[Math.floor(Math.random() * q.follow.length)];
        stage.innerHTML = '';
        var fEl = h('p', { class: 'or-fq-q', html: App.fmt(res.fq) });
        var sub = h('div', { class: 'or-fq-stage' });
        stage.appendChild(h('div', { class: 'or-fq' }, h('p', { class: 'or-label' }, '꼬리 질문'), fEl, sub));
        var skip = h('button', { type: 'button', class: 'or-text-link' }, '바로 답하기');
        sub.appendChild(skip);
        skip.onclick = readThen(res.fq, fEl, function () {
          cap = App.oral.capture(sub, {
            time: 40,
            voice: voice,
            compact: true,
            onDone: function (fr) {
              cap = null;
              if (dead) return;
              if (fr.audioUrl) urls.push(fr.audioUrl);
              res.follow = fr;
              step(i + 1);
            },
          });
        });
      }

      if (q.passage) {
        /* 제시문 면접: 준비 시간 동안 읽고, 끝나면 질문을 듣는다 */
        main.appendChild(App.oral.passageBox(q.passage));
        var left = q.prep;
        var clock = h('b', null, App.oral.mmss(left));
        var bar = h('div', { class: 'iv-mock-prep' }, h('span', null, '준비 시간 ', clock), h('button', { type: 'button', class: 'btn small', onclick: go }, '준비 끝'));
        main.appendChild(h('p', { class: 'or-q is-dim', html: App.fmt(q.q) }));
        main.appendChild(bar);
        var t0 = Date.now();
        waitTimer = setInterval(function () {
          left = q.prep - (Date.now() - t0) / 1000;
          clock.textContent = App.oral.mmss(Math.max(0, left));
          if (left <= 0) go();
        }, 250);
        function go() {
          if (waitTimer) clearInterval(waitTimer);
          waitTimer = null;
          bar.remove();
          var dim = main.querySelector('.or-q.is-dim');
          if (dim) dim.remove();
          ask();
          stage.scrollIntoView({ block: 'center' });
        }
      } else {
        ask();
      }
    }

    function answerBlock(r) {
      var box = h('div', { class: 'iv-sum-ans' });
      if (r.text) box.appendChild(h('p', { class: 'or-mine' }, r.text));
      else box.appendChild(h('p', { class: 'or-mine is-empty' }, r.voice ? '받아 적힌 말이 없어요. 녹음으로 들어 보세요.' : '쓴 답이 없어요.'));
      if (r.audioUrl) box.appendChild(h('audio', { controls: true, src: r.audioUrl, class: 'or-audio' }));
      return box;
    }

    function summary() {
      screen();
      document.title = '모의 면접 돌아보기 — ' + App.config.brand;
      var total = results.reduce(function (n, r) {
        return n + r.main.sec + (r.follow ? r.follow.sec : 0);
      }, 0);
      App.oral.mocks.add({
        ids: results.map(function (r) {
          return r.q.id;
        }),
        sec: total,
      });
      results.forEach(function (r) {
        if (r.main.text) App.oral.notes.set(r.q.id, r.main.text);
      });
      main.appendChild(h('div', { class: 'iv-mock-intro' }, h('h1', null, '끝났습니다'), h('p', null, '말한 시간 ' + App.oral.mmss(total) + '. 점수는 없습니다. 녹음을 듣고, 내가 면접관이라면 이 사람을 어떻게 봤을지 생각해 보세요.')));
      results.forEach(function (r, i) {
        var q = r.q;
        var sec = h('section', { class: 'iv-sum' });
        sec.appendChild(h('p', { class: 'iv-mock-step' }, i + 1 + ' / ' + results.length, h('span', null, q.type), h('a', { href: '#/q/' + q.id }, '이 질문 다시 연습')));
        sec.appendChild(h('p', { class: 'or-q', html: App.fmt(q.q) }));
        sec.appendChild(answerBlock(r.main));
        sec.appendChild(App.oral.mirror(r.main));
        if (r.fq) {
          var f = h('div', { class: 'or-fq' }, h('p', { class: 'or-label' }, '꼬리 질문'), h('p', { class: 'or-fq-q', html: App.fmt(r.fq) }));
          if (r.follow) f.appendChild(answerBlock(r.follow));
          sec.appendChild(f);
        }
        if (q.look) sec.appendChild(h('p', { class: 'or-look' }, h('b', null, '면접관이 보는 것 '), q.look));
        if (q.points.length) sec.appendChild(App.oral.checklist(q, r.main));
        if (q.sample) {
          var sample = h('div', { class: 'or-sample', hidden: true, html: App.fmt(q.sample) });
          sec.appendChild(h('div', { class: 'or-more' }, h('button', { type: 'button', class: 'btn small ghost', onclick: function () { sample.hidden = !sample.hidden; } }, isSelf(q) ? '예시 답변 (남의 답)' : '예시 답변'), sample));
        }
        main.appendChild(sec);
      });
      main.appendChild(
        h(
          'div',
          { class: 'or-acts' },
          h('a', { class: 'btn small ghost', href: '#/list' }, '목록'),
          h('button', { type: 'button', class: 'btn', onclick: renderMock }, '한 번 더')
        )
      );
    }

    intro();
  }

  /* ───────── 내 답변 노트 ─────────
     나를 묻는 질문에는 정답이 없으니, 쌓이는 것은 내 답이다. 말로 한 답이 여기에 모이고, 글로 고쳐 쓸 수 있다. */
  function renderNotes() {
    clear();
    document.title = '내 답변 노트 — ' + App.config.brand;
    var notes = App.oral.notes.all();
    var selfs = App.interviews.filter(isSelf);
    var filled = selfs.filter(function (q) {
      return notes[q.id];
    }).length;
    main.appendChild(
      h(
        'div',
        { class: 'iv-mock-intro iv-notes-head' },
        h('h1', null, '내 답변 노트'),
        h('p', null, '나를 묻는 질문에 한 내 답이 여기에 모입니다. 말한 대로 받아 적힌 글을 다듬어 두면, 면접 전날 읽어 볼 내 이야기가 됩니다. 외우는 글이 아니라 뼈대만 남기세요.'),
        h('p', { class: 'iv-notes-tools' }, h('b', null, filled + ' / ' + selfs.length), ' 채움 · ', h('button', { type: 'button', class: 'or-text-link', onclick: function () { window.print(); } }, '인쇄하기'))
      )
    );
    selfs.forEach(function (q) {
      var n = notes[q.id];
      var saved = h('small', { class: 'iv-note-saved' }, n ? App.oral.dayText(n.at) : '');
      var ta = h('textarea', { class: 'or-answer iv-note-text', rows: n ? Math.min(12, Math.max(4, Math.ceil(n.text.length / 38))) : 3, placeholder: '아직 답이 없어요. 여기에 바로 쓰거나, 말로 답하면 채워집니다.', 'aria-label': q.title + ' 내 답' }, n ? n.text : '');
      var t = null;
      ta.addEventListener('input', function () {
        clearTimeout(t);
        saved.textContent = '…';
        t = setTimeout(function () {
          App.oral.notes.set(q.id, ta.value);
          saved.textContent = ta.value.trim() ? '저장됨' : '';
        }, 500);
      });
      main.appendChild(
        h(
          'section',
          { class: 'iv-note' + (n ? '' : ' is-empty') },
          h('p', { class: 'iv-mock-step' }, h('span', null, q.type), saved, h('a', { href: '#/q/' + q.id }, '말로 답하기')),
          h('p', { class: 'or-fq-q', html: App.fmt(q.q) }),
          ta
        )
      );
    });
    main.appendChild(h('p', { class: 'iv-print' }, '이 노트는 이 기기에만 저장돼요. 다른 기기로 옮기려면 ', h('a', { href: 'my.html' }, '내 공부방'), '의 기록 옮기기를 쓰세요.'));
  }

  function route() {
    var p = location.hash.replace(/^#\/?/, '').split('/');
    if (p[0] === 'q' && App.interviewById(p[1])) return renderOne(App.interviewById(p[1]));
    if (p[0] === 'pair' && App.interviewById(p[1])) return renderPair(App.interviewById(p[1]));
    if (p[0] === 'list') return renderList();
    if (p[0] === 'mock') return renderMock();
    if (p[0] === 'notes') return renderNotes();
    location.replace('#/q/' + pick(null).id);
  }

  document.addEventListener('DOMContentLoaded', function () {
    main = document.getElementById('iv-main');
    App.applyBrand();
    App.mountYarns();
    drawBand();
    App.loadUnits(function () {
      App.loadInterviews(function () {
        route();
        window.addEventListener('hashchange', route);
      });
    });
  });
})();
