/* 하니와 말로 주고받기.
   App.dialog.episode(q, o)           → 문항(q)으로 대화(ep) 하나를 만든다
   App.dialog.mount(host, eps, opts)  → 대화 화면. eps 는 ep 의 목록(면접은 셋, 나머지는 하나). { destroy() }
        opts: { onNext(후 `다음`), onClose, band }
   App.dialog.play(lines, ui)         → 하니 말은 읽어 주고 내 말은 내 녹음으로 차례로 들려준다. { stop() }
   App.dialog.speakLine(text, done)   → 한 줄 읽어 주기(한국어 목소리가 없으면 자막 길이만큼 기다린다). { cancel, skip }

   흐름: 시작(한 번 누름) → 하니가 상황과 첫 말 → 저절로 듣기 → 말이 끝나면(조용함 판정) 서버로 → 받아 적은 내 말이 내 말풍선으로
         → 하니가 받아서 되묻기 → 되풀이 → 맺는 말, 내가 한 말 한마디.
   서버(/api/turn)가 안 되면 그 대화는 조용히 혼자 하기: 받아 적기 없이 문항의 follow 를 차례로 묻는다.
   점수·정답·평가는 없다. 남는 것은 내 목소리 기록(App.memo.voice). */
(function () {
  var App = (window.App = window.App || {});
  var h = App.h;
  var memo = App.memo;

  var UA = navigator.userAgent || '';
  var IOS = /iPhone|iPad|iPod/.test(UA) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var CAN_REC = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
  var AC = window.AudioContext || window.webkitAudioContext;

  /* 아이가 말하는 횟수와 한 번 말하는 길이(초) */
  var TURNS = { '1-2': 3, '3-4': 4, '5-6': 4, '7-9': 5, high: 5 };
  var CAP = { '1-2': 30, '3-4': 45, '5-6': 90, '7-9': 90, high: 90 };
  var QUIET_MS = 2000; // 말한 뒤 이만큼 조용하면 끝난 것
  var WAIT_MS = 8000; // 말하기 전 이만큼 소리가 없으면 질문을 한 번 다시 들려준다
  var API_MS = 8000; // 서버가 이만큼 답이 없으면 혼자 하기로

  var CLOSING = '오늘 이야기 잘 들었어요. 고마워요.';
  var AGAIN = '잘 못 들었어요. 한 번만 더 말해 줄래요?';
  var MORE = '그렇군요. 조금만 더 이야기해 줄래요?';

  /* 서버 주소: 사이트 주소(미리보기 포함)나 내 컴퓨터에서는 같은 출처, 그 밖(github.io 거울 등)은 대표 주소 */
  function apiUrl() {
    var host = location.hostname;
    if (host === 'korean-hani.pages.dev' || /\.korean-hani\.pages\.dev$/.test(host) || host === 'localhost' || host === '127.0.0.1') return '/api/turn';
    return 'https://korean-hani.pages.dev/api/turn';
  }

  /* ───────── 대화 만들기 ───────── */
  function passageObj(q) {
    return q.passage || null;
  }
  function passageText(p) {
    if (!p) return '';
    var out = [];
    if (p.title) out.push(p.title + (p.by ? ' — ' + p.by : ''));
    (p.lines || []).forEach(function (l) {
      if (l !== '') out.push(l);
    });
    if (p.note) out.push(p.note);
    return out.join('\n');
  }

  function episode(q, o) {
    o = o || {};
    var band = App.interviewBand ? App.interviewBand(q) : 'high';
    if (band === 'all') band = o.band || 'high';
    var sc = q.type === '장면' && q.scene ? q.scene : null;
    var p = passageObj(q);
    return {
      id: q.id,
      title: q.title,
      band: band,
      strand: o.strand || (App.strandOf ? App.strandOf(q) : 'show'),
      role: o.role || (sc && sc.role) || '하니',
      setup: sc ? sc.setup || '' : o.setup || '',
      open: q.q,
      probes: q.follow || [],
      look: q.look || '',
      passage: passageText(p),
      passageObj: p,
      maxTurns: o.maxTurns || TURNS[band] || 4,
      place: sc ? sc.place : o.place || '',
      item: q.item || q,
    };
  }

  /* 서버에 보내는 모양(계약 그대로) */
  function serverEp(ep) {
    return { id: ep.id, band: ep.band, strand: ep.strand, role: ep.role, setup: ep.setup, open: ep.open, probes: ep.probes, look: ep.look, passage: ep.passage, maxTurns: ep.maxTurns };
  }

  /* ───────── 작은 도구 ───────── */
  function pickMime(video) {
    if (!window.MediaRecorder || !MediaRecorder.isTypeSupported) return '';
    var list = video ? ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'] : ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
    for (var i = 0; i < list.length; i++) {
      try {
        if (MediaRecorder.isTypeSupported(list[i])) return list[i];
      } catch (e) {}
    }
    return '';
  }
  function fileExt(mime) {
    return /mp4/.test(mime) ? 'mp4' : /ogg/.test(mime) ? 'ogg' : 'webm';
  }
  function blobToBase64(blob) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () {
        var s = String(r.result || '');
        resolve(s.slice(s.indexOf(',') + 1));
      };
      r.onerror = function () {
        reject(r.error);
      };
      r.readAsDataURL(blob);
    });
  }
  function koreanVoice() {
    return !!(App.tts && App.tts.supported && App.tts.hasKorean && App.tts.hasKorean());
  }

  /* 한 줄 읽어 주기. 읽어 주는 한국어 목소리가 없으면 자막 길이에 맞춰 기다린다. */
  function speakLine(text, done) {
    var fin = false;
    var tm = null;
    var plain = App.plain ? App.plain(text) : String(text);
    function end() {
      if (fin) return;
      fin = true;
      clearTimeout(tm);
      if (done) done();
    }
    if (koreanVoice()) {
      App.tts.speak(plain, { rate: 0.92, onend: end });
    } else {
      tm = setTimeout(end, Math.max(1400, 800 + plain.length * 150));
    }
    return {
      cancel: function () {
        if (fin) return;
        fin = true;
        clearTimeout(tm);
        if (App.tts) App.tts.stop();
      },
      skip: function () {
        if (fin) return;
        if (App.tts) App.tts.stop();
        end();
      },
    };
  }

  /* 대화 전체를 차례로 들려준다: lines = [{ who, text, url? }] */
  function play(lines, ui) {
    ui = ui || {};
    var i = -1;
    var stopped = false;
    var tm = null;
    var cur = null;
    var audio = null;
    function later(fn, ms) {
      tm = setTimeout(fn, ms);
    }
    function next() {
      if (stopped) return;
      i++;
      if (i >= lines.length) {
        if (ui.onDone) ui.onDone();
        return;
      }
      var ln = lines[i];
      if (ui.onLine) ui.onLine(i, ln);
      function timed() {
        later(next, 1000 + String(ln.text || '').length * 70);
      }
      if (ln.who === 'hani') {
        cur = speakLine(ln.text, function () {
          later(next, 300);
        });
      } else if (ln.url) {
        audio = new Audio(ln.url);
        audio.onended = function () {
          audio = null;
          later(next, 300);
        };
        audio.onerror = function () {
          audio = null;
          timed();
        };
        var p = audio.play();
        if (p && p.catch)
          p.catch(function () {
            audio = null;
            if (!stopped) timed();
          });
      } else timed();
    }
    next();
    return {
      stop: function () {
        stopped = true;
        clearTimeout(tm);
        if (cur) cur.cancel();
        cur = null;
        if (audio) {
          audio.onended = audio.onerror = null;
          try {
            audio.pause();
          } catch (e) {}
          audio = null;
        }
        if (App.tts) App.tts.stop();
      },
    };
  }

  /* ───────── 보이는 조각(제시문 · 어른이 볼 것 · 예시) ───────── */
  function passageBox(p) {
    var body = h('div', { class: 'tk-passage' });
    if (p.title) body.appendChild(h('p', { class: 'tk-passage-title' }, p.title, p.by ? h('small', null, ' ' + p.by) : null));
    (p.lines || []).forEach(function (l) {
      body.appendChild(l === '' ? h('span', { class: 'box-gap' }) : h('p', { html: App.fmt(l) }));
    });
    if (p.note) body.appendChild(h('p', { class: 'tk-note', html: App.fmt(p.note) }));
    return body;
  }
  function lookBlock(item) {
    var box = h('div', { class: 'tk-look' });
    if (item.look) box.appendChild(h('p', { html: App.fmt(item.look) }));
    if (item.points && item.points.length)
      box.appendChild(
        h(
          'ul',
          null,
          item.points.map(function (p) {
            return h('li', { html: App.fmt(p.text) });
          })
        )
      );
    return box;
  }

  var MIC =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="2.5" width="6" height="12" rx="3" fill="currentColor"/><path d="M5.5 11.2a6.5 6.5 0 0 0 13 0M12 17.8v3.2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  var WAVE = '<span class="wave" aria-label="내 목소리"><i></i><i></i><i></i><i></i><i></i></span>';

  /* 아이 말에서 한마디를 고른다(서버가 keep 을 안 주었을 때) */
  function pickKeep(texts) {
    var best = '';
    texts.forEach(function (t) {
      String(t || '')
        .replace(/([.!?。])\s+/g, '$1\n')
        .split(/\n+/)
        .forEach(function (s) {
          s = s.trim();
          if (s.length > best.length && s.length <= 90) best = s;
        });
    });
    if (!best && texts.length) best = String(texts[0] || '').trim().slice(0, 80);
    return best;
  }

  /* ───────── 대화 화면 ───────── */
  function mount(host, eps, opts) {
    opts = opts || {};
    if (!Array.isArray(eps)) eps = [eps];
    var gone = false;
    var timers = [];
    var urls = [];
    var idx = 0;
    var ep = eps[0];
    var hist = []; // 서버에 보내는 { who, text }
    var turns = []; // 저장하는 { who, text, blob?, mime?, sec? }
    var meN = 0;
    var probeIdx = 0;
    var results = [];
    var solo = false;
    var inputMode = CAN_REC ? 'voice' : 'text';
    var wantVideo = CAN_REC && memo.pref.get('mode') === 'video';
    var stream = null;
    var keepStream = true; // false 면 차례마다 마이크를 놓았다가 다시 잡는다(아래 설명)
    var actx = null;
    var vrec = null;
    var vchunks = [];
    var videoBlob = null;
    var videoMime = '';
    var speech = null; // 지금 읽어 주는 것
    var player = null; // 처음부터 듣기
    var lis = null; // 지금 듣는 중인 것
    var fetchCtl = null;
    var lastSay = '';
    var epStart = 0;
    var phase = 'intro';

    function later(fn, ms) {
      var t = setTimeout(function () {
        if (!gone) fn();
      }, ms);
      timers.push(t);
      return t;
    }

    /* ── 틀 ── */
    var hani = h('div', { class: 'tk-hani', html: App.cat.sit({ mood: 'smile', live: true, state: 'idle', class: 'hani' }) });
    var bg = h('div', { class: 'tk-bg' });
    var roleTag = h('span', { class: 'tk-role' });
    var pBtn = h('button', { type: 'button', class: 'tk-pbtn', onclick: function () { togglePass(); } }, '제시문');
    var closeBtn = h('button', { type: 'button', class: 'tk-x', 'aria-label': '닫기', onclick: close }, '×');
    var selfView = null;
    var stage = h('div', { class: 'tk-stage' }, bg, hani, h('div', { class: 'tk-top' }, roleTag, h('span', { class: 'tk-top-r' }, pBtn, closeBtn)));

    var titleEl = h('p', { class: 'tk-title' });
    var bubMe = h('div', { class: 'tk-bub is-me', hidden: true });
    var bubHani = h('div', { class: 'tk-bub is-hani', hidden: true });
    var bubs = h('div', { class: 'tk-bubs' }, titleEl, bubMe, bubHani);

    var modeBox = null;
    if (CAN_REC) {
      modeBox = h('div', { class: 'tk-mode', role: 'group', 'aria-label': '녹음 방식' });
      [['audio', '소리만'], ['video', '영상으로']].forEach(function (m) {
        modeBox.appendChild(
          h('button', { type: 'button', 'data-k': m[0], onclick: function () { memo.pref.set('mode', m[0]); wantVideo = m[0] === 'video'; markMode(); } }, m[1])
        );
      });
    }
    function markMode() {
      if (!modeBox) return;
      modeBox.querySelectorAll('button').forEach(function (b) {
        var on = (b.getAttribute('data-k') === 'video') === wantVideo;
        b.classList.toggle('is-on', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    }
    markMode();

    var startBtn = h('button', { type: 'button', class: 'tk-start', onclick: start }, '시작');
    var mic = h('button', { type: 'button', class: 'tk-mic', 'data-s': 'hani', 'aria-label': '말하기', onclick: onMic, html: MIC + '<i class="ring"></i>' });
    var typeBox = h('textarea', { class: 'tk-text', rows: 2, placeholder: '여기에 써요', 'aria-label': '내 말', onkeydown: function (e) { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); sendText(); } } });
    var sendBtn = h('button', { type: 'button', class: 'tk-send', onclick: sendText, 'aria-label': '보내기' }, '보내기');
    var typeForm = h('div', { class: 'tk-type', hidden: true }, typeBox, sendBtn);
    var ctl = h('div', { class: 'tk-ctl' }, modeBox, startBtn, mic, typeForm);

    var endBox = h('div', { class: 'tk-end', hidden: true });
    var bottom = h('div', { class: 'tk-bottom' }, bubs, ctl, endBox);

    var passPanel = h('div', { class: 'tk-pass', hidden: true });
    var inner = h('div', { class: 'tk-in' }, stage, bottom, passPanel);
    var root = h('div', { class: 'tk is-intro', 'data-phase': 'intro', 'data-input': inputMode }, inner);
    host.appendChild(root);
    document.body.classList.add('talk-mode');

    function svg() {
      return hani.querySelector('svg');
    }
    function setState(s) {
      var el = svg();
      if (el) el.setAttribute('data-state', s);
      root.setAttribute('data-state', s);
    }
    function setMic(s) {
      mic.setAttribute('data-s', s);
    }
    function setPhase(p) {
      phase = p;
      root.setAttribute('data-phase', p);
      root.classList.toggle('is-intro', p === 'intro');
    }
    function pop(el, text, html) {
      el.hidden = false;
      if (html != null) el.innerHTML = html;
      else el.textContent = text;
      el.classList.remove('is-new');
      void el.offsetWidth;
      el.classList.add('is-new');
    }
    function showHani(text) {
      bubHani.classList.remove('is-dim');
      pop(bubHani, text);
    }
    function showMe(text) {
      if (text) pop(bubMe, text);
      else pop(bubMe, '', WAVE);
    }

    /* ── 제시문 ── */
    function togglePass(on) {
      if (!ep.passageObj) return;
      var open = on == null ? passPanel.hidden : on;
      passPanel.hidden = !open;
      pBtn.classList.toggle('is-on', open);
    }
    function buildPass() {
      passPanel.innerHTML = '';
      if (!ep.passageObj) return;
      passPanel.appendChild(passageBox(ep.passageObj));
      passPanel.appendChild(
        h('button', { type: 'button', class: 'tk-pass-x', onclick: function () {
          togglePass(false);
          if (gate) {
            gate = false;
            buildPass();
            begin();
          }
        } }, gate ? '다 읽었어요' : '닫기')
      );
    }

    /* ── 장면 ── */
    function dress(first) {
      var place = App.scenes.pick(ep);
      function put() {
        bg.innerHTML = App.scenes.art(place);
        roleTag.textContent = ep.role;
        titleEl.textContent = ep.title;
        pBtn.hidden = !ep.passageObj;
        buildPass();
        bg.classList.remove('is-swap');
      }
      if (first) return put();
      bg.classList.add('is-swap');
      later(put, 380);
    }

    /* ── 마이크 ── */
    function closeStream() {
      if (stream)
        stream.getTracks().forEach(function (t) {
          t.stop();
        });
      stream = null;
    }
    function getMic(cb) {
      if (stream && stream.getAudioTracks().length && stream.getAudioTracks()[0].readyState === 'live') return cb(stream);
      if (!CAN_REC) return cb(null);
      function ok(st) {
        if (gone) {
          st.getTracks().forEach(function (t) {
            t.stop();
          });
          return;
        }
        stream = st;
        cb(st);
      }
      function audioOnly() {
        navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }).then(ok, function () {
          if (!gone) cb(null);
        });
      }
      if (wantVideo) navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true }, video: { facingMode: 'user', width: { ideal: 640 } } }).then(ok, audioOnly);
      else audioOnly();
    }

    function toTextMode() {
      inputMode = 'text';
      root.setAttribute('data-input', 'text');
      closeStream();
    }

    /* ── 시작 ── */
    function start() {
      if (phase !== 'intro') return;
      startBtn.disabled = true;
      togglePass(false);
      if (actx === null && AC) {
        try {
          actx = new AC();
          if (actx.resume) actx.resume();
        } catch (e) {
          actx = false;
        }
      }
      if (App.tts && App.tts.supported && window.speechSynthesis) {
        /* 소리를 켜는 자리: 눌렀을 때 한 번 소리를 열어 둔다 */
        try {
          window.speechSynthesis.resume();
        } catch (e) {}
      }
      function go() {
        if (gone) return;
        setPhase('run');
        bubs.classList.add('is-run');
        if (stream && stream.getVideoTracks().length) beginVideo();
        /* 아이폰: 마이크가 켜진 채로 읽어 주면 소리가 작아지는 일이 알려져 있다. 소리만 쓸 때는 차례마다 마이크를 놓았다가
           듣기 시작할 때 다시 잡는다(허락은 이미 받아 두었으니 다시 묻지 않는 것이 보통이다). 영상은 얼굴이 계속 필요해서 그대로 둔다.
           실기기에서는 확인하지 못했다. */
        keepStream = !(IOS && !(stream && stream.getVideoTracks().length));
        if (!keepStream && inputMode === 'voice') closeStream();
        runEp(0);
      }
      if (inputMode === 'text') return go();
      getMic(function (st) {
        if (gone) return;
        if (!st) toTextMode();
        go();
      });
    }

    /* 영상: 대화 전체를 한 번에 찍는다(실패하면 조용히 소리만) */
    function beginVideo() {
      try {
        var vm = pickMime(true);
        vrec = vm ? new MediaRecorder(stream, { mimeType: vm }) : new MediaRecorder(stream);
        vchunks = [];
        vrec.ondataavailable = function (e) {
          if (e.data && e.data.size) vchunks.push(e.data);
        };
        vrec.start(1000);
        selfView = h('video', { class: 'tk-self', playsinline: true, autoplay: true, muted: true, 'aria-hidden': 'true' });
        selfView.muted = true;
        selfView.srcObject = stream;
        stage.appendChild(selfView);
        var pr = selfView.play();
        if (pr && pr.catch) pr.catch(function () {});
      } catch (e) {
        vrec = null;
        if (selfView) selfView.remove();
        selfView = null;
        stream.getVideoTracks().forEach(function (t) {
          t.stop();
          stream.removeTrack(t);
        });
      }
    }
    function endVideo(cb) {
      if (selfView) {
        selfView.srcObject = null;
        selfView.remove();
        selfView = null;
      }
      if (!vrec || vrec.state === 'inactive') return cb();
      var r = vrec;
      vrec = null;
      var done = false;
      function fin() {
        if (done) return;
        done = true;
        videoMime = r.mimeType || 'video/webm';
        if (vchunks.length) {
          videoBlob = new Blob(vchunks, { type: videoMime });
          videoMime = videoBlob.type || videoMime;
        }
        cb();
      }
      r.onstop = fin;
      try {
        r.stop();
      } catch (e) {
        fin();
      }
      later(fin, 2000);
    }

    /* ── 대화 한 편 ── */
    function runEp(i) {
      idx = i;
      ep = eps[i];
      hist = [];
      turns = [];
      meN = 0;
      probeIdx = 0;
      epStart = Date.now();
      bubMe.hidden = true;
      bubMe.innerHTML = '';
      bubHani.hidden = true;
      dress(i === 0);
      /* 이어진 국어 공책 단원 정보를 미리 부른다(끝 화면에서 쓴다) */
      var it = ep.item;
      if (it && it.unit && App.unitById && !App.unitById(it.unit) && App.loadUnitFiles) {
        var m = /^(\d+-\d)-/.exec(it.unit);
        if (m) App.loadUnitFiles([m[1]]);
      }
      if (i > 0 && ep.passageObj) {
        /* 이어 묻는 자리에서 제시문이 나오면, 다 읽었다고 누를 때까지 기다린다 */
        gate = true;
        buildPass();
        togglePass(true);
        return;
      }
      begin();
    }
    var gate = false;
    function begin() {
      later(
        function () {
          function ask() {
            sayHani(ep.open, function () {
              hist.push({ who: 'hani', text: ep.open });
              turns.push({ who: 'hani', text: ep.open });
              listenTurn(false);
            });
          }
          if (ep.setup) sayHani(ep.setup, ask);
          else ask();
        },
        idx === 0 ? 250 : 500
      );
    }

    function sayHani(text, done) {
      if (gone) return;
      lastSay = text;
      setState('talk');
      setMic('hani');
      mic.disabled = false;
      showHani(text);
      speech = speakLine(text, function () {
        speech = null;
        if (gone) return;
        setState('idle');
        done();
      });
    }

    function onMic() {
      if (phase !== 'run') return;
      if (speech) return speech.skip(); // 하니 말을 건너뛰고 바로 말하기
      if (lis) lis.tap();
    }

    /* ── 듣기 ── */
    function listenTurn(reprompted) {
      if (gone) return;
      if (inputMode === 'text') return listenText();
      setState('listen');
      setMic('listen');
      var cap = (CAP[ep.band] || 90) * 1000;
      getMic(function (st) {
        if (gone) return;
        if (!st) {
          toTextMode();
          return listenText();
        }
        var mime = pickMime(false);
        var astream = st.getAudioTracks().length ? new MediaStream(st.getAudioTracks()) : st;
        var rec = null;
        var chunks = [];
        try {
          rec = mime ? new MediaRecorder(astream, { mimeType: mime }) : new MediaRecorder(astream);
          rec.ondataavailable = function (e) {
            if (e.data && e.data.size) chunks.push(e.data);
          };
          rec.start();
        } catch (e) {
          rec = null;
        }
        if (!rec) {
          toTextMode();
          return listenText();
        }
        var t0 = Date.now();
        var src = null;
        var an = null;
        var buf = null;
        if (actx) {
          try {
            if (actx.state === 'suspended' && actx.resume) actx.resume();
            src = actx.createMediaStreamSource(astream);
            an = actx.createAnalyser();
            an.fftSize = 1024;
            buf = new Float32Array(an.fftSize);
            src.connect(an);
          } catch (e) {
            an = null;
          }
        }
        /* 조용함 판정: 처음 0.3초로 바닥 소음을 재고, 그보다 뚜렷이 큰 소리가 0.3초 넘게 있으면 말한 것으로 본다.
           바닥은 조용해질 때마다 내려가며 따라간다. 말한 뒤 2초 조용하면 끝난 것으로 본다. */
        var calN = 0;
        var calSum = 0;
        var floor = 0.002;
        var loudMs = 0;
        var spoke = false;
        var lastLoud = 0;
        var last = Date.now();
        var finished = false;
        var poll = null;

        function stopRec(cb) {
          var fin = false;
          function done() {
            if (fin) return;
            fin = true;
            cb(chunks.length ? new Blob(chunks, { type: rec.mimeType || mime || 'audio/webm' }) : null);
          }
          if (rec.state === 'inactive') return done();
          rec.onstop = done;
          try {
            rec.stop();
          } catch (e) {
            done();
          }
          setTimeout(done, 1500);
        }
        function teardown() {
          clearInterval(poll);
          lis = null;
          mic.style.setProperty('--lv', 0);
          try {
            if (src) src.disconnect();
          } catch (e) {}
          if (!keepStream) closeStream();
        }
        function end(why) {
          if (finished) return;
          finished = true;
          var sec = Math.max(1, Math.round((Date.now() - t0) / 1000));
          teardown();
          stopRec(function (blob) {
            if (gone) return;
            if (!spoke && why !== 'tap-long') {
              /* 아무 말도 안 했으면 보내지 않는다 */
              if (why === 'quiet') {
                sayHani(lastSay, function () {
                  listenTurn(true);
                });
              } else listenTurn(reprompted);
              return;
            }
            if (!blob) return listenTurn(reprompted);
            submit({ blob: blob, mime: blob.type || mime, sec: sec });
          });
        }
        lis = {
          tap: function () {
            if (spoke) end('tap');
            else if (Date.now() - t0 > 3000) end('tap-long');
          },
        };
        poll = setInterval(function () {
          if (gone || finished) return;
          var now = Date.now();
          var dt = now - last;
          last = now;
          var rms = 0;
          if (an) {
            an.getFloatTimeDomainData(buf);
            var s = 0;
            for (var k = 0; k < buf.length; k++) s += buf[k] * buf[k];
            rms = Math.sqrt(s / buf.length);
          } else if (now - t0 > 700) {
            /* 소리 크기를 잴 수 없으면 눌러서 끝낸다 */
            spoke = true;
            lastLoud = now;
          }
          mic.style.setProperty('--lv', Math.min(1, rms * 7).toFixed(3));
          if (now - t0 < 300) {
            calN++;
            calSum += rms;
            floor = Math.max(0.0005, calSum / calN);
          } else if (an) {
            if (rms < floor) floor = floor * 0.8 + rms * 0.2;
            else if (rms < floor * 1.5 + 0.004) floor = floor * 0.995 + rms * 0.005;
            var thr = Math.max(floor * 2.5, floor + 0.01, 0.012);
            if (rms > thr) {
              loudMs += dt;
              lastLoud = now;
              if (loudMs >= 300) spoke = true;
            } else loudMs = Math.max(0, loudMs - dt * 0.5);
          }
          if (spoke && now - lastLoud >= QUIET_MS) return end('silence');
          if (!spoke && !reprompted && now - t0 >= WAIT_MS) return end('quiet');
          if (now - t0 >= cap) return end('cap');
        }, 50);
      });
    }

    function listenText() {
      setState('listen');
      setMic('hani');
      typeForm.hidden = false;
      typeBox.value = '';
      typeBox.disabled = false;
      sendBtn.disabled = false;
      try {
        typeBox.focus();
      } catch (e) {}
      lis = {
        tap: function () {},
      };
    }
    function sendText() {
      if (phase !== 'run' || typeForm.hidden) return;
      var t = typeBox.value.trim();
      if (!t) return;
      typeForm.hidden = true;
      lis = null;
      submit({ text: t });
    }

    /* ── 보내고 받기 ── */
    function submit(payload) {
      if (gone) return;
      setState('think');
      setMic('think');
      bubHani.classList.add('is-dim');
      if (solo) return later(function () { local(payload); }, 600);
      var body = { ep: serverEp(ep), history: hist.slice() };
      var prep = payload.blob
        ? blobToBase64(payload.blob).then(function (b) {
            body.audio = b;
            body.mime = payload.mime;
          })
        : Promise.resolve().then(function () {
            body.text = payload.text;
          });
      var timer = null;
      prep
        .then(function () {
          if (gone) throw new Error('gone');
          fetchCtl = window.AbortController ? new AbortController() : null;
          timer = setTimeout(function () {
            if (fetchCtl) fetchCtl.abort();
          }, API_MS);
          var p = fetch(apiUrl(), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: fetchCtl ? fetchCtl.signal : undefined });
          if (!fetchCtl)
            p = Promise.race([
              p,
              new Promise(function (_, rej) {
                setTimeout(function () {
                  rej(new Error('timeout'));
                }, API_MS);
              }),
            ]);
          return p;
        })
        .then(function (r) {
          clearTimeout(timer);
          if (!r.ok) throw new Error('http ' + r.status);
          return r.json();
        })
        .then(function (res) {
          if (gone) return;
          if (!res || typeof res !== 'object' || (typeof res.say !== 'string' && !res.unclear)) throw new Error('shape');
          fetchCtl = null;
          heard(payload, res);
        })
        .catch(function (err) {
          clearTimeout(timer);
          fetchCtl = null;
          if (gone || (err && err.message === 'gone')) return;
          /* 서버가 안 되면 그 대화 동안은 다시 부르지 않고 혼자 하기로 내려간다 */
          solo = true;
          local(payload);
        });
    }

    function addMe(payload, text) {
      meN++;
      var t = { who: 'me', text: text || '' };
      if (payload.blob) {
        t.blob = payload.blob;
        t.mime = payload.mime;
        t.sec = payload.sec;
      } else t.sec = Math.max(1, Math.round(String(text).length / 4));
      turns.push(t);
      hist.push({ who: 'me', text: t.text });
      return t;
    }

    /* 서버가 받아 적은 말 */
    function heard(payload, res) {
      if (res.unclear || (!String(res.heard || '').trim() && payload.blob)) {
        return later(function () {
          sayHani(res.say && res.unclear ? res.say : AGAIN, function () {
            listenTurn(true);
          });
        }, 300);
      }
      var text = String(res.heard || payload.text || '').trim();
      addMe(payload, text);
      showMe(text);
      setState('listen'); // 들었다: 귀를 기울인 채 잠깐
      var hold = Math.max(1000, Math.min(2400, 700 + text.length * 25));
      later(function () {
        setState('think');
        later(function () {
          var finish = res.end || meN >= ep.maxTurns;
          var say = String(res.say || '').trim() || (finish ? CLOSING : MORE);
          if (finish) {
            var keep = String(res.keep || '').trim() || pickKeep(turnTexts());
            return sayHani(say, function () {
              hist.push({ who: 'hani', text: say });
              turns.push({ who: 'hani', text: say });
              endEp(keep);
            });
          }
          sayHani(say, function () {
            hist.push({ who: 'hani', text: say });
            turns.push({ who: 'hani', text: say });
            listenTurn(false);
          });
        }, 650);
      }, hold);
    }

    /* 혼자 하기: 받아 적기 없이 문항의 follow 를 차례로 묻는다 */
    function local(payload) {
      if (gone) return;
      var text = payload.text || '';
      addMe(payload, text);
      showMe(text);
      setState('listen');
      later(function () {
        setState('think');
        later(function () {
          var probe = ep.probes[probeIdx++];
          var finish = meN >= ep.maxTurns || !probe;
          var say = finish ? CLOSING : probe;
          sayHani(say, function () {
            hist.push({ who: 'hani', text: say });
            turns.push({ who: 'hani', text: say });
            if (finish) endEp(pickKeep(turnTexts()));
            else listenTurn(false);
          });
        }, 650);
      }, 1100);
    }

    function turnTexts() {
      return turns
        .filter(function (t) {
          return t.who === 'me' && t.text;
        })
        .map(function (t) {
          return t.text;
        });
    }

    /* ── 한 편이 끝남 ── */
    function endEp(keep) {
      if (gone) return;
      var sec = 0;
      turns.forEach(function (t) {
        if (t.who === 'me') sec += t.sec || 0;
      });
      var res = { ep: ep, turns: turns.slice(), keep: keep, convId: '' };
      if (meN > 0) {
        memo.log.save(ep.id, sec);
        var conv = {
          id: 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
          epId: ep.id,
          title: ep.title,
          band: ep.band,
          strand: ep.strand,
          at: Date.now(),
          turns: turns.map(function (t, i) {
            var o = { who: t.who, text: t.text };
            if (t.blob) o.clip = i;
            return o;
          }),
          keep: keep,
          pinned: false,
          solo: solo || undefined,
        };
        var clips = [];
        turns.forEach(function (t, i) {
          if (t.blob) clips.push({ i: i, blob: t.blob, mime: t.mime });
        });
        res.convId = conv.id;
        try {
          memo.voice.save(conv, clips).catch(function () {});
        } catch (e) {}
      }
      results.push(res);
      if (idx + 1 < eps.length) {
        setState('idle');
        return later(function () {
          runEp(idx + 1);
        }, 400);
      }
      showEnd();
    }

    /* ── 맺음 ── */
    function showEnd() {
      togglePass(false);
      setPhase('end');
      setState('idle');
      closeStream();
      endVideo(function () {
        if (gone) return;
        buildEnd();
      });
      if (actx && actx.close) {
        try {
          actx.close();
        } catch (e) {}
        actx = false;
      }
      /* 영상을 기다리는 동안 먼저 보여 준다 */
      buildEnd();
    }

    var endBuilt = false;
    var videoRow = null;
    function lineUrl(t) {
      if (!t.blob) return '';
      if (!t.url) {
        t.url = URL.createObjectURL(t.blob);
        urls.push(t.url);
      }
      return t.url;
    }

    function buildEnd() {
      if (endBuilt) {
        /* 영상이 늦게 만들어졌으면 줄만 더한다 */
        if (videoBlob && videoRow && !videoRow.firstChild) fillVideo();
        return;
      }
      endBuilt = true;
      bubs.hidden = true;
      ctl.hidden = true;
      endBox.hidden = false;
      endBox.innerHTML = '';
      var many = results.length > 1;
      var keeps = h('div', { class: 'tk-keeps' + (many ? ' is-many' : '') });
      results.forEach(function (r) {
        if (!r.keep) return;
        keeps.appendChild(h('figure', { class: 'tk-keep' }, h('blockquote', null, r.keep), many ? h('figcaption', null, r.ep.title) : null));
      });
      if (keeps.childNodes.length) endBox.appendChild(keeps);

      var acts = h('div', { class: 'tk-acts' });
      var replay = h('button', { type: 'button', class: 'tk-btn is-main', onclick: replayAll }, '처음부터 듣기');
      var pinned = false;
      var pinBtn = h('button', { type: 'button', class: 'tk-btn', onclick: function () {
        pinned = !pinned;
        pinBtn.classList.toggle('is-on', pinned);
        pinBtn.textContent = pinned ? '간직했어요' : '간직하기';
        results.forEach(function (r) {
          if (r.convId) memo.voice.setPinned(r.convId, pinned).catch(function () {});
        });
      } }, '간직하기');
      acts.appendChild(replay);
      acts.appendChild(pinBtn);
      if (opts.onNext) acts.appendChild(h('button', { type: 'button', class: 'tk-btn is-go', onclick: opts.onNext }, opts.nextLabel || '다음'));
      endBox.appendChild(acts);
      videoRow = h('div', { class: 'tk-video' });
      endBox.appendChild(videoRow);
      if (videoBlob) fillVideo();

      /* 더 아래: 접힌 채로 */
      var more = h('div', { class: 'tk-more' });
      var withLook = results.filter(function (r) {
        return r.ep.item && (r.ep.item.look || (r.ep.item.points && r.ep.item.points.length));
      });
      if (withLook.length) {
        var d = h('details', { class: 'tk-fold' }, h('summary', null, '어른이 볼 것'));
        withLook.forEach(function (r) {
          if (many) d.appendChild(h('p', { class: 'tk-fold-h' }, r.ep.title));
          d.appendChild(lookBlock(r.ep.item));
        });
        more.appendChild(d);
      }
      var withSample = results.filter(function (r) {
        return r.ep.item && r.ep.item.sample;
      });
      if (withSample.length) {
        var d2 = h('details', { class: 'tk-fold' }, h('summary', null, '이렇게 말할 수도 있어요'));
        withSample.forEach(function (r) {
          if (many) d2.appendChild(h('p', { class: 'tk-fold-h' }, r.ep.title));
          d2.appendChild(h('div', { class: 'tk-sample', html: App.fmt(r.ep.item.sample) }));
        });
        more.appendChild(d2);
      }
      var units = [];
      results.forEach(function (r) {
        var u = r.ep.item && r.ep.item.unit && App.unitById ? App.unitById(r.ep.item.unit) : null;
        if (u && units.indexOf(u) < 0) units.push(u);
      });
      if (units.length) {
        var d3 = h('details', { class: 'tk-fold' }, h('summary', null, '이어진 국어 공책'));
        units.forEach(function (u) {
          d3.appendChild(h('a', { class: 'tk-unit', href: 'handbook.html#/u/' + u.id }, App.semName(u, true) + ' · ' + u.title));
        });
        more.appendChild(d3);
      }
      if (more.childNodes.length) endBox.appendChild(more);
    }

    function fillVideo() {
      if (!videoRow || !videoBlob) return;
      var url = URL.createObjectURL(videoBlob);
      urls.push(url);
      var vid = h('video', { controls: true, playsinline: true, src: url, class: 'tk-vid', hidden: true });
      var open = h('button', { type: 'button', class: 'tk-btn is-quiet', onclick: function () {
        vid.hidden = !vid.hidden;
        open.textContent = vid.hidden ? '영상 보기' : '영상 접기';
        if (!vid.hidden) {
          try {
            vid.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
          } catch (e) {}
        }
      } }, '영상 보기');
      videoRow.appendChild(open);
      videoRow.appendChild(h('a', { class: 'tk-btn is-quiet', href: url, download: '국어하니-영상-' + new Date().toISOString().slice(0, 10) + '.' + fileExt(videoMime) }, '내려받기'));
      videoRow.appendChild(vid);
    }

    /* 처음부터 듣기: 하니 말은 읽어 주고, 내 말은 내 녹음으로 */
    function replayAll() {
      if (player) return;
      var lines = [];
      results.forEach(function (r) {
        r.turns.forEach(function (t) {
          lines.push({ who: t.who, text: t.text, url: t.who === 'me' ? lineUrl(t) : '' });
        });
      });
      endBox.hidden = true;
      bubs.hidden = false;
      bubs.classList.add('is-replay');
      titleEl.hidden = true;
      bubMe.hidden = true;
      bubHani.hidden = true;
      var stopBtn = h('button', { type: 'button', class: 'tk-btn is-quiet tk-replay-stop', onclick: back }, '그만 듣기');
      bubs.appendChild(stopBtn);
      function back() {
        if (player) player.stop();
        player = null;
        stopBtn.remove();
        bubs.classList.remove('is-replay');
        bubs.hidden = true;
        bubMe.hidden = true;
        bubHani.hidden = true;
        endBox.hidden = false;
        setState('idle');
      }
      player = play(lines, {
        onLine: function (i, ln) {
          if (ln.who === 'hani') {
            setState('talk');
            bubHani.classList.remove('is-dim');
            pop(bubHani, ln.text);
          } else {
            setState('listen');
            if (ln.text) pop(bubMe, ln.text);
            else pop(bubMe, '', WAVE);
          }
        },
        onDone: back,
      });
    }

    /* ── 닫기와 정리 ── */
    function close() {
      if (opts.onClose) opts.onClose();
      else location.hash = '#/';
    }

    function destroy() {
      if (gone) return;
      gone = true;
      timers.forEach(clearTimeout);
      timers = [];
      if (speech) speech.cancel();
      if (player) player.stop();
      if (lis && lis.tap) lis = null;
      if (fetchCtl) {
        try {
          fetchCtl.abort();
        } catch (e) {}
      }
      if (vrec && vrec.state !== 'inactive') {
        try {
          vrec.onstop = null;
          vrec.stop();
        } catch (e) {}
      }
      vrec = null;
      if (selfView) {
        selfView.srcObject = null;
        selfView.remove();
      }
      closeStream();
      if (actx && actx.close) {
        try {
          actx.close();
        } catch (e) {}
      }
      actx = false;
      if (App.tts) App.tts.stop();
      urls.splice(0).forEach(function (u) {
        URL.revokeObjectURL(u);
      });
      document.body.classList.remove('talk-mode');
      root.remove();
    }

    /* ── 처음 모습 ── */
    dress(true);
    togglePass(!!ep.passageObj); // 제시문이 있으면 시작 전에 펼쳐 보인다
    setState('idle');
    setMic('hani');
    return { destroy: destroy };
  }

  App.dialog = { episode: episode, mount: mount, play: play, speakLine: speakLine, passageBox: passageBox, lookBlock: lookBlock, pickMime: pickMime, TURNS: TURNS };
})();
