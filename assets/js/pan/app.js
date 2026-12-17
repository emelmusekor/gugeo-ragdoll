/* 넘겨 보는 문학(index.html): 위로 밀면 다음 판. 자료는 pan/data.js, 노는 방법은 아래 엔진 셋(박자 타기·다음 말·받아치기). */
(function () {
'use strict';
const PANS = window.PANS;
window.__err = null;
window.addEventListener('error', e => { (window.__err = window.__err || []).push(String(e.message)); });
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = s => document.querySelector(s);
const h = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const now = () => performance.now() / 1000;
const vib = ms => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {} };
const later = (fn, ms, list) => { const id = setTimeout(fn, ms); if (list) list.push(id); return id; };
const LS = (() => { const mem = {}; let ok = false; try { localStorage.setItem('hani.t', '1'); localStorage.removeItem('hani.t'); ok = true; } catch (e) {} return { get(k) { try { return ok ? localStorage.getItem(k) : (k in mem ? mem[k] : null); } catch (e) { return mem[k] ?? null; } }, set(k, v) { mem[k] = v; try { if (ok) localStorage.setItem(k, v); } catch (e) {} } }; })();
const pick = a => a[Math.floor(Math.random() * a.length)];
const KN = { beat: '박자 타기', next: '다음 말', reply: '받아치기' };
const FINE = matchMedia('(hover: hover) and (pointer: fine)').matches;
const HINT = { beat: FINE ? '북소리에 맞춰 누르세요. 스페이스도 됩니다' : '북소리에 맞춰 화면을 누르세요', next: '빈칸에 넣을 말을 고르세요', reply: '받아칠 말을 고르세요' };
/* 해 본 판 */
const Done = {
  K: 'hani.v1.panDone',
  all() { try { return JSON.parse(LS.get(this.K)) || []; } catch (e) { return []; } },
  has(id) { return this.all().includes(id); },
  add(id) { const a = this.all(); if (!a.includes(id)) { a.push(id); LS.set(this.K, JSON.stringify(a)); } },
};
/* 목록 타일 구절: hook 이 없으면 원문에서 만든다 */
function hookOf(P) {
  if (P.hook) return P.hook;
  if (P.kind === 'beat') return P.pages[0].lines[0].replace(/\|\w+/g, '');
  if (P.kind === 'next') return P.lead.split(' ').slice(-2).join(' ') + ' ___' + P.tail;
  if (P.kind === 'reply') return P.start.t;
  return P.title;
}

/* 글자 크기 맞추기: el 을 w×h 안에 들어가는 가장 큰 글자로 */
function fit(el, w, hgt, lo = 14, hi = 150) {
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1; el.style.fontSize = m + 'px';
    if (el.scrollWidth <= w + 1 && el.offsetHeight <= hgt + 1) lo = m; else hi = m;
  }
  el.style.fontSize = lo + 'px'; return lo;
}

/* ───────── 소리 ───────── */
const Snd = {
  ctx: null, out: null, noise: null, on: LS.get('hani.v1.mute') !== '1',
  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      const c = this.ctx = new AC({ latencyHint: 'interactive' });
      this.out = c.createGain(); this.out.gain.value = this.on ? 0.9 : 0;
      const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
      this.out.connect(comp); comp.connect(c.destination);
      const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.noise = b;
    }
    if (this.ctx.state !== 'running') this.ctx.resume();
  },
  get ok() { return !!this.ctx; },
  at(perf) { return this.ctx.currentTime + Math.max(0, perf - now()); },
  setOn(v) { this.on = v; LS.set('hani.v1.mute', v ? '0' : '1'); if (this.out) this.out.gain.setTargetAtTime(v ? 0.9 : 0, this.ctx.currentTime, 0.02); },
  env(g, t, a, peak, dec) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec); },
  osc(type, f0, f1, t, a, peak, dec, dur) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    this.env(g, t, a, peak, dec); o.connect(g); g.connect(this.out); o.start(t); o.stop(t + a + dec + 0.05);
  },
  nz(type, f, q, t, a, peak, dec, f1) {
    const c = this.ctx, n = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
    n.buffer = this.noise; fl.type = type; fl.frequency.setValueAtTime(f, t); if (f1) fl.frequency.exponentialRampToValueAtTime(f1, t + a + dec); fl.Q.value = q;
    this.env(g, t, a, peak, dec); n.connect(fl); fl.connect(g); g.connect(this.out); n.start(t, Math.random() * 1.5); n.stop(t + a + dec + 0.05);
  },
  T(t) { return t == null ? this.ctx.currentTime : t; },
  dung(t, v = 1) { if (!this.ctx) return; t = this.T(t); this.osc('sine', 140, 50, t, 0.004, 0.95 * v, 0.6, 0.3); this.nz('lowpass', 900, 0.7, t, 0.002, 0.4 * v, 0.07); },
  kung(t, v = 1) { if (!this.ctx) return; t = this.T(t); this.osc('sine', 95, 42, t, 0.006, 0.8 * v, 0.9, 0.45); },
  deok(t, v = 1) { if (!this.ctx) return; t = this.T(t); this.nz('bandpass', 2600, 1.4, t, 0.001, 0.55 * v, 0.05); this.osc('triangle', 480, 300, t, 0.002, 0.25 * v, 0.06, 0.06); },
  stroke(s, t, v) { if (s === '덩') this.dung(t, v); else if (s === '쿵') this.kung(t, v * 0.8); else this.deok(t, v); },
  pop(f = 520, v = 0.35, t) { if (!this.ctx) return; t = this.T(t); this.osc('triangle', f, f * 1.7, t, 0.003, v, 0.11, 0.05); },
  tick(v = 0.08) { if (!this.ctx) return; this.nz('highpass', 3500, 0.7, this.ctx.currentTime, 0.001, v, 0.018); },
  blip(f, v = 0.16, t) { if (!this.ctx) return; t = this.T(t); this.osc('square', f, f * 0.92, t, 0.002, v * 0.5, 0.045, 0.04); },
  chime(f, v = 0.2, t) { if (!this.ctx) return; t = this.T(t); this.osc('sine', f, f, t, 0.004, v, 1.1, 0); this.osc('sine', f * 2.01, f * 2.01, t, 0.004, v * 0.3, 0.6, 0); },
  whoosh(v = 0.5, d = 0.5, f0 = 400, f1 = 3000) { if (!this.ctx) return; this.nz('bandpass', f0, 1.2, this.ctx.currentTime, d * 0.4, v, d * 0.6, f1); },
  thud(v = 1) { if (!this.ctx) return; const t = this.ctx.currentTime; this.osc('sine', 110, 38, t, 0.003, v, 0.5, 0.25); this.nz('lowpass', 500, 0.8, t, 0.002, 0.6 * v, 0.12); },
  loop(type, f, q, gain) {
    if (!this.ctx) return null;
    const c = this.ctx, n = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
    n.buffer = this.noise; n.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = 0.0001;
    n.connect(fl); fl.connect(g); g.connect(this.out); n.start();
    g.gain.setTargetAtTime(gain, c.currentTime, 0.12);
    return {
      set(o) { const t = c.currentTime; if (o.gain != null) g.gain.setTargetAtTime(o.gain, t, o.tc || 0.12); if (o.f) fl.frequency.setTargetAtTime(o.f, t, 0.1); if (o.q) fl.Q.value = o.q; if (o.type) fl.type = o.type; },
      stop() { const t = c.currentTime; g.gain.setTargetAtTime(0.0001, t, 0.08); try { n.stop(t + 0.5); } catch (e) {} },
    };
  },
};

/* ───────── 모은 카드 ───────── */
const Store = {
  K: 'hani.v1.pan',
  all() { try { return JSON.parse(LS.get(this.K)) || []; } catch (e) { return []; } },
  save(a) { LS.set(this.K, JSON.stringify(a)); },
  add(c) { const a = this.all(); if (a.some(x => x.text === c.text && x.pan === c.pan)) return false; a.unshift(c); this.save(a.slice(0, 300)); return true; },
};
function cardCount() { const n = Store.all().length; $('#nBox').textContent = n ? n : ''; }

