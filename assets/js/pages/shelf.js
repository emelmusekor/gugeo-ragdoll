/* 학습지 서랍: shelf.html. data/sheets.js 의 학습지를 갈래별로 보여 주고 sheet.html 로 인쇄한다 */
(function () {
  var App = window.App;
  var h = App.h;

  function shelf() {
    var filterBox = document.getElementById('shelf-filter');
    var grid = document.getElementById('shelf-grid');
    /* 학습지도 고등학교 → 중학교 → 초등 고학년 → 저학년 차례로 */
    var rank = function (s) {
      var g = s.grade || '';
      if (/고등/.test(g)) return 0;
      if (/중학/.test(g)) return 1;
      if (/5~6|[56]학년/.test(g)) return 2;
      if (/3~4|[34]학년/.test(g)) return 3;
      return 4;
    };
    var sheets = (App.sheets || [])
      .filter(function (s) {
        return s.kind !== 'interview'; // 면접 질문 카드는 index.html#/list 에서 인쇄한다
      })
      .map(function (s, i) {
        return { s: s, i: i };
      })
      .sort(function (a, b) {
        return rank(a.s) - rank(b.s) || a.i - b.i;
      })
      .map(function (x) {
        return x.s;
      });
    if (!grid || !sheets.length) return;
    var cats = ['전체'];
    sheets.forEach(function (s) {
      if (cats.indexOf(s.cat) < 0) cats.push(s.cat);
    });
    var current = '전체';

    function card(s) {
      var page = h(
        'div',
        { class: 'sheet-page' },
        h('h4', null, s.title),
        h(
          'div',
          { class: 'mini-grid' },
          (s.preview || '가나다라마').split('').map(function (ch, i) {
            return h('span', { class: i > 1 ? 'ghost' : '' }, ch === '_' ? '' : ch);
          }),
          '     '.split('').map(function () {
            return h('span');
          })
        ),
        h('div', { class: 'mini-cat', html: App.cat.head({ mood: s.mood || 'smile', blink: false }) })
      );
      var actions = h('div', { class: 'sheet-actions' }, h('a', { class: 'btn small', href: 'sheet.html?sheet=' + s.id, target: '_blank', rel: 'noopener' }, '인쇄하기'));
      if (s.key) actions.appendChild(h('a', { class: 'btn small ghost', href: 'sheet.html?sheet=' + s.id + '&key=1', target: '_blank', rel: 'noopener' }, s.keyLabel || '정답 보기'));
      return h(
        'article',
        { class: 'sheet-card', dataset: { cat: s.cat } },
        h('div', { class: 'sheet-thumb' }, page),
        h(
          'div',
          { class: 'sheet-body' },
          h('div', { class: 'sheet-meta' }, h('span', { class: 'chip' }, s.cat), h('span', null, s.grade + ' · A4 ' + s.pages + '쪽')),
          h('h3', null, s.title),
          h('p', null, s.desc),
          s.std && s.std.length ? h('p', { class: 'sheet-std' }, '성취기준 ' + s.std.map(function (c) { return '[' + c + ']'; }).join(' ')) : null,
          actions
        )
      );
    }

    function render() {
      grid.innerHTML = '';
      sheets
        .filter(function (s) {
          return current === '전체' || s.cat === current;
        })
        .forEach(function (s) {
          grid.appendChild(card(s));
        });
      filterBox.querySelectorAll('.chip').forEach(function (c) {
        var on = c.dataset.cat === current;
        c.classList.toggle('is-on', on);
        c.setAttribute('aria-selected', on ? 'true' : 'false');
      });
    }

    cats.forEach(function (c) {
      filterBox.appendChild(
        h('button', { class: 'chip', type: 'button', role: 'tab', dataset: { cat: c }, onclick: function () { current = c; render(); } }, c)
      );
    });
    render();
  }

  document.addEventListener('DOMContentLoaded', function () {
    App.applyBrand();
    App.mountYarns();
    shelf();
  });
})();
