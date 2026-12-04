/* 질문 카드 인쇄: print.html?band=high|7-9|5-6|3-4|1-2 (&key=1 이면 선생님용). A4 쪽마다 카드를 채워 넣는다. */
(function () {
  var App = window.App;
  var h = App.h;

  var params = new URLSearchParams(location.search);
  var NAMES = { high: '고등', '7-9': '중등', '5-6': '초등 5~6학년', '3-4': '초등 3~4학년', '1-2': '초등 1~2학년' };
  var band = NAMES[params.get('band')] ? params.get('band') : 'high';
  var showKey = params.get('key') === '1';
  var bandName = NAMES[band];

  function mins(sec) {
    return sec < 60 ? sec + '초' : Math.round(sec / 6) / 10 + '분';
  }

  function list(items) {
    return h(
      'ul',
      null,
      items.map(function (t) {
        return h('li', { html: App.fmt(t) });
      })
    );
  }

  /* 학생용: 제시문 · 질문 · 메모 칸. 선생님용: 면접관이 보는 것, 꼬리 질문을 예시 답변보다 앞에 */
  function card(q, i) {
    var u = q.unit && App.unitById(q.unit);
    var where = u ? App.semName(u) + ' ' + u.no + '단원 · ' + u.title : '';
    var el = h('div', { class: 'iv-pcard' + (showKey ? ' is-key' : '') });
    el.appendChild(h('div', { class: 'iv-pcard-head' }, h('b', null, i + 1 + '. ' + q.title), h('span', null, (q.type === '나' ? '나를 묻는 질문' : q.type) + ' · 답변 ' + mins(q.time))));
    var scene = q.type === '장면' && q.scene;
    if (scene) el.appendChild(h('p', { class: 'iv-psetup', html: App.fmt(scene.setup || '') }));
    if (q.passage) {
      var ps = h('div', { class: 'iv-ppass' });
      if (q.passage.title) ps.appendChild(h('b', null, '제시문 ' + q.passage.title + (q.passage.by ? ' — ' + q.passage.by : '')));
      q.passage.lines.forEach(function (l) {
        if (l !== '') ps.appendChild(h('p', { html: App.fmt(l) }));
      });
      el.appendChild(ps);
    }
    el.appendChild(h('p', { class: 'iv-pq', html: '<b>' + (scene ? '하니의 말' : '질문') + '</b> ' + App.fmt(q.q) }));
    if (scene && !showKey && q.follow.length) el.appendChild(h('div', { class: 'iv-pkey' }, h('b', null, '꼬리 질문'), list(q.follow)));
    if (showKey) {
      var key = h('div', { class: 'iv-pkey' });
      key.appendChild(h('b', null, '면접관이 보는 것'));
      if (q.look) key.appendChild(h('p', null, q.look));
      if (q.follow.length) {
        key.appendChild(h('b', null, '꼬리 질문'));
        key.appendChild(list(q.follow));
      }
      if (q.points.length) {
        key.appendChild(h('b', null, '답에 있으면 좋은 것'));
        key.appendChild(
          list(
            q.points.map(function (p) {
              return p.text;
            })
          )
        );
      }
      if (q.sample) {
        key.appendChild(h('b', null, '예시 답변'));
        key.appendChild(h('p', { class: 'iv-psample', html: App.fmt(q.sample) }));
      }
      el.appendChild(key);
    } else {
      var memo = h('div', { class: 'iv-pmemo' }, h('span', null, '답변 메모'));
      for (var k = 0; k < 4; k++) memo.appendChild(h('i'));
      el.appendChild(memo);
    }
    if (where) el.appendChild(h('p', { class: 'iv-pwhere' }, where));
    return el;
  }

  function makePage(title, body) {
    return h(
      'section',
      { class: 'pg' },
      h('header', { class: 'pg-head' }, h('div', null, h('h1', { class: 'pg-title' }, title)), showKey ? null : h('div', { class: 'pg-name' }, '이름 ', h('i'), h('br'), h('i', { class: 'short' }), '월 ', h('i', { class: 'short' }), '일')),
      h('div', { class: 'pg-body' }, body),
      h('footer', { class: 'pg-foot' }, h('span', { class: 'foot-cat', html: App.cat.head({ blink: false }) }), h('span', null, App.config.brand), h('span', { class: 'pg-count' }, ''))
    );
  }

  function render() {
    var root = document.getElementById('pages');
    var title = '질문 카드 · ' + bandName + (showKey ? ' (선생님용)' : '');
    document.getElementById('toolbar-title').textContent = title;
    document.title = title + ' — ' + App.config.brand;
    var qs = App.interviews.filter(function (q) {
      var b = App.interviewBand(q);
      return b === band || b === 'all';
    });
    var cards = qs.map(card);
    /* 카드를 한 장씩 넣어 보고, 쪽을 넘치면 다음 쪽으로 보낸다 */
    var section = null;
    var body = null;
    function newPage() {
      section = makePage(root.children.length ? title + ' (이어서)' : title, []);
      root.appendChild(section);
      body = section.querySelector('.pg-body');
      body.style.overflow = 'hidden';
    }
    function over() {
      return body.scrollHeight > body.clientHeight + 1;
    }
    cards.forEach(function (c) {
      if (!section) newPage();
      body.appendChild(c);
      if (over() && body.children.length > 1) {
        body.removeChild(c);
        newPage();
        body.appendChild(c);
      }
      /* 카드 하나가 한 쪽보다 길면 글자를 조금씩 줄여 맞춘다 */
      for (var z = 0; body.children.length === 1 && over() && z < 8; z++) {
        c.style.fontSize = (parseFloat(getComputedStyle(c).fontSize) * 0.93).toFixed(2) + 'px';
        c.querySelectorAll('.iv-ppass, .iv-pkey').forEach(function (x) {
          x.style.fontSize = (parseFloat(getComputedStyle(x).fontSize) * 0.93).toFixed(2) + 'px';
        });
      }
    });
    var total = root.querySelectorAll('.pg').length;
    root.querySelectorAll('.pg-count').forEach(function (el, k) {
      el.textContent = k + 1 + ' / ' + total;
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    var keys = App.semesters
      .filter(function (s) {
        return s.band === band;
      })
      .map(function (s) {
        return s.key;
      });
    App.loadUnitFiles(keys, function () {
      App.loadInterviews(render);
    });
    document.getElementById('print-btn').addEventListener('click', function () {
      window.print();
    });
  });
})();