function wrapLines(g, text, maxW) {
  const out = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (const w of para.split(' ')) {
      const t = line ? line + ' ' + w : w;
      if (g.measureText(t).width <= maxW || !line) line = t; else { out.push(line); line = w; }
    }
    out.push(line);
  }
  return out;
}
async function cardImage(c) {
  const fam = { sans: 'PanSans', serif: 'PanSerif', brush: 'PanBrush' }[c.font] || 'PanSans';
  const stack = `"${fam}", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif`;
  try { await document.fonts.load(`${c.fw || 700} 60px "${fam}"`, c.text); await document.fonts.load('500 34px "PanSans"'); } catch (e) {}
  const cv = document.createElement('canvas'); cv.width = 1080; cv.height = 1350;
  const g = cv.getContext('2d');
  g.fillStyle = c.bg; g.fillRect(0, 0, 1080, 1350);
  g.fillStyle = c.fg; g.textBaseline = 'alphabetic';
  let size = 112, lines;
  for (; size > 30; size -= 4) {
    g.font = `${c.fw || 700} ${size}px ${stack}`;
    lines = wrapLines(g, c.text, 900);
    if (lines.length * size * 1.34 <= 940 && lines.every(l => g.measureText(l).width <= 900)) break;
  }
  const lh = size * 1.34, top = 140 + (940 - lines.length * lh) / 2 + size;
  lines.forEach((l, i) => g.fillText(l, 90, top + i * lh));
  g.font = `500 34px "PanSans", sans-serif`; g.globalAlpha = 0.85;
  g.fillText(`「${c.title}」 ${c.author}`, 90, 1350 - 100);
  g.globalAlpha = 1;
  const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
  const name = `hani-${c.pan}.png`;
  /* 되는 순서대로: 공유창 → 내려받기 → 크게 띄워 길게 눌러 저장 */
  if (blob && navigator.share && navigator.canShare && window.isSecureContext) {
    const file = new File([blob], name, { type: 'image/png' });
    let can = false; try { can = navigator.canShare({ files: [file] }); } catch (e) {}
    if (can) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  }
  if (blob && 'download' in HTMLAnchorElement.prototype && !/iPhone|iPad|iPod/.test(navigator.userAgent)) {
    const u = URL.createObjectURL(blob), l = document.createElement('a'); l.href = u; l.download = name; document.body.appendChild(l); l.click();
    setTimeout(() => { URL.revokeObjectURL(u); l.remove(); }, 1500); return;
  }
  showPic(cv.toDataURL('image/png'), c);
}
function showPic(url, c) {
  const ov = h('div', 'pic'); ov.dataset.nograb = '1';
  const x = h('button', 'x'); x.setAttribute('aria-label', '닫기'); x.innerHTML = '<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.4"><path d="M4 4l16 16M20 4L4 20"/></svg>';
  const img = new Image(); img.src = url; img.alt = c.title;
  ov.append(x, img, h('div', 'tip', '그림을 길게 누르면 저장할 수 있어요.'));
  x.onclick = () => ov.remove();
  document.body.appendChild(ov);
}
function openBox() {
  const list = $('#boxList'); list.innerHTML = '';
  const a = Store.all();
  if (!a.length) { list.appendChild(h('div', 'none', '아직 담은 카드가 없어요.')); }
  for (const c of a) {
    const el = h('div', 'card f-' + c.font);
    el.style.setProperty('--bg', c.bg); el.style.setProperty('--fg', c.fg); el.style.setProperty('--fw', c.fw || 700);
    el.appendChild(h('p', '', c.text));
    const row = h('div', 'row'); row.appendChild(h('span', '', `「${c.title}」 ${c.author}`));
    const b = h('button', 'btn', '그림으로 저장'); b.onclick = () => cardImage(c);
    row.appendChild(b); el.appendChild(row); list.appendChild(el);
  }
  $('#box').hidden = false; $('#box').scrollTop = 0;
}

/* ───────── 넘기기 ───────── */
const deck = $('#deck');
const Deck = {
  i: 0, cur: null, eng: null, busy: false, swipedAt: 0,
  P() { return PANS[this.i]; },
  /* 이전·다음은 지금 거른 노는 방법 안에서 돈다(이 판이 거른 것에 없으면 모든 판에서) */
  near(d) {
    let o = order(); if (!o.includes(this.i)) o = PANS.map((_, k) => k);
    const at = o.indexOf(this.i); return o[(at + d + o.length) % o.length];
  },
  go(d, from = 0) { if (this.busy) return; this.show(this.near(d), d, from); },
  restart() { if (this.busy) return; this.show(this.i, 0); },
  show(n, d, from = 0) {
    const P = PANS[n], old = this.cur;
    if (this.eng) { try { this.eng.destroy(); } catch (e) {} }
    closeSheet();
    const el = h('section', 'pan f-' + P.font);
    el.tabIndex = -1; el.setAttribute('aria-label', `${P.title}, ${KN[P.kind]}`);
    for (const k of ['bg', 'fg', 'ac', 'sky', 'skyFg']) if (P[k]) el.style.setProperty('--' + k, P[k]);
    el.style.setProperty('--fw', P.fw || 700); el.style.setProperty('--frame', P.bg);
    deck.appendChild(el);
    this.cur = el; this.i = n;
    document.body.style.setProperty('--uifg', P.fg); document.body.style.setProperty('--barbg', P.bg);
    document.querySelector('meta[name=theme-color]').content = P.bg;
    try { history.replaceState(history.state, '', location.pathname + location.search + '#' + P.id); } catch (e) {}
    $('#bNext').classList.remove('hot');
    const api = mkApi(el, P);
    try { this.eng = ENG[P.kind](el, P, api); } catch (e) { (window.__err = window.__err || []).push(String(e.stack || e)); }
    if (HINT[P.kind]) { const hn = h('div', 'hint', HINT[P.kind]); hn.setAttribute('aria-live', 'polite'); el.appendChild(hn); }
    try { el.focus({ preventScroll: true }); } catch (e) {}
    if (!old) { el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: RM ? 80 : 180 }); return; }
    this.busy = true;
    const H = deck.clientHeight, dur = RM ? 160 : 380;
    if (d === 0) {
      el.style.opacity = 0; el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, fill: 'forwards' });
      setTimeout(() => { old.remove(); el.style.opacity = ''; this.busy = false; }, 230); return;
    }
    const ease = 'cubic-bezier(.2,.8,.2,1)';
    el.animate([{ transform: `translateY(${d * H + from}px)` }, { transform: 'translateY(0)' }], { duration: dur, easing: ease });
    old.animate([{ transform: `translateY(${from}px)` }, { transform: `translateY(${-d * H}px)` }], { duration: dur, easing: ease, fill: 'forwards' });
    setTimeout(() => { old.remove(); this.busy = false; }, dur + 20);
  },
};
function mkApi(el, P) {
  return {
    rm: RM,
    /* 첫 동작을 하면 할 일 줄을 걷는다 */
    acted() { const hn = el.querySelector('.hint'); if (hn && !hn.classList.contains('off')) { hn.classList.add('off'); later(() => hn.remove(), 400); } },
    finish(card) {
      if (el.querySelector('.end')) return;
      this.acted();
      Done.add(P.id); markDone(P.id);
      if (Deck.cur === el) $('#bNext').classList.add('hot');
      const pg = el.querySelector('.prog'); if (pg) pg.remove();
      const end = h('div', 'end');
      const src = h('div', 'src', P.kind === 'reply' ? '' : `「${P.title}」 ${P.author}`);
      if (P.link) { const go = h('a', 'go', P.link.t); go.href = P.link.href; src.appendChild(go); }
      end.appendChild(src);
      const bs = h('div', 'btns');
      const keep = h('button', 'btn fill', '담기'), again = h('button', 'btn', '다시');
      keep.onclick = () => {
        if (keep.classList.contains('done')) return;
        const c = Object.assign({ pan: P.id, title: P.title, author: P.author, bg: P.bg, fg: P.fg, font: P.font, fw: P.fw, at: Date.now() }, typeof card === 'function' ? card() : card);
        Store.add(c); keep.classList.add('done'); cardCount(); flyToBox(keep, P.fg); Snd.pop(780, 0.3); vib(12);
      };
      again.onclick = () => Deck.restart();
      bs.append(keep, again); end.appendChild(bs); el.appendChild(end);
      requestAnimationFrame(() => end.classList.add('on'));
    },
  };
}
function flyToBox(from, color) {
  const a = from.getBoundingClientRect(), b = $('#bBox').getBoundingClientRect();
  const f = h('div', 'flyc'); f.style.color = color; f.style.left = (a.left + a.width / 2 - 17) + 'px'; f.style.top = (a.top - 10) + 'px';
  document.body.appendChild(f);
  requestAnimationFrame(() => requestAnimationFrame(() => { f.style.transform = `translate(${b.left + b.width / 2 - a.left - a.width / 2}px,${b.top - a.top + 10}px) scale(.4)`; f.style.opacity = '0.2'; }));
  setTimeout(() => f.remove(), 560);
}

