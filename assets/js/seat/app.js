/* 국어하니 · 자리(seat) 화면과 해시 라우터. 화면에 나오는 글은 모두 lines.js(E.copy, E.seats)에서 온다.
   #/                              첫 화면
   #/seat/<id>                     그 자리의 카드 목록
   #/seat/<id>/card/<cardId|new>?kind=<kind>[&edit=1]
   #/seat/<id>/go/<cardId>?mode=solo|pair
   #/seat/<id>/after/<roundId>
   #/seat/<id>/sheet/<cardId> */
(function () {
  var App = window.App;
  var E = App.seat;
  var C = E.copy;
  var h = App.h;
  var store = E.store;
  var app = document.getElementById('app');

  var state = { aiOn: false, aiListeners: [], cleanups: [] };
  var reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var coarse = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;

  /* ───────── 바닥 ───────── */
  function onLeave(fn) {
    state.cleanups.push(fn);
  }
  function leave() {
    var c = state.cleanups;
    state.cleanups = [];
    state.aiListeners = [];
    c.forEach(function (fn) {
      try {
        fn();
      } catch (e) {}
    });
  }
  function go(hash) {
    location.hash = hash;
  }
  function replace(hash) {
    location.replace(hash);
  }
  function fmtDate(ts) {
    return new Date(ts).toLocaleDateString('ko-KR', { month: 'long', day: 'numeric' });
  }
  function fmtDateTime(ts) {
    var d = new Date(ts);
    var p = function (n) {
      return (n < 10 ? '0' : '') + n;
    };
    return fmtDate(ts) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }
  function apiBase() {
    var host = location.hostname;
    if (host === 'korean-hani.pages.dev' || /\.korean-hani\.pages\.dev$/.test(host) || host === 'localhost' || host === '127.0.0.1') return '';
    return 'https://korean-hani.pages.dev';
  }
  function cardName(card) {
    var K = E.seats[card.seat].kinds[card.kind];
    return String((card.fields || {})[K.fields[0].key] || '').trim();
  }
  function setBody(seatId) {
    document.body.className = 'seat-body' + (seatId ? ' seat-' + seatId : '');
    document.title = '국어하니' + (seatId ? ' · ' + E.seats[seatId].name : '');
  }
  function mount(node) {
    app.innerHTML = '';
    app.appendChild(node);
    window.scrollTo(0, 0);
  }
  function topbar() {
    /* 자리 앱의 첫 화면에서는 상표가 새 첫 화면(index.html)으로, 안쪽 화면에서는 자리 첫 화면으로 간다 */
    var atHome = !location.hash || location.hash === '#' || location.hash === '#/';
    return h('div', { class: 's-top' }, h('a', { class: 's-logo', href: atHome ? 'index.html' : '#/' }, (App.config && App.config.brand) || '국어하니'));
  }
  function faceSvg(mood) {
    return App.cat.head({ mood: mood || 'smile' });
  }
  function onAi(fn) {
    state.aiListeners.push(fn);
    fn(state.aiOn);
  }

  /* ───────── 첫 화면 ───────── */
  function home() {
    setBody('');
    var tiles = E.order.map(function (id) {
      var S = E.seats[id];
      return h(
        'a',
        { class: 'tile tile-' + id, href: '#/seat/' + id },
        h('span', { class: 'tile-text' }, h('span', { class: 'tile-name' }, S.name), h('span', { class: 'tile-sub' }, S.sub)),
        S.face === 'hani' ? h('span', { class: 'tile-face', html: faceSvg('smile') }) : null
      );
    });
    var links = C.home.shelfLinks.map(function (l) {
      return h('a', { href: l.href }, l.label);
    });
    mount(
      h(
        'div',
        { class: 'shell' },
        topbar(),
        h('main', { class: 'page' }, h('h1', { class: 'home-q' }, C.home.seats), h('div', { class: 'tiles' }, tiles)),
        h('footer', { class: 'shelf' }, h('div', { class: 'shelf-row' }, h('span', { class: 'shelf-l' }, C.home.shelf), links), h('p', { class: 'keep' }, C.home.keep))
      )
    );
  }

  /* ───────── 자리: 카드 목록 ───────── */
  function seatPage(id) {
    var S = E.seats[id];
    if (!S) return replace('#/');
    setBody(id);
    var kinds = Object.keys(S.kinds);
    var adds = kinds.map(function (k) {
      var label = (kinds.length > 1 ? S.kinds[k].label + ' ' : '') + C.card.add;
      return h('a', { class: 'sb ghost', href: '#/seat/' + id + '/card/new?kind=' + k }, label);
    });
    var cards0 = store.cards(id);
    if (kinds.length === 1 && !cards0.length) return replace('#/seat/' + id + '/card/new?kind=' + kinds[0]);
    var cards = cards0.sort(function (a, b) {
      return Math.max(store.lastAt(b.id), b.upd || 0) - Math.max(store.lastAt(a.id), a.upd || 0);
    });
    var list = h(
      'ul',
      { class: 'cards' },
      cards.map(function (c) {
        var last = store.lastAt(c.id);
        return h(
          'li',
          null,
          h(
            'a',
            { class: 'row', href: '#/seat/' + id + '/card/' + c.id },
            h('span', { class: 'row-name' }, cardName(c) || S.kinds[c.kind].label),
            h('span', { class: 'row-meta' }, S.kinds[c.kind].label + (last ? ' · ' + fmtDate(last) : ''))
          )
        );
      })
    );
    mount(
      h(
        'div',
        { class: 'shell' },
        topbar(),
        h('main', { class: 'page' }, h('h1', { class: 'seat-h' }, S.name), h('p', { class: 'seat-sub' }, S.sub), h('div', { class: 'adds' }, adds), cards.length ? list : null)
      )
    );
  }

  /* ───────── 카드 ───────── */
  function cardPage(id, cid, query) {
    var S = E.seats[id];
    if (!S) return replace('#/');
    setBody(id);
    var isNew = cid === 'new';
    var card;
    if (isNew) {
      var kind = S.kinds[query.kind] ? query.kind : Object.keys(S.kinds)[0];
      card = { seat: id, kind: kind, fields: {} };
      S.kinds[kind].fields.forEach(function (f) {
        if (f.preset) card.fields[f.key] = f.preset;
      });
    } else {
      card = store.card(cid);
      if (!card || card.seat !== id) return replace('#/seat/' + id);
    }
    var K = S.kinds[card.kind];
    var editing = isNew || query.edit === '1';
    var saveTimer = null;
    var removed = false;

    function persist() {
      if (!isNew && !removed) store.saveCard(card);
    }
    function requiredOk() {
      return K.fields.every(function (f) {
        return !f.required || String(card.fields[f.key] || '').trim();
      });
    }

    var root = h('div', { class: 'shell' });
    var main = h('main', { class: 'page' });
    root.appendChild(topbar());
    root.appendChild(main);
    var soloBtn, pairBtn;

    function startRound(mode) {
      if (!requiredOk()) return;
      K.fields.forEach(function (f) {
        if (typeof card.fields[f.key] === 'string') card.fields[f.key] = card.fields[f.key].trim();
      });
      store.saveCard(card);
      go('#/seat/' + id + '/go/' + card.id + '?mode=' + mode);
    }
    function syncStart() {
      var ok = requiredOk();
      [soloBtn, pairBtn].forEach(function (b) {
        if (!b) return;
        b.disabled = !ok;
      });
    }
    function grow(ta) {
      ta.style.height = 'auto';
      ta.style.height = Math.max(ta.scrollHeight + 2, 52) + 'px';
    }

    function draw() {
      main.innerHTML = '';
      var lone = Object.keys(S.kinds).length === 1 && !store.cards(id).length;
      main.appendChild(h('a', { class: 'crumb', href: lone ? '#/' : '#/seat/' + id }, S.name));
      main.appendChild(h('h1', { class: 'card-h' }, K.label));
      var fl = h('div', { class: 'fields' });
      K.fields.forEach(function (f) {
        var val = card.fields[f.key] || '';
        if (!editing) {
          fl.appendChild(h('div', { class: 'f' }, h('span', { class: 'f-l' }, f.label), h('div', { class: 'f-v' }, val)));
          return;
        }
        var long = !f.required;
        var input = long
          ? h('textarea', { class: 'f-in', rows: 2, placeholder: f.ph || null, maxlength: f.max || 400 })
          : h('input', { class: 'f-in', type: 'text', placeholder: f.ph || null, maxlength: f.max || 60 });
        input.value = val;
        input.addEventListener('input', function () {
          card.fields[f.key] = input.value;
          if (long) grow(input);
          syncStart();
          clearTimeout(saveTimer);
          saveTimer = setTimeout(persist, 350);
        });
        fl.appendChild(h('label', { class: 'f' }, h('span', { class: 'f-l' }, f.label), input));
        if (long) setTimeout(function () { grow(input); }, 0);
        if (f.required && isNew && !val) setTimeout(function () { if (!coarse) input.focus(); }, 0);
      });
      main.appendChild(fl);
      if (editing) main.appendChild(h('p', { class: 'hint' }, C.card.blankOk));

      soloBtn = h('button', { class: 'sb block', type: 'button', onclick: function () { startRound('solo'); } }, C.card.solo);
      pairBtn = h('button', { class: 'sb ghost block', type: 'button', onclick: function () { startRound('pair'); } }, C.card.pair);
      var note = h('p', { class: 'ai-note', hidden: true }, C.ai.note);
      onAi(function (on) {
        note.hidden = !on;
      });
      main.appendChild(h('div', { class: 'start' }, h('span', { class: 'eyebrow-s' }, C.card.start), soloBtn, note, pairBtn));
      syncStart();

      if (!isNew) {
        var rs = store.rounds(card.id).slice().reverse();
        if (rs.length) {
          main.appendChild(
            h(
              'section',
              { class: 'prev' },
              h(
                'ul',
                { class: 'prev-list' },
                rs.map(function (r) {
                  return h('li', null, h('a', { href: '#/seat/' + id + '/after/' + r.id }, h('span', null, fmtDateTime(r.at)), h('span', null, r.mode === 'pair' ? C.card.pair : C.card.solo)));
                })
              ),
              h('a', { class: 'sb ghost block', href: '#/seat/' + id + '/sheet/' + card.id }, C.after.sheet)
            )
          );
        }
        main.appendChild(
          h(
            'div',
            { class: 'card-acts' },
            h(
              'button',
              {
                class: 'sb quiet',
                type: 'button',
                'aria-pressed': editing ? 'true' : null,
                onclick: function () {
                  persist();
                  editing = !editing;
                  draw();
                }
              },
              C.card.edit
            ),
            h(
              'button',
              {
                class: 'sb quiet',
                type: 'button',
                onclick: function () {
                  if (window.confirm((cardName(card) || K.label) + ' · ' + C.card.remove)) {
                    removed = true;
                    clearTimeout(saveTimer);
                    store.removeCard(card.id);
                    replace('#/seat/' + id);
                  }
                }
              },
              C.card.remove
            )
          )
        );
      }
    }
    draw();
    mount(root);
    onLeave(function () {
      clearTimeout(saveTimer);
      persist();
    });
  }

  /* ───────── 한 판 ───────── */
  function fetchEcho(text, seatId) {
    return new Promise(function (resolve) {
      var done = false;
      var ctl = window.AbortController ? new AbortController() : null;
      var t = setTimeout(function () {
        if (ctl) ctl.abort();
        fin('');
      }, 4000);
      function fin(v) {
        if (done) return;
        done = true;
        clearTimeout(t);
        resolve(v);
      }
      fetch(apiBase() + '/api/pick', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: text.slice(0, 600), seat: seatId }),
        signal: ctl ? ctl.signal : undefined
      })
        .then(function (r) {
          return r.ok ? r.json() : null;
        })
        .then(function (j) {
          fin(j && typeof j.echo === 'string' ? j.echo : '');
        })
        .catch(function () {
          fin('');
        });
    });
  }

  function roundPage(id, cid, query) {
    var S = E.seats[id];
    var card = store.card(cid);
    if (!S || !card || card.seat !== id) return replace('#/seat/' + id);
    setBody(id);
    var mode = query.mode === 'pair' ? 'pair' : 'solo';
    var key = card.id + ':' + mode;
    var dr = store.draft(key);
    var resumed = !!(dr && dr.seat === id && dr.cardId === card.id && dr.mode === mode && !dr.done && dr.cur && dr.turns && dr.turns.length);
    var run = resumed ? dr : E.start({ seat: id, kind: card.kind, card: card, prior: store.rounds(card.id), mode: mode });
    if (!resumed) store.clearDraft(key);
    var vote = S.face === 'hani';
    var timers = [];
    var finished = false;
    onLeave(function () {
      timers.forEach(clearTimeout);
    });
    function later(fn, ms) {
      var t = setTimeout(fn, ms);
      timers.push(t);
      return t;
    }

    var committed = null;
    /* 판을 기록으로 남기고 초안을 지운다 */
    function commit() {
      if (!committed) {
        committed = store.addRound(E.toRound(run));
        store.clearDraft(key);
      }
      return committed;
    }
    function finish() {
      if (finished) return;
      finished = true;
      replace('#/seat/' + id + '/after/' + commit().id);
    }
    function quit() {
      if (run.turns.length) finish();
      else {
        store.clearDraft(key);
        go('#/seat/' + id + '/card/' + card.id);
      }
    }
    function saveDraft() {
      if (!run.done && run.turns.length) store.setDraft(key, run);
    }

    var root = h('div', { class: 'round round-' + mode });
    root.appendChild(h('div', { class: 'round-top' }, h('button', { class: 'quit', type: 'button', onclick: quit }, C.round.quit)));
    mount(root);

    if (mode === 'pair') return pairRound();
    return soloRound();

    /* ── 혼자 ── */
    function soloRound() {
      var logIn = h('div', { class: 'log-in' });
      var log = h('div', { class: 'log', 'aria-live': 'polite', 'aria-relevant': 'additions' }, logIn);
      var ta = h('textarea', { class: 'ans-in', rows: 3, placeholder: C.round.answerPh, 'aria-label': C.round.answerPh, disabled: true });
      var send = h('button', { class: 'sb send', type: 'button', disabled: true }, C.round.send);
      var forgot = h('button', { class: 'sb quiet', type: 'button', disabled: true }, C.round.forgot);
      var mic = null;
      var rec = null;
      var row = h('div', { class: 'comp-row' }, forgot);
      if (SR) {
        mic = h('button', { class: 'sb quiet', type: 'button', disabled: true }, C.round.mic);
        row.appendChild(mic);
      }
      row.appendChild(send);
      var composer = h('div', { class: 'composer' }, ta, row);
      root.appendChild(log);
      root.appendChild(composer);

      var cur = null; // 지금 질문이 놓인 .turn
      var typed = false;
      var waitShown = false;
      var waitTimer = null;
      var busy = true;
      var first = true;

      function scroll() {
        log.scrollTop = log.scrollHeight;
      }
      function enable(on) {
        ta.disabled = !on;
        forgot.disabled = !on;
        if (mic) mic.disabled = !on;
        send.disabled = !on || !ta.value.trim();
      }
      function syncSend() {
        send.disabled = ta.disabled || !ta.value.trim();
      }
      function dimOlder(except) {
        Array.prototype.forEach.call(logIn.children, function (b) {
          if (b !== except) b.classList.add('is-old');
        });
      }
      function newTurn(lines, onReady, opts) {
        opts = opts || {};
        var blk = h('div', { class: 'turn' });
        var qs = h('div', { class: 'qs' });
        if (vote) blk.appendChild(h('div', { class: 'face', html: faceSvg(opts.mood || 'smile') }));
        blk.appendChild(qs);
        logIn.appendChild(blk);
        dimOlder(blk);
        var delay = 0;
        lines.forEach(function (line, i) {
          if (opts.instant) {
            qs.appendChild(h('p', { class: 'q' + (i === lines.length - 1 ? '' : ' pre') }, line));
            if (i === lines.length - 1 && onReady) onReady(blk, qs);
            return;
          }
          var last = i === lines.length - 1;
          var show = function () {
            qs.appendChild(h('p', { class: 'q' + (last ? '' : ' pre') }, line));
            scroll();
            if (last && onReady) onReady(blk, qs);
          };
          if (i === 0) show();
          else {
            delay += reduced ? 0 : 700 + Math.round(Math.random() * 400);
            later(show, delay);
          }
        });
        scroll();
        return blk;
      }
      function present(c) {
        busy = true;
        enable(false);
        newTurn(c.q, function (blk, qs) {
          cur = { blk: blk, qs: qs };
          typed = !!ta.value;
          busy = false;
          enable(true);
          if (!(coarse && first)) ta.focus({ preventScroll: true });
          first = false;
          clearTimeout(waitTimer);
          waitTimer = later(function () {
            if (!typed && !waitShown && !busy) {
              waitShown = true;
              qs.appendChild(h('p', { class: 'q wait' }, S.say.wait));
              scroll();
            }
          }, 45000);
        });
      }
      function addAnswer(text, isForgot) {
        if (!cur) return;
        cur.blk.appendChild(h('div', { class: 'a' + (isForgot ? ' forgot' : '') }, text));
        scroll();
      }
      function dots() {
        var d = h('div', { class: 'dots', 'aria-hidden': 'true' }, h('i'), h('i'), h('i'));
        if (cur) cur.blk.appendChild(d);
        scroll();
        return d;
      }
      function after(res) {
        if (res.done) {
          commit();
          newTurn(run.bye, function () {
            later(finish, reduced ? 600 : 1800);
          });
        } else {
          saveDraft();
          present(run.cur);
        }
      }
      function submit() {
        var text = ta.value.trim();
        if (!text || busy) return;
        busy = true;
        clearTimeout(waitTimer);
        if (rec) rec.stop();
        enable(false);
        addAnswer(text, false);
        ta.value = '';
        if (state.aiOn && E.wantsEcho(run, text)) {
          var d = dots();
          fetchEcho(text, id).then(function (echo) {
            if (d.parentNode) d.parentNode.removeChild(d);
            after(E.answer(run, text, { echo: echo }));
          });
        } else after(E.answer(run, text, { echo: '' }));
      }
      function giveUp() {
        if (busy) return;
        busy = true;
        clearTimeout(waitTimer);
        if (rec) rec.stop();
        enable(false);
        addAnswer(C.round.forgot, true);
        ta.value = '';
        after(E.answer(run, '', { forgot: true }));
      }
      send.addEventListener('click', submit);
      forgot.addEventListener('click', giveUp);
      ta.addEventListener('input', function () {
        typed = true;
        syncSend();
      });
      /* 마우스·키보드 기기: Enter 로 보내고 Shift+Enter 는 줄바꿈. 터치 기기: Enter 는 줄바꿈. 한글 조합 중에는 보내지 않는다 */
      ta.addEventListener('keydown', function (ev) {
        if (ev.key !== 'Enter' || ev.isComposing || ev.keyCode === 229) return;
        if (ev.ctrlKey || ev.metaKey || (!coarse && !ev.shiftKey)) {
          ev.preventDefault();
          submit();
        }
      });
      if (mic) {
        mic.addEventListener('click', function () {
          if (rec) {
            rec.stop();
            return;
          }
          rec = new SR();
          rec.lang = 'ko-KR';
          rec.interimResults = true;
          rec.continuous = true;
          var base = ta.value ? ta.value.replace(/\s+$/, '') + ' ' : '';
          rec.onresult = function (ev) {
            var t = '';
            for (var i = 0; i < ev.results.length; i++) t += ev.results[i][0].transcript;
            ta.value = base + t;
            typed = true;
            syncSend();
          };
          var end = function () {
            rec = null;
            mic.textContent = C.round.mic;
            mic.removeAttribute('aria-pressed');
          };
          rec.onend = end;
          rec.onerror = end;
          try {
            rec.start();
            mic.textContent = C.round.micStop;
            mic.setAttribute('aria-pressed', 'true');
          } catch (e) {
            end();
          }
        });
        onLeave(function () {
          if (rec) {
            try {
              rec.abort();
            } catch (e) {}
          }
        });
      }
      if (resumed) {
        run.turns.forEach(function (t) {
          var blk = newTurn(t.q, null, { instant: true });
          var txt = t.a || C.round.forgot;
          blk.appendChild(h('div', { class: 'a' + (t.a ? '' : ' forgot') }, txt));
        });
      }
      present(run.cur);
    }

    /* ── 옆 사람이 묻기 ── */
    function pairRound() {
      var qbox = h('div', { class: 'pq-box', 'aria-live': 'polite' });
      var main = h('div', { class: 'pair-main' }, h('p', { class: 'pair-guide' }, C.pair.guide), qbox);
      var tagsBox = h('div', { class: 'pair-tags' });
      var next = h('button', { class: 'sb block next', type: 'button' }, C.pair.next);
      var act = h('div', { class: 'pair-act' }, tagsBox, next);
      root.appendChild(main);
      root.appendChild(act);

      function draw() {
        qbox.innerHTML = '';
        if (vote) qbox.appendChild(h('div', { class: 'pair-face', html: faceSvg('smile') }));
        var q = run.cur.q;
        q.forEach(function (line, i) {
          qbox.appendChild(h('p', { class: 'pq' + (i < q.length - 1 ? ' pre' : '') }, line));
        });
        tagsBox.innerHTML = '';
        S.pairTags.forEach(function (tag) {
          tagsBox.appendChild(
            h(
              'button',
              {
                class: 'sb ghost',
                type: 'button',
                disabled: !E.tagAllowed(run, tag),
                onclick: function () {
                  E.pairTag(run, tag);
                  saveDraft();
                  draw();
                }
              },
              C.pair[tag]
            )
          );
        });
        main.scrollTop = 0;
      }
      next.addEventListener('click', function () {
        var res = E.pairNext(run);
        if (res.done) finish();
        else {
          saveDraft();
          draw();
        }
      });
      draw();
    }
  }

  /* 묶음 하나가 Tab 한 번, 그 안은 화살표로. select 가 있으면 화살표로 옮기면서 고른다 */
  function rove(box, sel, select) {
    var items = function () {
      return [].slice.call(box.querySelectorAll(sel));
    };
    function setTab(el) {
      items().forEach(function (x) {
        x.tabIndex = x === el ? 0 : -1;
      });
    }
    box.addEventListener('focusin', function (ev) {
      if (ev.target.matches && ev.target.matches(sel)) setTab(ev.target);
    });
    box.addEventListener('keydown', function (ev) {
      var k = ev.key;
      var it = items();
      var i = it.indexOf(document.activeElement);
      if (i < 0) return;
      var n = null;
      if (k === 'ArrowRight' || k === 'ArrowDown') n = it[(i + 1) % it.length];
      else if (k === 'ArrowLeft' || k === 'ArrowUp') n = it[(i - 1 + it.length) % it.length];
      else if (k === 'Home') n = it[0];
      else if (k === 'End') n = it[it.length - 1];
      if (!n) return;
      ev.preventDefault();
      setTab(n);
      n.focus();
      if (select) select(n);
    });
    var first = items().filter(function (x) {
      return x.getAttribute('aria-checked') === 'true';
    })[0] || items()[0];
    if (first) setTab(first);
  }

  /* ───────── 끝난 뒤 ───────── */
  function afterPage(id, rid) {
    var S = E.seats[id];
    var r = store.round(rid);
    var card = r && store.card(r.cardId);
    if (!S || !r || !card) return replace('#/seat/' + id);
    setBody(id);
    var markType = r.mode === 'solo' && S.after === 'mark';
    var turns = r.turns;
    var answered = [];
    turns.forEach(function (t, i) {
      if (t.a) answered.push(i);
    });
    var main = h('main', { class: 'page' });
    var root = h('div', { class: 'shell' }, topbar(), main);
    main.appendChild(h('a', { class: 'crumb', href: '#/seat/' + id + '/card/' + card.id }, cardName(card) || S.kinds[card.kind].label));

    function save() {
      store.saveRound(r);
    }

    if (markType) {
      main.appendChild(h('p', { class: 'lead' }, C.after.mark));
      var noneBtn;
      var wordBtns = [];
      answered.forEach(function (i) {
        var t = turns[i];
        var ws = E.wordsOf(t.a);
        var box = h('div', { class: 'mk-a', role: 'group', 'aria-label': E.questionOf(t) });
        ws.forEach(function (w, wi) {
          var on = ((r.marks || {})[i] || []).indexOf(wi) >= 0;
          var b = h('button', { class: 'w', type: 'button', 'aria-pressed': on ? 'true' : 'false' }, w);
          b.addEventListener('click', function () {
            r.marks = r.marks || {};
            var arr = r.marks[i] || [];
            var k = arr.indexOf(wi);
            if (k >= 0) arr.splice(k, 1);
            else arr.push(wi);
            arr.sort(function (x, y) { return x - y; });
            if (arr.length) r.marks[i] = arr;
            else delete r.marks[i];
            b.setAttribute('aria-pressed', k >= 0 ? 'false' : 'true');
            if (k < 0 && r.none) {
              r.none = false;
              noneBtn.setAttribute('aria-pressed', 'false');
            }
            save();
          });
          wordBtns.push(b);
          b.tabIndex = -1;
          box.appendChild(b);
          box.appendChild(document.createTextNode(' '));
        });
        rove(box, '.w');
        main.appendChild(h('div', { class: 'mk' }, h('p', { class: 'mk-q' }, E.questionOf(t)), box));
      });
      noneBtn = h('button', { class: 'sb ghost', type: 'button', 'aria-pressed': r.none ? 'true' : 'false' }, C.after.none);
      noneBtn.addEventListener('click', function () {
        r.none = !r.none;
        noneBtn.setAttribute('aria-pressed', r.none ? 'true' : 'false');
        if (r.none) {
          r.marks = {};
          wordBtns.forEach(function (b) {
            b.setAttribute('aria-pressed', 'false');
          });
        }
        save();
      });
      main.appendChild(h('div', { class: 'none-row' }, noneBtn));
      main.appendChild(h('hr', { class: 'sep' }));
    }

    var lead = S.after === 'mark' ? C.after.more : C.after.hard;
    main.appendChild(h('p', { class: 'lead' }, lead));
    var picks = h('div', { class: 'picks', role: 'radiogroup', 'aria-label': lead });
    var pickBtns = [];
    var list = markType ? answered : turns.map(function (t, i) { return i; });
    list.forEach(function (i) {
      var t = turns[i];
      var b = h(
        'button',
        { class: 'pick' + (markType ? '' : ' q-only'), type: 'button', role: 'radio', 'aria-checked': r.pick && r.pick.turn === i ? 'true' : 'false' },
        markType ? h('small', null, E.questionOf(t)) : null,
        h('span', null, markType ? t.a : E.questionOf(t))
      );
      b.addEventListener('click', function () {
        var same = r.pick && r.pick.turn === i;
        r.pick = same ? null : { turn: i };
        pickBtns.forEach(function (x) {
          x.setAttribute('aria-checked', 'false');
        });
        if (!same) b.setAttribute('aria-checked', 'true');
        save();
      });
      pickBtns.push(b);
      picks.appendChild(b);
    });
    rove(picks, '.pick', function (n) {
      if (n.getAttribute('aria-checked') !== 'true') n.click();
    });
    main.appendChild(picks);

    if (markType) {
      var blank = typeof r.blank === 'number' ? r.blank : E.blankCount(id, card.kind, card.fields);
      var fg = typeof r.forgotN === 'number' ? r.forgotN : 0;
      var facts = h('div', { class: 'facts' });
      if (blank > 0) facts.appendChild(h('span', null, C.after.blank, h('b', null, String(blank))));
      if (fg > 0) facts.appendChild(h('span', null, C.after.forgot, h('b', null, String(fg))));
      if (facts.children.length) main.appendChild(facts);
    }

    main.appendChild(
      h(
        'div',
        { class: 'acts' },
        h('a', { class: 'sb ghost', href: '#/seat/' + id + '/card/' + card.id + '?kind=' + card.kind + '&edit=1' }, C.after.fix),
        h('a', { class: 'sb ghost', href: '#/seat/' + id + '/go/' + card.id + '?mode=' + r.mode }, C.after.again),
        h('a', { class: 'sb', href: '#/seat/' + id + '/sheet/' + card.id }, C.after.sheet)
      )
    );

    var prevs = store.rounds(card.id).filter(function (x) {
      return x.at < r.at;
    });
    var prev = prevs[prevs.length - 1];
    if (prev) {
      var col = function (label, rd) {
        return h(
          'div',
          { class: 'cmp-col' },
          h('h3', null, label),
          rd.turns.map(function (t) {
            return h(
              'div',
              { class: 'cmp-t' },
              h('p', { class: 'cmp-q' }, E.questionOf(t)),
              t.a ? h('p', { class: 'cmp-a' }, t.a) : t.forgot ? h('p', { class: 'cmp-a dim' }, C.round.forgot) : null
            );
          })
        );
      };
      main.appendChild(h('section', { class: 'cmp' }, col(C.after.before, prev), col(C.after.now, r)));
    }
    mount(root);
  }

  /* ───────── 한 장 ───────── */
  function sheetPage(id, cid) {
    var S = E.seats[id];
    var card = store.card(cid);
    if (!S || !card) return replace('#/seat/' + id);
    setBody(id);
    var K = S.kinds[card.kind];
    var rounds = store.rounds(card.id).slice(-2);
    var anyMarks = rounds.some(function (r) {
      return Object.keys(r.marks || {}).length;
    });

    var sheet = h('article', { class: 'sheet' });
    sheet.appendChild(h('h1', null, C.sheet.title));
    sheet.appendChild(h('p', { class: 's-seat' }, S.name));
    if (anyMarks) sheet.appendChild(h('p', { class: 's-legend' }, h('u', null, C.sheet.marked.split(' ')[0]), ' ', C.sheet.marked.split(' ').slice(1).join(' ')));

    var fl = h('dl', { class: 's-fields' });
    K.fields.forEach(function (f) {
      fl.appendChild(h('div', { class: 's-f' }, h('dt', null, f.label), h('dd', null, (card.fields[f.key] || '').trim())));
    });
    sheet.appendChild(h('section', { class: 's-sec' }, fl));

    rounds.forEach(function (r) {
      var sec = h('section', { class: 's-sec' });
      sec.appendChild(h('div', { class: 's-round-h' }, h('span', null, fmtDate(r.at)), h('span', null, r.mode === 'pair' ? C.card.pair : C.card.solo)));
      var markType = r.mode === 'solo' && S.after === 'mark';
      r.turns.forEach(function (t, i) {
        var more = r.pick && r.pick.turn === i;
        var el = h('div', { class: 's-turn' + (more ? ' is-more' : '') });
        el.appendChild(h('p', { class: 's-q' }, E.questionOf(t)));
        if (t.a) {
          var marks = (r.marks || {})[i] || [];
          var a = h('p', { class: 's-a' });
          E.wordsOf(t.a).forEach(function (w, wi) {
            a.appendChild(marks.indexOf(wi) >= 0 ? h('u', null, w) : document.createTextNode(w));
            a.appendChild(document.createTextNode(' '));
          });
          el.appendChild(a);
        } else if (t.forgot) {
          el.appendChild(h('p', { class: 's-a dim' }, C.round.forgot));
        }
        if (more && markType) el.appendChild(h('p', { class: 's-cap' }, C.sheet.moreHere));
        sec.appendChild(el);
      });
      var tags = r.turns
        .map(function (t) {
          return t.tag ? C.pair[t.tag] : '';
        })
        .filter(Boolean);
      if (tags.length) sec.appendChild(h('p', { class: 's-tags' }, h('span', { class: 's-cap' }, C.sheet.pairTags), tags.join(', ')));
      sheet.appendChild(sec);
    });

    sheet.appendChild(
      h('section', { class: 's-sec s-teacher' }, h('p', { class: 's-cap' }, C.sheet.teacher), h('div', { class: 's-line' }), h('div', { class: 's-line' }), h('div', { class: 's-line' }))
    );

    mount(
      h(
        'div',
        { class: 'shell' },
        topbar(),
        h(
          'main',
          { class: 'page' },
          h(
            'div',
            { class: 'sheet-bar no-print' },
            h('a', { class: 'sb ghost', href: '#/seat/' + id + '/card/' + card.id }, C.sheet.back),
            h('button', { class: 'sb', type: 'button', onclick: function () { window.print(); } }, C.sheet.print)
          ),
          sheet
        )
      )
    );
  }

  /* ───────── 라우터 ───────── */
  function parse() {
    var raw = location.hash.replace(/^#\/?/, '');
    var q = raw.indexOf('?');
    var path = q >= 0 ? raw.slice(0, q) : raw;
    var query = {};
    if (q >= 0) {
      raw.slice(q + 1).split('&').forEach(function (kv) {
        var p = kv.split('=');
        if (p[0]) query[decodeURIComponent(p[0])] = decodeURIComponent(p[1] || '');
      });
    }
    return { parts: path.split('/').filter(Boolean), query: query };
  }
  function route() {
    leave();
    var r = parse();
    var p = r.parts;
    if (!p.length) return home();
    if (p[0] === 'seat' && p[1] && E.seats[p[1]]) {
      var id = p[1];
      if (!p[2]) return seatPage(id);
      if (p[2] === 'card' && p[3]) return cardPage(id, p[3], r.query);
      if (p[2] === 'go' && p[3]) return roundPage(id, p[3], r.query);
      if (p[2] === 'after' && p[3]) return afterPage(id, p[3]);
      if (p[2] === 'sheet' && p[3]) return sheetPage(id, p[3]);
      return seatPage(id);
    }
    return replace('#/');
  }

  window.addEventListener('hashchange', route);
  route();

  /* 서버가 되면(되받기) 켠다. 한 번만 본다 */
  try {
    fetch(apiBase() + '/api/health')
      .then(function (r) {
        return r.ok ? r.json() : null;
      })
      .then(function (j) {
        state.aiOn = !!(j && j.ok);
        state.aiListeners.forEach(function (fn) {
          fn(state.aiOn);
        });
      })
      .catch(function () {});
  } catch (e) {}
})();
