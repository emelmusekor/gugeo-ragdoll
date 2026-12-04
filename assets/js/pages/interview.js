/* 첫 화면: 문제 하나(#/q/<id>) · 목록(#/list). 처음 들어오면 덜 푼 문제부터 바로 띄운다. */
(function () {
  var App = window.App;
  var h = App.h;
  var main;
  var current = null;

  var BANDS = [
    { key: 'high', name: '고등' },
    { key: '7-9', name: '중등' },
  ];
  var ME = '나를 묻는 질문';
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
              if (/^#\/list/.test(location.hash)) renderList();
              else location.hash = '#/q/' + pick(null).id;
            },
          },
          b.name
        )
      );
    });
  }

  function pool() {
    return App.interviews.filter(function (q) {
      return App.interviewBand(q) === band;
    });
  }

  /* 덜 푼 문제 가운데 하나 */
  function pick(except) {
    var log = App.oral.log.all();
    var list = pool().filter(function (q) {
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
  }

  function where(q) {
    var u = q.unit && App.unitById(q.unit);
    return u ? { text: App.semName(u, true) + ' · ' + u.title, href: 'handbook.html#/u/' + u.id } : null;
  }

  function renderOne(q) {
    clear();
    if (App.interviewBand(q) !== band) setBand(App.interviewBand(q));
    document.title = q.title + ' — ' + App.config.brand;
    var w = where(q);
    main.appendChild(h('p', { class: 'iv-where' }, h('span', null, q.type === '나' ? ME : q.type), w ? h('a', { href: w.href }, w.text) : null));
    var box = h('div');
    main.appendChild(box);
    current = App.oral.mount(box, q, {
      onNext: function () {
        location.hash = '#/q/' + pick(q).id;
      },
    });
  }

  function renderList() {
    clear();
    document.title = '목록 — ' + App.config.brand;
    var log = App.oral.log.all();
    var groups = {};
    var order = [];
    pool().forEach(function (q) {
      var g = q.semKey || 'me';
      if (!groups[g]) {
        groups[g] = [];
        order.push(g);
      }
      groups[g].push(q);
    });
    order.forEach(function (key) {
      main.appendChild(h('h2', { class: 'iv-group' }, key === 'me' ? ME : App.semName(key)));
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
              h('span', { class: 'iv-list-meta' }, rec ? rec.count + '회' : q.type === '나' ? '' : q.type)
            )
          )
        );
      });
      main.appendChild(ul);
    });
    main.appendChild(h('p', { class: 'iv-print' }, h('a', { href: 'print.html?sheet=interview-' + band, target: '_blank', rel: 'noopener' }, '질문 카드 인쇄'), ' · ', h('a', { href: 'print.html?sheet=interview-' + band + '&key=1', target: '_blank', rel: 'noopener' }, '선생님용')));
  }

  function route() {
    var p = location.hash.replace(/^#\/?/, '').split('/');
    if (p[0] === 'q' && App.interviewById(p[1])) return renderOne(App.interviewById(p[1]));
    if (p[0] === 'list') return renderList();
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
