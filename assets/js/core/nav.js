/* 공통 메뉴: 앞 네 곳 + 덜 도드라지게 붙는 네 곳(sub) + 휴대폰용 펼침 메뉴(☰).
   메뉴를 바꾸려면 아래 LINKS 만 고치면 됩니다. */
(function () {
  var App = (window.App = window.App || {});

  /* 지금 보는 쪽과 해시 앞부분(routes)이 맞으면 그 메뉴가 켜진다 */
  var LINKS = [
    { href: 'index.html#/', label: '질문', page: 'index', routes: ['', 'q', 'list', 'pair'] },
    { href: 'index.html#/mock', label: '모의 면접', page: 'index', routes: ['mock'] },
    { href: 'index.html#/notes', label: '내 노트', page: 'index', routes: ['notes'] },
    { href: 'handbook.html', label: '국어 공책', page: 'handbook' },
    { href: 'archive.html', label: '문학 서고', page: 'archive', sub: true },
    { href: 'escape.html', label: '방탈출', page: 'escape', sub: true },
    { href: 'exam.html', label: '수능·LEET', page: 'exam', sub: true },
    { href: 'maru.html', label: '마루', page: 'maru', sub: true },
  ];

  /* GitHub Pages 는 /handbook.html, Cloudflare Pages 는 /handbook 으로 열린다 */
  function isOn(l) {
    var p = (location.pathname.split('/').pop() || 'index').replace(/\.html$/, '');
    if (p !== l.page) return false;
    if (!l.routes) return true;
    var r = location.hash.replace(/^#\/?/, '').split('/')[0];
    return l.routes.indexOf(r) >= 0;
  }
  function mark() {
    document.querySelectorAll('.site-nav a, .nav-drawer li a').forEach(function (a) {
      var l = LINKS.filter(function (x) {
        return x.href === a.getAttribute('data-nav');
      })[0];
      if (l && isOn(l)) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
  }

  function build() {
    var head = document.querySelector('.site-head .wrap');
    var nav = head && head.querySelector('.site-nav');
    if (!head || !nav) return;
    nav.innerHTML = '';
    LINKS.forEach(function (l, i) {
      var a = document.createElement('a');
      a.href = l.href;
      a.setAttribute('data-nav', l.href);
      a.textContent = l.label;
      if (l.sub) a.className = 'is-sub' + (!LINKS[i - 1].sub ? ' is-first' : '');
      nav.appendChild(a);
    });

    /* ☰ 단추와 펼침 메뉴 */
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'nav-toggle';
    btn.setAttribute('aria-label', '메뉴 열기');
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-controls', 'nav-drawer');
    btn.innerHTML = '<span></span><span></span><span></span>';
    head.appendChild(btn);

    var drawer = document.createElement('div');
    drawer.className = 'nav-drawer';
    drawer.id = 'nav-drawer';
    drawer.hidden = true;
    var html = '<div class="nav-drawer-panel" role="dialog" aria-modal="true" aria-label="전체 메뉴">';
    html += '<div class="nav-drawer-top"><a class="logo" href="index.html#/"><span class="nav-cat"></span>' + App.esc((App.config && App.config.brand) || '국어하니') + '</a>';
    html += '<button type="button" class="nav-close" aria-label="메뉴 닫기">×</button></div><ul>';
    LINKS.forEach(function (l, i) {
      html += '<li' + (l.sub ? ' class="is-sub' + (!LINKS[i - 1].sub ? ' is-first' : '') + '"' : '') + '><a href="' + l.href + '" data-nav="' + l.href + '"><b>' + App.esc(l.label) + '</b></a></li>';
    });
    html += '</ul></div>';
    drawer.innerHTML = html;
    document.body.appendChild(drawer);
    mark();
    window.addEventListener('hashchange', mark);
    var cat = drawer.querySelector('.nav-cat');
    if (cat && App.cat) cat.innerHTML = App.cat.head({ mood: 'happy' });

    function open() {
      drawer.hidden = false;
      requestAnimationFrame(function () { drawer.classList.add('is-open'); });
      btn.setAttribute('aria-expanded', 'true');
      document.documentElement.classList.add('nav-locked');
      var first = drawer.querySelector('a[href]');
      if (first) first.focus();
    }
    function close() {
      drawer.classList.remove('is-open');
      btn.setAttribute('aria-expanded', 'false');
      document.documentElement.classList.remove('nav-locked');
      setTimeout(function () { drawer.hidden = true; }, 200);
    }
    btn.addEventListener('click', open);
    drawer.querySelector('.nav-close').addEventListener('click', close);
    drawer.addEventListener('click', function (e) {
      if (e.target === drawer) close();
      if (e.target.closest && e.target.closest('a')) close();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !drawer.hidden) close();
    });
  }

  /* 맨 위로 단추 */
  function toTop() {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'to-top';
    b.setAttribute('aria-label', '맨 위로');
    b.innerHTML = '↑';
    b.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: 'smooth' }); });
    document.body.appendChild(b);
    var on = false;
    window.addEventListener('scroll', function () {
      var want = window.scrollY > 900;
      if (want !== on) {
        on = want;
        b.classList.toggle('is-on', on);
      }
    }, { passive: true });
  }

  App.nav = { links: LINKS };
  document.addEventListener('DOMContentLoaded', function () {
    build();
    if (!document.body.classList.contains('book-page')) toTop();
  });
})();
