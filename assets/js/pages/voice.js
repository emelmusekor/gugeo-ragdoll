/* 내 목소리 (#/voice, #/voice/<대화 id>)
   내가 나눈 대화가 날짜순으로 쌓인다. 대화 하나를 열면 주고받은 말(글)과 내 목소리(차례별 녹음)를 다시 듣는다.
   줄기별로 처음 한 말과 요즘 한 말을 나란히 들을 수 있다. 아래쪽에 옛 기록, 기록 옮기기(소리는 뺀다)와 지우기. */
(function () {
  var App = window.App;
  var h = App.h;
  var memo = App.memo;
  var dlg = App.dialog;

  var PREFIX = (App.config && App.config.storageKey) || 'hani.v1';
  var IV = PREFIX + '.interview';
  var STRANDS = ['me', 'show', 'why', 'read', 'face', 'interview'];

  var WAVE = '<span class="wave" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>';
  var PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l12.5-7.5z" fill="currentColor"/></svg>';

  function firstMe(c) {
    for (var i = 0; i < c.turns.length; i++) if (c.turns[i].who === 'me') return c.turns[i];
    return null;
  }
  function clip(s, n) {
    s = String(s || '').replace(/\s+/g, ' ').trim();
    return s.length > n ? s.slice(0, n - 1) + '…' : s;
  }

  /* 소리 하나를 틀고, 다른 것을 틀면 앞엣것을 멈춘다 */
  function makePlayer() {
    var audio = null;
    var urls = [];
    var onStop = null;
    function stop() {
      if (audio) {
        audio.onended = audio.onerror = null;
        try {
          audio.pause();
        } catch (e) {}
        audio = null;
      }
      if (onStop) onStop();
      onStop = null;
    }
    return {
      /* blob 을 틀고, 끝나거나 멈추면 done 을 부른다 */
      blob: function (blob, done) {
        stop();
        var url = URL.createObjectURL(blob);
        urls.push(url);
        audio = new Audio(url);
        onStop = done;
        audio.onended = audio.onerror = function () {
          audio = null;
          var d = onStop;
          onStop = null;
          if (d) d();
        };
        var p = audio.play();
        if (p && p.catch) p.catch(function () {
          var d = onStop;
          onStop = null;
          audio = null;
          if (d) d();
        });
      },
      url: function (blob) {
        var u = URL.createObjectURL(blob);
        urls.push(u);
        return u;
      },
      stop: stop,
      destroy: function () {
        stop();
        urls.splice(0).forEach(function (u) {
          URL.revokeObjectURL(u);
        });
      },
    };
  }

  function download(name, text) {
    var blob = new Blob([text], { type: 'application/json' });
    var a = h('a', { href: URL.createObjectURL(blob), download: name });
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 500);
  }
  function raw(key, fallback) {
    try {
      var v = JSON.parse(localStorage.getItem(key));
      return v == null ? fallback : v;
    } catch (e) {
      return fallback;
    }
  }

  /* 기록 옮기기와 지우기 */
  function backupTools(redraw) {
    var status = h('p', { class: 'vc-status', role: 'status' });
    function say(msg) {
      status.textContent = msg;
    }
    function out() {
      memo.voice.list().then(
        function (convs) {
          download(
            '국어하니-기록-' + new Date().toISOString().slice(0, 10) + '.json',
            JSON.stringify(
              {
                app: 'hani',
                version: 2,
                savedAt: new Date().toISOString(),
                data: App.store.get(),
                interview: raw(IV, {}),
                interviewAnswers: raw(IV + '.answers', {}),
                interviewMocks: raw(IV + '.mocks', []),
                pref: raw(PREFIX + '.pref', {}),
                voice: convs,
              },
              null,
              1
            )
          );
          say('기록 파일을 내려받았어요. 소리는 들어 있지 않아요.');
        },
        function () {
          say('내려받지 못했어요.');
        }
      );
    }
    var fileIn = h('input', {
      type: 'file',
      accept: 'application/json,.json',
      hidden: true,
      onchange: function (e) {
        var f = e.target.files && e.target.files[0];
        if (!f) return;
        var r = new FileReader();
        r.onload = function () {
          try {
            var obj = JSON.parse(r.result);
            if (!obj || (obj.app !== 'hani' && obj.app !== 'gugeo-hani') || !obj.data || typeof obj.data !== 'object') throw new Error('형식');
            var d = obj.data;
            if (Array.isArray(d) || (d.units != null && (typeof d.units !== 'object' || Array.isArray(d.units))) || (d.marks != null && !Array.isArray(d.marks)) || (d.kv != null && (typeof d.kv !== 'object' || Array.isArray(d.kv))) || (d.maru != null && (typeof d.maru !== 'object' || Array.isArray(d.maru)))) throw new Error('형식');
            if (!confirm('지금 이 기기의 기록을 불러온 파일의 기록으로 바꿀까요? 내 목소리 대화는 없는 것만 더해져요.')) {
              e.target.value = '';
              return;
            }
            localStorage.setItem(PREFIX, JSON.stringify(obj.data));
            if (obj.interview && typeof obj.interview === 'object') localStorage.setItem(IV, JSON.stringify(obj.interview));
            if (obj.interviewAnswers && typeof obj.interviewAnswers === 'object') localStorage.setItem(IV + '.answers', JSON.stringify(obj.interviewAnswers));
            if (Array.isArray(obj.interviewMocks)) localStorage.setItem(IV + '.mocks', JSON.stringify(obj.interviewMocks));
            if (obj.pref && typeof obj.pref === 'object' && !Array.isArray(obj.pref)) localStorage.setItem(PREFIX + '.pref', JSON.stringify(obj.pref));
            memo.voice.importList(obj.voice).then(function () {
              say('불러왔어요.');
              setTimeout(function () {
                location.reload();
              }, 600);
            });
          } catch (err) {
            say('국어하니 기록 파일이 아니에요.');
          }
          e.target.value = '';
        };
        r.readAsText(f);
      },
    });
    function wipe() {
      if (!confirm('이 기기에 저장된 기록(대화와 내 목소리, 질문 기록, 공책 진도, 서재, 방탈출, 실전 풀이, 마루)을 모두 지울까요? 되돌릴 수 없어요.')) return;
      App.store.reset();
      try {
        localStorage.removeItem(IV);
        localStorage.removeItem(IV + '.answers');
        localStorage.removeItem(IV + '.mocks');
        Object.keys(localStorage).forEach(function (k) {
          if (k.indexOf('gugeo-ragdoll.v1') === 0) localStorage.removeItem(k);
        });
      } catch (e) {}
      memo.voice.clear().then(redraw, redraw);
    }
    return h(
      'div',
      { class: 'vc-backup' },
      h('button', { type: 'button', class: 'btn small ghost', onclick: out }, '기록 내려받기'),
      h('button', { type: 'button', class: 'btn small ghost', onclick: function () { fileIn.click(); } }, '기록 불러오기'),
      h('button', { type: 'button', class: 'btn small ghost', onclick: wipe }, '기록 지우기'),
      fileIn,
      status
    );
  }

  /* 옛 기록: 옛 내 답 글과 진도 */
  function oldBlock() {
    var notes = memo.notes.all();
    var ids = Object.keys(notes).sort(function (a, b) {
      return notes[b].at - notes[a].at;
    });
    var log = memo.log.all();
    var done = Object.keys(log).length;
    var box = h('details', { class: 'vc-old' }, h('summary', null, '옛 기록'));
    box.appendChild(h('p', { class: 'vc-old-n' }, done + '개 질문에 ' + Object.keys(log).reduce(function (n, k) { return n + log[k].count; }, 0) + '번'));
    ids.forEach(function (id) {
      var q = App.interviewById(id);
      var w = /^work-/.test(id) && App.lit ? App.lit.work(id.slice(5)) : null;
      box.appendChild(
        h('section', { class: 'vc-old-item' }, h('p', { class: 'vc-old-h' }, h('span', null, q ? q.title : w ? '「' + w.t + '」' : id), h('small', null, memo.dayText(notes[id].at))), h('p', { class: 'vc-old-t' }, notes[id].text))
      );
    });
    return box;
  }

  function render(main, id) {
    var player = makePlayer();
    var dead = false;
    var wrap = h('div', { class: 'vc' });
    main.appendChild(wrap);
    var self = {
      destroy: function () {
        dead = true;
        player.destroy();
      },
    };

    function draw() {
      wrap.innerHTML = '';
      if (id) return detail();
      memo.voice.list().then(function (convs) {
        if (!dead) list(convs);
      });
    }

    /* ── 목록 ── */
    function list(convs) {
      wrap.innerHTML = '';
      wrap.appendChild(h('h1', { class: 'vc-h' }, '내 목소리'));

      /* 줄기별 처음 한 말 · 요즘 한 말 */
      var grow = h('div', { class: 'vc-grow' });
      STRANDS.forEach(function (key) {
        var mine = convs
          .filter(function (c) {
            return c.strand === key;
          })
          .sort(function (a, b) {
            return a.at - b.at;
          });
        if (!mine.length) return;
        var card = h('section', { class: 'vc-gcard' }, h('h2', null, App.strandName(key)));
        var row = h('div', { class: 'vc-gpair' });
        row.appendChild(voiceCell('처음', mine[0]));
        if (mine.length > 1) row.appendChild(voiceCell('요즘', mine[mine.length - 1]));
        card.appendChild(row);
        grow.appendChild(card);
      });
      if (grow.childNodes.length) wrap.appendChild(grow);

      /* 날짜순 */
      var ul = h('ul', { class: 'vc-list' });
      convs.forEach(function (c) {
        ul.appendChild(
          h(
            'li',
            null,
            h(
              'a',
              { href: '#/voice/' + encodeURIComponent(c.id), class: 'vc-row' },
              h('span', { class: 'vc-date' }, memo.dayText(c.at)),
              h('span', { class: 'vc-title' }, c.title, c.pinned ? h('i', { class: 'vc-pin', 'aria-label': '간직한 대화' }) : null),
              h('small', null, App.strandName(c.strand)),
              c.keep ? h('span', { class: 'vc-keep' }, clip(c.keep, 70)) : null
            )
          )
        );
      });
      wrap.appendChild(ul.childNodes.length ? ul : h('p', { class: 'vc-empty' }, '아직 나눈 대화가 없어요.'));

      wrap.appendChild(oldBlock());
      wrap.appendChild(backupTools(draw));
    }

    /* 처음/요즘 한 칸: 첫 내 말의 글과 듣기 단추 */
    function voiceCell(label, c) {
      var t = firstMe(c);
      var btn = h('button', { type: 'button', class: 'vc-play', 'aria-label': label + ' 한 말 듣기', html: PLAY });
      var cell = h('a', { class: 'vc-cell', href: '#/voice/' + encodeURIComponent(c.id) }, h('b', null, label), h('small', null, memo.dayText(c.at)), h('span', { class: 'vc-q' }, t && t.text ? clip(t.text, 44) : ''));
      var box = h('div', { class: 'vc-cellbox' }, cell, btn);
      btn.disabled = true;
      memo.voice.clips(c.id).then(function (clips) {
        if (dead) return;
        var want = t && t.clip != null ? t.clip : -1;
        var found = null;
        clips.forEach(function (k) {
          if (k.i === want) found = k;
        });
        if (!found) return;
        btn.disabled = false;
        btn.onclick = function () {
          if (btn.classList.contains('is-on')) return player.stop();
          document.querySelectorAll('.vc-play.is-on').forEach(function (b) {
            b.classList.remove('is-on');
          });
          btn.classList.add('is-on');
          player.blob(found.blob, function () {
            btn.classList.remove('is-on');
          });
        };
      });
      return box;
    }

    /* ── 대화 하나 ── */
    function detail() {
      Promise.all([memo.voice.get(id), memo.voice.clips(id)]).then(function (r) {
        if (dead) return;
        var c = r[0];
        var clips = {};
        (r[1] || []).forEach(function (k) {
          clips[k.i] = k;
        });
        wrap.innerHTML = '';
        if (!c) {
          wrap.appendChild(h('p', { class: 'vc-empty' }, '대화를 찾을 수 없어요.'));
          wrap.appendChild(h('a', { class: 'vc-back', href: '#/voice' }, '내 목소리'));
          return;
        }
        wrap.appendChild(h('a', { class: 'vc-back', href: '#/voice' }, '내 목소리'));
        wrap.appendChild(h('h1', { class: 'vc-h' }, c.title));
        wrap.appendChild(h('p', { class: 'vc-sub' }, memo.dayText(c.at) + ' · ' + App.strandName(c.strand)));
        if (c.keep) wrap.appendChild(h('blockquote', { class: 'vc-bigkeep' }, c.keep));

        var lines = c.turns.map(function (t, i) {
          return { who: t.who, text: t.text, url: clips[i] ? player.url(clips[i].blob) : '' };
        });
        var els = [];
        var thread = h('div', { class: 'vc-thread' });
        c.turns.forEach(function (t, i) {
          var el = h('div', { class: 'vc-line is-' + t.who });
          if (t.who === 'me' && clips[i]) {
            var pb = h('button', { type: 'button', class: 'vc-play', 'aria-label': '내 목소리 듣기', html: PLAY });
            pb.onclick = function () {
              if (pb.classList.contains('is-on')) return player.stop();
              if (replay) {
                replay.stop();
                replay = null;
                mark(-1);
              }
              thread.querySelectorAll('.vc-play.is-on').forEach(function (b) {
                b.classList.remove('is-on');
              });
              pb.classList.add('is-on');
              player.blob(clips[i].blob, function () {
                pb.classList.remove('is-on');
              });
            };
            el.appendChild(pb);
          }
          el.appendChild(h('p', { class: 'vc-text' }, t.text || ''));
          if (!t.text && t.who === 'me') el.querySelector('.vc-text').innerHTML = WAVE;
          els.push(el);
          thread.appendChild(el);
        });
        function mark(i) {
          els.forEach(function (el, k) {
            el.classList.toggle('is-now', k === i);
          });
          if (i >= 0 && els[i].scrollIntoView) els[i].scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        }
        var replay = null;
        var all = h('button', { type: 'button', class: 'btn small', onclick: function () {
          if (replay) {
            replay.stop();
            replay = null;
            mark(-1);
            all.textContent = '처음부터 듣기';
            return;
          }
          player.stop();
          all.textContent = '그만 듣기';
          replay = dlg.play(lines, {
            onLine: mark,
            onDone: function () {
              replay = null;
              mark(-1);
              all.textContent = '처음부터 듣기';
            },
          });
        } }, '처음부터 듣기');
        var pin = h('button', { type: 'button', class: 'btn small ghost' + (c.pinned ? ' is-on' : ''), onclick: function () {
          c.pinned = !c.pinned;
          pin.classList.toggle('is-on', c.pinned);
          pin.textContent = c.pinned ? '간직했어요' : '간직하기';
          memo.voice.setPinned(c.id, c.pinned).catch(function () {});
        } }, c.pinned ? '간직했어요' : '간직하기');
        var del = h('button', { type: 'button', class: 'btn small ghost', onclick: function () {
          if (!confirm('이 대화를 지울까요? 되돌릴 수 없어요.')) return;
          memo.voice.remove(c.id).then(function () {
            location.hash = '#/voice';
          });
        } }, '지우기');
        wrap.appendChild(h('div', { class: 'vc-acts' }, all, pin, del));
        wrap.appendChild(thread);
        var oldDestroy = self.destroy;
        self.destroy = function () {
          if (replay) replay.stop();
          oldDestroy();
        };
      });
    }

    draw();
    return self;
  }

  App.voicePage = { render: render };
})();
