/* 말로 답하기
   App.oral.mount(el, item, { passage:true, onNext:fn, compact:false })
   누르면 바로 답변 시간이 흐르고, 말한 것은 받아 적고 녹음한다. 끝내면 요소 점검 · 꼬리 질문 · 예시 답변.
   답변과 녹음은 이 기기에만 둔다(받아쓰기는 브라우저의 음성 인식을 쓴다). */
(function () {
  var App = (window.App = window.App || {});
  var h = App.h;

  var KEY = ((App.config && App.config.storageKey) || 'gugeo-ragdoll.v1') + '.interview';
  var Rec = window.SpeechRecognition || window.webkitSpeechRecognition;

  function readAll() {
    try {
      return JSON.parse(localStorage.getItem(KEY)) || {};
    } catch (e) {
      return {};
    }
  }
  var log = {
    all: readAll,
    get: function (id) {
      return readAll()[id] || null;
    },
    /* again 이 참이면 같은 연습을 고쳐 적는 것이라 횟수를 늘리지 않는다 */
    save: function (id, r, again) {
      var d = readAll();
      var old = d[id] || { count: 0 };
      d[id] = { count: old.count + (again ? 0 : 1), last: Date.now(), got: r.got, total: r.total, sec: r.sec };
      try {
        localStorage.setItem(KEY, JSON.stringify(d));
      } catch (e) {}
    },
  };

  function mmss(s) {
    var neg = s < 0;
    s = Math.abs(Math.round(s));
    return (neg ? '+' : '') + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  }
  function norm(t) {
    return String(t || '').replace(/\s+/g, '');
  }
  function guessHit(p, text) {
    var keys = p.keys || [];
    var t = norm(text);
    var hit = keys.filter(function (k) {
      return t.indexOf(norm(k)) >= 0;
    }).length;
    return keys.length ? hit >= Math.min(2, keys.length) || (keys.length <= 2 && hit >= 1) : false;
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

  function mount(el, item, opts) {
    opts = opts || {};
    var timer = null;
    var t0 = 0;
    var rec = null;
    var media = null;
    var stream = null;
    var chunks = [];
    var audioUrl = null;
    var live = false;

    var root = h('div', { class: 'or' + (opts.compact ? ' is-compact' : '') });
    if (opts.passage !== false && item.passage) root.appendChild(passageBox(item.passage));
    root.appendChild(h('p', { class: 'or-q', html: App.fmt(item.q) }));
    var stage = h('div', { class: 'or-stage' });
    root.appendChild(stage);
    el.appendChild(root);

    function stopAll() {
      if (timer) clearInterval(timer);
      timer = null;
      live = false;
      if (rec) {
        try {
          rec.onend = null;
          rec.stop();
        } catch (e) {}
        rec = null;
      }
      if (media && media.state !== 'inactive') {
        try {
          media.stop();
        } catch (e) {}
      } else if (stream) {
        stream.getTracks().forEach(function (t) {
          t.stop();
        });
        stream = null;
      }
    }

    /* ── 시작 전: 버튼 하나 ── */
    function ready() {
      stage.innerHTML = '';
      stage.appendChild(
        h(
          'div',
          { class: 'or-start' },
          h('button', { type: 'button', class: 'or-mic', onclick: function () { answer(true); }, 'aria-label': '말로 답하기 시작' }, h('span', { class: 'or-mic-dot' }), h('b', null, mmss(item.time))),
          h('button', { type: 'button', class: 'or-text-link', onclick: function () { answer(false); } }, '글로 쓰기')
        )
      );
    }

    /* ── 답하는 중 ── */
    function answer(voice) {
      stage.innerHTML = '';
      var clock = h('b', { class: 'or-clock' }, mmss(item.time));
      var box = h('textarea', { class: 'or-answer', rows: opts.compact ? 5 : 7, placeholder: voice ? '' : '답을 쓰세요' });
      var stop = h('button', { type: 'button', class: 'or-mic is-live', onclick: finish, 'aria-label': '답변 끝내기' }, h('span', { class: 'or-mic-stop' }), clock);
      stage.appendChild(h('div', { class: 'or-start' }, stop));
      stage.appendChild(box);
      t0 = Date.now();
      timer = setInterval(function () {
        var left = item.time - (Date.now() - t0) / 1000;
        clock.textContent = mmss(left);
        stop.classList.toggle('is-over', left < 0);
      }, 250);
      if (App.tts) App.tts.stop();
      if (voice) startMic(box);
      else box.focus();

      function finish() {
        var sec = Math.round((Date.now() - t0) / 1000);
        stopAll();
        var text = box.value.trim();
        setTimeout(function () {
          review(text, sec);
        }, media ? 250 : 0);
      }
    }

    function startMic(box) {
      live = true;
      if (navigator.mediaDevices && window.MediaRecorder) {
        navigator.mediaDevices
          .getUserMedia({ audio: true })
          .then(function (s) {
            if (!live) return s.getTracks().forEach(function (t) { t.stop(); });
            stream = s;
            chunks = [];
            media = new MediaRecorder(s);
            media.ondataavailable = function (e) {
              if (e.data && e.data.size) chunks.push(e.data);
            };
            media.onstop = function () {
              if (audioUrl) URL.revokeObjectURL(audioUrl);
              audioUrl = chunks.length ? URL.createObjectURL(new Blob(chunks, { type: media.mimeType || 'audio/webm' })) : null;
              if (stream) stream.getTracks().forEach(function (t) { t.stop(); });
              stream = null;
            };
            media.start();
          })
          .catch(function () {
            box.placeholder = '마이크를 쓸 수 없어요. 글로 답하세요.';
            box.focus();
          });
      }
      if (!Rec) {
        box.placeholder = '녹음 중이에요. 받아쓰기가 안 되는 브라우저라 글은 직접 써야 해요.';
        return;
      }
      var base = '';
      var finalText = '';
      try {
        rec = new Rec();
        rec.lang = 'ko-KR';
        rec.continuous = true;
        rec.interimResults = true;
        rec.onresult = function (e) {
          var interim = '';
          for (var i = e.resultIndex; i < e.results.length; i++) {
            if (e.results[i].isFinal) finalText += e.results[i][0].transcript.trim() + ' ';
            else interim += e.results[i][0].transcript;
          }
          box.value = base + finalText + interim;
        };
        rec.onend = function () {
          if (!live) return;
          base = box.value.replace(/\s*$/, ' ');
          finalText = '';
          try {
            rec.start();
          } catch (e) {}
        };
        rec.start();
      } catch (e) {
        rec = null;
      }
    }

    /* ── 돌아보기 ── */
    function review(text, sec) {
      stage.innerHTML = '';
      var over = sec > item.time;
      stage.appendChild(h('p', { class: 'or-used' + (over ? ' is-over' : '') }, mmss(sec) + ' / ' + mmss(item.time)));
      if (text) stage.appendChild(h('p', { class: 'or-mine' }, text));
      if (audioUrl) stage.appendChild(h('audio', { controls: true, src: audioUrl, class: 'or-audio' }));

      var boxes = [];
      var score = h('b', { class: 'or-score' });
      var list = h(
        'ul',
        { class: 'or-points' },
        item.points.map(function (p) {
          var cb = h('input', { type: 'checkbox' });
          cb.checked = guessHit(p, text);
          cb.addEventListener('change', update);
          boxes.push(cb);
          return h('li', null, h('label', null, cb, h('span', { html: App.fmt(p.text) })));
        })
      );
      function got() {
        return boxes.filter(function (b) {
          return b.checked;
        }).length;
      }
      var saved = false;
      function update() {
        score.textContent = got() + ' / ' + boxes.length;
        log.save(item.id, { got: got(), total: boxes.length, sec: sec }, saved);
        saved = true;
      }
      stage.appendChild(h('div', { class: 'or-check' }, list, score));
      update();

      var more = h('div', { class: 'or-more' });
      var fi = 0;
      var fBtn = h('button', { type: 'button', class: 'btn small ghost', onclick: function () {
        var fq = item.follow[fi++];
        var p = h('p', { class: 'or-fq', html: App.fmt(fq) });
        more.insertBefore(p, fBtn);
        if (App.tts) App.tts.speak(App.plain ? App.plain(fq) : fq, { el: p });
        if (fi >= item.follow.length) fBtn.remove();
      } }, '꼬리 질문');
      if (item.follow.length) more.appendChild(fBtn);
      var sample = h('div', { class: 'or-sample', hidden: true, html: App.fmt(item.sample) });
      more.appendChild(h('button', { type: 'button', class: 'btn small ghost', onclick: function () { sample.hidden = !sample.hidden; } }, '예시 답변'));
      more.appendChild(sample);
      stage.appendChild(more);

      var acts = h('div', { class: 'or-acts' }, h('button', { type: 'button', class: 'btn small ghost', onclick: ready }, '다시'));
      if (opts.onNext) acts.appendChild(h('button', { type: 'button', class: 'btn', onclick: opts.onNext }, '다음 →'));
      stage.appendChild(acts);
    }

    ready();
    return {
      destroy: function () {
        stopAll();
        if (audioUrl) URL.revokeObjectURL(audioUrl);
      },
    };
  }

  App.oral = { mount: mount, log: log };
})();
