/* 말로 답하기(면접 연습)
   App.oral.mount(el, item, opts)
     item  : App.interview 로 등록한 문항
     opts  : { passage:true(제시문 보이기), autoRead:false(열자마자 질문 읽기), autoStart:false(바로 준비 시간 시작),
               onDone:function(result){}, compact:false }
   흐름: 질문 → 준비 시간 → 답변 시간(말로: 받아쓰기·녹음 / 글로: 입력) → 돌아보기(요소 점검 · 꼬리 질문 · 예시 답변)
   녹음과 답변은 서버로 보내지 않습니다. 받아쓰기는 브라우저가 제공하는 음성 인식을 씁니다. */
(function () {
  var App = (window.App = window.App || {});
  var h = App.h;

  var KEY = ((App.config && App.config.storageKey) || 'gugeo-ragdoll.v1') + '.interview';
  var Rec = window.SpeechRecognition || window.webkitSpeechRecognition;

  /* ───── 기록 ───── */
  function readAll() {
    try {
      return JSON.parse(localStorage.getItem(KEY)) || {};
    } catch (e) {
      return {};
    }
  }
  function writeAll(d) {
    try {
      localStorage.setItem(KEY, JSON.stringify(d));
    } catch (e) {}
  }
  var log = {
    get: function (id) {
      return readAll()[id] || null;
    },
    save: function (id, r) {
      var d = readAll();
      var old = d[id] || { count: 0 };
      d[id] = { count: old.count + 1, last: Date.now(), got: r.got, total: r.total, sec: r.sec, text: (r.text || '').slice(0, 2000) };
      writeAll(d);
      return d[id];
    },
    all: readAll,
    reset: function () {
      try {
        localStorage.removeItem(KEY);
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

  /* 받아 적은 답변에 요소의 낱말이 있는지(띄어쓰기 무시) */
  function guessHit(point, text) {
    var keys = point.keys || [];
    if (!keys.length) return false;
    var t = norm(text);
    var hit = keys.filter(function (k) {
      return t.indexOf(norm(k)) >= 0;
    }).length;
    return hit >= Math.min(2, keys.length) || (keys.length <= 2 && hit >= 1);
  }

  function passageBox(p) {
    var body = h('div', { class: 'or-passage-body' });
    (p.lines || []).forEach(function (l) {
      body.appendChild(l === '' ? h('span', { class: 'box-gap' }) : h('p', { html: App.fmt(l) }));
    });
    var head = h('div', { class: 'or-passage-head' }, h('b', null, '제시문'), p.title ? h('span', null, p.title) : null, p.by ? h('small', null, p.by) : null);
    head.appendChild(App.sayButton((p.lines || []).join(' '), '읽어 줘'));
    return h('div', { class: 'or-passage' }, head, body, p.note ? h('p', { class: 'or-note', html: App.fmt(p.note) }) : null);
  }

  function mount(el, item, opts) {
    opts = opts || {};
    var state = 'ready';
    var timer = null;
    var t0 = 0;
    var left = 0;
    var answeredSec = 0;
    var rec = null;
    var recOn = false;
    var media = null;
    var chunks = [];
    var audioUrl = null;
    var stream = null;

    var root = h('div', { class: 'or' + (opts.compact ? ' is-compact' : '') });
    var qText = h('p', { class: 'or-q', html: App.fmt(item.q) });
    var meta = h(
      'div',
      { class: 'or-meta' },
      h('span', { class: 'chip is-on' }, item.type || '면접'),
      h('span', null, '준비 ' + mmss(item.prep) + ' · 답변 ' + mmss(item.time))
    );
    var readBtn = h('button', { type: 'button', class: 'btn small ghost', onclick: readQuestion }, '🔊 질문 듣기');
    var head = h(
      'div',
      { class: 'or-head' },
      h('div', { class: 'or-cat', html: App.cat.head({ mood: 'think' }) }),
      h('div', { class: 'or-bubble' }, h('small', null, '면접관 솜이'), qText, meta, h('div', { class: 'or-tools' }, readBtn))
    );

    var clock = h('div', { class: 'or-clock' }, h('span', { class: 'or-clock-label' }, '시작 전'), h('b', null, mmss(item.prep)));
    var bar = h('div', { class: 'or-bar' }, h('i'));
    var main = h('div', { class: 'or-main' });
    var actions = h('div', { class: 'or-actions' });
    var hist = log.get(item.id);
    var histLine = h('p', { class: 'or-hist' }, hist ? '지난 연습 ' + hist.count + '번 · 마지막에 요소 ' + hist.got + '/' + hist.total + '개를 넣었어요.' : '');

    if (opts.passage !== false && item.passage) root.appendChild(passageBox(item.passage));
    root.appendChild(head);
    root.appendChild(h('div', { class: 'or-stage' }, h('div', { class: 'or-timer' }, clock, bar), main, actions));
    root.appendChild(histLine);
    el.appendChild(root);

    function readQuestion() {
      if (App.tts) App.tts.speak(App.plain ? App.plain(item.q) : item.q, { el: qText });
    }

    function setClock(label, sec, total, over) {
      clock.firstChild.textContent = label;
      clock.lastChild.textContent = mmss(sec);
      clock.classList.toggle('is-over', !!over);
      bar.firstChild.style.width = total ? Math.max(0, Math.min(100, (1 - sec / total) * 100)) + '%' : '0';
      bar.classList.toggle('is-over', !!over);
    }

    function stopTimer() {
      if (timer) clearInterval(timer);
      timer = null;
    }

    function runTimer(total, label, onEnd) {
      stopTimer();
      t0 = Date.now();
      left = total;
      setClock(label, total, total);
      timer = setInterval(function () {
        var used = (Date.now() - t0) / 1000;
        left = total - used;
        if (left <= 0 && onEnd) {
          var f = onEnd;
          onEnd = null;
          f();
          return;
        }
        setClock(left < 0 ? '시간 넘김' : label, left, total, left < 0);
      }, 250);
    }

    function btn(text, cls, fn) {
      return h('button', { type: 'button', class: 'btn small ' + (cls || ''), onclick: fn }, text);
    }

    /* ───── 1. 시작 전 ───── */
    function showReady() {
      state = 'ready';
      main.innerHTML = '';
      actions.innerHTML = '';
      setClock('시작 전', item.prep, item.prep);
      main.appendChild(h('p', { class: 'or-hint' }, item.passage && opts.passage !== false ? '제시문과 질문을 먼저 읽어 보세요. 준비가 되면 시작을 눌러요.' : '질문을 듣고, 준비가 되면 시작을 눌러요.'));
      actions.appendChild(btn('▶ 준비 시간 시작', '', startPrep));
      actions.appendChild(btn('바로 답하기', 'ghost', startAnswer));
    }

    /* ───── 2. 준비 시간 ───── */
    var memo = null;
    function startPrep() {
      state = 'prep';
      main.innerHTML = '';
      actions.innerHTML = '';
      memo = h('textarea', { class: 'or-memo', rows: 3, placeholder: '떠오른 것을 짧게 적어 두세요. (주장 · 근거 · 예)' });
      main.appendChild(h('p', { class: 'or-hint' }, '말할 내용의 뼈대를 세워 보세요. 무엇을 먼저 말하고, 무엇으로 뒷받침할까요?'));
      main.appendChild(memo);
      actions.appendChild(btn('준비 끝, 답하기 →', '', startAnswer));
      runTimer(item.prep, '준비 시간', startAnswer);
    }

    /* ───── 3. 답변 시간 ───── */
    var answer = null;
    var micBtn = null;
    var micState = null;
    function startAnswer() {
      if (state === 'answer') return;
      state = 'answer';
      main.innerHTML = '';
      actions.innerHTML = '';
      answer = h('textarea', { class: 'or-answer', rows: opts.compact ? 5 : 7, placeholder: Rec ? '‘말로 답하기’를 누르면 말한 내용이 여기에 받아 적혀요. 글로 써도 돼요.' : '여기에 답을 써 보세요. (이 브라우저는 받아쓰기를 지원하지 않아요. 녹음은 할 수 있어요.)' });
      if (memo && memo.value.trim()) main.appendChild(h('p', { class: 'or-memo-view' }, h('b', null, '내 메모 '), memo.value.trim()));
      micState = h('span', { class: 'or-mic-state' });
      micBtn = btn('🎙 말로 답하기', 'coral', toggleMic);
      main.appendChild(h('div', { class: 'or-mic' }, micBtn, micState));
      main.appendChild(answer);
      actions.appendChild(btn('답변 마치기', '', finish));
      runTimer(item.time, '답변 시간', null);
    }

    function setMic(on, msg) {
      recOn = on;
      if (micBtn) {
        micBtn.textContent = on ? '⏹ 말하기 멈추기' : '🎙 말로 답하기';
        micBtn.classList.toggle('is-live', on);
      }
      if (micState) micState.textContent = msg || '';
    }

    function toggleMic() {
      if (recOn) return stopMic();
      startMic();
    }

    function startMic() {
      var base = answer.value;
      /* 녹음(다시 듣기용) */
      if (navigator.mediaDevices && window.MediaRecorder) {
        navigator.mediaDevices
          .getUserMedia({ audio: true })
          .then(function (s) {
            stream = s;
            chunks = [];
            try {
              media = new MediaRecorder(s);
              media.ondataavailable = function (e) {
                if (e.data && e.data.size) chunks.push(e.data);
              };
              media.onstop = function () {
                if (audioUrl) URL.revokeObjectURL(audioUrl);
                audioUrl = chunks.length ? URL.createObjectURL(new Blob(chunks, { type: media.mimeType || 'audio/webm' })) : null;
                if (stream) stream.getTracks().forEach(function (t) {
                  t.stop();
                });
                stream = null;
              };
              media.start();
            } catch (e) {
              media = null;
            }
          })
          .catch(function () {
            setMic(false, '마이크를 쓸 수 없어요. 브라우저에서 마이크를 허용하거나 글로 답해 주세요.');
          });
      }
      /* 받아쓰기 */
      if (Rec) {
        try {
          rec = new Rec();
          rec.lang = 'ko-KR';
          rec.continuous = true;
          rec.interimResults = true;
          var finalText = '';
          rec.onresult = function (e) {
            var interim = '';
            for (var i = e.resultIndex; i < e.results.length; i++) {
              var r = e.results[i];
              if (r.isFinal) finalText += r[0].transcript.trim() + ' ';
              else interim += r[0].transcript;
            }
            answer.value = (base ? base.replace(/\s*$/, ' ') : '') + finalText + interim;
          };
          rec.onerror = function (e) {
            if (e.error === 'not-allowed' || e.error === 'service-not-allowed') setMic(false, '받아쓰기를 쓸 수 없어요. 녹음만 되거나, 글로 답해 주세요.');
          };
          rec.onend = function () {
            /* 말이 잠깐 끊겨도 멈추지 않게 다시 켠다 */
            if (recOn && state === 'answer') {
              base = answer.value;
              finalText = '';
              try {
                rec.start();
              } catch (e) {}
            }
          };
          rec.start();
        } catch (e) {
          rec = null;
        }
      }
      if (App.tts) App.tts.stop();
      setMic(true, Rec ? '듣고 있어요. 받아 적은 글은 나중에 고칠 수 있어요.' : '녹음하고 있어요.');
    }

    function stopMic() {
      setMic(false, audioUrl || chunks.length ? '' : '');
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
      }
    }

    /* ───── 4. 돌아보기 ───── */
    function finish() {
      if (state !== 'answer') return;
      answeredSec = Math.round((Date.now() - t0) / 1000);
      stopTimer();
      stopMic();
      state = 'review';
      setTimeout(showReview, media ? 300 : 0);
    }

    function showReview() {
      var text = answer ? answer.value.trim() : '';
      main.innerHTML = '';
      actions.innerHTML = '';
      setClock('답변한 시간', answeredSec, item.time, answeredSec > item.time);
      clock.lastChild.textContent = mmss(answeredSec) + ' / ' + mmss(item.time);

      var mine = h('div', { class: 'or-mine' }, h('b', null, '내 답변'), text ? h('p', null, text) : h('p', { class: 'or-empty' }, '받아 적은 글이 없어요. 녹음을 들으며 돌아보세요.'));
      if (text) mine.appendChild(h('small', null, '공백 빼고 ' + norm(text).length + '자'));
      if (audioUrl) mine.appendChild(h('audio', { controls: true, src: audioUrl, class: 'or-audio' }));
      main.appendChild(mine);

      /* 요소 점검 */
      var got = 0;
      var list = h('ul', { class: 'or-points' });
      var score = h('p', { class: 'or-score' });
      var boxes = item.points.map(function (p) {
        var guess = guessHit(p, text);
        var cb = h('input', { type: 'checkbox' });
        cb.checked = guess;
        cb.addEventListener('change', update);
        list.appendChild(h('li', { class: guess ? 'is-guess' : '' }, h('label', null, cb, h('span', { html: App.fmt(p.text) }))));
        return cb;
      });
      function update() {
        got = boxes.filter(function (b) {
          return b.checked;
        }).length;
        score.textContent = '넣은 요소 ' + got + ' / ' + boxes.length;
      }
      update();
      main.appendChild(
        h(
          'div',
          { class: 'or-check' },
          h('b', null, '답변에 이것이 들어갔나요?'),
          h('small', null, text ? '받아 적은 글에 있는 낱말로 미리 짐작해 표시했어요. 실제로 말한 대로 고쳐 주세요.' : '스스로 돌아보며 표시해 보세요.'),
          list,
          score
        )
      );
      if (item.look) main.appendChild(h('p', { class: 'or-look' }, h('b', null, '면접관이 보는 것 '), item.look));

      /* 꼬리 질문 */
      if (item.follow.length) {
        var fi = 0;
        var fBox = h('div', { class: 'or-follow' });
        var fBtn = btn('꼬리 질문 받기', 'ghost', nextFollow);
        function nextFollow() {
          if (fi >= item.follow.length) return;
          var fq = item.follow[fi++];
          var p = h('p', { class: 'or-fq', html: '<b>솜이</b> ' + App.fmt(fq) });
          fBox.appendChild(p);
          fBox.appendChild(h('textarea', { class: 'or-fa', rows: 2, placeholder: '짧게 답해 보세요. 말로 해도 좋아요.' }));
          if (App.tts) App.tts.speak(App.plain ? App.plain(fq) : fq, { el: p });
          fBtn.textContent = fi < item.follow.length ? '다음 꼬리 질문' : '꼬리 질문 끝';
          fBtn.disabled = fi >= item.follow.length;
        }
        main.appendChild(h('div', { class: 'or-follow-wrap' }, h('b', null, '꼬리 질문'), h('small', null, '실제 면접에서는 답을 듣고 더 묻습니다. 한 문장이라도 바로 답해 보세요.'), fBox, fBtn));
      }

      /* 예시 답변 */
      if (item.sample) {
        var sample = h('div', { class: 'or-sample', hidden: true }, h('p', { html: App.fmt(item.sample) }));
        sample.appendChild(App.sayButton(item.sample, '읽어 줘'));
        var sBtn = btn('예시 답변 보기', 'ghost', function () {
          sample.hidden = !sample.hidden;
          sBtn.textContent = sample.hidden ? '예시 답변 보기' : '예시 답변 접기';
        });
        main.appendChild(h('div', { class: 'or-sample-wrap' }, h('b', null, '예시 답변'), h('small', null, '정답이 아니라 하나의 보기예요. 내 답과 견주어 빠진 것, 더 나은 것을 찾아보세요.'), sBtn, sample));
      }

      actions.appendChild(
        btn('기록하고 마치기', '', function () {
          var r = { id: item.id, got: got, total: boxes.length, sec: answeredSec, text: text };
          log.save(item.id, r);
          histLine.textContent = '기록했어요. 이 문항을 ' + log.get(item.id).count + '번 연습했어요.';
          if (opts.onDone) opts.onDone(r);
          this.disabled = true;
        })
      );
      actions.appendChild(btn('다시 해 보기', 'ghost', reset));
    }

    function reset() {
      stopTimer();
      stopMic();
      memo = null;
      answer = null;
      showReady();
    }

    showReady();
    if (opts.autoRead) setTimeout(readQuestion, 300);
    if (opts.autoStart) startPrep();

    return {
      destroy: function () {
        stopTimer();
        stopMic();
        if (audioUrl) URL.revokeObjectURL(audioUrl);
      },
    };
  }

  App.oral = { mount: mount, log: log, canTranscribe: !!Rec };
})();