/* 손짓: 위·아래로 밀면 넘김. data-nograb 위에서 시작한 손짓은 넘기지 않는다 */
let G = null;
window.addEventListener('pointerdown', () => Snd.ensure(), true);
window.addEventListener('keydown', () => Snd.ensure(), true);
deck.addEventListener('pointerdown', e => {
  if (e.target.closest('[data-nograb]')) { G = null; return; }
  G = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), nav: false, dy: 0 };
}, true);
window.addEventListener('pointermove', e => {
  if (!G || e.pointerId !== G.id || Deck.busy) return;
  const dx = e.clientX - G.x, dy = e.clientY - G.y;
  if (!G.nav && Math.abs(dy) > 16 && Math.abs(dy) > Math.abs(dx) * 1.3) {
    G.nav = true; Deck.navving = true;
    const nb = PANS[Deck.near(dy < 0 ? 1 : -1)];
    deck.style.background = nb.bg;
  }
  if (G.nav) { G.dy = dy * 0.75; Deck.cur.style.transform = `translateY(${G.dy}px)`; }
});
const endG = e => {
  if (!G || e.pointerId !== G.id) return;
  const g = G; G = null; Deck.navving = false;
  if (!g.nav) return;
  Deck.swipedAt = performance.now();
  const dt = performance.now() - g.t, v = g.dy / Math.max(dt, 1);
  if (Math.abs(g.dy) > 70 || Math.abs(v) > 0.45) { Deck.cur.style.transform = ''; Deck.go(g.dy < 0 ? 1 : -1, g.dy); }
  else { const el = Deck.cur; el.animate([{ transform: `translateY(${g.dy}px)` }, { transform: 'none' }], { duration: 200, easing: 'ease-out' }); el.style.transform = ''; }
};
window.addEventListener('pointerup', endG); window.addEventListener('pointercancel', endG);
deck.addEventListener('click', e => { if (performance.now() - Deck.swipedAt < 350) { e.stopPropagation(); e.preventDefault(); } }, true);
let wAcc = 0, wLock = 0, wT = 0;
deck.addEventListener('wheel', e => {
  e.preventDefault(); const t = performance.now();
  if (t - wT > 220) wAcc = 0; wT = t; wAcc += e.deltaY;
  if (t > wLock && Math.abs(wAcc) > 50) { Deck.go(wAcc > 0 ? 1 : -1); wLock = t + 750; wAcc = 0; }
}, { passive: false });
window.addEventListener('keydown', e => {
  const tg = e.target, tag = tg.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') return;
  if (!$('#box').hidden) { if (e.key === 'Escape') { $('#box').hidden = true; $('#bBox').focus(); } return; }
  if (!menu.hidden && e.key === 'Escape') { closeMenu(); $('#bMenu').focus(); return; }
  if (View.mode !== 'pan') return;
  const onCtl = tg.closest && tg.closest('button,a');
  if (e.key === 'Escape') { e.preventDefault(); toList(); }
  else if (e.key === 'ArrowDown' || e.key === 'PageDown') { e.preventDefault(); Deck.go(1); }
  else if (e.key === 'ArrowUp' || e.key === 'PageUp') { e.preventDefault(); Deck.go(-1); }
  else if ((e.key === ' ' || e.key === 'Enter') && !onCtl && Deck.eng && Deck.eng.key) { e.preventDefault(); if (!e.repeat) Deck.eng.key(); }
});
document.addEventListener('touchmove', e => { if (!e.target.closest('.box,.pic,.list')) e.preventDefault(); }, { passive: false });
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('contextmenu', e => { if (!e.target.closest('input,.pic img')) e.preventDefault(); });

/* 내가 쓰기 칸 */
let sheetCb = null;
function openSheet(cb) {
  sheetCb = cb; const s = $('#sheet'), i = $('#inp'); s.hidden = false; i.value = ''; i.focus(); placeSheet();
}
function closeSheet() { const s = $('#sheet'); if (!s.hidden) { s.hidden = true; $('#inp').blur(); } sheetCb = null; }
function placeSheet() {
  const vv = window.visualViewport, s = $('#sheet');
  if (!vv) return; s.style.bottom = Math.max(0, window.innerHeight - vv.height - vv.offsetTop) + 'px';
}
if (window.visualViewport) { visualViewport.addEventListener('resize', placeSheet); visualViewport.addEventListener('scroll', placeSheet); }
const sheetOk = () => { const v = $('#inp').value.trim().replace(/\s+/g, ' '); const cb = sheetCb; closeSheet(); if (v && cb) cb(v); };
$('#inpOk').onclick = sheetOk;
$('#inp').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); sheetOk(); } if (e.key === 'Escape') closeSheet(); });
deck.addEventListener('pointerdown', () => { if (!$('#sheet').hidden) closeSheet(); }, true);

