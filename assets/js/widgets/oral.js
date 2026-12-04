/* 말로 답하기
   App.oral.mount(el, item, { passage:true, onNext:fn, compact:false })
   누르면 바로 답변 시간이 흐르고, 말한 것은 받아 적고 녹음한다.
   끝내면 내 말 돌아보기(빠르기 · 첫마디 · 입버릇) · 요소 점검 · 꼬리 질문(이어서 말로 답한다) · 예시 답변.
   답변과 녹음은 이 기기에만 둔다(받아쓰기는 브라우저의 음성 인식을 쓴다).

   모의 면접처럼 화면을 직접 짜는 쪽은 아래 조각을 따로 쓴다.
   App.oral.capture(el, { time, voice, compact, onDone(result) })  → 답하는 화면만
   App.oral.mirror(result)                                         → 내 말 돌아보기
   App.oral.checklist(item, result)                                → 요소 점검(기록 저장)
   App.oral.passageBox(passage)                                    → 제시문 */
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

  /* 내 답: 문항마다 마지막으로 한 답을 남겨 둔다. 다음에 같은 질문을 만나면 견주어 볼 수 있고, ‘내 답변 노트’에서 고쳐 쓴다.
     <storageKey>.interview.answers = { 문항 id: { text, at } } */
  var NOTE_KEY = KEY + '.answers';
  function readNotes() {
    try {
      return JSON.parse(localStorage.getItem(NOTE_KEY)) || {};
    } catch (e) {
      return {};
    }
  }
  var notes = {
    all: readNotes,
    get: function (id) {
      return readNotes()[id] || null;
    },
    set: function (id, text) {
      var d = readNotes();
      text = String(text || '').trim().slice(0, 3000);
      if (text) d[id] = { text: text, at: Date.now() };
      else delete d[id];
      try {
        localStorage.setItem(NOTE_KEY, JSON.stringify(d));
      } catch (e) {}
    },
  };

  /* 모의 면접 기록: <storageKey>.interview.mocks = [{ at, ids, sec }] (최근 30번) */
  var MOCK_KEY = KEY + '.mocks';
  var mocks = {
    all: function () {
      try {
        return JSON.parse(localStorage.getItem(MOCK_KEY)) || [];
      } catch (e) {
        return [];
      }
    },
    add: function (rec) {
      var l = mocks.all();
      l.unshift({ at: Date.now(), ids: rec.ids, sec: rec.sec });
      try {
        localStorage.setItem(MOCK_KEY, JSON.stringify(l.slice(0, 30)));
      } catch (e) {}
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

  /* ───────── 마이크: 받아쓰기 + 녹음 ─────────
     listen(box) → { stop(done) }  done(audioUrl) 은 녹음 파일이 마무리된 뒤에 불린다. */
  function listen(box) {
    var live = true;
    var rec = null;
    var media = null;
    var stream = null;
    var chunks = [];
    var after = null;
    var closed = false;

    function close(url) {
      if (closed) return;
      closed = true;
      if (stream)
        stream.getTracks().forEach(function (t) {
          t.stop();
        });
      stream = null;
      if (after) after(url || null);
    }

    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder) {
      navigator.mediaDevices
        .getUserMedia({ audio: true })
        .then(function (s) {
          if (!live)
            return s.getTracks().forEach(function (t) {
              t.stop();
            });
          stream = s;
          media = new MediaRecorder(s);
          media.ondataavailable = function (e) {
            if (e.data && e.data.size) chunks.push(e.data);
          };
          media.onstop = function () {
            close(chunks.length ? URL.createObjectURL(new Blob(chunks, { type: media.mimeType || 'audio/webm' })) : null);
          };
          media.start();
        })
        .catch(function () {
          if (!live) return;
          box.placeholder = '마이크를 쓸 수 없어요. 글로 답하세요.';
          box.focus();
        });
    }

    if (!Rec) {
      box.placeholder = '녹음 중이에요. 받아쓰기가 안 되는 브라우저라 글은 직접 써야 해요.';
    } else {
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
          box.scrollTop = box.scrollHeight;
        };
        rec.onerror = function (e) {
          if (e && (e.error === 'not-allowed' || e.error === 'service-not-allowed')) {
            box.placeholder = '받아쓰기를 쓸 수 없어요. 글로 답하세요.';
            rec = null;
          }
        };
        /* 말이 잠깐 끊기면 인식이 저절로 끝난다. 답하는 동안에는 다시 켠다. */
        rec.onend = function () {
          if (!live || !rec) return;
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

    return {
      stop: function (done) {
        after = done || null;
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
          } catch (e) {
            close(null);
          }
          /* onstop 이 오지 않는 기기에서도 멈추지 않게 */
          setTimeout(function () {
            close(null);
          }, 1200);
        } else {
          close(null);
        }
      },
    };
  }

  /* ───────── 답하는 화면 ─────────
     capture(stage, { time, voice, compact, onDone }) → { finish(), destroy() }
     onDone({ text, sec, time, audioUrl, voice }) */
  function capture(stage, o) {
    stage.innerHTML = '';
    var clock = h('b', { class: 'or-clock' }, mmss(o.time));
    var box = h('textarea', { class: 'or-answer', rows: o.compact ? 4 : 7, placeholder: o.voice ? '말하면 여기에 받아 적혀요' : '답을 쓰세요', 'aria-label': '내 답변' });
    var stopBtn = h('button', { type: 'button', class: 'or-mic is-live' + (o.compact ? ' is-small' : ''), onclick: finish, 'aria-label': '답변 끝내기' }, h('span', { class: 'or-mic-stop' }), clock);
    stage.appendChild(h('div', { class: 'or-start' }, stopBtn, h('span', { class: 'or-hint' }, '다 말했으면 눌러요')));
    stage.appendChild(box);

    var t0 = Date.now();
    var ended = false;
    var timer = setInterval(function () {
      var left = o.time - (Date.now() - t0) / 1000;
      clock.textContent = mmss(left);
      stopBtn.classList.toggle('is-over', left < 0);
    }, 250);
    if (App.tts) App.tts.stop();
    var mic = o.voice ? listen(box) : null;
    if (!o.voice) box.focus();

    function finish() {
      if (ended) return;
      ended = true;
      clearInterval(timer);
      var sec = Math.max(1, Math.round((Date.now() - t0) / 1000));
      stopBtn.disabled = true;
      function done(url) {
        if (o.onDone) o.onDone({ text: box.value.trim(), sec: sec, time: o.time, audioUrl: url || null, voice: !!o.voice });
      }
      /* 마지막 말이 받아 적힐 틈을 조금 둔다 */
      if (mic)
        mic.stop(function (url) {
          setTimeout(function () {
            done(url);
          }, 150);
        });
      else done(null);
    }

    return {
      finish: finish,
      destroy: function () {
        if (ended) return;
        ended = true;
        clearInterval(timer);
        if (mic)
          mic.stop(function (url) {
            if (url) URL.revokeObjectURL(url);
          });
      },
    };
  }

  /* ───────── 내 말 돌아보기 ─────────
     점수가 아니라 거울이다. 받아 적힌 글에서 셀 수 있는 것만 보여 준다. */
  var HABITS = ['약간', '뭔가', '이제', '그냥', '좀', '막', '진짜', '사실', '솔직히', '일단', '되게', '뭐랄까', '그러니까', '어쨌든', '아무튼', '근데'];

  function speechStats(text, sec) {
    var syl = (String(text).match(/[가-힣]/g) || []).length;
    var words = String(text)
      .split(/\s+/)
      .map(function (w) {
        return w.replace(/[^가-힣]/g, '');
      })
      .filter(Boolean);
    var count = {};
    words.forEach(function (w) {
      if (HABITS.indexOf(w) >= 0) count[w] = (count[w] || 0) + 1;
    });
    var hedge = (String(text).match(/것\s*같/g) || []).length;
    if (hedge) count['~것 같다'] = hedge;
    var habits = Object.keys(count)
      .filter(function (k) {
        return count[k] >= 2;
      })
      .sort(function (a, b) {
        return count[b] - count[a];
      })
      .slice(0, 4)
      .map(function (k) {
        return { word: k, n: count[k] };
      });
    /* 받아쓰기에는 문장 부호가 없을 때가 많다. 있으면 첫 문장, 없으면 첫 열두 어절쯤 */
    var flat = String(text).replace(/\s+/g, ' ').trim();
    var m = /^(.{8,90}?[.?!])(\s|$)/.exec(flat);
    var first = m ? m[1] : flat.split(' ').slice(0, 12).join(' ') + (flat.split(' ').length > 12 ? ' …' : '');
    return { syl: syl, rate: sec > 0 ? Math.round(syl / (sec / 60)) : 0, habits: habits, first: first };
  }

  function mirror(r) {
    var box = h('dl', { class: 'or-mirror' });
    function row(k, v, note) {
      box.appendChild(h('div', null, h('dt', null, k), h('dd', null, v, note ? h('small', null, note) : null)));
    }
    var over = r.sec > r.time;
    var used = r.sec / r.time;
    row('시간', h('b', { class: over ? 'is-warn' : '' }, mmss(r.sec) + ' / ' + mmss(r.time)), over ? '시간을 넘겼어요. 무엇을 뺄지 골라 보세요.' : used < 0.4 ? '시간이 많이 남았어요. 까닭이나 사례를 하나 더 댈 수 있어요.' : null);
    if (!r.text) return box;
    var s = speechStats(r.text, r.sec);
    if (r.voice && s.syl >= 40) {
      row('빠르기', h('b', null, '1분에 ' + s.rate + '자쯤'), s.rate > 370 ? '빠른 편이에요. 중요한 말 앞에서 한 박자 쉬어 보세요.' : s.rate < 200 ? '느린 편이거나, 멈춘 시간이 길었어요.' : '듣기 편한 빠르기예요.');
    }
    if (s.first) row('첫마디', h('q', null, s.first), '여기까지만 들어도 답이 무엇인지 알 수 있나요?');
    if (s.habits.length) {
      row(
        '입버릇',
        s.habits.map(function (x) {
          return h('span', { class: 'or-habit' }, x.word + ' ' + x.n + '번');
        }),
        '뜻 없이 되풀이한 말이면 그 자리에서 잠깐 쉬는 편이 낫습니다.'
      );
    }
    return box;
  }

  /* ───────── 요소 점검 ─────────
     교과 질문은 답에 들어가야 할 내용, 나를 묻는 질문은 스스로 돌아볼 것. 받아 적은 글로 미리 짐작해 두되 고치는 것은 사람이다. */
  function checklist(item, r, opts) {
    opts = opts || {};
    var boxes = [];
    var score = h('b', { class: 'or-score' });
    var list = h(
      'ul',
      { class: 'or-points' },
      item.points.map(function (p) {
        var cb = h('input', { type: 'checkbox' });
        cb.checked = guessHit(p, r.text);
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
    var saved = !!opts.saved;
    function update() {
      score.textContent = got() + ' / ' + boxes.length;
      log.save(item.id, { got: got(), total: boxes.length, sec: r.sec }, saved);
      saved = true;
    }
    var wrap = h('div', { class: 'or-check' }, h('p', { class: 'or-label' }, item.kind === 'self' ? '스스로 돌아보기' : '답에 들어갔나요'), list, score);
    update();
    return wrap;
  }

  /* ───────── 문항 하나: 시작 → 답하기 → 돌아보기 ───────── */
  function mount(el, item, opts) {
    opts = opts || {};
    var cap = null;
    var urls = [];
    var subs = [];

    var root = h('div', { class: 'or' + (opts.compact ? ' is-compact' : '') });
    if (opts.passage !== false && item.passage) root.appendChild(passageBox(item.passage));
    var qEl = h('p', { class: 'or-q', html: App.fmt(item.q) });
    root.appendChild(qEl);
    var stage = h('div', { class: 'or-stage' });
    root.appendChild(stage);
    el.appendChild(root);

    function stopSubs() {
      subs.splice(0).forEach(function (c) {
        c.destroy();
      });
    }

    /* ── 시작 전: 버튼 하나 ── */
    function ready() {
      stopSubs();
      stage.innerHTML = '';
      var old = notes.get(item.id);
      stage.appendChild(
        h(
          'div',
          { class: 'or-start' },
          h('button', { type: 'button', class: 'or-mic', onclick: function () { answer(true); }, 'aria-label': '말로 답하기 시작' }, h('span', { class: 'or-mic-dot' }), h('b', null, mmss(item.time))),
          h(
            'span',
            { class: 'or-links' },
            App.tts && App.tts.supported ? h('button', { type: 'button', class: 'or-text-link', onclick: function () { App.tts.speak(item.q, { el: qEl, rate: 0.95 }); } }, '질문 듣기') : null,
            h('button', { type: 'button', class: 'or-text-link', onclick: function () { answer(false); } }, '글로 쓰기')
          )
        )
      );
      /* 답하기 전에는 접어 둔다. 먼저 말해 보고, 그다음에 견준다. */
      if (old) stage.appendChild(h('details', { class: 'or-old' }, h('summary', null, '지난번 내 답 · ' + dayText(old.at)), h('p', { class: 'or-mine' }, old.text)));
    }

    function answer(voice) {
      cap = capture(stage, {
        time: item.time,
        voice: voice,
        compact: opts.compact,
        onDone: function (r) {
          cap = null;
          if (r.audioUrl) urls.push(r.audioUrl);
          review(r);
        },
      });
    }

    /* ── 돌아보기 ── */
    function review(r) {
      stage.innerHTML = '';
      var old = notes.get(item.id);
      if (r.text) notes.set(item.id, r.text);
      if (r.text) stage.appendChild(h('p', { class: 'or-mine' }, r.text));
      if (r.audioUrl) stage.appendChild(h('audio', { controls: true, src: r.audioUrl, class: 'or-audio' }));
      stage.appendChild(mirror(r));
      if (old && r.text && old.text !== r.text) stage.appendChild(h('details', { class: 'or-old' }, h('summary', null, '지난번 답과 견주기 · ' + dayText(old.at)), h('p', { class: 'or-mine' }, old.text)));
      if (item.look) stage.appendChild(h('p', { class: 'or-look' }, h('b', null, '면접관이 보는 것 '), item.look));
      if (item.points.length) stage.appendChild(checklist(item, r));
      else log.save(item.id, { got: 0, total: 0, sec: r.sec });

      /* 꼬리 질문: 읽어 주고, 이어서 짧게 말로 답한다 */
      var fi = 0;
      var tail = h('div', { class: 'or-tail' });
      var fBtn = h('button', { type: 'button', class: 'btn small ghost', onclick: askFollow }, '꼬리 질문 받기');
      function askFollow() {
        stopSubs();
        var fq = item.follow[fi++];
        var qp = h('p', { class: 'or-fq-q', html: App.fmt(fq) });
        var sub = h('div', { class: 'or-fq-stage' });
        var card = h('div', { class: 'or-fq' }, qp, sub);
        tail.insertBefore(card, fBtn);
        fBtn.textContent = '꼬리 질문 하나 더';
        if (fi >= item.follow.length) fBtn.remove();
        if (App.tts) App.tts.speak(fq, { el: qp, rate: 0.95 });
        sub.appendChild(
          h('button', { type: 'button', class: 'btn small coral', onclick: function () {
            var c = capture(sub, {
              time: opts.followTime || 40,
              voice: r.voice,
              compact: true,
              onDone: function (fr) {
                subs.splice(subs.indexOf(c), 1);
                if (fr.audioUrl) urls.push(fr.audioUrl);
                sub.innerHTML = '';
                if (fr.text) sub.appendChild(h('p', { class: 'or-mine' }, fr.text));
                if (fr.audioUrl) sub.appendChild(h('audio', { controls: true, src: fr.audioUrl, class: 'or-audio' }));
                sub.appendChild(h('p', { class: 'or-fq-used' }, mmss(fr.sec) + ' · 처음 답과 어긋나지 않았나요?'));
              },
            });
            subs.push(c);
          } }, r.voice ? '바로 답하기 0:40' : '바로 쓰기 0:40')
        );
        card.scrollIntoView({ block: 'nearest', behavior: App.reducedMotion && App.reducedMotion() ? 'auto' : 'smooth' });
      }
      if (item.follow.length) {
        tail.appendChild(fBtn);
        stage.appendChild(tail);
      }

      var more = h('div', { class: 'or-more' });
      var sample = h('div', { class: 'or-sample', hidden: true, html: App.fmt(item.sample || '') });
      if (item.sample) {
        more.appendChild(h('button', { type: 'button', class: 'btn small ghost', onclick: function () { sample.hidden = !sample.hidden; } }, item.kind === 'self' ? '예시 답변 (남의 답)' : '예시 답변'));
        more.appendChild(sample);
        stage.appendChild(more);
      }

      var acts = h('div', { class: 'or-acts' }, h('button', { type: 'button', class: 'btn small ghost', onclick: ready }, '다시'));
      if (opts.onNext) acts.appendChild(h('button', { type: 'button', class: 'btn', onclick: opts.onNext }, '다음 →'));
      stage.appendChild(acts);
    }

    ready();
    return {
      destroy: function () {
        if (cap) cap.destroy();
        stopSubs();
        urls.forEach(function (u) {
          URL.revokeObjectURL(u);
        });
      },
    };
  }

  App.oral = { mount: mount, log: log, notes: notes, mocks: mocks, dayText: dayText, capture: capture, mirror: mirror, checklist: checklist, passageBox: passageBox, mmss: mmss, stats: speechStats };
})();
