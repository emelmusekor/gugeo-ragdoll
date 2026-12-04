/* 말로 답하기 (면접)
   App.oral.mount(el, item, { passage:true, onNext:fn, compact:false })
   버튼을 누르면 답변 시간이 흐르고 녹음(또는 영상)한다. 답을 끝내면 꼬리 질문이 차례로 이어지고,
   다 끝나면 내 답을 다시 보고 듣는다. 점수는 매기지 않는다.
   녹음과 영상은 이 기기 밖으로 나가지 않고 저장하지도 않는다(받아쓰기는 브라우저의 음성 인식을 쓴다).

   모의 면접처럼 화면을 직접 짜는 쪽은 아래 조각을 쓴다.
   App.oral.session(wantVideo)      → 마이크(와 카메라)를 한 번 받아 여러 차례에 걸쳐 쓰고 마지막에 놓는다
   App.oral.capture(el, sess, o)    → 답하는 화면만. o = { time, compact, onDone(turn) }
   App.oral.turnBlock(turn, label)  → 돌아보기에서 한 차례의 시간 · 녹음/영상 · 받아 적은 글 */
(function () {
  var App = (window.App = window.App || {});
  var h = App.h;

  var KEY = ((App.config && App.config.storageKey) || 'hani.v1') + '.interview';
  var Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
  /* 휴대 기기는 녹음과 받아쓰기를 같이 켜면 서로 마이크를 빼앗는 일이 있어 녹음만 한다 */
  var MOBILE = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');
  var CAN_RECORD = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
  var FOLLOW_TIME = 60;

  function readJSON(key, fallback) {
    try {
      var v = JSON.parse(localStorage.getItem(key));
      return v == null ? fallback : v;
    } catch (e) {
      return fallback;
    }
  }
  function writeJSON(key, v) {
    try {
      localStorage.setItem(key, JSON.stringify(v));
    } catch (e) {}
  }
  function plainObject(v) {
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  }
  function aliases() {
    return App.interviewAlias || {};
  }

  /* ───────── 기록: { 문항 id: { count, last, sec } } ───────── */
  function readAll() {
    var raw = plainObject(readJSON(KEY, {}));
    var d = {};
    Object.keys(raw).forEach(function (id) {
      var r = plainObject(raw[id]);
      d[id] = { count: Number(r.count) || 0, last: Number(r.last) || 0, sec: Number(r.sec) || 0 };
    });
    /* 합치기 전의 id 로 남은 기록은 지금 id 에 더해서 읽는다 */
    var al = aliases();
    Object.keys(al).forEach(function (old) {
      if (!d[old]) return;
      var to = al[old];
      var t = d[to] || { count: 0, last: 0, sec: 0 };
      var o = d[old];
      d[to] = { count: t.count + o.count, last: Math.max(t.last, o.last), sec: o.last > t.last ? o.sec : t.sec };
      delete d[old];
    });
    return d;
  }
  var log = {
    all: readAll,
    get: function (id) {
      return readAll()[id] || null;
    },
    save: function (id, sec) {
      var raw = plainObject(readJSON(KEY, {}));
      var old = plainObject(raw[id]);
      raw[id] = { count: (Number(old.count) || 0) + 1, last: Date.now(), sec: sec };
      writeJSON(KEY, raw);
    },
  };

  /* ───────── 내 답: { 문항 id: { text, at } } ───────── */
  var NOTE_KEY = KEY + '.answers';
  var notes = {
    all: function () {
      var raw = plainObject(readJSON(NOTE_KEY, {}));
      var d = {};
      Object.keys(raw).forEach(function (id) {
        var n = plainObject(raw[id]);
        if (typeof n.text === 'string' && n.text) d[id] = { text: n.text, at: Number(n.at) || 0 };
      });
      var al = aliases();
      Object.keys(al).forEach(function (old) {
        if (!d[old]) return;
        var to = al[old];
        if (!d[to] || d[to].at < d[old].at) d[to] = d[old];
        delete d[old];
      });
      return d;
    },
    get: function (id) {
      return notes.all()[id] || null;
    },
    set: function (id, text) {
      var raw = plainObject(readJSON(NOTE_KEY, {}));
      text = String(text || '').trim().slice(0, 3000);
      if (text) raw[id] = { text: text, at: Date.now() };
      else delete raw[id];
      /* 이 문항으로 합쳐진 옛 id 의 답도 함께 비운다 */
      var al = aliases();
      Object.keys(al).forEach(function (old) {
        if (al[old] === id) delete raw[old];
      });
      writeJSON(NOTE_KEY, raw);
    },
  };

  /* ───────── 모의 면접 기록: [{ at, ids, sec }] (최근 30번) ───────── */
  var MOCK_KEY = KEY + '.mocks';
  var mocks = {
    all: function () {
      var l = readJSON(MOCK_KEY, []);
      return Array.isArray(l) ? l : [];
    },
    add: function (rec) {
      var l = mocks.all();
      l.unshift({ at: Date.now(), ids: rec.ids, sec: rec.sec });
      writeJSON(MOCK_KEY, l.slice(0, 30));
    },
  };

  /* ───────── 고른 값: { mode: 'audio' | 'video', band } ───────── */
  var PREF_KEY = ((App.config && App.config.storageKey) || 'hani.v1') + '.pref';
  var pref = {
    get: function (k) {
      return plainObject(readJSON(PREF_KEY, {}))[k];
    },
    set: function (k, v) {
      var d = plainObject(readJSON(PREF_KEY, {}));
      d[k] = v;
      writeJSON(PREF_KEY, d);
    },
  };

  function dayText(ms) {
    var d = new Date(ms);
    return d.getMonth() + 1 + '월 ' + d.getDate() + '일';
  }

  function mmss(s) {
    var neg = s < 0;
    s = Math.abs(Math.round(s));
    return (neg ? '+' : '') + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  }

  function passageBox(p) {
    var body = h('div', { class: 'or-passage' });
    if (p.title) body.appendChild(h('p', { class: 'or-passage-title' }, p.title, p.by ? h('small', null, ' ' + p.by) : null));
    (p.lines || []).forEach(function (l) {
      body.appendChild(l === '' ? h('span', { class: 'box-gap' }) : h('p', { html: App.fmt(l) }));
    });
    if (p.note) body.appendChild(h('p', { class: 'or-note', html: App.fmt(p.note) }));
    return body;
  }

  /* 기기가 다룰 수 있는 녹화 형식(iOS Safari 는 mp4, 나머지는 webm) */
  function pickMime(video) {
    if (!window.MediaRecorder || !MediaRecorder.isTypeSupported) return '';
    var list = video
      ? ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4']
      : ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
    for (var i = 0; i < list.length; i++) {
      try {
        if (MediaRecorder.isTypeSupported(list[i])) return list[i];
      } catch (e) {}
    }
    return '';
  }

  /* ───────── 마이크(와 카메라)를 받아 두는 곳 ─────────
     첫 답에서 한 번 받아 꼬리 질문까지 쓰고, 돌아보기에서 놓는다. 영상을 골라도 카메라를 못 쓰면 소리만으로 내려간다. */
  function session(wantVideo) {
    var s = {
      stream: null,
      video: false,
      wantVideo: !!wantVideo,
      urls: [],
      dead: false,
      open: function (cb) {
        if (s.stream) return cb(true);
        if (!CAN_RECORD) return cb(false);
        function ok(st) {
          /* 허락을 기다리는 사이 화면을 떠났으면 받은 마이크를 바로 놓는다 */
          if (s.dead) {
            st.getTracks().forEach(function (t) {
              t.stop();
            });
            return;
          }
          s.stream = st;
          s.video = st.getVideoTracks().length > 0;
          cb(true);
        }
        function audioOnly() {
          navigator.mediaDevices.getUserMedia({ audio: true }).then(ok, function () {
            cb(false);
          });
        }
        if (s.wantVideo) navigator.mediaDevices.getUserMedia({ audio: true, video: { facingMode: 'user' } }).then(ok, audioOnly);
        else audioOnly();
      },
      close: function () {
        if (s.stream)
          s.stream.getTracks().forEach(function (t) {
            t.stop();
          });
        s.stream = null;
        s.video = false;
      },
      dropUrls: function () {
        s.urls.splice(0).forEach(function (u) {
          URL.revokeObjectURL(u);
        });
      },
      destroy: function () {
        s.dead = true;
        s.close();
        s.dropUrls();
      },
    };
    return s;
  }

  /* ───────── 답하는 화면 ─────────
     시계와 멈춤 버튼만 보인다(영상이면 내 얼굴이 작게 보인다). 받아 적은 글은 끝난 뒤에만 보여 준다.
     글 칸은 마이크를 못 쓸 때만 나온다.
     capture(el, sess, { time, compact, onDone }) → { destroy() }
     onDone({ text, sec, time, url, video, mime }) */
  function capture(el, sess, o) {
    var live = true;
    var gone = false;
    var timer = null;
    var t0 = 0;
    var rec = null;
    var media = null;
    var chunks = [];
    var said = { base: '', fin: '', interim: '' };
    var box = null;
    var preview = null;
    var mime = '';

    if (App.tts) App.tts.stop();
    var clock = h('b', { class: 'or-clock' }, mmss(o.time));
    var stop = h('button', { type: 'button', class: 'or-mic is-live' + (o.compact ? ' is-small' : ''), onclick: finish, 'aria-label': '답변 끝내기' }, h('span', { class: 'or-mic-stop' }), clock);
    var holder = h('div', { class: 'or-start' }, stop);
    el.appendChild(holder);

    function tick() {
      t0 = Date.now();
      timer = setInterval(function () {
        var left = o.time - (Date.now() - t0) / 1000;
        clock.textContent = mmss(left);
        stop.classList.toggle('is-over', left < 0);
      }, 250);
    }
    function listen() {
      if (!Rec || MOBILE) return;
      try {
        rec = new Rec();
        rec.lang = 'ko-KR';
        rec.continuous = true;
        rec.interimResults = true;
        rec.onresult = function (e) {
          said.interim = '';
          for (var i = e.resultIndex; i < e.results.length; i++) {
            if (e.results[i].isFinal) said.fin += e.results[i][0].transcript.trim() + ' ';
            else said.interim += e.results[i][0].transcript;
          }
        };
        rec.onerror = function (e) {
          if (e && (e.error === 'not-allowed' || e.error === 'service-not-allowed' || e.error === 'network' || e.error === 'audio-capture')) rec = null;
        };
        rec.onend = function () {
          if (!live || !rec) return;
          said.base += said.fin + said.interim + ' ';
          said.fin = said.interim = '';
          try {
            rec.start();
          } catch (e) {}
        };
        rec.start();
      } catch (e) {
        rec = null;
      }
    }
    function write() {
      box = h('textarea', { class: 'or-answer', rows: o.compact ? 5 : 7, placeholder: '마이크를 쓸 수 없어요. 글로 답하세요.', 'aria-label': '내 답변' });
      el.appendChild(box);
      box.focus();
      tick();
    }
    function begin() {
      if (sess.video) {
        preview = h('video', { class: 'or-self', playsinline: true, autoplay: true, 'aria-hidden': 'true' });
        preview.muted = true;
        preview.srcObject = sess.stream;
        holder.appendChild(preview);
        try {
          var pr = preview.play();
          if (pr && pr.catch) pr.catch(function () {});
        } catch (e) {}
      }
      mime = pickMime(sess.video);
      try {
        try {
          media = mime ? new MediaRecorder(sess.stream, { mimeType: mime }) : new MediaRecorder(sess.stream);
        } catch (e) {
          media = new MediaRecorder(sess.stream);
        }
        media.ondataavailable = function (e) {
          if (e.data && e.data.size) chunks.push(e.data);
        };
        media.start();
      } catch (e) {
        media = null;
      }
      /* 녹음기를 못 만들고 받아쓰기도 없으면 글 칸으로 내려간다 */
      if (!media && (!Rec || MOBILE)) {
        if (preview) {
          preview.srcObject = null;
          preview.remove();
          preview = null;
        }
        return write();
      }
      listen();
      tick();
    }

    sess.open(function (ok) {
      if (!live) return;
      if (ok) begin();
      else write();
    });

    function stopListen() {
      if (rec) {
        try {
          rec.onend = null;
          rec.stop();
        } catch (e) {}
      }
    }
    function cleanup() {
      if (preview) {
        preview.srcObject = null;
        preview.remove();
      }
      holder.remove();
      if (box) box.remove();
    }

    function finish() {
      if (!live) return;
      live = false;
      if (timer) clearInterval(timer);
      var sec = t0 ? Math.max(1, Math.round((Date.now() - t0) / 1000)) : 0;
      stop.disabled = true;
      stopListen();
      var settled = false;
      function done(url, type) {
        if (settled) return;
        settled = true;
        /* 마지막 말이 받아 적힐 틈을 조금 둔다 */
        setTimeout(function () {
          if (gone) {
            if (url) URL.revokeObjectURL(url);
            return;
          }
          var text = box ? box.value.trim() : (said.base + said.fin + said.interim).replace(/\s+/g, ' ').trim();
          cleanup();
          if (url) sess.urls.push(url);
          if (o.onDone) o.onDone({ text: text, sec: sec, time: o.time, url: url || null, video: !!url && /^video\//.test(type || ''), mime: type || '' });
        }, 200);
      }
      if (media && media.state !== 'inactive') {
        media.onstop = function () {
          var type = media.mimeType || mime || (sess.video ? 'video/webm' : 'audio/webm');
          done(chunks.length ? URL.createObjectURL(new Blob(chunks, { type: type })) : null, type);
        };
        try {
          media.stop();
        } catch (e) {
          done(null);
        }
        setTimeout(function () {
          done(null);
        }, 2500);
      } else done(null);
    }

    return {
      destroy: function () {
        gone = true;
        if (!live) return;
        live = false;
        if (timer) clearInterval(timer);
        stopListen();
        if (media && media.state !== 'inactive') {
          try {
            media.onstop = null;
            media.stop();
          } catch (e) {}
        }
        cleanup();
      },
    };
  }

  /* 영상(또는 소리)을 고르는 두 칸 */
  function modePicker() {
    if (!CAN_RECORD) return null;
    var wrap = h('div', { class: 'or-mode', role: 'group', 'aria-label': '녹음 방식' });
    var opts = [
      { key: 'audio', label: '소리만' },
      { key: 'video', label: '영상으로' },
    ];
    function mark() {
      var cur = pref.get('mode') === 'video' ? 'video' : 'audio';
      wrap.querySelectorAll('button').forEach(function (b) {
        b.classList.toggle('is-on', b.dataset.key === cur);
        b.setAttribute('aria-pressed', b.dataset.key === cur ? 'true' : 'false');
      });
    }
    opts.forEach(function (o) {
      wrap.appendChild(
        h('button', { type: 'button', dataset: { key: o.key }, onclick: function () { pref.set('mode', o.key); mark(); } }, o.label)
      );
    });
    mark();
    return wrap;
  }
  function wantsVideo() {
    return CAN_RECORD && pref.get('mode') === 'video';
  }

  function fileExt(mime) {
    return /mp4/.test(mime) ? 'mp4' : /ogg/.test(mime) ? 'ogg' : 'webm';
  }

  /* 돌아보기에서 한 차례: 쓴 시간 · 녹음 또는 영상 · 내려받기 · 받아 적은 글 */
  function turnBlock(t, label) {
    var box = h('div', { class: 'or-turn' });
    if (label) box.appendChild(h('p', { class: 'or-turn-q', html: App.fmt(label) }));
    box.appendChild(h('p', { class: 'or-used' }, mmss(t.sec)));
    if (t.url) {
      box.appendChild(t.video ? h('video', { controls: true, playsinline: true, src: t.url, class: 'or-video' }) : h('audio', { controls: true, src: t.url, class: 'or-audio' }));
      box.appendChild(h('a', { class: 'or-text-link or-save', href: t.url, download: '국어하니-' + (t.video ? '영상' : '녹음') + '-' + new Date().toISOString().slice(0, 10) + '.' + fileExt(t.mime) }, '내려받기'));
    }
    if (t.text) box.appendChild(h('p', { class: 'or-mine' }, t.text));
    else if (!t.url) box.appendChild(h('p', { class: 'or-mine is-empty' }, '남은 답이 없어요.'));
    return box;
  }

  /* 면접관이 보는 것 · 답에 있으면 좋은 것(체크 없음) */
  function lookBlock(item) {
    var box = h('div', { class: 'or-look' });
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

  function sampleBlock(item) {
    if (!item.sample) return null;
    var sample = h('div', { class: 'or-sample', hidden: true, html: App.fmt(item.sample) });
    return h(
      'div',
      { class: 'or-more' },
      h('button', { type: 'button', class: 'btn small ghost', onclick: function () { sample.hidden = !sample.hidden; } }, item.type === '장면' ? '이렇게 말할 수도 있어요' : '예시 답변'),
      sample
    );
  }

  /* 장면 문항의 돌아보기: 곁에서 듣는 어른이 볼 것은 작게 접어 둔다 */
  function adultBlock(item) {
    var look = lookBlock(item);
    if (!look.childNodes.length) return null;
    return h('details', { class: 'sc-adult' }, h('summary', null, '어른이 볼 것'), look);
  }

  var SPEAKER =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.2L12 5.6v12.8l-4.8-3.9H4z" fill="currentColor"/><path d="M15.2 8.6a4.8 4.8 0 0 1 0 6.8M17.6 6.2a8.2 8.2 0 0 1 0 11.6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';

  /* ───────── 문항 하나: 시작 → 답하기 → 꼬리 질문 → 돌아보기 ───────── */
  function mount(el, item, opts) {
    opts = opts || {};
    var isScene = item.type === '장면' && item.scene;
    var followTime = Math.min(FOLLOW_TIME, item.time || FOLLOW_TIME);
    var asks = [{ q: item.q, time: item.time }].concat(
      (item.follow || []).map(function (f) {
        return { q: f, time: followTime };
      })
    );
    var gone = false;
    var hearId = 0;
    var turns = [];
    var sess = session(false);
    var cap = null;

    var root = h('div', { class: 'or' + (opts.compact ? ' is-compact' : '') + (item.passage && opts.passage !== false ? ' has-passage' : '') + (isScene ? ' is-scene' + (item.grade && item.grade <= 2 ? ' is-small-kid' : '') : '') });
    var setupEl = null;
    if (isScene && App.scenes) {
      root.appendChild(App.scenes.view(item));
      setupEl = h('p', { class: 'sc-setup', html: App.fmt(item.scene.setup || '') });
      root.appendChild(setupEl);
    }
    if (opts.passage !== false && item.passage) root.appendChild(passageBox(item.passage));
    var qEl = h('p', { class: 'or-q', html: App.fmt(item.q) });
    root.appendChild(qEl);
    var stage = h('div', { class: 'or-stage' });
    root.appendChild(stage);
    el.appendChild(root);

    /* ── 장면: 상황과 질문을 소리로 읽어 준다 ── */
    function listen(done) {
      var id = ++hearId;
      function next() {
        if (id !== hearId || gone) return;
        if (done) done();
      }
      if (!App.tts || !App.tts.supported) return next();
      App.tts.speak(App.plain(item.scene.setup || ''), {
        el: setupEl,
        onend: function () {
          if (id !== hearId || gone) return;
          App.tts.speak(App.plain(item.q), { el: qEl, onend: next });
        },
      });
    }
    function pin(on) {
      root.classList.toggle('is-pinned', !!(isScene && on));
    }
    function hear() {
      pin(true);
      stage.innerHTML = '';
      var go = h('button', { type: 'button', class: 'sc-go', 'aria-label': '이야기 듣기', html: SPEAKER });
      go.addEventListener('click', function () {
        go.classList.add('is-on');
        go.disabled = true;
        listen(function () {
          ready(0);
        });
      });
      stage.appendChild(h('div', { class: 'or-start' }, go));
    }

    /* ── 질문을 받고 답하기 전 ── */
    function ready(step) {
      pin(true);
      stage.innerHTML = '';
      if (step === 0) {
        turns = [];
        sess.dropUrls();
      }
      qEl.classList.toggle('is-asked', step > 0);
      var ask = asks[step];
      if (step > 0) {
        var fq = h('p', { class: 'or-fq', html: App.fmt(ask.q) });
        stage.appendChild(fq);
        if (App.tts) App.tts.speak(App.plain ? App.plain(ask.q) : ask.q, { el: fq });
      }
      var start = h(
        'div',
        { class: 'or-start' },
        h('button', { type: 'button', class: 'or-mic', onclick: function () { answer(step); }, 'aria-label': '답변 시작' }, h('span', { class: 'or-mic-dot' }), h('b', null, mmss(ask.time))),
        step > 0 ? h('button', { type: 'button', class: 'or-text-link', onclick: review }, '여기까지') : null
      );
      stage.appendChild(start);
      if (step === 0 && isScene) {
        var again = h('button', { type: 'button', class: 'sc-again', 'aria-label': '다시 듣기', html: SPEAKER });
        again.addEventListener('click', function () {
          listen(null);
        });
        start.appendChild(again);
      }
      if (step === 0) {
        var mp = modePicker();
        if (mp) start.appendChild(mp);
        var old = notes.get(item.id);
        /* 답하기 전에는 접어 둔다. 먼저 말해 보고, 그다음에 견준다. */
        if (old) stage.appendChild(h('details', { class: 'or-old' }, h('summary', null, '지난번 내 답 · ' + dayText(old.at)), h('p', { class: 'or-mine' }, old.text)));
      }
    }

    /* ── 답하는 중 ── */
    function answer(step) {
      hearId++;
      pin(true);
      var ask = asks[step];
      if (step === 0) sess.wantVideo = wantsVideo();
      var old = stage.querySelector('.or-start');
      if (old) old.remove();
      var oldNote = stage.querySelector('.or-old');
      if (oldNote) oldNote.remove();
      cap = capture(stage, sess, {
        time: ask.time,
        compact: opts.compact,
        onDone: function (r) {
          cap = null;
          r.q = ask.q;
          turns.push(r);
          if (step + 1 < asks.length) ready(step + 1);
          else review();
        },
      });
    }

    /* ── 돌아보기 ── */
    function review() {
      hearId++;
      pin(false);
      sess.close();
      if (App.tts) App.tts.stop();
      stage.innerHTML = '';
      qEl.classList.remove('is-asked');
      if (!turns.length) return ready(0);
      log.save(
        item.id,
        turns.reduce(function (a, t) {
          return a + t.sec;
        }, 0)
      );

      var before = notes.get(item.id);
      var first = turns[0];
      if (first.text) notes.set(item.id, first.text);

      var mine = h('div', { class: 'or-turns' });
      turns.forEach(function (t, i) {
        mine.appendChild(turnBlock(t, i ? t.q : null));
      });
      stage.appendChild(mine);
      if (before && first.text && before.text !== first.text) {
        stage.appendChild(h('details', { class: 'or-old' }, h('summary', null, '지난번 답과 견주기 · ' + dayText(before.at)), h('p', { class: 'or-mine' }, before.text)));
      }
      var adult = isScene ? adultBlock(item) : null;
      stage.appendChild(isScene ? adult || h('span') : lookBlock(item));
      var sample = sampleBlock(item);
      if (sample) stage.appendChild(sample);

      var acts = h('div', { class: 'or-acts' }, h('button', { type: 'button', class: 'btn small ghost', onclick: function () { ready(0); } }, '다시'));
      if (opts.onNext) acts.appendChild(h('button', { type: 'button', class: 'btn', onclick: opts.onNext }, '다음'));
      stage.appendChild(acts);
    }

    if (isScene) hear();
    else ready(0);
    return {
      destroy: function () {
        gone = true;
        if (cap) cap.destroy();
        cap = null;
        sess.destroy();
        if (App.tts) App.tts.stop();
      },
    };
  }

  App.oral = {
    mount: mount,
    session: session,
    capture: capture,
    turnBlock: turnBlock,
    lookBlock: lookBlock,
    sampleBlock: sampleBlock,
    adultBlock: adultBlock,
    passageBox: passageBox,
    modePicker: modePicker,
    wantsVideo: wantsVideo,
    log: log,
    notes: notes,
    mocks: mocks,
    pref: pref,
    dayText: dayText,
    mmss: mmss,
    FOLLOW_TIME: FOLLOW_TIME,
  };
})();
