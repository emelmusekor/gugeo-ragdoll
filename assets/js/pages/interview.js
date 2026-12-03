/* 면접 연습실: 문항 고르기(#/) · 한 문항 연습(#/q/<id>) · 모의 면접(#/mock/<band>) */
(function () {
  var App = window.App;
  var h = App.h;
  var main;
  var current = null; // 지금 띄운 말하기 연습(멈출 때 쓴다)

  var BANDS = [
    { key: 'high', name: '고등 공통국어', short: '고등' },
    { key: '7-9', name: '중학교', short: '중학교' },
  ];
  var filter = { band: 'high', type: '전체' };
  try {
    var saved = JSON.parse(sessionStorage.getItem('iv-filter') || 'null');
    if (saved) filter = saved;
  } catch (e) {}

  function remember() {
    try {
      sessionStorage.setItem('iv-filter', JSON.stringify(filter));
    } catch (e) {}
  }

  function clear() {
    if (current && current.destroy) current.destroy();
    current = null;
    if (App.tts) App.tts.stop();
    main.innerHTML = '';
    window.scrollTo(0, 0);
  }

  function unitLabel(q) {
    var u = q.unit && App.unitById(q.unit);
    return u ? App.semName(u) + ' ' + u.no + '단원 · ' + u.title : App.semName(q.semKey) || '';
  }

  function inBand(q, band) {
    return App.interviewBand(q) === band;
  }

  /* ───── 목록 ───── */
  function renderList() {
    clear();
    document.title = '면접 연습실 — ' + App.config.brand;
    var all = App.interviews;
    var log = App.oral.log.all();
    var done = Object.keys(log).length;

    main.appendChild(
      h(
        'section',
        { class: 'iv-hero' },
        h('div', { class: 'iv-hero-cat', html: App.cat.sit({ mood: 'think' }) }),
        h(
          'div',
          { class: 'iv-hero-copy' },
          h('p', { class: 'eyebrow' }, '면 접  연 습 실'),
          h('h1', { class: 'display' }, '읽고, 듣고, 말로 답해요'),
          h(
            'p',
            { class: 'lead' },
            '국어 시험은 이제 고르는 것으로 끝나지 않아요. 제시문을 읽고 내 말로 요약하고, 근거를 들어 견해를 밝히고, 꼬리 질문에 바로 답하는 힘을 연습해요. 고등 공통국어와 중학교 단원에서 뽑은 문항 ' +
              all.length +
              '개가 있어요.'
          ),
          h(
            'div',
            { class: 'iv-hero-cta' },
            h('a', { class: 'btn', href: '#/mock/' + filter.band }, '▶ 모의 면접 3문항'),
            h('span', { class: 'iv-hero-note' }, done ? '연습한 문항 ' + done + '개' : '문항을 하나 골라 시작해도 좋아요')
          )
        )
      )
    );

    main.appendChild(
      h(
        'ol',
        { class: 'iv-steps' },
        h('li', { html: '<b>질문 듣기</b> 면접관 솜이가 질문을 읽어 줘요.' }),
        h('li', { html: '<b>준비 시간</b> 말할 뼈대를 메모해요.' }),
        h('li', { html: '<b>답변 시간</b> 말로 답하면 받아 적고 녹음해요. 글로 써도 돼요.' }),
        h('li', { html: '<b>돌아보기</b> 빠진 요소, 꼬리 질문, 예시 답변으로 다듬어요.' })
      )
    );

    var tabs = h('div', { class: 'iv-tabs', role: 'tablist' });
    BANDS.forEach(function (b) {
      var n = all.filter(function (q) {
        return inBand(q, b.key);
      }).length;
      tabs.appendChild(
        h(
          'button',
          {
            type: 'button',
            class: 'chip' + (filter.band === b.key ? ' is-on' : ''),
            role: 'tab',
            onclick: function () {
              filter.band = b.key;
              remember();
              renderList();
            },
          },
          b.name + ' ' + n
        )
      );
    });
    var types = h('div', { class: 'iv-types' });
    ['전체'].concat(App.INTERVIEW_TYPES).forEach(function (t) {
      var n = all.filter(function (q) {
        return inBand(q, filter.band) && (t === '전체' || q.type === t);
      }).length;
      if (t !== '전체' && !n) return;
      types.appendChild(
        h(
          'button',
          {
            type: 'button',
            class: 'chip small' + (filter.type === t ? ' is-on' : ''),
            onclick: function () {
              filter.type = t;
              remember();
              renderList();
            },
          },
          t + ' ' + n
        )
      );
    });
    main.appendChild(h('div', { class: 'iv-filter' }, tabs, types, h('a', { class: 'iv-print', href: 'print.html?sheet=interview-' + filter.band }, '🖨 질문 카드 인쇄')));

    var list = all.filter(function (q) {
      return inBand(q, filter.band) && (filter.type === '전체' || q.type === filter.type);
    });
    if (!list.length) {
      main.appendChild(h('p', { class: 'iv-empty' }, '이 묶음에는 아직 문항이 없어요.'));
      return;
    }
    /* 학기별로 묶는다 */
    var groups = {};
    var order = [];
    list.forEach(function (q) {
      if (!groups[q.semKey]) {
        groups[q.semKey] = [];
        order.push(q.semKey);
      }
      groups[q.semKey].push(q);
    });
    order.sort(function (a, b) {
      var sa = App.semesters.indexOf(App.semester(a));
      var sb = App.semesters.indexOf(App.semester(b));
      return sa - sb;
    });
    order.forEach(function (key) {
      var sec = h('section', { class: 'iv-group' }, h('h2', { class: 'iv-group-title' }, App.semName(key) || key, h('small', null, groups[key].length + '문항')));
      var grid = h('div', { class: 'iv-grid' });
      groups[key].forEach(function (q) {
        var rec = log[q.id];
        grid.appendChild(
          h(
            'a',
            { class: 'iv-card' + (rec ? ' is-done' : ''), href: '#/q/' + q.id },
            h('span', { class: 'iv-card-top' }, h('span', { class: 'chip small is-on' }, q.type), q.passage && q.type !== '제시문' ? h('span', { class: 'iv-tag' }, '제시문') : null, rec ? h('span', { class: 'iv-tag is-done' }, '연습 ' + rec.count + '번') : null),
            h('b', { class: 'iv-card-title' }, q.title),
            h('span', { class: 'iv-card-q' }, String(q.q).replace(/\[\[(.+?)\]\]/g, '[$1]').replace(/\*\*|==|\{\{|\}\}/g, '')),
            h('span', { class: 'iv-card-unit' }, unitLabel(q))
          )
        );
      });
      sec.appendChild(grid);
      main.appendChild(sec);
    });

    if (done) {
      main.appendChild(
        h(
          'p',
          { class: 'iv-reset' },
          '연습 기록은 이 기기에만 저장돼요. ',
          h(
            'button',
            {
              type: 'button',
              class: 'btn small ghost',
              onclick: function () {
                if (window.confirm('이 기기에 저장된 면접 연습 기록을 모두 지울까요? 되돌릴 수 없어요.')) {
                  App.oral.log.reset();
                  renderList();
                }
              },
            },
            '기록 지우기'
          )
        )
      );
    }
  }

  /* ───── 한 문항 ───── */
  function renderOne(q) {
    clear();
    document.title = q.title + ' — 면접 연습실';
    var u = q.unit && App.unitById(q.unit);
    main.appendChild(
      h(
        'div',
        { class: 'iv-bar' },
        h('a', { class: 'btn small ghost', href: '#/' }, '← 문항 목록'),
        h('span', { class: 'iv-bar-crumb' }, unitLabel(q)),
        u ? h('a', { class: 'btn small ghost', href: 'handbook.html#/u/' + u.id }, '단원 펼치기') : null
      )
    );
    main.appendChild(h('h1', { class: 'iv-title' }, q.title));
    var box = h('div', { class: 'iv-one' });
    main.appendChild(box);
    current = App.oral.mount(box, q, { autoRead: false });
    /* 같은 단원의 다른 문항 */
    var sib = App.interviews.filter(function (x) {
      return x.unit && x.unit === q.unit && x.id !== q.id;
    });
    var band = App.interviewBand(q);
    var pool = App.interviews.filter(function (x) {
      return App.interviewBand(x) === band;
    });
    var idx = pool.indexOf(q);
    var next = pool[(idx + 1) % pool.length];
    var nav = h('div', { class: 'iv-next' });
    sib.forEach(function (x) {
      nav.appendChild(h('a', { class: 'btn small ghost', href: '#/q/' + x.id }, '같은 단원: ' + x.title));
    });
    if (next && next !== q) nav.appendChild(h('a', { class: 'btn small', href: '#/q/' + next.id }, '다음 문항 →'));
    main.appendChild(nav);
  }

  /* ───── 모의 면접 ───── */
  function pickSet(band, n) {
    var pool = App.interviews.filter(function (q) {
      return App.interviewBand(q) === band;
    });
    var log = App.oral.log.all();
    /* 덜 연습한 문항을 먼저, 그 안에서는 섞어서. 제시문 문항을 하나는 넣는다 */
    pool = App.shuffle(pool.slice()).sort(function (a, b) {
      return ((log[a.id] || {}).count || 0) - ((log[b.id] || {}).count || 0);
    });
    var set = [];
    var withPassage = pool.filter(function (q) {
      return q.passage;
    })[0];
    if (withPassage) set.push(withPassage);
    for (var i = 0; i < pool.length && set.length < n; i++) {
      var q = pool[i];
      if (set.indexOf(q) >= 0) continue;
      if (set.some(function (x) { return x.unit === q.unit; })) continue;
      set.push(q);
    }
    return App.shuffle(set);
  }

  function renderMock(band) {
    clear();
    var b = BANDS.filter(function (x) {
      return x.key === band;
    })[0] || BANDS[0];
    document.title = '모의 면접 — 면접 연습실';
    var set = pickSet(b.key, 3);
    if (!set.length) {
      main.appendChild(h('p', { class: 'iv-empty' }, '아직 문항이 없어요.'));
      return;
    }
    var results = [];
    var step = 0;
    var head = h('div', { class: 'iv-bar' }, h('a', { class: 'btn small ghost', href: '#/' }, '← 그만하기'), h('span', { class: 'iv-bar-crumb' }, b.name + ' 모의 면접'));
    var dots = h('div', { class: 'iv-dots' });
    var stage = h('div', { class: 'iv-one' });
    main.appendChild(head);
    main.appendChild(h('div', { class: 'iv-mock-head' }, h('h1', { class: 'iv-title' }, '모의 면접'), dots));
    main.appendChild(h('p', { class: 'iv-mock-note' }, '질문 세 개를 차례로 받아요. 질문마다 준비 시간과 답변 시간이 주어지고, 답을 마치면 돌아보기를 한 뒤 ‘기록하고 마치기’를 눌러 다음 질문으로 넘어가요.'));
    main.appendChild(stage);

    function drawDots() {
      dots.innerHTML = '';
      set.forEach(function (q, i) {
        dots.appendChild(h('span', { class: i < step ? 'is-done' : i === step ? 'is-on' : '' }, i + 1));
      });
    }

    function go() {
      drawDots();
      if (current && current.destroy) current.destroy();
      stage.innerHTML = '';
      if (step >= set.length) return summary();
      var q = set[step];
      stage.appendChild(h('p', { class: 'iv-step' }, '질문 ' + (step + 1) + ' / ' + set.length + ' · ' + unitLabel(q)));
      var box = h('div');
      stage.appendChild(box);
      current = App.oral.mount(box, q, {
        autoRead: true,
        onDone: function (r) {
          results.push({ q: q, r: r });
          step++;
          setTimeout(go, 400);
        },
      });
      window.scrollTo(0, 0);
    }

    function summary() {
      current = null;
      var got = 0;
      var total = 0;
      var rows = results.map(function (x) {
        got += x.r.got;
        total += x.r.total;
        return h(
          'li',
          null,
          h('a', { href: '#/q/' + x.q.id }, x.q.title),
          h('span', null, '요소 ' + x.r.got + '/' + x.r.total + ' · ' + Math.floor(x.r.sec / 60) + '분 ' + (x.r.sec % 60) + '초' + (x.r.sec > x.q.time ? ' (시간 넘김)' : ''))
        );
      });
      stage.appendChild(
        h(
          'div',
          { class: 'iv-summary' },
          h('div', { class: 'iv-summary-cat', html: App.cat.sit({ mood: got >= total * 0.7 ? 'happy' : 'smile' }) }),
          h('h2', null, '모의 면접을 마쳤어요'),
          h('p', null, '세 질문에서 답에 넣어야 할 요소 ' + total + '개 가운데 ' + got + '개를 넣었어요. 빠진 요소가 있던 문항은 예시 답변과 견주어 한 번 더 말해 보세요.'),
          h('ul', { class: 'iv-summary-list' }, rows),
          h('div', { class: 'iv-hero-cta' }, h('a', { class: 'btn', href: '#/mock/' + b.key + '?' + Date.now() }, '새 질문으로 한 번 더'), h('a', { class: 'btn ghost', href: '#/' }, '문항 목록으로'))
        )
      );
    }
    go();
  }

  /* ───── 길 찾기 ───── */
  function route() {
    var p = location.hash.replace(/^#\/?/, '').split('?')[0].split('/');
    if (p[0] === 'q' && App.interviewById(p[1])) return renderOne(App.interviewById(p[1]));
    if (p[0] === 'mock') return renderMock(p[1] || filter.band);
    renderList();
  }

  document.addEventListener('DOMContentLoaded', function () {
    main = document.getElementById('iv-main');
    App.applyBrand();
    App.mountYarns();
    main.appendChild(h('p', { class: 'iv-empty' }, '문항을 불러오고 있어요…'));
    App.loadUnits(function () {
      App.loadInterviews(function () {
        var top = document.getElementById('mock-top');
        if (top) top.href = '#/mock/' + filter.band;
        route();
        window.addEventListener('hashchange', route);
      });
    });
  });
})();
