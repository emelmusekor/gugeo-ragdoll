/* 국어하니 · 눌러서 읽는 시 (#/poem/<작품 id>).
   물음 하나에 읽기 셋을 누르고, 그렇게 읽은 줄을 시에서 누르면 다음 물음으로 저절로 넘어간다. 끝에는 누른 것들이 이어져 글 한 편이 된다.
   언어모델 없이 돈다. 화면의 글은 poem/lines.js(App.poem.copy·reads)와 작품 원문(App.ask.works)에서만 온다. 점수·맞고 틀림이 없다.
   저장: localStorage hani.v1.poem = { [작품 id]: { picks: { [단계 id]: { opt 또는 text, line } }, text(고친 글), at } }
   line 이 없으면 아직 줄을 안 누른 것, ''(빈 글)이면 건너뛴 것 */
(function () {
  var App = window.App;
  var P = App.poem;
  if (!P || !P.reads) return;
  var h = App.h;
  var KEY = 'hani.v1.poem';
  var app = document.getElementById('app');
  var cleanups = [];
  var reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  function onLeave(fn) {
    cleanups.push(fn);
  }
  function leave() {
    var c = cleanups;
    cleanups = [];
    c.forEach(function (fn) {
      try {
        fn();
      } catch (e) {}
    });
  }

  /* ───── 저장 ───── */
  function loadAll() {
    try {
      var o = JSON.parse(localStorage.getItem(KEY) || '{}');
      return o && typeof o === 'object' && !Array.isArray(o) ? o : {};
    } catch (e) {
      return {};
    }
  }
  function saveAll(all) {
    try {
      localStorage.setItem(KEY, JSON.stringify(all));
    } catch (e) {}
  }
  function stateOf(id) {
    var s = loadAll()[id];
    if (!s || typeof s !== 'object') s = {};
    if (!s.picks || typeof s.picks !== 'object') s.picks = {};
    return s;
  }
  function putState(id, s) {
    var all = loadAll();
    s.at = Date.now();
    all[id] = s;
    saveAll(all);
  }

  /* ───── 글 잇기 (시험에서도 쓴다) ───── */
  function endMark(t) {
    return /[.!?…。”’"')」』]$/.test(t) ? t : t + '.';
  }
  function sayOf(step, pick) {
    if (!pick) return '';
    if (pick.opt) {
      var o = step.opts.filter(function (x) { return x.id === pick.opt; })[0];
      return o ? o.say : '';
    }
    var t = String(pick.text || '').replace(/\s+/g, ' ').trim();
    return t ? endMark(t) : '';
  }
  function labelOf(step, pick) {
    if (!pick) return '';
    if (pick.opt) {
      var o = step.opts.filter(function (x) { return x.id === pick.opt; })[0];
      return o ? o.t : '';
    }
    return String(pick.text || '').replace(/\s+/g, ' ').trim();
  }
  /* 고른 것 → 글 한 편. 고른 단계를 차례대로 say 를 이어 붙이고, 줄을 눌렀으면 그 읽기 뒤에 because */
  function compose(reads, picks, copy) {
    var out = [];
    reads.steps.forEach(function (step) {
      var pk = picks[step.id];
      var say = sayOf(step, pk);
      if (!say) return;
      out.push(say);
      if (pk.line) out.push(copy.because.replace('{line}', String(pk.line).replace(/[\s,.]+$/, '')));
    });
    return out.join(' ');
  }
  function complete(step, pk) {
    return !!pk && (!!pk.opt || !!String(pk.text || '').trim()) && (!step.pick || typeof pk.line === 'string');
  }
  function firstOpen(reads, picks) {
    for (var i = 0; i < reads.steps.length; i++) if (!complete(reads.steps[i], picks[reads.steps[i].id])) return i;
    return -1;
  }
  P.compose = compose;
  P.firstOpen = firstOpen;
  P.stateOf = stateOf;

  function clip(s, n) {
    var a = Array.from(String(s || '').replace(/\s+/g, ' ').trim());
    return a.length > n ? a.slice(0, n).join('') + '…' : a.join('');
  }
  function workOf(id) {
    return (App.ask.works || []).filter(function (w) { return w.id === id; })[0] || null;
  }

  /* ───── 화면 ───── */
  function page(workId) {
    var work = workOf(workId);
    var reads = P.reads[workId];
    var C = P.copy;
    var st = stateOf(workId);
    var view = null; // 되돌아가 다시 고르는 단계(몇째). null 이면 아직 안 한 첫 단계
    var editing = false;
    var otherOpen = false;
    var timer = 0;
    var hold = null; // 고른 뒤 0.4초쯤 그 물음을 그대로 보이는 단계(몇째)
    document.title = '국어하니 · ' + work.t;
    onLeave(function () { clearTimeout(timer); });

    function save() {
      putState(workId, st);
    }
    function lines() {
      var out = [];
      work.passages.forEach(function (p) {
        out.push({ pid: p.id, paras: p.paras });
      });
      return out;
    }
    /* 고른 뒤 다음 물음으로 저절로 넘어간다(움직임 줄이기면 바로) */
    function settle(step) {
      clearTimeout(timer);
      var fire = function () {
        hold = null;
        view = null;
        otherOpen = false;
        render({ focusQ: true });
      };
      if (reduced) return fire();
      hold = reads.steps.indexOf(step);
      render({});
      timer = setTimeout(fire, 400);
    }

    /* 이 단계에서 고른 것이 있고 줄만 남았는가 */
    function linePhase(step) {
      var pk = st.picks[step.id];
      return !!(step.pick && pk && (pk.opt || String(pk.text || '').trim()) && typeof pk.line !== 'string');
    }
    function pickOpt(step, opt) {
      st.picks[step.id] = { opt: opt.id };
      st.text = '';
      save();
      afterChoose(step);
    }
    function putText(step, v) {
      v = String(v || '').replace(/\s+/g, ' ').trim().slice(0, 240);
      if (!v) return false;
      st.picks[step.id] = { text: v };
      st.text = '';
      save();
      afterChoose(step);
      return true;
    }
    function afterChoose(step) {
      if (step.pick) {
        view = null;
        otherOpen = false;
        render({ focusQ: true });
      } else settle(step);
    }
    function pickLine(step, text) {
      var pk = st.picks[step.id];
      if (!pk) return;
      pk.line = text;
      save();
      settle(step);
    }

    function poemNode(cur, done) {
      var mark = {};
      reads.steps.forEach(function (s) {
        var pk = st.picks[s.id];
        if (pk && pk.line && (done || (cur && s.id === cur.id))) mark[pk.line] = true;
      });
      var inLine = !!cur && linePhase(cur);
      var box = h('div', { class: 'pm-poem', id: 'pm-poem', role: 'group', 'aria-label': work.t });
      lines().forEach(function (ps) {
        var on = done || !cur || !cur.at || cur.at === ps.pid;
        var el = h('div', { class: 'pm-ps' + (on ? ' on' : ''), dataset: { pid: ps.pid } });
        ps.paras.forEach(function (par) {
          el.appendChild(
            h(
              'button',
              {
                type: 'button',
                class: 'pm-line' + (mark[par] ? ' picked' : ''),
                disabled: inLine ? null : '',
                'aria-pressed': mark[par] ? 'true' : null,
                onclick: function () { pickLine(cur, par); }
              },
              par
            )
          );
        });
        box.appendChild(el);
      });
      return box;
    }

    function pastNode(skip) {
      var items = [];
      reads.steps.forEach(function (s, i) {
        var pk = st.picks[s.id];
        if (i === skip || !complete(s, pk)) return;
        items.push(
          h(
            'li',
            null,
            h('button', { type: 'button', class: 'pm-past-b', onclick: function () { clearTimeout(timer); hold = null; view = i; otherOpen = false; render({ focusQ: true, top: true }); } },
              h('span', { class: 'pm-past-q' }, clip(s.q, 30)),
              h('span', { class: 'pm-past-a' }, ' → ' + clip(labelOf(s, pk), 30)))
          )
        );
      });
      return items.length ? h('ul', { class: 'pm-past' }, items) : null;
    }

    function otherNode(step) {
      if (!otherOpen) {
        return h('button', { type: 'button', class: 'pm-other', onclick: function () { otherOpen = true; render({}); var t = document.getElementById('pm-ta'); if (t) t.focus(); } }, C.other);
      }
      var ta = h('textarea', { class: 'pm-ta', id: 'pm-ta', rows: '2', maxlength: '240', placeholder: C.otherPh, 'aria-label': C.otherPh });
      var send = function () { putText(step, ta.value); };
      ta.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing && ev.keyCode !== 229) {
          ev.preventDefault();
          send();
        }
      });
      return h('div', { class: 'pm-ow' }, ta, h('button', { type: 'button', class: 'ak-btn solid pm-put', onclick: send }, C.put));
    }

    function stepNode(step) {
      var pk = st.picks[step.id];
      var wrap = h('div', { class: 'pm-step' });
      wrap.appendChild(h('h2', { class: 'pm-q', id: 'pm-q', tabindex: '-1' }, step.q));
      if (linePhase(step)) {
        wrap.appendChild(h('p', { class: 'pm-got' }, labelOf(step, pk)));
        wrap.appendChild(h('p', { class: 'pm-pl' }, C.pickLine));
        wrap.appendChild(
          h('button', { type: 'button', class: 'pm-other', onclick: function () { pk.line = ''; save(); settle(step); } }, C.skipLine)
        );
        return wrap;
      }
      var opts = h('div', { class: 'pm-opts' });
      step.opts.forEach(function (o) {
        var cur = pk && pk.opt === o.id;
        opts.appendChild(h('button', { type: 'button', class: 'pm-opt' + (cur ? ' cur' : ''), 'aria-pressed': cur ? 'true' : null, onclick: function () { pickOpt(step, o); } }, o.t));
      });
      wrap.appendChild(opts);
      wrap.appendChild(otherNode(step));
      return wrap;
    }

    function doneNode() {
      var body = st.text || compose(reads, st.picks, C);
      var wrap = h('div', { class: 'pm-done' });
      wrap.appendChild(h('h2', { class: 'pm-dt', id: 'pm-q', tabindex: '-1' }, C.done.replace('{t}', work.t)));
      if (editing) {
        var ta = h('textarea', { class: 'pm-ta pm-ed', id: 'pm-ta', rows: '8', 'aria-label': C.edit }, body);
        var saveIt = function () {
          var v = ta.value.trim();
          st.text = v && v !== compose(reads, st.picks, C) ? v : '';
          save();
          editing = false;
          render({ focusQ: true });
        };
        ta.addEventListener('keydown', function (ev) {
          if (ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing && ev.keyCode !== 229) {
            ev.preventDefault();
            saveIt();
          } else if (ev.key === 'Escape') {
            editing = false;
            render({ focusQ: true });
          }
        });
        wrap.appendChild(ta);
        wrap.appendChild(h('div', { class: 'pm-acts' }, h('button', { type: 'button', class: 'ak-btn solid', onclick: saveIt }, C.put)));
        return wrap;
      }
      wrap.appendChild(h('p', { class: 'pm-essay' }, body));
      var acts = h('div', { class: 'pm-acts' });
      acts.appendChild(h('button', { type: 'button', class: 'ak-btn line', onclick: function () { editing = true; render({}); var t = document.getElementById('pm-ta'); if (t) t.focus(); } }, C.edit));
      acts.appendChild(h('button', { type: 'button', class: 'ak-btn line', onclick: function () { window.print(); } }, C.print));
      acts.appendChild(h('button', { type: 'button', class: 'ak-btn line', onclick: function () { st = { picks: {}, text: '' }; save(); view = null; hold = null; editing = false; render({ focusQ: true, top: true }); } }, C.again));
      if (App.world && typeof App.world.startWork === 'function') {
        acts.appendChild(h('button', { type: 'button', class: 'ak-btn line', onclick: function () { App.world.startWork(workId); } }, C.toWorld));
      }
      wrap.appendChild(acts);
      return wrap;
    }

    function render(o) {
      o = o || {};
      var open = firstOpen(reads, st.picks);
      var idx = hold != null ? hold : view != null ? view : open;
      var done = idx < 0;
      var step = done ? null : reads.steps[idx];
      var keepY = window.pageYOffset;
      app.innerHTML = '';
      var poem = poemNode(step, done);
      var shell = h(
        'div',
        { class: 'ak-shell pm-shell' + (done ? ' pm-isdone' : '') },
        h('div', { class: 'pm-top' }, h('a', { class: 'ak-link pm-back', href: '#/read/' + workId }, C.back)),
        h('h1', { class: 'pm-title' }, work.t),
        h('p', { class: 'pm-by' }, work.a),
        poem,
        h('div', { class: 'pm-main', 'aria-live': 'polite' }, done ? doneNode() : stepNode(step)),
        pastNode(idx)
      );
      app.appendChild(shell);
      /* 지금 대목이 시 칸 안에서 보이게(쪽은 안 움직인다) */
      var on = step && step.at ? poem.querySelector('.pm-ps[data-pid="' + step.at + '"]') : null;
      if (on && poem.scrollHeight > poem.clientHeight) poem.scrollTop = Math.max(0, on.offsetTop - poem.offsetTop - 8);
      if (o.focusQ) {
        var q = document.getElementById('pm-q');
        var first = !editing && step && !linePhase(step) ? document.querySelector('.pm-opt') : null;
        var ft = editing ? document.getElementById('pm-ta') : first || q;
        if (ft) ft.focus({ preventScroll: true });
      }
      window.scrollTo(0, o.top ? 0 : keepY);
    }

    render({ top: true });
  }

  P.leave = leave;
  P.route = function (parts) {
    if (parts[0] !== 'poem') return false;
    leave();
    var id = parts[1];
    if (!id || !P.reads[id] || !workOf(id)) {
      location.replace('#/works');
      return true;
    }
    page(id);
    return true;
  };
})();
