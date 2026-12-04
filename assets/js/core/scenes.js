/* 장면 배경 그림: 초등 장면 문항(scene.place)에 쓰는 단순한 SVG 열 장.
   App.scenes.art(place)                 → <svg> 글자 (320×180, 곳이 없으면 집 안)
   App.scenes.pick(ep)                   → 대화(ep)에 맞는 곳 이름
   곳 이름은 App.SCENE_PLACES 와 같다: home class yard shop library forest stage studio street room */
(function () {
  var App = (window.App = window.App || {});

  var LINE = '#5e4e47';
  var P = {
    wall: '#f3e6cf',
    floor: '#e3cfa8',
    wood: '#c9a574',
    white: '#fffdf8',
    sky: '#dbe9fb',
    green: '#bfe3cf',
    grass: '#a8d5b5',
    coral: '#e8604c',
    coralSoft: '#f7c7bd',
    amber: '#f1c26b',
    blue: '#7fa8e6',
    violet: '#b9a6e8',
    mint: '#74c3a0',
  };

  function svg(inner) {
    return '<svg class="sc-art" viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">' + inner + '</svg>';
  }
  function r(x, y, w, hh, fill, rx) {
    return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + hh + '" fill="' + fill + '"' + (rx ? ' rx="' + rx + '"' : '') + '/>';
  }
  function c(x, y, rad, fill) {
    return '<circle cx="' + x + '" cy="' + y + '" r="' + rad + '" fill="' + fill + '"/>';
  }
  function ln(d, w) {
    return '<path d="' + d + '" fill="none" stroke="' + LINE + '" stroke-width="' + (w || 2) + '" stroke-linecap="round" stroke-linejoin="round"/>';
  }

  var ART = {
    home: function () {
      return (
        r(0, 0, 320, 120, P.wall) + r(0, 120, 320, 60, P.floor) +
        r(40, 24, 78, 62, P.white, 4) + r(46, 30, 66, 50, P.sky, 2) + ln('M79 30v50M46 55h66') + c(98, 44, 7, P.amber) +
        r(150, 70, 110, 12, P.wood, 3) + r(158, 82, 8, 40, P.wood) + r(244, 82, 8, 40, P.wood) +
        r(186, 52, 24, 18, P.white, 3) + ln('M210 56q8 0 8 7t-8 7') + r(222, 58, 18, 12, P.coralSoft, 2) +
        '<ellipse cx="90" cy="150" rx="64" ry="14" fill="' + P.coralSoft + '"/>' +
        r(272, 40, 26, 80, P.wood, 3) + r(280, 20, 10, 20, P.amber, 2)
      );
    },
    class: function () {
      return (
        r(0, 0, 320, 124, P.wall) + r(0, 124, 320, 56, P.floor) +
        r(36, 18, 170, 80, '#6d9c86', 4) + ln('M36 18h170v80H36z', 3) + r(48, 104, 70, 5, P.white, 2) +
        ln('M58 40q14-10 28 0t28 0M58 60h60M58 76h38', 3).replace(LINE, '#f4f1e6') +
        c(256, 40, 20, P.white) + ln('M256 40v-12M256 40l9 6') +
        r(40, 128, 56, 8, P.wood, 2) + r(48, 136, 6, 26, P.wood) + r(82, 136, 6, 26, P.wood) +
        r(150, 128, 56, 8, P.wood, 2) + r(158, 136, 6, 26, P.wood) + r(192, 136, 6, 26, P.wood) +
        r(252, 128, 56, 8, P.wood, 2) + r(260, 136, 6, 26, P.wood) + r(294, 136, 6, 26, P.wood) +
        r(60, 118, 16, 10, P.coralSoft, 2)
      );
    },
    yard: function () {
      return (
        r(0, 0, 320, 110, P.sky) + c(268, 34, 16, P.amber) + r(0, 110, 320, 70, P.grass) +
        '<path d="M0 126q80-14 160 0t160 0V180H0z" fill="#98cba8"/>' +
        r(46, 46, 8, 80, P.wood) + '<path d="M54 52l62 50v24h-14l-48-40z" fill="' + P.coral + '"/>' + r(30, 44, 38, 6, P.wood, 2) +
        c(200, 62, 26, P.mint) + c(186, 74, 18, '#8fd2b3') + r(196, 82, 8, 46, P.wood) +
        r(250, 100, 50, 6, P.wood, 2) + r(262, 106, 6, 22, P.wood) + r(282, 106, 6, 22, P.wood) + c(160, 150, 9, P.coralSoft)
      );
    },
    shop: function () {
      var a = '';
      for (var i = 0; i < 8; i++) a += '<path d="M' + (i * 40) + ' 20h40v26a20 14 0 0 1-40 0z" fill="' + (i % 2 ? P.white : P.coral) + '"/>';
      return (
        r(0, 0, 320, 120, P.wall) + r(0, 120, 320, 60, P.floor) + a +
        r(20, 64, 120, 6, P.wood, 2) + r(20, 96, 120, 6, P.wood, 2) +
        r(28, 46, 16, 18, P.amber, 2) + r(50, 42, 14, 22, P.blue, 2) + r(70, 48, 20, 16, P.coralSoft, 2) +
        r(30, 78, 20, 18, P.mint, 2) + r(58, 74, 16, 22, P.violet, 2) + r(84, 80, 22, 16, P.amber, 2) +
        r(170, 96, 130, 56, P.wood, 4) + r(170, 90, 130, 8, '#b98f5c', 3) +
        r(196, 70, 30, 20, P.white, 3) + c(262, 80, 10, P.coralSoft) + c(284, 82, 8, P.amber)
      );
    },
    library: function () {
      var cols = [P.coral, P.blue, P.amber, P.mint, P.violet, P.coralSoft];
      var b = '';
      [[24, 22], [24, 62], [24, 102], [186, 22], [186, 62], [186, 102]].forEach(function (p, k) {
        for (var i = 0; i < 6; i++) b += r(p[0] + 6 + i * 17 + (k % 2) * 2, p[1] + 4 + (i % 3) * 2, 13, 30 - (i % 3) * 2, cols[(i + k) % 6], 1);
      });
      return (
        r(0, 0, 320, 130, P.wall) + r(0, 130, 320, 50, P.floor) +
        r(20, 20, 112, 4, P.wood) + r(20, 60, 112, 4, P.wood) + r(20, 100, 112, 4, P.wood) + r(20, 138, 112, 4, P.wood) +
        r(182, 20, 112, 4, P.wood) + r(182, 60, 112, 4, P.wood) + r(182, 100, 112, 4, P.wood) + r(182, 138, 112, 4, P.wood) +
        b + r(144, 118, 28, 20, P.coralSoft, 3) + ln('M158 118v20')
      );
    },
    forest: function () {
      return (
        r(0, 0, 320, 180, '#e4f1e8') + c(60, 36, 16, P.amber) +
        '<path d="M0 130q80-30 160-4t160-8V180H0z" fill="' + P.grass + '"/>' +
        '<path d="M120 180q30-40 60-54t40-14" fill="none" stroke="' + P.floor + '" stroke-width="22" stroke-linecap="round"/>' +
        r(40, 90, 10, 46, P.wood) + '<path d="M20 100l25-60 25 60z" fill="#6fb592"/><path d="M26 76l19-46 19 46z" fill="#86c7a4"/>' +
        r(250, 80, 10, 50, P.wood) + '<path d="M228 96l27-64 27 64z" fill="#6fb592"/><path d="M236 70l19-46 19 46z" fill="#86c7a4"/>' +
        c(150, 100, 28, '#86c7a4') + r(146, 110, 8, 24, P.wood) + c(110, 150, 6, P.coral) + c(204, 156, 6, P.amber)
      );
    },
    stage: function () {
      return (
        r(0, 0, 320, 180, '#f0e2d2') + '<path d="M0 0h86q-10 70-34 180H0z" fill="' + P.coral + '"/><path d="M320 0h-86q10 70 34 180h52z" fill="' + P.coral + '"/>' +
        '<path d="M86 0h148l-8 18H94z" fill="#d4513e"/>' +
        '<path d="M160 0l-58 130h116z" fill="#fff6d6" opacity=".7"/>' +
        r(0, 130, 320, 50, P.wood) + ln('M0 132h320', 3) + ln('M60 150h200M30 168h260', 1) +
        r(158, 70, 4, 62, LINE) + '<ellipse cx="160" cy="66" rx="8" ry="10" fill="' + P.blue + '"/>' + r(148, 130, 24, 4, LINE, 2)
      );
    },
    studio: function () {
      return (
        r(0, 0, 320, 180, '#e8e0f0') + r(0, 128, 320, 52, '#d4c9e6') +
        r(30, 24, 76, 40, '#f4f1fa', 4) + c(46, 44, 8, P.coral) + ln('M64 38h30M64 50h22') +
        r(130, 34, 60, 54, '#b8b0c8', 6) + c(160, 61, 18, '#8a82a0') + c(160, 61, 9, P.white) + r(136, 24, 18, 10, '#8a82a0', 3) +
        ln('M160 88l-26 56M160 88l26 56M160 88v56', 3) +
        r(240, 58, 6, 70, LINE) + '<ellipse cx="243" cy="52" rx="10" ry="12" fill="' + P.amber + '"/>' + ln('M228 128h30', 3) +
        c(280, 30, 10, P.coralSoft)
      );
    },
    street: function () {
      return (
        r(0, 0, 320, 100, P.sky) + c(40, 30, 14, P.amber) +
        r(14, 44, 64, 70, '#e8c9a6') + r(92, 28, 52, 86, '#c9d8ee') + r(158, 54, 70, 60, P.coralSoft) + r(240, 36, 66, 78, '#d9cdee') +
        r(24, 56, 12, 12, P.white) + r(46, 56, 12, 12, P.white) + r(24, 80, 12, 12, P.white) + r(46, 80, 12, 12, P.white) +
        r(102, 40, 12, 12, P.white) + r(124, 40, 12, 12, P.white) + r(102, 64, 12, 12, P.white) + r(124, 64, 12, 12, P.white) +
        r(0, 114, 320, 66, '#c9c3bd') + r(0, 114, 320, 10, '#e6e0d6') +
        r(30, 150, 36, 8, P.white) + r(90, 150, 36, 8, P.white) + r(150, 150, 36, 8, P.white) + r(210, 150, 36, 8, P.white) + r(270, 150, 36, 8, P.white) +
        r(240, 66, 4, 50, LINE) + c(242, 62, 7, P.amber)
      );
    },
    room: function () {
      return (
        r(0, 0, 320, 124, P.wall) + r(0, 124, 320, 56, '#d9c39a') +
        r(30, 24, 52, 78, P.white, 3) + r(36, 30, 40, 66, '#e8d7bd', 2) + c(70, 64, 3, P.amber) +
        r(230, 24, 60, 44, P.sky, 3) + ln('M260 24v44M230 46h60') +
        r(60, 108, 200, 12, P.wood, 4) + r(80, 120, 8, 36, P.wood) + r(232, 120, 8, 36, P.wood) +
        r(130, 96, 22, 12, P.white, 2) + r(170, 100, 18, 8, P.coralSoft, 2) +
        r(26, 118, 30, 34, P.mint, 5) + r(268, 118, 30, 34, P.violet, 5) + c(298, 100, 10, '#8fd2b3') + r(294, 106, 8, 12, P.wood)
      );
    },
  };

  function art(place) {
    return svg((ART[place] || ART.home)());
  }

  /* 문항에 맞는 배경: 장면 문항은 scene.place, 나머지는 줄기와 학교급에 맞는 곳 가운데 id 로 하나를 고른다 */
  var BY_STRAND = {
    me: ['room', 'home'],
    show: ['studio', 'class'],
    why: ['street', 'class'],
    read: ['library'],
    face: ['stage'],
    interview: ['studio', 'class'],
  };
  function pick(ep) {
    if (ep.place && ART[ep.place]) return ep.place;
    var list = BY_STRAND[ep.strand] || ['room'];
    if (ep.strand === 'me' && (ep.band === '1-2' || ep.band === '3-4' || ep.band === '5-6')) list = ['home', 'yard', 'room'];
    var n = 0;
    String(ep.id || '').split('').forEach(function (ch) {
      n = (n * 31 + ch.charCodeAt(0)) % 9973;
    });
    return list[n % list.length];
  }

  App.scenes = { art: art, pick: pick, places: Object.keys(ART) };
})();