/* ───────── 엔진 1: 박자 타기 ───────── */
function engBeat(root, P, api) {
  const T = [], el = h('div', 'beat'); root.appendChild(el);
  let sky = null;
  if (P.sky) { sky = h('div', 'sky'); sky.append(h('i', 'v'), h('i', 'hz'), h('i', 'fr')); el.appendChild(sky); }
  const verse = h('div', 'verse'); el.appendChild(verse);
  /* 첫 낱말 둘레의 테: 박마다 조여들어 박에 딱 맞는다(소리를 꺼도 누를 때가 보이게) */
  const cue = h('div', 'cue hide'), cw = h('span', 'cw'), cueI = h('i'), ring = h('b', 'tring'); cw.append(cueI, ring); cue.appendChild(cw); el.appendChild(cue);
  /* 남은 낱말: 얇은 줄 */
  const prog = h('div', 'prog'), progI = h('i'); prog.appendChild(progI); el.appendChild(prog);
  let cueOn = false;
  function showCue(txt) {
    cueI.textContent = txt; const W = el.clientWidth;
    const bk = P.font === 'brush' ? 1.45 : 1; cue.style.fontSize = Math.round(Math.min(160 * bk, W * 0.84 * bk / Math.max(1.6, [...txt].length * (P.font === 'brush' ? 1.2 : 1)))) + 'px';
    cue.classList.remove('hide'); cueOn = true;
    cueI.animate([{ transform: 'scale(.4)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 220, easing: 'cubic-bezier(.2,1.5,.4,1)' });
  }
  function flyCue(w) {
    if (!cueOn) return; cueOn = false;
    const a = cueI.getBoundingClientRect(), b = w.getBoundingClientRect();
    const k = b.height / Math.max(1, a.height);
    cueI.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${b.left + b.width / 2 - a.left - a.width / 2}px,${b.top + b.height / 2 - a.top - a.height / 2}px) scale(${k})`, opacity: 0 }], { duration: 170, easing: 'cubic-bezier(.5,0,.8,.6)' });
    later(() => { if (!cueOn) cue.classList.add('hide'); }, 160, T);
  }
  const pages = P.pages.map(pg => ({ bpm: pg.bpm, pat: pg.pat, lines: pg.lines.map(l => l.split(' ').map(tok => { const [w, fx] = tok.split('|'); return { w, fx: fx || '' }; })) }));
  const flat = []; pages.forEach((pg, pi) => pg.lines.forEach(l => l.forEach(t => flat.push({ pi, t }))));
  let pi = -1, words = [], wi = 0, vin = null, dead = false, started = false, done = false, replaying = false;
  let dur = 60 / pages[0].bpm, pat = pages[0].pat, nextT = now() + 0.4, bn = 0, beats = [];
  const rec = [];
  function build(p) {
    pi = p; const pg = pages[p];
    if (vin) { const o = vin; o.classList.add('out'); later(() => o.remove(), 260, T); }
    vin = h('div', 'vin'); words = []; wi = 0;
    pg.lines.forEach(l => {
      const ln = h('span', 'ln');
      l.forEach((tk, k) => {
        const w = h('span', 'w' + (tk.fx ? ' ' + tk.fx : '')), i = h('i', '', tk.w); w.appendChild(i); ln.appendChild(w); words.push(w);
        if (k < l.length - 1) ln.appendChild(document.createTextNode(' '));
      });
      vin.appendChild(ln);
    });
    if (vin.previousSibling) vin.style.position = 'relative';
    verse.appendChild(vin);
    const r = verse.getBoundingClientRect();
    fit(vin, r.width, r.height, 16, 140);
    if (verse.children.length > 1) { vin.style.position = 'absolute'; vin.style.left = 0; vin.style.right = 0; vin.style.top = '50%'; vin.style.transform = 'translateY(-50%)'; vin.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200 }); later(() => { if (vin && verse.children.length === 1) { vin.style.position = ''; vin.style.top = ''; vin.style.transform = ''; } }, 280, T); }
    dur = 60 / pg.bpm; pat = pg.pat;
  }
  build(0);
  showCue(pages[0].lines[0][0].w);
  // 북 장단: 미리 0.1초 앞까지 예약
  const sched = setInterval(() => {
    if (dead) return;
    const t = now();
    if (nextT < t - 0.2) { nextT = t + 0.05; bn = 0; }
    while (nextT < t + 0.12) {
      const s = pat[bn % pat.length];
      if (Snd.ok) Snd.stroke(s, Snd.at(nextT), replaying ? 0.45 : (done ? 0.3 : 0.7));
      beats.push(nextT); if (beats.length > 12) beats.shift();
      const delay = Math.max(0, (nextT - t) * 1000);
      later(() => {
        if (dead) return;
        if (cueOn) { cue.classList.remove('j', 'k'); void cue.offsetWidth; cue.classList.add(s === '덩' ? 'j' : 'k'); ring.animate([{ transform: 'scale(1.6)', opacity: 0.2 }, { transform: 'scale(1)', opacity: 1 }], { duration: dur * 1000, easing: 'cubic-bezier(.45,0,.9,.6)', fill: 'forwards' }); }
        if (s === '덩' && vin && !RM) { vin.classList.remove('pulse'); void vin.offsetWidth; vin.classList.add('pulse'); }
      }, delay, T);
      nextT += dur; bn++;
      if (bn % pat.length === 0) { const pg = pages[Math.max(pi, 0)]; dur = 60 / pg.bpm; pat = pg.pat; }
    }
  }, 25);
  function stamp(w, on, rot, dy, fx) {
    w.classList.remove('on', 'hit'); void w.offsetWidth;
    w.style.setProperty('--rot', rot + 'deg'); w.style.setProperty('--dy', dy + 'em');
    w.classList.add('on'); if (on && !fx) w.classList.add('hit');
    if (fx === 'heavy' || fx === 'hammer') {
      if (Snd.ok) { Snd.kung(null, 1); if (fx === 'hammer') { Snd.dung(Snd.ctx.currentTime + 0.12, 1); } }
      vib(fx === 'hammer' ? [18, 60, 25] : 25);
      if (!RM) { root.classList.remove('shake'); void root.offsetWidth; root.classList.add('shake'); }
    } else if (fx === 'light') { if (Snd.ok) { Snd.chime(1320, 0.12); } }
    else if (fx === 'soft') { if (Snd.ok) Snd.pop(380, 0.12); }
    else { if (Snd.ok) Snd.pop(on ? 640 : 470 + Math.random() * 120, on ? 0.3 : 0.22); }
    if (on && Snd.ok) { Snd.dung(null, 0.9); vib(10); if (!RM) { root.classList.remove('flash'); void root.offsetWidth; root.classList.add('flash'); } }
    if (fx === 'open') openSky();
  }
  function openSky() {
    if (!sky) return;
    el.classList.add('opened'); sky.className = 'sky o'; root.style.setProperty('--fg', P.skyFg); root.style.setProperty('--bg', P.sky); document.body.style.setProperty('--uifg', P.skyFg); document.body.style.setProperty('--barbg', P.sky); Snd.whoosh(0.6, 0.5, 300, 2600); vib(20);
    later(() => { sky.className = 'sky h'; Snd.deok(null, 0.6); }, 330, T);
    later(() => { sky.className = 'sky o'; Snd.whoosh(0.7, 0.6, 400, 3200); }, 620, T);
  }
  function tap() {
    if (dead || done || replaying) return;
    if (!started) api.acted();
    started = true;
    if (wi >= words.length) { if (pi + 1 < pages.length) build(pi + 1); else return; }
    const wasCue = cueOn;
    const t = now();
    let best = beats[0] ?? t, bd = 9;
    for (const b of beats) { const d = t - b; if (Math.abs(d) < Math.abs(bd)) { bd = d; best = b; } }
    const tol = Math.min(0.12, dur * 0.26), on = Math.abs(bd) <= tol;
    const fx = flat[rec.length].t.fx; const mv = fx === 'acc' ? '' : fx;
    const k = Math.max(-1, Math.min(1, bd / (dur / 2)));
    const rot = on ? 0 : Math.round(k * (RM ? 5 : 13) * 10) / 10, dy = on ? 0 : Math.round(k * 0.12 * 100) / 100;
    const w = words[wi++];
    stamp(w, on, rot, dy, mv);
    if (wasCue) flyCue(w);
    rec.push({ t, on, rot, dy, fx: mv, pi });
    progI.style.transform = `scaleX(${rec.length / flat.length})`;
    if (wi >= words.length) {
      if (pi + 1 >= pages.length) { done = true; later(replay, 1100, T); }
      else { const myPi = pi; later(() => { if (dead || pi !== myPi || wi < words.length) return; vin.classList.add('dim'); showCue(pages[pi + 1].lines[0][0].w); }, Math.max(450, dur * 900), T); }
    }
  }
  function replay() {
    if (dead) return;
    replaying = true; if (sky) { sky.className = 'sky'; el.classList.remove('opened'); root.style.setProperty('--fg', P.fg); root.style.setProperty('--bg', P.bg); document.body.style.setProperty('--uifg', P.fg); document.body.style.setProperty('--barbg', P.bg); }
    build(0);
    let acc = 0, prevT = rec[0].t;
    rec.forEach((r, k) => {
      const gap = Math.min(1.2, Math.max(0.1, r.t - prevT)); prevT = r.t;
      acc += k === 0 ? 0.55 : gap;
      later(() => {
        if (dead) return;
        if (r.pi !== pi || wi >= words.length) build(r.pi);
        stamp(words[wi++], r.on, r.rot, r.dy, r.fx);
      }, acc * 1000, T);
    });
    later(() => { if (dead) return; replaying = false; api.finish({ text: P.pages.map(pg => pg.lines.map(l => l.replace(/\|\w+/g, '')).join('\n')).join('\n\n') }); }, (acc + 1.1) * 1000, T);
  }
  el.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; if (e.button > 0) return; tap(); });
  return { key: tap, destroy() { dead = true; clearInterval(sched); T.forEach(clearTimeout); } };
}

/* 글자 자리: 장면이 이 안에서는 흐려진다 */
function maskRects(cv, masks) { if (!masks) return []; const c = cv.getBoundingClientRect(); return masks().map(r => ({ l: r.left - c.left - 8, t: r.top - c.top - 8, r: r.right - c.left + 8, b: r.bottom - c.top + 8 })); }
const inM = (ms, x, y) => { for (const m of ms) if (x > m.l && x < m.r && y > m.t && y < m.b) return true; return false; };
/* ───────── 장면: 비 ───────── */
function sceneRain(cv, P, masks) {
  const g = cv.getContext('2d'); let W = 0, H = 0, dpr = 1, ps = [], mode = 'idle', glyphs = ['·'], snd = null, dead = false, raf = 0, tAcc = 0, last = now(), sneakT = 0;
  const M = {
    idle: { n: 10, size: 14, sp: 60, slant: 0, wt: 400, a: 0.45 },
    drip: { n: 70, size: 24, sp: 420, slant: 0.12, wt: 700, a: 0.45 },
    mist: { n: 170, size: 13, sp: 70, slant: 0.05, wt: 300, a: 0.5, wob: 1 },
    pour: { n: 95, size: 46, sp: 1250, slant: 0.22, wt: 900, a: 0.5, stretch: 1.9 },
    sneak: { n: 16, size: 30, sp: 0, slant: 0, wt: 800, a: 0.55, sneak: 1 },
    custom: { n: 60, size: 28, sp: 240, slant: 0.08, wt: 800, a: 0.5 },
  };
  function size() { dpr = Math.min(2, devicePixelRatio || 1); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr; }
  function spawn(m, anyY) { return { x: Math.random() * (W + 200) - 100, y: anyY ? Math.random() * H : -m.size - Math.random() * 80, v: m.sp * (0.75 + Math.random() * 0.5), ch: pick(glyphs), ph: Math.random() * 6, step: Math.random() }; }
  function set(md, word) {
    mode = md; const m = M[md];
    glyphs = md === 'idle' ? ['·'] : [...new Set([...(word || '').replace(/\s/g, '')])];
    if (!glyphs.length) glyphs = ['·'];
    ps = []; for (let i = 0; i < m.n; i++) ps.push(spawn(m, true));
    if (snd) snd.stop(); snd = null;
    if (Snd.ok) {
      if (md === 'drip') snd = Snd.loop('bandpass', 1400, 0.9, 0.16);
      else if (md === 'mist') snd = Snd.loop('highpass', 4200, 0.5, 0.06);
      else if (md === 'pour') { snd = Snd.loop('lowpass', 6000, 0.4, 0.42); Snd.thud(0.6); vib([30, 40, 30]); }
      else if (md === 'sneak') snd = Snd.loop('bandpass', 700, 2, 0.03);
      else if (md === 'custom') snd = Snd.loop('bandpass', 1800, 0.8, 0.12);
    }
  }
  function frame() {
    if (dead) return; raf = requestAnimationFrame(frame);
    const t = now(), dt = Math.min(0.05, t - last); last = t; tAcc += dt;
    const m = M[mode];
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    const ms = maskRects(cv, masks); g.fillStyle = P.rain || P.fg; g.globalAlpha = m.a; g.font = `${m.wt} ${m.size}px ${P.font === 'serif' ? 'PanSerif' : 'PanSans'}, sans-serif`; g.textAlign = 'center';
    let stepping = false;
    if (m.sneak) { sneakT += dt; if (sneakT > 0.55) { sneakT = 0; stepping = true; } }
    for (const p of ps) {
      if (m.sneak) {
        if (stepping && Math.random() < 0.6) { p.tx = 40 + Math.random() * 50; p.ty = 18 + Math.random() * 40; p.k = 0; if (Snd.ok && Math.random() < 0.15) Snd.tick(0.05); }
        if (p.tx) { const s = Math.min(p.tx, 260 * dt); p.x += s * 0.8; p.y += s * (p.ty / p.tx); p.tx -= s; if (p.tx < 1) p.tx = 0; }
        if (p.y > H + 40 || p.x > W + 60) { Object.assign(p, spawn(m, false)); p.x = -40 + Math.random() * W * 0.6; }
      } else {
        p.y += p.v * dt; p.x += p.v * m.slant * dt + (m.wob ? Math.sin(tAcc * 2 + p.ph) * 14 * dt : 0);
        if (p.y > H + m.size) Object.assign(p, spawn(m, false));
      }
      g.globalAlpha = inM(ms, p.x, p.y) ? m.a * 0.18 : m.a;
      if (m.stretch) { g.save(); g.translate(p.x, p.y); g.rotate(-m.slant); g.scale(0.7, m.stretch); g.fillText(p.ch, 0, 0); g.restore(); }
      else if (m.slant && !m.sneak) { g.save(); g.translate(p.x, p.y); g.rotate(-m.slant * 0.8); g.fillText(p.ch, 0, 0); g.restore(); }
      else g.fillText(p.ch, p.x, p.y);
    }
    if (mode === 'drip' && Snd.ok && Math.random() < dt * 7) Snd.tick(0.07);
    g.globalAlpha = 1;
  }
  size(); set('idle'); frame();
  const ro = new ResizeObserver(size); ro.observe(cv);
  return { set, wind() {}, destroy() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); if (snd) snd.stop(); } };
}

/* ───────── 장면: 별 ───────── */
function sceneStars(cv, P, masks) {
  const g = cv.getContext('2d'); let W = 0, H = 0, dpr = 1, st = [], mode = 'idle', glyphs = null, dead = false, raf = 0, last = now(), tt = 0, band = -1, windS = null, windLv = 0, bandSnd = 0;
  function size() { dpr = Math.min(2, devicePixelRatio || 1); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr; }
  function mk(i) { const x = Math.random() * W, y = Math.random() * H; return { x, y, hx: x, hy: y, vx: 0, vy: 0, r: 1.2 + Math.random() * (i % 9 === 0 ? 4.5 : 2.2), ph: Math.random() * 6, glow: 0, ch: null }; }
  function reset() { st = []; for (let i = 0; i < 80; i++) st.push(mk(i)); }
  function set(md, word) {
    mode = md; glyphs = md === 'custom' ? [...new Set([...word.replace(/\s/g, '')])] : null;
    st.forEach(s => { s.ch = glyphs ? pick(glyphs) : null; s.vx = s.vy = 0; });
    if (md === 'fly') st.forEach(s => { s.vx = 60 + Math.random() * 120; s.vy = -20 - Math.random() * 40; });
    band = -1;
    if (md === 'brush') st.forEach(s => { s.sp = 150 + Math.random() * 230; s.by = s.y; s.tr = []; s.ph2 = Math.random() * 6; });
    if (Snd.ok) { if (md === 'brush') Snd.whoosh(0.35, 1.2, 300, 1600); if (md === 'sway') Snd.whoosh(0.3, 1.4, 200, 900); if (md === 'fly') Snd.whoosh(0.6, 0.9, 500, 4000); if (md === 'tickle') for (let k = 0; k < 6; k++) Snd.chime(1500 + Math.random() * 900, 0.08, Snd.ctx.currentTime + k * 0.07); }
  }
  function wind(x, y, dx, dy) {
    const sp = Math.hypot(dx, dy);
    for (const s of st) {
      const d = Math.hypot(s.x - x, s.y - y); if (d > 150) continue;
      const k = (1 - d / 150);
      if (mode === 'tickle') { s.vy -= 120 * k; s.vx += (Math.random() - 0.5) * 200 * k; s.glow = 1; }
      else { s.vx += dx * 7 * k * (mode === 'fly' ? 2.2 : 1); s.vy += dy * 7 * k * (mode === 'fly' ? 2.2 : 1); s.glow = Math.min(1, s.glow + k); }
    }
    windLv = Math.min(1, windLv + sp / 60);
    if (Snd.ok && !windS) windS = Snd.loop('bandpass', 600, 0.8, 0.0001);
    if (mode === 'tickle' && Snd.ok && Math.random() < 0.35) Snd.chime(1700 + Math.random() * 1200, 0.06);
  }
  function star(x, y, r, a) {
    g.globalAlpha = a; g.beginPath();
    g.moveTo(x, y - r * 2.2); g.quadraticCurveTo(x, y, x + r * 2.2, y); g.quadraticCurveTo(x, y, x, y + r * 2.2); g.quadraticCurveTo(x, y, x - r * 2.2, y); g.quadraticCurveTo(x, y, x, y - r * 2.2); g.fill();
  }
  function frame() {
    if (dead) return; raf = requestAnimationFrame(frame);
    const t = now(), dt = Math.min(0.05, t - last); last = t; tt += dt;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); g.fillStyle = P.ac;
    windLv *= Math.pow(0.12, dt);
    if (windS) windS.set({ gain: 0.02 + windLv * 0.3, f: 400 + windLv * 1600, tc: 0.05 });
    if (band >= -0.5) { band += dt * 0.42; if (band > 1.4) { band = -0.4; } if (band > -0.1 && band < -0.08 && Snd.ok && tt - bandSnd > 1) { bandSnd = tt; Snd.whoosh(0.28, 1.6, 250, 1400); } }
    if (glyphs) g.font = `700 22px PanSerif, serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const ms = maskRects(cv, masks);
    for (const s of st) {
      if (mode === 'brush') {
        const px = s.x; s.x += s.sp * (1 + windLv) * dt; s.by += s.vy * dt; s.vy *= Math.pow(0.1, dt);
        s.y = s.by + Math.sin(s.x * 0.007 + s.ph2) * 46;
        if (px < W * 0.5 && s.x >= W * 0.5 && Snd.ok && tt - (sceneStars.ct || 0) > 0.09) { sceneStars.ct = tt; Snd.chime(pick([1047, 1175, 1319, 1568, 1760, 2093, 2349]), 0.05); }
        if (s.x > W + 30) { s.x = -30 - Math.random() * 80; s.by = Math.random() * H; s.tr = []; }
        s.tr.push(s.x, s.y); if (s.tr.length > 56) s.tr.splice(0, 2);
        const hid = inM(ms, s.x, s.y), aa = hid ? 0.08 : 0.9;
        g.strokeStyle = P.ac; g.lineCap = 'round';
        for (let k = 2; k < s.tr.length; k += 2) { g.globalAlpha = aa * (k / s.tr.length) * 0.85; g.lineWidth = (0.8 + s.r) * (k / s.tr.length) * 1.5; g.beginPath(); g.moveTo(s.tr[k - 2], s.tr[k - 1]); g.lineTo(s.tr[k], s.tr[k + 1]); g.stroke(); }
        star(s.x, s.y, s.r * 1.4, aa);
        continue;
      }
      let ox = 0, oy = 0, a = 0.55 + 0.45 * Math.sin(tt * 2 + s.ph), r = s.r;
      if (mode === 'brush' && band > -0.5) { const bx = band * W, d = Math.abs(s.x - bx); if (d < 90) { const k = 1 - d / 90; s.glow = Math.max(s.glow, k); ox += k * 10; } }
      if (mode === 'sway' || mode === 'custom') { const A = (mode === 'sway' ? 12 : 6) + windLv * 30; ox += Math.sin(tt * 1.7 + s.hy * 0.012) * A; oy += Math.cos(tt * 1.3 + s.hx * 0.01) * A * 0.25; }
      if (mode === 'tickle') { if (Math.random() < 0.25) { s.jx = (Math.random() - 0.5) * 6; s.jy = (Math.random() - 0.5) * 6; } ox += s.jx || 0; oy += s.jy || 0; a = Math.random() < 0.08 ? 1 : a; }
      if (mode === 'fly') {
        s.vx += (40 + windLv * 200) * dt; s.vy -= 8 * dt; s.x += s.vx * dt; s.y += s.vy * dt;
        if (s.x > W + 20 || s.y < -20) { s.x = -10 - Math.random() * 60; s.y = Math.random() * H; s.vx = 40 + Math.random() * 80; s.vy = -10 - Math.random() * 30; }
        g.globalAlpha = 0.25; g.fillRect(s.x - Math.min(60, s.vx * 0.12), s.y - 0.6, Math.min(60, s.vx * 0.12), 1.2);
      } else {
        s.vx += (s.hx - s.x) * 3 * dt; s.vy += (s.hy - s.y) * 3 * dt; s.vx *= Math.pow(0.08, dt); s.vy *= Math.pow(0.08, dt);
        s.x += s.vx * dt; s.y += s.vy * dt;
      }
      s.glow *= Math.pow(0.3, dt);
      r *= 1 + s.glow * 0.9; a = Math.min(1, a + s.glow);
      if (inM(ms, s.x + ox, s.y + oy)) a *= 0.1;
      if (s.ch) { g.globalAlpha = a; g.font = `700 ${Math.round(14 + s.r * 5)}px PanSerif, serif`; g.fillText(s.ch, s.x + ox, s.y + oy); }
      else star(s.x + ox, s.y + oy, r, a);
    }
    g.globalAlpha = 1;
  }
  size(); reset(); frame();
  const ro = new ResizeObserver(() => { size(); reset(); }); ro.observe(cv);
  return { set, wind, destroy() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); if (windS) windS.stop(); } };
}

