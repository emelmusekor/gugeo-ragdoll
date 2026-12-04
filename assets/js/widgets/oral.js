/* 말로 답하기 (면접)
   App.oral.mount(el, item, { passage:true, onNext:fn, compact:false })
   버튼을 누르면 답변 시간이 흐르고 녹음한다. 답을 끝내면 꼬리 질문이 차례로 이어지고,
   다 끝나면 내 답을 다시 듣고 면접관이 보는 것 · 예시 답변을 본다. 점수는 매기지 않는다.
   녹음은 이 기기 밖으로 나가지 않는다(받아쓰기는 브라우저의 음성 인식을 쓴다). */
(function () {
  var App = (window.App = window.App || {});
  var h = App.h;

  var KEY = ((App.config && App.config.storageKey) || 'gugeo-ragdoll.v1') + '.interview';
  var Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
  /* 휴대 기기는 녹음과 받아쓰기를 같이 켜면 서로 마이크를 빼앗는 일이 있어 녹음만 한다 */
  var MOBILE = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');
  var CAN_RECORD = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
  var FOLLOW_TIME = 60;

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
    save: function (id, sec) {
      var d = readAll();
      d[id] = { count: ((d[id] || {}).count || 0) + 1, last: Date.now(), sec: sec };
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
    var asks = [{ q: item.q, time: item.time }].concat(
      (item.follow || []).map(function (f) {
        return { q: f, time: FOLLOW_TIME };
      })
    );
    var turns = []; // 답한 차례마다 { q, time, sec, text, url }
    var urls = [];
    var stream = null;
    var stopTurn = null; // 답하는 중이면 그 차례를 거두는 함수

    var root = h('div', { class: 'or' + (opts.compact ? ' is-compact' : '') });
    if (opts.passage !== false && item.passage) root.appendChild(passageBox(item.passage));
    var qEl = h('p', { class: 'or-q', html: App.fmt(item.q) });
    root.appendChild(qEl);
    var stage = h('div', { class: 'or-stage' });
    root.appendChild(stage);
    el.appendChild(root);

    function dropStream() {
      if (stream)
        stream.getTracks().forEach(function (t) {
          t.stop();
        });
      stream = null;
    }
    function dropUrls() {
      urls.splice(0).forEach(function (u) {
        URL.revokeObjectURL(u);
      });
    }

    /* ── 질문을 받고 답하기 전 ── */
    function ready(step) {
      stage.innerHTML = '';
      if (step === 0) {
        turns = [];
        dropUrls();
      }
      qEl.classList.toggle('is-asked', step > 0);
      var ask = asks[step];
      if (step > 0) {
        var fq = h('p', { class: 'or-fq', html: App.fmt(ask.q) });
        stage.appendChild(fq);
        if (App.tts) App.tts.speak(App.plain ? App.plain(ask.q) : ask.q, { el: fq });
      }
      stage.appendChild(
        h(
          'div',
          { class: 'or-start' },
          h('button', { type: 'button', class: 'or-mic', onclick: function () { answer(step); }, 'aria-label': '답변 시작' }, h('span', { class: 'or-mic-dot' }), h('b', null, mmss(ask.time))),
          step > 0 ? h('button', { type: 'button', class: 'or-text-link', onclick: review }, '여기까지') : null
        )
      );
    }

    /* ── 답하는 중 ── */
    function answer(step) {
      var ask = asks[step];
      var timer = null;
      var t0 = 0;
      var live = true;
      var rec = null;
      var media = null;
      var chunks = [];
      var said = { base: '', fin: '', interim: '' };
      var box = null; // 마이크를 못 쓸 때만 나오는 글 칸

      if (App.tts) App.tts.stop();
      var old = stage.querySelector('.or-start');
      if (old) old.remove();
      var clock = h('b', { class: 'or-clock' }, mmss(ask.time));
      var stop = h('button', { type: 'button', class: 'or-mic is-live', onclick: finish, 'aria-label': '답변 끝내기' }, h('span', { class: 'or-mic-stop' }), clock);
      var holder = h('div', { class: 'or-start' }, stop);
      stage.appendChild(holder);

      function tick() {
        t0 = Date.now();
        timer = setInterval(function () {
          var left = ask.time - (Date.now() - t0) / 1000;
          clock.textContent = mmss(left);
          stop.classList.toggle('is-over', left < 0);
        }, 250);
      }
      function write(msg) {
        box = h('textarea', { class: 'or-answer', rows: opts.compact ? 5 : 7, placeholder: msg });
        stage.appendChild(box);
        box.focus();
        tick();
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
          rec.onend = function () {
            if (!live) return;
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
      function record() {
        try {
          media = new MediaRecorder(stream);
          media.ondataavailable = function (e) {
            if (e.data && e.data.size) chunks.push(e.data);
          };
          media.start();
        } catch (e) {
          media = null;
        }
        listen();
        tick();
      }

      if (stream) record();
      else if (!CAN_RECORD) write('이 브라우저에서는 마이크를 쓸 수 없어요. 글로 답하세요.');
      else
        navigator.mediaDevices
          .getUserMedia({ audio: true })
          .then(function (s) {
            if (!live) {
              s.getTracks().forEach(function (t) {
                t.stop();
              });
              return;
            }
            stream = s;
            record();
          })
          .catch(function () {
            if (live) write('마이크를 쓸 수 없어요. 글로 답하세요.');
          });

      function finish() {
        if (!live) return;
        live = false;
        stopTurn = null;
        if (timer) clearInterval(timer);
        var sec = t0 ? Math.round((Date.now() - t0) / 1000) : 0;
        if (rec) {
          try {
            rec.onend = null;
            rec.stop();
          } catch (e) {}
        }
        var text = box ? box.value.trim() : (said.base + said.fin + said.interim).replace(/\s+/g, ' ').trim();
        function next(url) {
          if (url) urls.push(url);
          turns.push({ q: ask.q, time: ask.time, sec: sec, text: text, url: url });
          if (step + 1 < asks.length) ready(step + 1);
          else review();
        }
        if (media && media.state !== 'inactive') {
          media.onstop = function () {
            next(chunks.length ? URL.createObjectURL(new Blob(chunks, { type: media.mimeType || 'audio/webm' })) : null);
          };
          media.stop();
        } else next(null);
      }
      /* 화면을 떠날 때: 다음으로 넘기지 않고 조용히 거둔다 */
      stopTurn = function () {
        live = false;
        if (timer) clearInterval(timer);
        if (rec) {
          try {
            rec.onend = null;
            rec.stop();
          } catch (e) {}
        }
        if (media && media.state !== 'inactive') {
          try {
            media.onstop = null;
            media.stop();
          } catch (e) {}
        }
      };
    }

    /* ── 돌아보기 ── */
    function review() {
      dropStream();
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

      var mine = h('div', { class: 'or-turns' });
      turns.forEach(function (t, i) {
        mine.appendChild(
          h(
            'div',
            { class: 'or-turn' },
            i ? h('p', { class: 'or-turn-q', html: App.fmt(t.q) }) : null,
            h('p', { class: 'or-used' + (t.sec > t.time ? ' is-over' : '') }, mmss(t.sec) + ' / ' + mmss(t.time)),
            t.url ? h('audio', { controls: true, src: t.url, class: 'or-audio' }) : null,
            t.text ? h('p', { class: 'or-mine' }, t.text) : null
          )
        );
      });
      stage.appendChild(mine);

      stage.appendChild(
        h(
          'div',
          { class: 'or-look' },
          item.look ? h('p', { html: App.fmt(item.look) }) : null,
          h(
            'ul',
            null,
            item.points.map(function (p) {
              return h('li', { html: App.fmt(p.text) });
            })
          )
        )
      );

      if (item.sample) {
        var sample = h('div', { class: 'or-sample', hidden: true, html: App.fmt(item.sample) });
        stage.appendChild(h('div', { class: 'or-more' }, h('button', { type: 'button', class: 'btn small ghost', onclick: function () { sample.hidden = !sample.hidden; } }, '예시 답변'), sample));
      }

      var acts = h('div', { class: 'or-acts' }, h('button', { type: 'button', class: 'btn small ghost', onclick: function () { ready(0); } }, '다시'));
      if (opts.onNext) acts.appendChild(h('button', { type: 'button', class: 'btn', onclick: opts.onNext }, '다음 →'));
      stage.appendChild(acts);
    }

    ready(0);
    return {
      destroy: function () {
        if (stopTurn) stopTurn();
        dropStream();
        dropUrls();
        if (App.tts) App.tts.stop();
      },
    };
  }

  App.oral = { mount: mount, log: log };
})();
