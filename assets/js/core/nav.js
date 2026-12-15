/* 공통 메뉴: 묻기 · 자리 · 대화 · 내 목소리 · 국어 공책 + 접어 둔 `더 보기`(펼치면 나머지) + 휴대폰용 펼침 메뉴(☰).
   메뉴를 바꾸려면 아래 LINKS 만 고치면 됩니다(sub: true 는 `더 보기` 안).
   첫 화면(index.html)의 서고 목록도 여기서 온다: App.nav.shelf = 만약에 · 눌러서 읽는 시 + LINKS(묻기 빼고). */
(function () {
  var App = (window.App = window.App || {});

  /* 지금 보는 쪽과 해시 앞부분(routes)이 맞으면 그 메뉴가 켜진다 */
  var LINKS = [
    { href: 'index.html#/', label: '묻기', page: 'index' },
    { href: 'seat.html', label: '자리', page: 'seat' },
    { href: 'talk.html#/', label: '대화', page: 'talk', routes: ['', 's', 't', 'q', 'list', 'pair', 'interview', 'work', 'mock'] },
    { href: 'talk.html#/voice', label: '내 목소리', page: 'talk', routes: ['voice', 'notes'] },
    { href: 'handbook.html', label: '국어 공책', page: 'handbook' },
    { href: 'archive.html', label: '문학 서고', page: 'archive', sub: true },
    { href: 'escape.html', label: '방탈출', page: 'escape', sub: true },
    { href: 'exam.html', label: '수능·LEET', page: 'exam', sub: true },
    { href: 'maru.html', label: '마루', page: 'maru', sub: true },
    { href: 'shelf.html', label: '학습지', page: 'shelf', sub: true },
    { href: 'my.html', label: '내 공부방', page: 'my', sub: true },
    { href: 'print.html', label: '질문 카드', page: 'print', sub: true },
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
    var subOn = LINKS.some(function (l) {
      return l.sub && isOn(l);
    });
    document.querySelectorAll('.nav-more-btn').forEach(function (b) {
      b.classList.toggle('is-here', subOn);
    });
  }

  function build() {
    var head = document.querySelector('.site-head .wrap');
    var nav = head && head.querySelector('.site-nav');
    if (!head || !nav) return;
    nav.innerHTML = '';
    LINKS.forEach(function (l) {
      if (l.sub) return;
      var a = document.createElement('a');
      a.href = l.href;
      a.setAttribute('data-nav', l.href);
      a.textContent = l.label;
      nav.appendChild(a);
    });
    /* 더 보기: 넓은 화면에서도 하나로 접는다 */
    var more = document.createElement('div');
    more.className = 'nav-more';
    var moreBtn = document.createElement('button');
    moreBtn.type = 'button';
    moreBtn.className = 'nav-more-btn';
    moreBtn.setAttribute('aria-expanded', 'false');
    moreBtn.textContent = '더 보기';
    var morePanel = document.createElement('div');
    morePanel.className = 'nav-more-panel';
    morePanel.hidden = true;
    LINKS.forEach(function (l) {
      if (!l.sub) return;
      var a = document.createElement('a');
      a.href = l.href;
      a.setAttribute('data-nav', l.href);
      a.textContent = l.label;
      morePanel.appendChild(a);
    });
    more.appendChild(moreBtn);
    more.appendChild(morePanel);
    nav.appendChild(more);
    function setMore(on) {
      morePanel.hidden = !on;
      moreBtn.setAttribute('aria-expanded', on ? 'true' : 'false');
    }
    moreBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      setMore(morePanel.hidden);
    });
    document.addEventListener('click', function (e) {
      if (!more.contains(e.target)) setMore(false);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') setMore(false);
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
    LINKS.forEach(function (l) {
      if (!l.sub) html += '<li><a href="' + l.href + '" data-nav="' + l.href + '"><b>' + App.esc(l.label) + '</b></a></li>';
    });
    html += '<li class="nav-drawer-more"><button type="button" class="nav-drawer-more-btn" aria-expanded="false">더 보기</button><ul hidden>';
    LINKS.forEach(function (l) {
      if (l.sub) html += '<li class="is-sub"><a href="' + l.href + '" data-nav="' + l.href + '"><b>' + App.esc(l.label) + '</b></a></li>';
    });
    html += '</ul></li></ul></div>';
    drawer.innerHTML = html;
    document.body.appendChild(drawer);
    mark();
    window.addEventListener('hashchange', mark);
    var dmBtn = drawer.querySelector('.nav-drawer-more-btn');
    dmBtn.addEventListener('click', function () {
      var ul = dmBtn.nextSibling;
      ul.hidden = !ul.hidden;
      dmBtn.setAttribute('aria-expanded', ul.hidden ? 'false' : 'true');
    });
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

  /* 서고 목록(index.html 의 #/shelf, 만약에·시 화면 바닥): 이름과 주소만 */
  var SHELF = [
    { href: 'index.html#/world', label: '만약에' },
    { href: 'index.html#/poem/seosi', label: '눌러서 읽는 시' }
  ].concat(
    LINKS.filter(function (l) { return l.page !== 'index'; }).map(function (l) {
      return { href: l.href, label: l.label };
    })
  );

  App.nav = { links: LINKS, shelf: SHELF };
  document.addEventListener('DOMContentLoaded', function () {
    build();
    /* 머리 줄이 있는 쪽에만(index.html 은 머리 줄이 없어 맨 위로 단추도 없다) */
    if (document.querySelector('.site-head') && !document.body.classList.contains('book-page')) toTop();
  });
})();