/* ───────── 엔진 2: 다음 말 ───────── */
function engNext(root, P, api) {
  const T = []; let dead = false, chosen = null, first = true, cur = '';
  const el = h('div', 'nx'); root.appendChild(el);
  const cv = h('canvas'); el.appendChild(cv);
  el.appendChild(h('div'));
  const sent = h('div', 'sent'), sin = h('div', 'sin'); sent.appendChild(sin); el.appendChild(sent);
  const cmp = h('div', 'cmp'); el.appendChild(cmp);
  const chips = h('div', 'chips hide'); el.appendChild(chips);
  const scene = (P.scene === 'stars' ? sceneStars : sceneRain)(cv, P, () => [sin, cmp, chips, root.querySelector('.end')].filter(Boolean).map(e => e.getBoundingClientRect()));
  // 문장: 어절 단위로 묶고 글자마다 span
  const chars = [];
  const addWords = (txt, into) => txt.split(' ').forEach((w, k, arr) => {
    const ws = h('span', 'w'); [...w].forEach(ch => { const c = h('span', 'c', ch); ws.appendChild(c); chars.push(c); }); into.appendChild(ws);
    if (k < arr.length - 1) { const sp = h('span', 'c', ' '); into.appendChild(sp); chars.push(sp); }
  });
  addWords(P.lead, sin);
  const gap = h('span', 'c', ' '); sin.appendChild(gap); chars.push(gap);
  const slot = h('span', 'slot'); const slotW = h('span', 'w'); slotW.appendChild(slot);
  const tailW = h('span', 'w'); slotW.appendChild(tailW);
  const tailChars = [];
  [...P.tail.replace(/^ /, '')].forEach(ch => { const c = h('span', 'c', ch); tailW.appendChild(c); tailChars.push(c); });
  // 꼬리가 띄어 쓴 말이면 슬롯과 꼬리를 따로 묶는다
  if (P.tail.startsWith(' ')) { slotW.removeChild(tailW); sin.appendChild(slotW); const sp = h('span', 'c on', ' '); sin.appendChild(sp); sin.appendChild(tailW); }
  else sin.appendChild(slotW);
  const opts = P.opts.slice().sort(() => Math.random() - 0.5);
  buildChips();
  const longest = P.opts.reduce((a, o) => o.w.length > a.length ? o.w : a, '');
  function refit(word) {
    slot.textContent = word; slot.style.minWidth = '';
    const r = sent.getBoundingClientRect(); fit(sin, r.width, r.height, 16, 120);
    slot.textContent = chosen ? cur : ''; slot.style.setProperty('--sw', (word.length * 1.02 + 0.2) + 'em');
  }
  refit(longest);
  // 글자가 흘러나온다
  let ci = 0;
  const type = () => {
    if (dead) return;
    if (ci < chars.length) { chars[ci++].classList.add('on'); if (ci % 2 && Snd.ok) Snd.tick(0.05); later(type, chars[ci - 1].textContent === ' ' ? 60 : 46, T); }
    else { slot.classList.add('wait'); if (Snd.ok) Snd.pop(300, 0.15); showChips(); }
  };
  later(type, 350, T);
  // 조각
  function buildChips() {
    chips.innerHTML = '';
    opts.forEach(o => { const b = h('button', 'chip', o.w); b.dataset.nograb = '1'; b._o = o; chips.appendChild(b); dragable(b); b.addEventListener('click', e => { if (e.detail === 0) choose(o.w, o.mode, b); }); });
    const mine = h('button', 'chip mine', '내가 쓰기'); mine.dataset.nograb = '1'; chips.appendChild(mine);
    mine.addEventListener('click', () => openSheet(v => choose(v, 'custom', mine)));
  }
  function showChips() {
    chips.classList.remove('hide');
    chips.animate([{ transform: 'translateY(30px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'ease-out' });
    later(hintGhost, 900, T);
  }
  function hintGhost() {
    if (dead || chosen) return;
    const b = chips.firstChild, a = b.getBoundingClientRect(), s = slot.getBoundingClientRect();
    const gh = h('div', 'hintg', b.textContent); gh.style.color = P.fg; gh.style.left = a.left + 'px'; gh.style.top = a.top + 'px'; gh.style.width = a.width + 'px';
    document.body.appendChild(gh);
    gh.animate([{ opacity: 0, transform: 'none' }, { opacity: 0.55, offset: 0.15 }, { opacity: 0.4, transform: `translate(${s.left + s.width / 2 - a.left - a.width / 2}px,${s.top - a.top - 8}px) scale(.8)`, offset: 0.8 }, { opacity: 0, transform: `translate(${s.left + s.width / 2 - a.left - a.width / 2}px,${s.top - a.top - 8}px) scale(.8)` }], { duration: 1300, easing: 'ease-in-out' });
    later(() => gh.remove(), 1350, T);
  }
  function dragable(b) {
    let st = null, gh = null;
    b.addEventListener('pointerdown', e => { st = { x: e.clientX, y: e.clientY, id: e.pointerId }; try { b.setPointerCapture(e.pointerId); } catch (_) {} b.classList.add('cur'); if (Snd.ok) Snd.pop(560, 0.12); });
    b.addEventListener('pointermove', e => {
      if (!st || e.pointerId !== st.id) return;
      const dx = e.clientX - st.x, dy = e.clientY - st.y;
      if (!gh && b.dataset.nograb && Math.hypot(dx, dy) > 8) { const r = b.getBoundingClientRect(); gh = h('div', 'chip ghost', b.textContent); gh.style.left = r.left + 'px'; gh.style.top = r.top + 'px'; gh.style.width = r.width + 'px'; gh.style.color = P.fg; gh.style.setProperty('--bg', P.bg); document.body.appendChild(gh); b.style.opacity = 0.3; }
      if (gh) gh.style.transform = `translate(${dx}px,${dy}px) rotate(${dx * 0.03}deg)`;
    });
    const up = e => {
      if (!st || e.pointerId !== st.id) return;
      const moved = Math.hypot(e.clientX - st.x, e.clientY - st.y) > 8; st = null; b.style.opacity = ''; b.classList.remove('cur');
      const cr = chips.getBoundingClientRect();
      if (gh) { const g2 = gh; gh = null; g2.remove(); }
      if (!moved || e.clientY < cr.top - 10) choose(b._o.w, b._o.mode, b);
    };
    b.addEventListener('pointerup', up); b.addEventListener('pointercancel', e => { st = null; b.style.opacity = ''; b.classList.remove('cur'); if (gh) { gh.remove(); gh = null; } });
  }
  function choose(word, mode, from) {
    if (dead) return;
    chosen = mode; cur = word; slot.classList.remove('wait', 'fill'); api.acted();
    chips.querySelectorAll('.chip').forEach(c => c.classList.toggle('cur', c === from && mode !== 'custom'));
    if (word.length > longest.length || mode === 'custom') refit(word.length > longest.length ? word : longest);
    slot.textContent = word; void slot.offsetWidth; slot.classList.add('fill');
    tailChars.forEach(c => c.classList.add('on'));
    if (from) { const a = from.getBoundingClientRect(), s = slot.getBoundingClientRect(); slot.animate([{ transform: `translate(${a.left - s.left}px,${a.top - s.top}px) scale(.6)` }, { transform: 'none' }], { duration: 180, easing: 'cubic-bezier(.2,.9,.3,1.2)' }); }
    Snd.pop(700, 0.3); vib(14);
    scene.set(mode, word);
    showCmp();
    if (first) { first = false; chips.querySelectorAll('.chip').forEach(c => delete c.dataset.nograb); later(() => api.finish(() => ({ text: P.lead + ' ' + cur + P.tail })), 1800, T); }
  }
  function showCmp() {
    cmp.innerHTML = '';
    const from = P.cmpFrom ? P.lead.indexOf(P.cmpFrom) : 0;
    const pre = (from > 0 ? '…' : '') + P.lead.slice(from) + ' ';
    const line = h('div'); line.append(pre); const b = h('b', '', P.orig); line.append(b, P.tail);
    cmp.append(line, h('span', 'by', P.author));
    later(() => cmp.classList.add('on'), 700, T);
  }
  let lp = null;
  el.addEventListener('pointerdown', e => { lp = { x: e.clientX, y: e.clientY }; });
  el.addEventListener('pointermove', e => {
    if (!lp) { if (e.pointerType === 'mouse') lp = { x: e.clientX, y: e.clientY }; return; }
    const dx = e.clientX - lp.x, dy = e.clientY - lp.y; lp = { x: e.clientX, y: e.clientY };
    if (e.target.closest('[data-nograb]')) return;
    scene.wind(e.clientX, e.clientY, dx, dy);
  });
  el.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') lp = null; });
  return { destroy() { dead = true; T.forEach(clearTimeout); scene.destroy(); document.querySelectorAll('.hintg,.chip.ghost').forEach(x => x.remove()); } };
}

/* ───────── 엔진 3: 받아치기 ───────── */
function engReply(root, P, api) {
  const T = []; let dead = false, round = 0, path = [], waitT = 0, nudged = 0, busy = false;
  const el = h('div', 'rp'); root.appendChild(el);
  el.appendChild(h('div'));
  const npcBox = h('div', 'npc'), meBox = h('div', 'me'), opts = h('div', 'opts hide');
  el.append(npcBox, meBox, opts);
  const vNpc = P.voice || 500, vMe = 520;
  const TONEFX = { 능청: 'sly', 버럭: 'shout', 시치미: 'plain', 애원: 'beg' };
  function say(box, who, text, fx, orig, voice) {
    box.innerHTML = '';
    box.appendChild(h('div', 'who', who));
    const ln = h('div', 'ln2 fx-' + fx + (orig ? ' orig' : ''));
    const stag = fx === 'shout' ? 12 : fx === 'sly' ? 26 : fx === 'beg' ? 30 : 18;
    let k = 0;
    text.split(' ').forEach((w, wi, arr) => {
      const ws = h('span', 'w');
      [...w].forEach(ch => { const c = h('span', 'c', ch); c.style.animationDelay = (k++ * stag) + 'ms'; if (fx === 'beg') c.style.setProperty('--r', ((k % 3) - 1) * 3 + 'deg'); ws.appendChild(c); });
      ln.appendChild(ws); if (wi < arr.length - 1) { ln.appendChild(document.createTextNode(' ')); k++; }
    });
    box.appendChild(ln);
    const r = box.getBoundingClientRect();
    ln.classList.add('nofx');
    const big = el.clientWidth > 700;
    if (box === meBox) fit(ln, r.width, Math.max(60, r.height - 24), 20, big ? 40 : 32);
    else fit(ln, r.width, Math.max(80, r.height - 28), 28, big ? 64 : 52);
    void ln.offsetWidth; ln.classList.remove('nofx');
    // 말소리
    if (Snd.ok) {
      const t0 = Snd.ctx.currentTime, n = Math.min(text.replace(/\s/g, '').length, 22);
      if (fx === 'shout') { Snd.thud(0.8); vib(30); }
      for (let i = 0; i < n; i += 2) Snd.blip(voice * (fx === 'sly' ? 1 + Math.sin(i) * 0.15 : fx === 'beg' ? 1.1 - i * 0.015 : fx === 'huff' ? 0.9 : 1) * (0.94 + Math.random() * 0.12), 0.14, t0 + i * stag / 1000 * 1.2);
    }
    if (fx === 'shout' && !RM) {
      const dx = box === meBox ? -1 : 1;
      root.animate([{ transform: 'none' }, { transform: `translate(${dx * 28}px,${-dx * 10}px) rotate(${dx * 1.2}deg)`, offset: 0.25 }, { transform: `translate(${-dx * 10}px,0)`, offset: 0.6 }, { transform: 'none' }], { duration: 320, easing: 'ease-out' });
    }
    return k * stag + 300;
  }
  function offer() {
    const set = round === 0 ? P.r1.me : round === 1 ? P.r2[path[0]].me : P.r3.me;
    opts.innerHTML = '';
    P.tones.forEach(tn => {
      const b = h('button', 'opt'); b.append(h('b', '', tn), h('span', '', set[tn]));
      b.addEventListener('click', () => pickTone(tn, set[tn]));
      opts.appendChild(b);
    });
    opts.classList.remove('hide');
    [...opts.children].forEach((b, i) => b.animate([{ transform: 'translateX(40px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 200, delay: i * 50, easing: 'ease-out', fill: 'backwards' }));
    clearTimeout(waitT); waitT = later(nudge, 4800, T);
  }
  function nudge() {
    if (dead || busy || nudged >= P.nudge.length) return;
    say(npcBox, P.npc, P.nudge[nudged++], 'shout', false, vNpc);
    clearTimeout(waitT); waitT = later(nudge, 5200, T);
  }
  function pickTone(tn, line) {
    if (busy || dead) return; busy = true; clearTimeout(waitT);
    path.push(tn); opts.classList.add('hide'); api.acted();
    const fx = TONEFX[tn] || 'plain';
    const d = say(meBox, P.me, line, fx, false, vMe);
    const rep = round === 0 ? P.r1.npc[tn] : round === 1 ? P.r2[path[0]].npc[tn] : P.r3.npc[tn];
    later(() => {
      if (dead) return;
      const mL = meBox.querySelector('.ln2'), nL = npcBox.querySelector('.ln2');
      if (mL && nL && !RM) {
        const a = mL.getBoundingClientRect(), b = nL.getBoundingClientRect(), dy = b.bottom - a.top - 6, hard = tn === '버럭';
        mL.animate([{ transform: 'none' }, { transform: `translateY(${dy}px) scale(.92)`, offset: 0.4 }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.5,0,.3,1)' });
        later(() => { if (dead) return; nL.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${hard ? 120 : 50}%,-50%) rotate(${hard ? 24 : 10}deg)`, opacity: 0 }], { duration: 230, easing: 'ease-in', fill: 'forwards' }); Snd.thud(hard ? 0.9 : 0.45); vib(hard ? 25 : 12); }, 160, T);
      }
      later(() => {
      if (dead) return;
      const d2 = say(npcBox, P.npc, rep.t, rep.fx || 'plain', false, vNpc);
      round++;
      if (round < 3) later(() => { busy = false; offer(); }, Math.min(d2, 700), T);
      else later(reveal, d2 + 1500, T);
      }, RM ? 0 : 360, T);
    }, Math.min(d, 520), T);
  }
  function reveal() {
    if (dead) return;
    npcBox.classList.add('dim'); meBox.classList.add('dim');
    const ob = h('div', 'orig-box'); root.appendChild(ob);
    const qs = P.orig.map(o => { const q = h('div', 'q'); q.appendChild(h('div', 'who', o.who)); const ln = h('div', 'ln2 orig', o.t); q.appendChild(ln); ob.appendChild(q); return q; });
    const ttl = h('div', 'ttl', `「${P.title}」 ${P.author}`); ob.appendChild(ttl);
    requestAnimationFrame(() => ob.classList.add('on'));
    const r = ob.getBoundingClientRect();
    qs.forEach(q => fit(q.lastChild, r.width, 200, 18, Math.min(34, Math.floor((r.height - 60) / (P.orig.length * 2.6)))));
    let sz = Math.min(...qs.map(q => parseFloat(q.lastChild.style.fontSize))); qs.forEach(q => q.lastChild.style.fontSize = sz + 'px');
    qs.forEach((q, i) => later(() => { q.classList.add('on'); if (Snd.ok) Snd.pop(420 + i * 90, 0.2); }, 300 + i * 700, T));
    later(() => { ttl.classList.add('on'); api.finish({ text: P.orig.map(o => o.t).join('\n\n') }); }, 300 + qs.length * 700, T);
  }
  // 시작: 인물이 먼저 던진다
  later(() => { if (dead) return; const d = say(npcBox, P.npc, P.start.t, P.start.fx, true, vNpc); later(offer, Math.min(d, 650), T); }, 250, T);
  return { destroy() { dead = true; T.forEach(clearTimeout); } };
}

const ENG = { beat: engBeat, next: engNext, reply: engReply };

/* ───────── 목록: 판 타일 벽 ───────── */
const list = $('#list'), wall = $('#wall'), bar = $('#bar');
const View = { mode: null, below: false, scroll: 0, kind: '' };
try { View.kind = sessionStorage.getItem('hani.panKind') || ''; } catch (e) {}
if (!KN[View.kind]) View.kind = '';
function order() { return PANS.map((_, k) => k).filter(k => !View.kind || PANS[k].kind === View.kind); }
/* 타일 크기: 보이는 차례로 열 장마다 같은 무늬(큰 것 · 긴 것 · 넓은 것을 섞는다) */
const SIZE = ['b', '', '', 't', '', '', 'w', '', '', ''];
const tiles = [];
const fitQ = new Set();
let fontsReady = false;
function fitTile(a) {
  if (!fontsReady || a.hidden) return;
  const hk = a.querySelector('.hk'), t = hk.firstChild, r = hk.getBoundingClientRect();
  if (!r.width || !r.height) return;
  const big = a.classList.contains('sb');
  let fs = fit(t, r.width, r.height, 14, big ? 92 : 60);
  /* 한 글자 낱말이 혼자 한 줄에 남으면 글자를 조금씩 줄인다 */
  const ws = [...t.querySelectorAll('.w')];
  const lone = () => ws.some((w, k) => w.textContent.length <= 1 && !w.classList.contains('hasb') && (!ws[k - 1] || ws[k - 1].offsetTop !== w.offsetTop) && (!ws[k + 1] || ws[k + 1].offsetTop !== w.offsetTop) && ws.length > 1);
  while (fs > 16 && lone()) { fs -= 2; t.style.fontSize = fs + 'px'; }
  a.dataset.fit = innerWidth + 'x' + r.height;
}
const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => {
  for (const e of es) {
    const a = e.target;
    a.classList.toggle('vis', e.isIntersecting);  // 보이는 타일만 움직인다
    if (e.isIntersecting) { fitQ.add(a); if (a.dataset.fit !== innerWidth + 'x' + a.querySelector('.hk').getBoundingClientRect().height) fitTile(a); }
    else fitQ.delete(a);
  }
}, { root: list, rootMargin: '200px 0px' }) : null;
function buildWall() {
  PANS.forEach((P, k) => {
    const a = h('a', 'tile f-' + P.font);
    a.href = '#' + P.id; a.dataset.k = P.kind; a.dataset.id = P.id;
    for (const c of ['bg', 'fg', 'ac']) a.style.setProperty('--' + c, P[c]);
    a.style.setProperty('--fw', P.fw || 700);
    const hk = h('span', 'hk'), t = h('span', 't');
    hookOf(P).split('\n').forEach((ln, li) => {
      if (li) t.appendChild(h('br'));
      /* 어절마다 한 덩이(빈칸 ___ 도 붙은 글자와 한 덩이) */
      ln.split(' ').forEach((w, wi, arr) => {
        const ws = h('span', 'w');
        w.split(/(___)/).forEach(part => {
          if (part === '___') { const b = h('span', 'blank'); b.setAttribute('aria-label', '빈칸'); ws.appendChild(b); ws.classList.add('hasb'); }
          else if (part) ws.appendChild(document.createTextNode(part));
        });
        t.appendChild(ws); if (wi < arr.length - 1) t.appendChild(document.createTextNode(' '));
      });
    });
    hk.appendChild(t);
    const meta = h('span', 'meta'), go = h('span', 'go', '›'); go.setAttribute('aria-hidden', 'true'); meta.append(h('b', '', P.title), h('span', 'kd', KN[P.kind]), go);
    a.append(hk, meta);
    if (Done.has(P.id)) a.appendChild(h('span', 'dn', '해 봄'));
    wall.appendChild(a); tiles.push(a);
    if (io) io.observe(a);
  });
}
function markDone(id) { const a = tiles.find(x => x.dataset.id === id); if (a && !a.querySelector('.dn')) a.appendChild(h('span', 'dn', '해 봄')); }
/* 판이 적을 때는 줄 높이를 늘려 화면을 채운다 */
function sizeRows() {
  if (View.mode !== 'list') return;
  const cs = getComputedStyle(wall), gap = parseFloat(cs.rowGap) || 0, cols = cs.gridTemplateColumns.split(' ').length;
  const colW = (wall.clientWidth - gap * (cols - 1)) / cols, base = Math.round(Math.min(220, Math.max(130, colW * 0.78)));
  wall.style.gridAutoRows = base + 'px';
  const rows = Math.round((wall.scrollHeight + gap) / (base + gap));
  const avail = list.clientHeight - $('#top').offsetHeight - 3;
  if (rows > 0 && rows * (base + gap) - gap < avail) wall.style.gridAutoRows = Math.min(Math.floor((avail - gap * (rows - 1)) / rows), Math.round(colW * 1.8)) + 'px';
  for (const a of fitQ) fitTile(a);
}
function setKind(k) {
  View.kind = k; try { sessionStorage.setItem('hani.panKind', k); } catch (e) {}
  $('#filt').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.k === k)));
  let n = 0;
  tiles.forEach(a => {
    a.hidden = !!k && a.dataset.k !== k;
    a.classList.remove('sb', 'sw', 'st'); a.dataset.fit = '';
    if (!a.hidden) { const z = SIZE[n++ % SIZE.length]; if (z) a.classList.add('s' + z); }
  });
  sizeRows();
}
$('#filt').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setKind(b.dataset.k); });
$('#bAny').onclick = () => {
  const o = order(), fresh = o.filter(k => !Done.has(PANS[k].id));
  location.hash = PANS[pick(fresh.length ? fresh : o)].id;
};
function showList() {
  const from = View.mode === 'pan' ? PANS[Deck.i].id : null;
  if (Deck.eng) { try { Deck.eng.destroy(); } catch (e) {} Deck.eng = null; }
  closeSheet(); document.querySelectorAll('.hintg,.chip.ghost').forEach(x => x.remove());
  deck.innerHTML = ''; Deck.cur = null; Deck.busy = false; deck.style.background = '';
  deck.hidden = true; bar.hidden = true; list.hidden = false;
  document.body.className = 'at-list';
  document.body.style.setProperty('--uifg', '#fff'); document.body.style.setProperty('--barbg', '#111');
  document.querySelector('meta[name=theme-color]').content = '#111111';
  View.mode = 'list'; View.below = false;
  sizeRows(); list.scrollTop = View.scroll;
  if (from) {
    const a = tiles.find(x => x.dataset.id === from);
    if (a && !a.hidden) {
      try { a.focus({ preventScroll: true }); } catch (e) {}
      const r = a.getBoundingClientRect(), top = $('#top').offsetHeight;
      if (r.top < top || r.bottom > innerHeight) list.scrollTop += r.top - top - 12;
    }
  }
}
function openPan(k) {
  if (View.mode === 'list') View.scroll = list.scrollTop;
  list.hidden = true; deck.hidden = false; bar.hidden = false;
  document.body.className = 'at-pan';
  View.mode = 'pan';
  Deck.show(k, 0);
}
function toList() {
  if (View.mode !== 'pan') return;
  if (View.below) history.back();
  else { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} showList(); }
}
function route() {
  const id = (location.hash || '').slice(1), k = PANS.findIndex(p => p.id === id);
  if (k < 0) {
    if (location.hash && !/^#\/(seat|t|s|interview|voice|work|list|pair|q|mock|notes|works|ask|rec|read|poem|shelf|world|w)(\/|\?|$)/.test(location.hash)) { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} }
    if (View.mode !== 'list') showList();
    return;
  }
  if (View.mode === 'pan') { if (k !== Deck.i) Deck.show(k, 0); return; }
  View.below = View.mode === 'list';
  openPan(k);
}
$('#bPrev').onclick = () => Deck.go(-1);
$('#bNext').onclick = () => Deck.go(1);
$('#bList').onclick = toList;

/* 시작 */
$('#bSnd').onclick = () => { Snd.ensure(); Snd.setOn(!Snd.on); $('#bSnd').classList.toggle('off', !Snd.on); };
$('#bSnd').classList.toggle('off', !Snd.on);
$('#bBox').onclick = openBox;
$('#boxX').onclick = () => { $('#box').hidden = true; };
cardCount();
/* 작은 메뉴: 작품 · 내 기록 · 서고 */
const menu = $('#menu');
function closeMenu() { menu.hidden = true; $('#bMenu').setAttribute('aria-expanded', 'false'); }
$('#bMenu').onclick = e => { e.stopPropagation(); menu.hidden = !menu.hidden; $('#bMenu').setAttribute('aria-expanded', String(!menu.hidden)); };
document.addEventListener('pointerdown', e => { if (!menu.hidden && !e.target.closest('#menu,#bMenu')) closeMenu(); }, true);
buildWall(); setKind(View.kind);
/* 판 주소로 바로 들어와도 뒤로 가기·Esc 는 목록으로 가게, 목록 칸을 하나 밑에 깔아 둔다 */
const startId = (location.hash || '').slice(1);
if (PANS.some(p => p.id === startId)) {
  list.hidden = true;
  try { history.replaceState(null, '', location.pathname + location.search); history.pushState({ pan: 1 }, '', '#' + startId); } catch (e) {}
}
/* 글자 크기를 맞추려면 글꼴이 먼저 있어야 한다. 늦으면 기기 글꼴로 시작한다 */
const fontsIn = document.fonts && document.fonts.load ? Promise.all(['900 1em PanSans', '500 1em PanSerif', '1em PanBrush'].map(f => document.fonts.load(f, '가'))) : Promise.resolve();
if (!PANS.some(p => p.id === startId)) route();
Promise.race([fontsIn, new Promise(r => setTimeout(r, 2500))]).catch(() => {}).then(() => {
  fontsReady = true;
  if (PANS.some(p => p.id === startId)) { View.mode = 'list'; route(); }
  else for (const a of fitQ) fitTile(a);
});
window.addEventListener('hashchange', route);
let rsT = 0;
window.addEventListener('resize', () => { clearTimeout(rsT); rsT = setTimeout(sizeRows, 120); });
window.HaniPan = { Deck, Store, View, route };
})();
