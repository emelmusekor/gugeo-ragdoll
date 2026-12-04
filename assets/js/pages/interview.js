/* 면접 앱 (index.html, 해시 라우팅)
   #/             질문 하나
   #/q/<id>       그 질문
   #/list         질문 목록
   #/mock         모의 면접: 세 문항을 이어서. 다시 하기 없이 끝까지 간 뒤 한꺼번에 돌아본다.
   #/notes        내 노트: 나를 묻는 질문에 한 내 답을 모아 보고 고쳐 쓴다. 인쇄하고, 기록을 옮긴다.
   #/pair/<id>    면접관 화면: 묻는 사람이 들고 보는 화면
   처음 들어오면 덜 한 질문부터 바로 띄운다. */
(function () {
  var App = window.App;
  var h = App.h;
  var oral = App.oral;
  var main;
  var current = null;

  var BANDS = [
    { key: 'high', name: '고등' },
    { key: '7-9', name: '중등' },
  ];
  var ME = '나를 묻는 질문';
  var READ = '읽고 답하는 질문';
  var band = oral.pref.get('band') === '7-9' ? '7-9' : 'high';

  function setBand(b) {
    band = b;
    oral.pref.set('band', b);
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
              else if (p === 'notes') renderNotes();
              else if (p === 'pair') location.hash = '#/pair/' + pick(null).id;
              else location.hash = '#/q/' + pick(null).id;
            },
          },
          b.name
        )
      );
    });
  }

  function isMe(q) {
    return q.type === '나';
  }

  /* 지금 학교급의 질문(고등 · 중등 모두에 해당하는 나를 묻는 질문 포함) */
  function pool() {
    return App.interviews.filter(function (q) {
      var b = App.interviewBand(q);
      return b === band || b === 'all';
    });
  }

  /* 덜 한 질문 가운데 하나 */
  function pick(except, from) {
    var log = oral.log.all();
    var list = (from || pool()).filter(function (q) {
      return q !== except;
    });
    if (!list.length) return except || pool()[0];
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
    return h(
      'div',
      { class: 'iv-seat' },
      h('span', { class: 'iv-hani', html: App.cat.head({ mood: 'smile' }) }),
      h('p', { class: 'iv-where' }, h('span', null, isMe(q) ? ME : q.type), w ? h('a', { href: w.href }, w.text) : null),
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
        location.hash = '#/q/' + pick(q).id;
      },
    });
  }

  /* ───────── 목록 ───────── */
  function unitOrder(q) {
    var m = /^(\d+)-(\d)-(\d+)/.exec(q.id);
    return m ? Number(m[1]) * 10000 + Number(m[2]) * 1000 + Number(m[3]) : 0;
  }

  function renderList() {
    clear();
    document.title = '질문 — ' + App.config.brand;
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

  /* ───────── 면접관 화면 ───────── */
  function renderPair(q) {
    clear();
    var b = App.interviewBand(q);
    if (b !== 'all' && b !== band) setBand(b);
    document.title = '면접관 · ' + q.title + ' — ' + App.config.brand;
    main.appendChild(seat(q, { href: '#/q/' + q.id, text: '혼자 하기' }));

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
              location.hash = '#/pair/' + pick(q).id;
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
    var mes = pool().filter(isMe);
    var reads = pool().filter(function (q) {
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
        JSON.stringify({ app: 'hani', version: 1, savedAt: new Date().toISOString(), data: App.store.get(), interview: raw(IV, {}), interviewAnswers: raw(IV + '.answers', {}), interviewMocks: raw(IV + '.mocks', []) }, null, 1)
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
            if (Array.isArray(d) || (d.units != null && (typeof d.units !== 'object' || Array.isArray(d.units))) || (d.marks != null && !Array.isArray(d.marks))) throw new Error('형식');
            if (!confirm('지금 이 기기의 기록을 불러온 파일의 기록으로 바꿀까요?')) {
              e.target.value = '';
              return;
            }
            localStorage.setItem(PREFIX, JSON.stringify(obj.data));
            if (obj.interview && typeof obj.interview === 'object') localStorage.setItem(IV, JSON.stringify(obj.interview));
            if (obj.interviewAnswers && typeof obj.interviewAnswers === 'object') localStorage.setItem(IV + '.answers', JSON.stringify(obj.interviewAnswers));
            if (Array.isArray(obj.interviewMocks)) localStorage.setItem(IV + '.mocks', JSON.stringify(obj.interviewMocks));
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
      if (!confirm('이 기기에 저장된 기록(질문 기록, 내 답, 모의 면접, 공책 진도)을 모두 지울까요? 되돌릴 수 없어요.')) return;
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
      return b === band || b === 'all' || notes[q.id];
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

  function route() {
    var p = location.hash.replace(/^#\/?/, '').split('/');
    var al = App.interviewAlias || {};
    if (al[p[1]] && App.interviewById(al[p[1]]) && (p[0] === 'q' || p[0] === 'pair') && !App.interviewById(p[1])) return location.replace('#/' + p[0] + '/' + al[p[1]]);
    if (p[0] === 'q' && App.interviewById(p[1])) return renderOne(App.interviewById(p[1]));
    if (p[0] === 'pair' && App.interviewById(p[1])) return renderPair(App.interviewById(p[1]));
    if (p[0] === 'list') return renderList();
    if (p[0] === 'mock') return renderMock();
    if (p[0] === 'notes') return renderNotes();
    /* 예전에 공유된 별칭 주소(#/q/self-01)도 합쳐진 문항으로 연다 */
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
