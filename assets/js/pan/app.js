/* 넘겨 보는 문학(index.html): 위로 밀면 다음 판. 자료는 pan/data*.js, 노는 방법은 아래 엔진 셋(박자 타기·다음 말·받아치기). */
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
/* 낱자로 나누기. 나눈 span 들을 돌려준다 */
function splitLetters(i) {
  if (i._ls) return i._ls;
  const tx = i.textContent; i.textContent = '';
  return (i._ls = [...tx].map(ch => { const s = h('span', 'l', ch); i.appendChild(s); return s; }));
}
/* 빈칸 뒤 말. '(이)란'처럼 적으면 앞말에 받침이 있을 때만 '이'가 붙는다 */
const batchim = w => { const c = w.charCodeAt(w.length - 1) - 0xAC00; return c >= 0 && c < 11172 && c % 28 > 0; };
const tailOf = (P, w) => P.tail.replace(/^\(이\)/, batchim(w) ? '이' : '');
/* 빈칸 앞말. 여는 따옴표나 행갈이로 끝나면 띄지 않고 붙인다 */
const leadOf = P => P.lead + (/[“‘(\n]$/.test(P.lead) ? '' : ' ');
const lineOf = (P, w) => leadOf(P) + w + tailOf(P, w);
/* 저가 폰: 캔버스 글자 수를 줄인다(화면 넓이와 기기 힘에 맞춰). 느리면 판 안에서 한 번 더 줄인다 */
const LOWEND = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 2;
function crowd(W, H) { return Math.max(0.4, Math.min(1.25, (W * H) / (390 * 720))) * (LOWEND ? 0.65 : 1); }
/* 뒤로 간 탭: 소리를 멈추고(장면은 requestAnimationFrame 이라 저절로 멈춘다) 돌아오면 다시. 꺼 둔 소리도 시계는 다시 돌린다 */
document.addEventListener('visibilitychange', () => { if (document.hidden) Snd.sleep(); else Snd.wake(true); });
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
  if (P.kind === 'next') return leadOf(P).trim().split(' ').slice(-2).join(' ') + ' ___' + P.tail.replace('(이)', '');
  if (P.kind === 'reply') return P.start.t;
  return P.title;
}

/* 글자 크기 맞추기: el 을 w×h 안에 들어가는 가장 큰 글자로 */
function fit(el, w, hgt, lo = 14, hi = 150) {
  lo = Math.floor(lo); hi = Math.floor(hi);  /* 정수로만 반씩 좁힌다(소수면 끝나지 않는다) */
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1; el.style.fontSize = m + 'px';
    if (el.scrollWidth <= w + 1 && el.offsetHeight <= hgt + 1) lo = m; else hi = m;
  }
  el.style.fontSize = lo + 'px'; return lo;
}

/* ───────── 소리 ───────── */
const Snd = {
  ctx: null, out: null, noise: null, woke: -1e9, on: LS.get('hani.v1.mute') !== '1',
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
    this.wake();
  },
  wake(force) { const c = this.ctx; if (!c || (c.state === 'running' && !force)) return; this.woke = performance.now(); const r = c.resume(); if (r && r.catch) r.catch(() => {}); },
  sleep() { this.woke = -1e9; if (this.ctx) this.ctx.suspend(); },
  get ok() { return !!this.ctx; },
  /* 시계가 멈춘 동안 예약한 소리는 돌아올 때 한꺼번에 터진다. 시계가 도는 동안에만 낸다(막 깨운 1초는 도는 것으로 본다) */
  get live() { return !!this.ctx && (this.ctx.state === 'running' || performance.now() - this.woke < 1000); },
  at(perf) { return this.ctx.currentTime + Math.max(0, perf - now()); },
  setOn(v) { this.on = v; LS.set('hani.v1.mute', v ? '0' : '1'); if (this.out) this.out.gain.setTargetAtTime(v ? 0.9 : 0, this.ctx.currentTime, 0.02); },
  env(g, t, a, peak, dec) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec); },
  osc(type, f0, f1, t, a, peak, dec, dur) {
    if (!this.live) return;
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    this.env(g, t, a, peak, dec); o.connect(g); g.connect(this.out); o.start(t); o.stop(t + a + dec + 0.05);
  },
  nz(type, f, q, t, a, peak, dec, f1) {
    if (!this.live) return;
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

/* 판 글꼴에는 판에 쓰는 글자만 들었다. 직접 쓴 말에 없는 글자가 나오면 나머지 글자 조각을 그때 받는다 */
const FAM = { sans: 'PanSans', serif: 'PanSerif', brush: 'PanBrush' }; let moreP = null;
function moreFonts() { return moreP || (moreP = new Promise(r => { const l = h('link'); l.rel = 'stylesheet'; l.href = 'assets/css/pan-x.css'; l.onload = l.onerror = r; document.head.appendChild(l); })); }

/* ───────── 모은 카드 ───────── */
const Store = {
  K: 'hani.v1.pan',
  all() { try { return JSON.parse(LS.get(this.K)) || []; } catch (e) { return []; } },
  save(a) { LS.set(this.K, JSON.stringify(a)); },
  add(c) { const a = this.all(); if (a.some(x => x.text === c.text && x.pan === c.pan)) return false; a.unshift(c); this.save(a.slice(0, 300)); return true; },
};
/* 카드에서 내가 고른 말의 자리들. 글을 바꿔 썼으면(mod) 출처 앞에 '원작' */
const spots = c => !c.hl ? [] : Array.isArray(c.hl[0]) ? c.hl : [c.hl];
const credit = c => `${c.mod ? '원작 ' : ''}「${c.title}」 ${c.author}`;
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
  const fam = FAM[c.font] || 'PanSans';
  if (c.hl) await moreFonts();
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
  /* 행이 덜 꺾이도록 조금 줄인다 */
  const rows = c.text.split('\n').length, big = size;
  if (rows > 1) for (let s = big - 4; s >= big * 0.72 && lines.length > rows; s -= 4) { g.font = `${c.fw || 700} ${s}px ${stack}`; const l = wrapLines(g, c.text, 900); if (l.length < lines.length) { size = s; lines = l; } }
  g.font = `${c.fw || 700} ${size}px ${stack}`;
  const lh = size * Math.max(1.34, Math.min(rows > 4 ? 1.7 : 1.34, 940 / lines.length / size)), top = 140 + (940 - lines.length * lh) / 2 + size;
  let at = 0;
  lines.forEach((l, i) => {
    const y = top + i * lh; g.fillText(l, 90, y);
    /* 내가 고른 말은 강조색으로 덧그린다 */
    for (const s of spots(c)) { const a = Math.max(s[0] - at, 0), b = Math.min(s[1] - at, l.length); if (a < b) { const x = 90 + g.measureText(l.slice(0, a)).width; g.fillStyle = c.bg; g.fillRect(x, y - size, g.measureText(l.slice(a, b)).width, size * 1.3); g.fillStyle = c.ac; g.fillText(l.slice(a, b), x, y); g.fillStyle = c.fg; } }
    at += l.length + 1;
  });
  g.font = `500 34px "PanSans", sans-serif`; g.globalAlpha = 0.85;
  g.fillText(credit(c), 90, 1350 - 100);
  g.globalAlpha = 1;
  const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
  const name = `hani-${c.pan}.png`;
  /* 아이폰은 공유창(‘이미지 저장’이 거기 있다), 나머지는 내려받기, 앱 속 창이나 안 되는 곳은 크게 띄워 길게 눌러 저장 */
  const ua = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), inapp = /KAKAOTALK|NAVER\(|Instagram|FBA[NV]|Line\//i.test(ua);
  if (ios && blob && navigator.share && navigator.canShare && window.isSecureContext) {
    const file = new File([blob], name, { type: 'image/png' });
    let can = false; try { can = navigator.canShare({ files: [file] }); } catch (e) {}
    if (can) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  }
  if (blob && !ios && !inapp && 'download' in HTMLAnchorElement.prototype) {
    const u = URL.createObjectURL(blob), l = document.createElement('a'); l.href = u; l.download = name; document.body.appendChild(l); l.click();
    setTimeout(() => { URL.revokeObjectURL(u); l.remove(); }, 1500); return;
  }
  showPic(cv.toDataURL('image/png'), c);
}
/* 겹쳐 뜨는 창(카드 상자, 띄운 그림)은 닫기 단추로도 폰의 뒤로 가기로도 하나씩 닫힌다 */
const Layers = [];
const layerAt = () => (history.state && history.state.layer) || 0;
const topLayer = () => Layers[Layers.length - 1];
function openLayer(close) {
  const id = Math.max(Date.now(), topLayer() ? topLayer().id + 1 : 0);  /* 새로고침 전의 옛 자리와 겹치지 않는 번호 */
  Layers.push({ id, close }); try { history.pushState(Object.assign({}, history.state, { layer: id }), ''); } catch (e) {}
}
function closeLayer() { const t = topLayer(); if (!t) return; if (layerAt() === t.id) history.back(); else { Layers.pop(); t.close(); } }
window.addEventListener('popstate', () => { while (topLayer() && topLayer().id > layerAt()) Layers.pop().close(); });
function showPic(url, c) {
  const ov = h('div', 'pic'); ov.dataset.nograb = '1';
  const x = h('button', 'x'); x.setAttribute('aria-label', '닫기'); x.innerHTML = '<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.4"><path d="M4 4l16 16M20 4L4 20"/></svg>';
  const img = new Image(); img.src = url; img.alt = c.title;
  ov.append(x, img, h('div', 'tip', '그림을 길게 누르면 저장할 수 있어요.'));
  x.onclick = closeLayer;
  document.body.appendChild(ov); openLayer(() => ov.remove());
}
function openBox() {
  const list = $('#boxList'); list.innerHTML = '';
  const a = Store.all(); if (a.some(c => c.hl)) moreFonts();
  if (!a.length) { list.appendChild(h('div', 'none', '아직 담은 카드가 없어요.')); }
  for (const c of a) {
    const el = h('div', 'card f-' + c.font);
    el.style.setProperty('--bg', c.bg); el.style.setProperty('--fg', c.fg); el.style.setProperty('--fw', c.fw || 700);
    const p = h('p', c.text.length > 90 ? 'long' : ''); let at = 0;
    spots(c).forEach(s => { const b = h('b', '', c.text.slice(...s)); b.style.color = c.ac; p.append(c.text.slice(at, s[0]), b); at = s[1]; }); p.append(c.text.slice(at));  // 내가 고른 말은 강조색
    el.appendChild(p);
    const row = h('div', 'row'); row.appendChild(h('span', '', credit(c)));
    const b = h('button', 'btn', '그림으로 저장'); b.onclick = () => cardImage(c);
    row.appendChild(b); el.appendChild(row); list.appendChild(el);
  }
  $('#box').hidden = false; $('#box').scrollTop = 0; openLayer(() => { $('#box').hidden = true; });
}

/* ───────── 글꼴 ─────────
   목록은 목록에 쓰는 글자만 든 작은 글꼴(PanSansL 등)로 그리고, 판 글꼴은 한가할 때 받아 둔다.
   글자 크기를 재기 전에 글꼴이 있어야 해서, 판을 열 때 아직이면 잠깐(길어야 2.5초) 기다린다 */
const Fonts = {
  F: { sans: '900 1em PanSans', serif: '600 1em PanSerif', brush: '1em PanBrush', sansL: '900 1em PanSansL', serifL: '600 1em PanSerifL', brushL: '1em PanBrushL' },
  has(k) { try { return document.fonts.check(this.F[k], '가'); } catch (e) { return true; } },
  load(k) { try { return document.fonts.load(this.F[k], '가').catch(() => {}); } catch (e) { return Promise.resolve(); } },
  /* 다 있으면 null */
  need(ks) { const a = ks.filter(k => !this.has(k)); return a.length ? Promise.race([Promise.all(a.map(k => this.load(k))), new Promise(r => setTimeout(r, 2500))]) : null; },
  of(P) { return [...new Set(['sans', P.font, P.kind === 'reply' ? 'serif' : 'sans'])]; },
};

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
    deck.appendChild(el); deck.style.background = P.bg;
    this.cur = el; this.i = n;
    document.body.style.setProperty('--uifg', P.fg); document.body.style.setProperty('--barbg', P.bg);
    document.querySelector('meta[name=theme-color]').content = P.bg;
    try { history.replaceState(history.state, '', location.pathname + location.search + '#' + P.id); } catch (e) {}
    $('#bNext').classList.remove('hot');
    const start = () => {
      if (this.cur !== el) return;
      try { this.eng = ENG[P.kind](el, P, mkApi(el, P)); } catch (e) { (window.__err = window.__err || []).push(String(e.stack || e)); }
      hint(el, P);
    };
    this.eng = null;
    const wait = Fonts.need(Fonts.of(P)); if (wait) wait.then(start); else start();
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
/* 할 일 줄: 판을 열 때, 하다가 멈췄을 때 뜬다 */
function hint(el, P) { if (el.querySelector('.hint:not(.off),.end')) return; const hn = h('div', 'hint', HINT[P.kind]); hn.setAttribute('aria-live', 'polite'); el.appendChild(hn); }
function mkApi(el, P) {
  return {
    rm: RM,
    hint() { hint(el, P); },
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
      const keep = h('button', 'btn fill', P.kind === 'reply' ? '대화 담기' : '담기'), again = h('button', 'btn', '다시');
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
  else { const el = Deck.cur; el.animate([{ transform: `translateY(${g.dy}px)` }, { transform: 'none' }], { duration: 200, easing: 'ease-out' }); el.style.transform = ''; setTimeout(() => { if (Deck.cur === el) deck.style.background = Deck.P().bg; }, 210); }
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
  if (Layers.length) { if (e.key === 'Escape') { closeLayer(); $('#bBox').focus(); } return; }
  if (!menu.hidden && e.key === 'Escape') { closeMenu(); $('#bMenu').focus(); return; }
  if (View.mode !== 'pan') return;
  const onCtl = tg.closest && tg.closest('button,a');
  if (e.key === 'Escape') { e.preventDefault(); toList(); }
  else if (e.key === 'ArrowDown' || e.key === 'PageDown') { e.preventDefault(); Deck.go(1); }
  else if (e.key === 'ArrowUp' || e.key === 'PageUp') { e.preventDefault(); Deck.go(-1); }
  else if ((e.key === ' ' || e.key === 'Enter') && !onCtl && Deck.eng && Deck.eng.key) { e.preventDefault(); if (!e.repeat) Deck.eng.key(); }
});
document.addEventListener('touchmove', e => { if (!e.target.closest('.box,.pic,.list')) e.preventDefault(); }, { passive: false });
document.addEventListener('gesturestart', e => { if (!e.target.closest('.box,.pic,.list')) e.preventDefault(); });
document.addEventListener('contextmenu', e => { if (!e.target.closest('input,.pic img')) e.preventDefault(); });

/* 내가 쓰기 칸 */
let sheetCb = null;
function openSheet(cb) {
  moreFonts(); sheetCb = cb; const s = $('#sheet'), i = $('#inp'); s.hidden = false; i.value = ''; i.focus(); placeSheet();
}
function closeSheet() { const s = $('#sheet'); if (!s.hidden) { s.hidden = true; $('#inp').blur(); } sheetCb = null; }
function placeSheet() {
  const vv = window.visualViewport, s = $('#sheet');
  if (!vv) return; s.style.bottom = Math.max(0, window.innerHeight - vv.height - vv.offsetTop) + 'px';
}
if (window.visualViewport) { visualViewport.addEventListener('resize', placeSheet); visualViewport.addEventListener('scroll', placeSheet); }
const tight = v => v.replace(/^\s+/, '').replace(/\s+/g, ' ');
const sheetOk = () => { const v = [...tight($('#inp').value)].slice(0, $('#inp').maxLength).join('').trim(); const cb = sheetCb; closeSheet(); if (v && cb) cb(v); };
$('#inpOk').onclick = sheetOk;
$('#inp').addEventListener('input', e => { if (e.isComposing) return; const i = e.target, v = tight(i.value); if (v !== i.value) i.value = v; });  // 공백을 여러 번 쳐도 한 칸
$('#inp').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); sheetOk(); } if (e.key === 'Escape') closeSheet(); });
deck.addEventListener('pointerdown', () => { if (!$('#sheet').hidden) closeSheet(); }, true);

/* ───────── 엔진 1: 박자 타기 ─────────
   줄 앞 '>' 는 북(상대)이 메기는 줄: 박마다 저절로 찍힌다. pat 의 '쉬' 는 소리 없는 박(그때 눌러도 받는다).
   쪽의 accel 은 그 쪽 끝 bpm(낱말을 찍을수록 고르게 빨라진다). 낱말 fx 는 data.js 머리말 */
function engBeat(root, P, api) {
  const T = [], el = h('div', 'beat'); root.appendChild(el);
  let sky = null;
  if (P.sky) { sky = h('div', 'sky'); sky.append(h('i', 'v'), h('i', 'hz'), h('i', 'fr')); el.appendChild(sky); }
  const verse = h('div', 'verse'); el.appendChild(verse);
  /* 첫 낱말 둘레의 테: 박마다 조여들어 박에 딱 맞는다(소리를 꺼도 누를 때가 보이게) */
  const cue = h('div', 'cue hide'), cw = h('span', 'cw'), cueI = h('i'), ring = h('b', 'tring'); cw.append(cueI, ring); cue.appendChild(cw); el.appendChild(cue);
  /* 남은 낱말: 얇은 줄 */
  const prog = h('div', 'prog'), progI = h('i'); prog.appendChild(progI); el.appendChild(prog);
  let cueOn = false, rx = 1.6;
  function showCue(txt) {
    cueI.textContent = txt; const W = el.clientWidth;
    const bk = P.font === 'brush' ? 1.45 : 1; cue.style.fontSize = Math.round(Math.min(160 * bk, W * 0.84 * bk / Math.max(1.6, [...txt].length * (P.font === 'brush' ? 1.2 : 1)))) + 'px';
    /* 테까지 화면 안에 들게 줄이고, 조여들기 전의 테도 화면 옆을 넘지 않게 한다 */
    const fs = Math.min(parseFloat(cue.style.fontSize), el.clientHeight * 0.3 * bk), k = Math.min(1, fs / parseFloat(cue.style.fontSize)), rw = ring.offsetWidth * k;
    cue.style.fontSize = Math.floor(fs * Math.min(1, (W - 20) / rw)) + 'px'; rx = Math.max(1, Math.min(1.6, (W - 8) / ring.offsetWidth));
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
  const pages = P.pages.map(pg => ({ bpm: pg.bpm, accel: pg.accel || 0, one: pg.one, pat: pg.pat, lines: pg.lines.map(l => { const call = l[0] === '>'; return l.replace(/^>/, '').split(' ').map(tok => { const [w, fx] = tok.split('|'); return { w, fx: fx || '', call }; }); }) }));
  const flat = []; pages.forEach((pg, pi) => pg.lines.forEach(l => l.forEach(t => flat.push({ pi, t }))));
  let pi = -1, words = [], toks = [], wi = 0, vin = null, dead = false, started = false, done = false, replaying = false, auto = false;
  let pat = pages[0].pat, nextT = now() + 0.4, bn = 0, beats = [], mute = 0, hushFor = -1, bleedEl = null;
  const rec = [];
  /* 지금 박 길이: accel 이 있는 쪽은 찍은 낱말 몫만큼 bpm → accel 로 고르게 빨라진다 */
  function bpmNow() { const pg = pages[Math.max(pi, 0)]; if (!pg.accel || words.length < 2) return pg.bpm; return pg.bpm + (pg.accel - pg.bpm) * Math.min(1, wi / (words.length - 1)); }
  let dur = 60 / bpmNow();
  /* 이 쪽의 글자 크기를 자리에 맞춘다(폰을 돌려도 다시) */
  function fitPage() {
    const pg = pages[pi];
    const r = verse.getBoundingClientRect(), big = fit(vin, r.width, r.height, 16, Math.min(140, r.height * 0.36)), lh = parseFloat(getComputedStyle(vin).lineHeight) / big;
    /* 시 한 줄이 낱말마다 꺾이지 않게(일곱 글자에 한 토막) 글자를 조금 줄인다 */
    const lns = [...vin.children].map(l => [l, pg.one ? 1 : Math.ceil(l.textContent.replace(/[\s.,!?]/g, '').length / 7)]);
    for (let fs = big; fs > big * (pg.one ? 0.4 : 0.72) && lns.some(([l, n]) => l.offsetHeight > (n + 0.5) * fs * lh); ) vin.style.fontSize = (fs -= 2) + 'px';
  }
  function build(p) {
    pi = p; const pg = pages[p];
    if (vin) { const o = vin; o.classList.add('out'); later(() => o.remove(), 260, T); }
    if (bleedEl) { const b = bleedEl; bleedEl = null; b.animate([{ opacity: getComputedStyle(b).opacity }, { opacity: 0 }], { duration: 300, fill: 'forwards' }); later(() => b.remove(), 320, T); }
    vin = h('div', 'vin'); words = []; toks = []; wi = 0;
    pg.lines.forEach(l => {
      const ln = h('span', 'ln' + (l[0] && l[0].call ? ' call' : ''));
      l.forEach((tk, k) => {
        const w = h('span', 'w' + (tk.fx ? ' ' + tk.fx : '')), i = h('i', '', tk.w); w.appendChild(i); ln.appendChild(w); words.push(w); toks.push(tk);
        if (tk.fx === 'stretch') splitLetters(i).forEach((s, j) => { s.style.setProperty('--j', j); if (/^[.,!?…]/.test(tk.w.slice(j + 1))) s.style.marginRight = 0; });
        if (tk.fx === 'strike') i.dataset.t = tk.w;
        if (k < l.length - 1) ln.appendChild(document.createTextNode(' '));
      });
      vin.appendChild(ln);
    });
    if (vin.previousSibling) vin.style.position = 'relative';
    verse.appendChild(vin); fitPage();
    if (verse.children.length > 1) { vin.style.position = 'absolute'; vin.style.left = 0; vin.style.right = 0; vin.style.top = '50%'; vin.style.transform = 'translateY(-50%)'; vin.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200 }); later(() => { if (vin && verse.children.length === 1) { vin.style.position = ''; vin.style.top = ''; vin.style.transform = ''; } }, 280, T); }
    pat = pg.pat; dur = 60 / bpmNow();
  }
  build(0);
  showCue(pages[0].lines[0][0].w);
  /* 북 장단: 미리 0.12초 앞까지 예약. 다음 낱말이 hush 면 그 앞에서 한 마디 쉰다 */
  const sched = setInterval(() => {
    if (dead || document.hidden) return;
    const t = now();
    if (nextT < t - 0.2) { nextT = t + 0.05; bn = 0; }
    while (nextT < t + 0.12) {
      const s = pat[bn % pat.length];
      if (started && !done && !replaying && hushFor !== rec.length && flat[rec.length] && flat[rec.length].t.fx === 'hush') {
        hushFor = rec.length; mute = pat.length;
        const d0 = Math.max(0, (nextT - t) * 1000); later(() => { if (!dead) el.classList.add('hushd'); }, d0, T); later(() => { if (!dead) el.classList.remove('hushd'); }, d0 + pat.length * dur * 1000, T);
      }
      const silent = mute > 0 || s === '쉬';
      if (mute > 0) mute--;
      if (!silent && Snd.ok) Snd.stroke(s, Snd.at(nextT), replaying ? 0.45 : (done ? 0.3 : 0.7));
      beats.push(nextT); if (beats.length > 12) beats.shift();
      const delay = Math.max(0, (nextT - t) * 1000);
      later(() => {
        if (dead) return;
        if (silent) return;
        if (auto && !replaying && !done) { autoStep(); return; }
        if (cueOn) { cue.classList.remove('j', 'k'); void cue.offsetWidth; cue.classList.add(s === '덩' ? 'j' : 'k'); ring.animate([{ transform: `scale(${rx},1.6)`, opacity: 0.2 }, { transform: 'scale(1)', opacity: 1 }], { duration: dur * 1000, easing: 'cubic-bezier(.45,0,.9,.6)', fill: 'forwards' }); }
        if (s === '덩' && vin && !RM) { vin.classList.remove('pulse'); void vin.offsetWidth; vin.classList.add('pulse'); }
      }, delay, T);
      nextT += dur; bn++;
      dur = 60 / bpmNow();
      if (bn % pat.length === 0) pat = pages[Math.max(pi, 0)].pat;
    }
  }, 25);
  /* ── 낱말 움직임 ── */
  const rnd = (a, b) => a + Math.random() * (b - a);
  function letters(w) { return splitLetters(w.firstChild); }
  function fxPlay(w, fx, k) {
    const i = w.firstChild;
    if (fx === 'shake') { if (Snd.ok) for (let n = 0; n < 3; n++) later(() => Snd.tick(0.12), n * 120, T); vib(15); }
    else if (fx === 'grow') {
      /* 커졌다가 조금 큰 채로 남는다. 커질 때는 화면 안, 남을 때는 같은 줄 옆 낱말과 아래 단추에 닿지 않는 만큼 */
      const r = w.getBoundingClientRect(), b = el.getBoundingClientRect(), l = Math.max(0, r.left - b.left - 10), rt = Math.max(0, b.right - 10 - r.right);
      const side = (x, s, d) => { if (!x) return d; const q = x.getBoundingClientRect(); return Math.abs(q.top - r.top) > r.height / 2 ? d : Math.max(0, (s < 0 ? r.left - q.right : q.left - r.right) - 2); };
      const l2 = Math.min(l, side(w.previousElementSibling, -1, l)), r2 = Math.min(rt, side(w.nextElementSibling, 1, rt)), go = l2 + r2 ? l2 / (l2 + r2) : 0.5, low = Math.max(0, verse.getBoundingClientRect().bottom + 6 - r.bottom), g2 = Math.min(1.3, 1 + (l2 + r2) / r.width, 1 + low / (0.4 * r.height));
      const g1 = Math.max(g2, Math.min(1.8, 1 + l / (r.width * go), 1 + rt / (r.width * (1 - go))));
      w.style.setProperty('--go', Math.round(100 * go) + '%'); w.style.setProperty('--g1', g1.toFixed(2)); w.style.setProperty('--g2', g2.toFixed(2));
      if (Snd.ok) Snd.dung(null, 1.15); vib(20); if (wi >= words.length) vin.classList.add('solo'); }
    else if (fx === 'bounce') { if (Snd.ok) { Snd.pop(980, 0.28); later(() => Snd.pop(1180, 0.16), 260, T); } }
    else if (fx === 'spin') { if (Snd.ok) { Snd.chime(988, 0.14); later(() => Snd.chime(1319, 0.12), 300, T); } }
    else if (fx === 'fall') { later(() => { if (Snd.ok) Snd.kung(null, 0.5); }, 380, T); }
    else if (fx === 'hush') { vib(8); }
    else if (fx === 'strike') { if (Snd.ok) Snd.nz('highpass', 3000, 0.8, Snd.ctx.currentTime, 0.002, 0.5, 0.16, 9000); vib(12); }
    else if (fx === 'stretch') {
      if (Snd.ok) { Snd.osc('sawtooth', 110, 98, Snd.ctx.currentTime, 0.08, 0.09, 0.75, 0.8); Snd.osc('sine', 220, 196, Snd.ctx.currentTime, 0.08, 0.12, 0.75, 0.8); }
      if (!RM) letters(w).forEach((s, j) => s.animate([{ transform: `translateX(calc(var(--j) * -1 * var(--ls)))` }, { transform: 'none' }], { duration: 800, easing: 'cubic-bezier(.25,.8,.3,1)' }));
      if (!RM) i.animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(1.12)', offset: 0.7 }, { transform: 'scaleX(1.06)' }], { duration: 800, easing: 'ease-out', fill: 'forwards' });
    }
    else if (fx === 'fly') {
      if (Snd.ok) Snd.whoosh(0.7, 0.9, 400, 4200); vib(15);
      letters(w).forEach((s, j) => s.animate(RM ? [{ opacity: 1 }, { opacity: 0 }] : [{ transform: 'none', opacity: 1 }, { transform: `translate(${rnd(-20, 20)}vw,-120vh) rotate(${rnd(-30, 30)}deg)`, opacity: 1 }], { duration: RM ? 300 : 1100, delay: 250 + j * 100, easing: 'cubic-bezier(.5,0,.9,.5)', fill: 'forwards' }));
    }
    else if (fx === 'shatter') {
      later(() => {
        if (dead) return;
        if (Snd.ok) { Snd.thud(0.8); Snd.nz('highpass', 5200, 0.7, Snd.ctx.currentTime, 0.001, 0.45, 0.22); } vib([15, 30, 15]);
        const base = el.getBoundingClientRect();
        letters(w).forEach(s => {
          const r = s.getBoundingClientRect(), c = s.cloneNode(true); c.className = 'shard';
          c.style.left = (r.left - base.left) + 'px'; c.style.top = (r.top - base.top) + 'px'; c.style.fontSize = getComputedStyle(s).fontSize;
          el.appendChild(c);
          c.animate(RM ? [{ opacity: 1 }, { opacity: 0 }] : [{ transform: 'none', opacity: 1 }, { transform: `translate(${rnd(-6, 6)}px,${rnd(2, 8)}px) rotate(${rnd(-12, 12)}deg)`, opacity: 1, offset: 0.12 }, { transform: `translate(${rnd(-60, 60)}px,${rnd(50, 70)}vh) rotate(${rnd(-160, 160)}deg)`, opacity: 0.9 }], { duration: RM ? 300 : rnd(1000, 1400), easing: 'cubic-bezier(.55,0,1,.6)', fill: 'forwards' });
          later(() => c.remove(), 1500, T);
        });
        i.style.opacity = 0.3;
      }, 150, T);
    }
    else if (fx === 'scatter') {
      letters(w).forEach(s => { const a = rnd(0, Math.PI * 2), d = rnd(16, 40); s.animate(RM ? [{ opacity: 1 }, { opacity: 0.3 }] : [{ transform: 'none', opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d}px) rotate(${rnd(-25, 25)}deg)`, opacity: 0.25 }], { duration: 900, delay: 120, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'forwards' }); });
    }
    else if (fx === 'flow') {
      if (Snd.ok) Snd.whoosh(0.5, 0.8, 250, 1800);
      const ln = w.parentNode, all = [...ln.querySelectorAll('.w')], last = all[all.length - 1] === w;
      if (last && !RM) all.slice().reverse().forEach((x, n) => x.firstChild.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateX(110vw)', opacity: 0.6 }], { duration: 800, delay: 260 + n * 100, easing: 'cubic-bezier(.5,0,.8,.4)', fill: 'forwards' }));
      else if (!RM) i.animate([{ transform: 'none' }, { transform: 'translateX(.5em)', offset: 0.45 }, { transform: 'none' }], { duration: 700, easing: 'ease-in-out' });
    }
    else if (fx === 'pile') {
      if (Snd.ok) { Snd.tick(0.12); later(() => Snd.tick(0.1), 160, T); later(() => Snd.tick(0.08), 320, T); }
      if (!RM) for (let n = 0; n < 3; n++) {
        const c = h('i', 'pl', toks[k].w); w.appendChild(c);
        c.animate([{ transform: 'translateY(-2.5em) rotate(0deg)', opacity: 0 }, { transform: `translateY(${-(n + 1) * 0.2}em) rotate(${(n % 2 ? -1 : 1) * (1 + n)}deg)`, opacity: 0.32 - n * 0.09 }], { duration: 420, delay: 140 + n * 150, easing: 'cubic-bezier(.5,0,.7,1.4)', fill: 'both' });
      }
    }
    else if (fx === 'bleed') {
      if (Snd.ok) Snd.whoosh(0.5, 1.1, 120, 600);
      const base = el.getBoundingClientRect(), r = w.getBoundingClientRect(), cx = r.left + r.width / 2 - base.left, cy = r.top + r.height / 2 - base.top;
      const R = Math.hypot(Math.max(cx, base.width - cx), Math.max(cy, base.height - cy));
      if (bleedEl) bleedEl.remove();
      const b = bleedEl = h('div', 'spread'); b.style.left = (cx - R) + 'px'; b.style.top = (cy - R) + 'px'; b.style.width = b.style.height = 2 * R + 'px';
      el.insertBefore(b, verse);
      b.animate(RM ? [{ opacity: 0 }, { opacity: 0.2 }] : [{ transform: 'scale(0)', opacity: 0.7 }, { transform: 'scale(1)', opacity: 0.45, offset: 0.7 }, { transform: 'scale(1)', opacity: 0.2 }], { duration: RM ? 300 : 1300, easing: 'cubic-bezier(.3,.6,.4,1)', fill: 'forwards' });
    }
  }
  function stamp(w, on, rot, dy, fx, k, byDrum) {
    w.classList.remove('on', 'hit'); void w.offsetWidth;
    w.style.setProperty('--rot', rot + 'deg'); w.style.setProperty('--dy', dy + 'em');
    w.classList.add('on'); w.parentNode.classList.add('go'); if (on && !fx && !byDrum) w.classList.add('hit');
    if (fx === 'heavy' || fx === 'hammer') {
      if (Snd.ok) { Snd.kung(null, 1); if (fx === 'hammer') { Snd.dung(Snd.ctx.currentTime + 0.12, 1); } }
      vib(fx === 'hammer' ? [18, 60, 25] : 25);
      if (!RM) { root.classList.remove('shake'); void root.offsetWidth; root.classList.add('shake'); }
    } else if (fx === 'light') { if (Snd.ok) { Snd.chime(1320, 0.12); } }
    else if (fx === 'soft') { if (Snd.ok) Snd.pop(380, 0.12); }
    else if (fx === 'open') { /* 아래 openSky */ }
    else if (fx && fx !== 'acc') fxPlay(w, fx, k);
    else if (byDrum) { if (Snd.ok) Snd.blip(330 + Math.random() * 40, 0.12); }
    else { if (Snd.ok) Snd.pop(on ? 640 : 470 + Math.random() * 120, on ? 0.3 : 0.22); }
    if (on && !byDrum && fx !== 'hush' && Snd.ok) { Snd.dung(null, 0.9); vib(10); if (!RM) { root.classList.remove('flash'); void root.offsetWidth; root.classList.add('flash'); } }
    if (fx === 'open') openSky();
  }
  function openSky() {
    if (!sky) return;
    el.classList.add('opened'); sky.className = 'sky o'; root.style.setProperty('--fg', P.skyFg); root.style.setProperty('--bg', P.sky); document.body.style.setProperty('--uifg', P.skyFg); document.body.style.setProperty('--barbg', P.sky); Snd.whoosh(0.6, 0.5, 300, 2600); vib(20);
    later(() => { sky.className = 'sky h'; Snd.deok(null, 0.6); }, 330, T);
    later(() => { sky.className = 'sky o'; Snd.whoosh(0.7, 0.6, 400, 3200); }, 620, T);
  }
  /* 다섯 박 남짓 손이 멈추면 할 일 줄을 다시 띄운다 */
  let idleT = 0;
  function idle() { clearTimeout(idleT); idleT = later(() => { if (done || replaying) return; if (auto && wi < words.length) idle(); else api.hint(); }, 4500, T); }
  /* 찍은 뒤: 쪽 끝, 메김 줄 시작·끝 */
  function after(wasAuto) {
    idle();
    progI.style.transform = `scaleX(${rec.length / flat.length})`;
    if (wi >= words.length) {
      auto = false;
      if (pi + 1 >= pages.length) { done = true; later(replay, 1100, T); }
      else { const myPi = pi; const still = () => !dead && pi === myPi && wi >= words.length; later(() => { if (!still()) return; vin.classList.add('dim'); later(() => { if (still()) showCue(pages[pi + 1].lines[0][0].w); }, 220, T); }, Math.max(900, dur * 1500), T); }
    } else if (toks[wi].call) auto = true;
    else if (wasAuto) { auto = false; showCue(toks[wi].w); }
  }
  function put(on, bd, byDrum) {
    const t = now(), k = rec.length;
    const fx0 = flat[k].t.fx, mv = fx0 === 'acc' ? '' : fx0;
    const kk = Math.max(-1, Math.min(1, bd / (dur / 2)));
    const tilt = Math.min(RM ? 5 : 13, 28 / flat[k].t.w.length);  // 긴 낱말은 덜 기운다(옆 줄과 겹치지 않게)
    const rot = on ? 0 : Math.round(kk * tilt * 10) / 10, dy = on ? 0 : Math.round(kk * 0.1 * 100) / 100;
    const w = words[wi++];
    stamp(w, on, rot, dy, mv, wi - 1, byDrum);
    rec.push({ t, on, rot, dy, fx: mv, pi, d: byDrum });
    return w;
  }
  /* 북이 메기는 낱말 하나 */
  function autoStep() {
    if (dead || done || replaying || wi >= words.length || !toks[wi].call) { auto = false; return; }
    const wasCue = cueOn, w = put(true, 0, true);
    if (wasCue) flyCue(w);
    after(true);
  }
  function tap() {
    if (dead || done || replaying) return;
    api.acted();
    started = true;
    if (auto && wi < words.length) { if (Snd.ok) Snd.tick(0.05); return; }   // 북 차례
    if (wi >= words.length) { if (pi + 1 < pages.length) build(pi + 1); else return; }
    const wasCue = cueOn;
    const t = now();
    let bd = 9;
    for (const b of beats) { const d = t - b; if (Math.abs(d) < Math.abs(bd)) bd = d; }
    const tol = Math.min(0.12, dur * 0.26), on = Math.abs(bd) <= tol;
    const w = put(on, bd, false);
    if (wasCue) flyCue(w);
    after(false);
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
        const w = words[wi++]; stamp(w, r.on, r.rot, r.dy, r.fx, wi - 1, r.d);
      }, acc * 1000, T);
    });
    later(() => { if (dead) return; replaying = false; api.finish({ text: P.pages.map(pg => pg.lines.map(l => l.replace(/^>/, '').replace(/\|\w+/g, '')).join('\n')).join('\n\n') }); }, (acc + 1.6) * 1000, T);
  }
  el.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; if (e.button > 0) return; tap(); });
  return { key: tap, beats, resize() { if (vin) fitPage(); if (cueOn) showCue(cueI.textContent); }, destroy() { dead = true; clearInterval(sched); T.forEach(clearTimeout); } };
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
    ps = []; const n = Math.round(m.n * crowd(W, H)); for (let i = 0; i < n; i++) ps.push(spawn(m, true));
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
  function reset() { st = []; const n = Math.round(80 * crowd(W, H)); for (let i = 0; i < n; i++) st.push(mk(i)); }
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

/* ───────── 장면: 글자(다음 말 여러 판이 같이 쓴다) ─────────
   set(mode, word, v): 조각마다 다른 움직임. v = { ch, n, size, sp, dir, col, wave, stick } (data.js 머리말) */
function sceneGlyph(cv, P, masks, root) {
  const g = cv.getContext('2d');
  let W = 0, H = 0, dpr = 1, ps = [], mode = 'idle', v = {}, dead = false, raf = 0, last = now(), tt = 0, t0 = 0, snd = null;
  let glyphs = ['·'], col = P.fg, N = 0, SZ = 24, SP = 1, fam = P.font === 'serif' ? 'PanSerif, PanSans, serif' : 'PanSans, sans-serif';
  let lines = [], hmap = null, colW = 20, ink = null, inkA = 0.5, nextBurst = 0, nextShake = 0, spawned = 0, slow = 0, frames = 0, perf = 1, lastPop = 0;
  const rnd = (a, b) => a + Math.random() * (b - a);
  function size() { dpr = Math.min(2, devicePixelRatio || 1); W = cv.clientWidth; H = cv.clientHeight; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  const colOf = c => c === 'ac' ? P.ac : (c && c[0] === '#') ? c : P.fg;
  /* 바닥: 조각 단추 윗변(조각이 보일 때) */
  function floorY() { const ch = root.querySelector('.chips:not(.hide)'); const c = cv.getBoundingClientRect(); if (ch) { const r = ch.getBoundingClientRect(); return r.top - c.top - 4; } return H - 120; }
  function sentC() { const s = root.querySelector('.sin'); const c = cv.getBoundingClientRect(); if (!s) return [W / 2, H / 2]; const r = s.getBoundingClientRect(); return [r.left + r.width / 2 - c.left, r.top + r.height / 2 - c.top, r]; }
  /* 번지는 색은 글자와 대비가 4.5 아래로 내려가지 않는 데까지만 */
  function safeAlpha(c) {
    const rgb = x => x.slice(1).match(/../g).map(y => parseInt(y, 16));
    const L = a => { const v2 = a.map(x => x / 255).map(x => x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4); return 0.2126 * v2[0] + 0.7152 * v2[1] + 0.0722 * v2[2]; };
    const ratio = (a, b) => { const x = L(a), y = L(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
    const bg = rgb(P.bg), cc = rgb(c), fg = rgb(P.fg), ac = rgb(P.ac);
    let best = 0.15;
    for (let a = 0.15; a <= 0.86; a += 0.05) { const m = bg.map((x, i) => x * (1 - a) + cc[i] * a); if (ratio(fg, m) >= 4.5 && ratio(ac, m) >= 3) best = a; else break; }
    return best;
  }
  function mk(o) { return Object.assign({ x: 0, y: 0, vx: 0, vy: 0, ch: pick(glyphs), a: 1, r: rnd(-0.3, 0.3), ph: rnd(0, 6), s: SZ * rnd(0.75, 1.2), rest: false }, o); }
  function set(md, word, val) {
    mode = md === 'custom' ? 'fall' : md; v = md === 'custom' ? { n: 50, size: 30, sp: 0.9 } : Object.assign({}, val || {});
    glyphs = [...(v.ch || (word || '').replace(/[\s.,!?“”"'…―-]/g, ''))]; if (!glyphs.length) glyphs = ['·'];
    col = colOf(v.col); SP = v.sp || 1;
    SZ = v.size == null ? 24 : v.size < 4 ? 32 * v.size : v.size;
    N = Math.max(3, Math.round((v.n || 60) * crowd(W, H) * perf));
    ps = []; lines = []; ink = null; hmap = null; spawned = 0; t0 = tt; nextBurst = 0; nextShake = 0;
    if (snd) { snd.stop(); snd = null; }
    const fl = floorY();
    if (mode === 'fall' || mode === 'rise') for (let i = 0; i < N; i++) ps.push(spawnFall(true));
    else if (mode === 'flow') for (let i = 0; i < N; i++) ps.push(spawnFlow(true));
    else if (mode === 'pile') { colW = Math.max(8, SZ * 0.8); hmap = new Float32Array(Math.ceil(W / colW) + 1); }
    else if (mode === 'bleed') { inkA = safeAlpha(col); const K = 9, d = v.dir || 'top'; ink = []; for (let i = 0; i < K; i++) { const ox = d === 'center' ? W / 2 + rnd(-40, 40) : (i + 0.5) / K * W + rnd(-20, 20), oy = d === 'top' ? -10 : d === 'bottom' ? H + 10 : H * 0.45 + rnd(-40, 40); ink.push({ x: ox, y: oy, k: rnd(0.7, 1.3), ph: rnd(0, 6) }); } }
    else if (mode === 'strike') strikeSet();
    else if (mode === 'shake') { const [cx, cy, r] = sentC(); const rw = r ? r.width / 2 + 20 : W * 0.4, rh = r ? r.height / 2 + 20 : H * 0.2; for (let i = 0; i < N; i++) { const a = rnd(0, Math.PI * 2); ps.push(mk({ x: cx + Math.cos(a) * rw * rnd(0.9, 1.25), y: cy + Math.sin(a) * rh * rnd(0.9, 1.4), s: Math.max(SZ, 28) * rnd(0.8, 1.3) })); } }
    /* 소리 */
    if (Snd.ok) {
      if (mode === 'fall') { if (SP < 0.7) snd = Snd.loop('highpass', 3800, 0.5, 0.05); }
      else if (mode === 'flow') snd = Snd.loop('bandpass', 500 + 300 * SP, 0.8, 0.07);
      else if (mode === 'grow') { const c = Snd.ctx.currentTime; Snd.osc('sine', 70, 140, c, 0.6, 0.35, 1.6, 1.8); Snd.osc('triangle', 140, 280, c, 0.6, 0.08, 1.6, 1.8); }
      else if (mode === 'bleed') Snd.whoosh(0.5, 1.6, 120, 500);
      else if (mode === 'rise') snd = Snd.loop('bandpass', 2400, 2, 0.02);
      else if (mode === 'shake') { Snd.thud(1); }
    }
    if (mode === 'shake') { shakeNow(); nextShake = tt + 3.2; }
    if (mode === 'pile' || mode === 'bounce') vib(10);
  }
  function shakeNow() { vib([20, 30, 20]); if (Snd.ok && tt > t0 + 0.1) Snd.thud(0.6); if (!RM) root.animate([{ transform: 'none' }, { transform: 'translate(-9px,4px) rotate(-.6deg)', offset: 0.15 }, { transform: 'translate(8px,-5px) rotate(.5deg)', offset: 0.3 }, { transform: 'translate(-6px,3px)', offset: 0.5 }, { transform: 'translate(4px,-2px)', offset: 0.7 }, { transform: 'none' }], { duration: 600, easing: 'linear' }); }
  function spawnFall(any) { const up = v.dir === 'up' || mode === 'rise'; const s = SZ * rnd(0.7, 1.2); return mk({ s, x: rnd(-20, W + 20), y: any ? rnd(0, H) : up ? H + s : -s, vy: (up ? -1 : 1) * (mode === 'rise' ? 45 : 170) * SP * rnd(0.7, 1.3), a: mode === 'rise' ? 0 : 1 }); }
  function spawnFlow(any) { const right = v.dir !== 'left'; const s = SZ * rnd(0.8, 1.2); return mk({ s, x: any ? rnd(0, W) : right ? -s * 2 : W + s * 2, y: rnd(s, H - s), vx: (right ? 1 : -1) * 90 * SP * rnd(0.7, 1.3), by: 0 }); }
  function strikeSet() {
    const n = Math.max(1, Math.round((v.n || 3) * Math.min(1, crowd(W, H) * 1.2))), d = v.dir || 'right'; lines = [];
    const [cx, cy] = sentC();
    for (let i = 0; i < n; i++) {
      let pts;
      if (d === 'arc') { const R = Math.min(W, H) * (0.22 + i * 0.07); pts = []; for (let k = 0; k <= 32; k++) { const a = Math.PI + Math.PI * k / 32; pts.push([W / 2 + Math.cos(a) * R * 1.25, cy + 40 + Math.sin(a) * R]); } }
      else if (d === 'x') { pts = i % 2 ? [[W * 0.9, H * 0.12], [W * 0.1, H * 0.7]] : [[W * 0.1, H * 0.12], [W * 0.9, H * 0.7]]; }
      else if (d === 'zigzag') { pts = []; let x = W * rnd(0.2, 0.8), y = -10; while (y < H * 0.75) { pts.push([x, y]); y += rnd(40, 90); x += rnd(-70, 70); x = Math.max(10, Math.min(W - 10, x)); } }
      else if (d === 'left' || d === 'right') { const y = n === 1 ? cy : H * (0.12 + 0.62 * (i + 0.5) / n) + rnd(-12, 12); pts = d === 'right' ? [[-10, y], [W + 10, y + rnd(-20, 20)]] : [[W + 10, y], [-10, y + rnd(-20, 20)]]; }
      else { const x = n === 1 ? cx : W * (0.1 + 0.8 * (i + 0.5) / n) + rnd(-12, 12); pts = d === 'down' ? [[x, -10], [x + rnd(-15, 15), H + 10]] : [[x, H + 10], [x + rnd(-15, 15), -10]]; }
      lines.push({ pts, at: tt + i * 0.14 / Math.max(0.4, SP), len: 0.2 / Math.max(0.4, SP) });
      later2(() => { if (Snd.ok) Snd.nz('highpass', 2600, 0.8, Snd.ctx.currentTime, 0.002, 0.35, 0.12, 8000); }, i * 140 / Math.max(0.4, SP));
    }
    nextBurst = tt + 2.0 + n * 0.14 + 1.2;
  }
  const TT = []; const later2 = (fn, ms) => { TT.push(setTimeout(() => { if (!dead) fn(); }, ms)); };
  function drawGlyph(p, a, ms) {
    if (a <= 0.01) return;
    g.globalAlpha = inM(ms, p.x, p.y) ? a * 0.12 : a;
    g.font = `800 ${Math.round(p.s)}px ${fam}`;
    if (p.r) { g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.fillText(p.ch, 0, 0); g.restore(); } else g.fillText(p.ch, p.x, p.y);
  }
  function frame() {
    if (dead) return; raf = requestAnimationFrame(frame);
    const t = now(), dt = Math.min(0.05, t - last); last = t; tt += dt;
    /* 느리면 글자를 줄인다(두 번까지) */
    frames++; if (dt > 1 / 38) slow++; if (frames === 45) { if (slow > 25 && perf > 0.5 && ps.length > 10) { perf *= 0.65; ps.length = Math.round(ps.length * 0.65); N = Math.round(N * 0.65); } frames = slow = 0; }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    g.fillStyle = col; g.strokeStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle';
    const ms = maskRects(cv, masks), el = tt - t0;
    if (mode === 'idle') { g.globalAlpha = 1; return; }
    if (mode === 'fall' || mode === 'rise') {
      for (const p of ps) {
        p.y += p.vy * dt; p.x += Math.sin(tt * 1.3 + p.ph) * (mode === 'rise' ? 18 : 8) * dt; p.r += (mode === 'rise' ? 0 : 0.4 * SP) * dt * (p.ph > 3 ? 1 : -1);
        if (mode === 'rise') { const k = 1 - p.y / H; p.a = Math.max(0, Math.min(1, (1 - Math.abs(k - 0.4) * 1.6))) * 0.85; if (Snd.ok && Math.random() < dt * 0.25) Snd.chime(rnd(1600, 2600), 0.04); }
        if ((p.vy > 0 && p.y > H + p.s) || (p.vy < 0 && p.y < -p.s)) Object.assign(p, spawnFall(false));
        drawGlyph(p, mode === 'rise' ? p.a : 0.85, ms);
      }
      if (mode === 'fall' && Snd.ok && SP >= 0.7 && Math.random() < dt * 4 * SP) Snd.tick(0.04 + 0.02 * SP);
    } else if (mode === 'flow') {
      for (const p of ps) {
        p.x += p.vx * dt; const yy = p.y + (v.wave ? Math.sin(p.x * 0.02 + p.ph) * 16 : 0);
        if ((p.vx > 0 && p.x > W + p.s * 2) || (p.vx < 0 && p.x < -p.s * 2)) Object.assign(p, spawnFlow(false));
        drawGlyph({ x: p.x, y: yy, s: p.s, ch: p.ch, r: v.wave ? Math.cos(p.x * 0.02 + p.ph) * 0.3 : 0 }, 0.8, ms);
      }
    } else if (mode === 'grow') {
      const dur = 1.6 / Math.max(0.3, SP), k = Math.min(1, el / dur), e = 1 - Math.pow(1 - k, 3);
      const [cx, cy] = sentC(), S = Math.min(SZ, Math.max(W, H) * 1.05) * e * (1 + (k >= 1 ? Math.sin(tt * 1.4) * 0.02 : 0));
      if (S > 1) { g.globalAlpha = 0.2; g.font = `900 ${Math.round(S)}px ${fam}`; g.fillText(glyphs[0], cx, cy + S * 0.04); }
    } else if (mode === 'scatter') {
      if (tt >= nextBurst) {
        const [cx, cy] = sentC(), n = v.stick ? (ps.length ? 0 : N) : N;
        for (let i = 0; i < n; i++) { const a = rnd(0, Math.PI * 2), s = rnd(140, 380) * SP; ps.push(mk({ x: cx + rnd(-30, 30), y: cy + rnd(-10, 10), vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0 })); }
        if (Snd.ok && n) for (let k = 0; k < 4; k++) Snd.pop(rnd(500, 1100), 0.12, Snd.ctx.currentTime + k * 0.06);
        nextBurst = v.stick ? 1e9 : tt + 2.4 / Math.max(0.5, SP);
      }
      for (const p of ps) {
        const drag = Math.pow(v.stick ? 0.12 : 0.35, dt); p.vx *= drag; p.vy *= drag; p.x += p.vx * dt; p.y += p.vy * dt; p.life += dt; p.r += p.vx * 0.002 * dt;
        let a = v.stick ? (Math.hypot(p.vx, p.vy) < 25 ? 0.45 + 0.45 * Math.sin(tt * 3 + p.ph) : 0.9) : Math.max(0, 1 - p.life / 1.8);
        drawGlyph(p, a, ms);
      }
      if (!v.stick) ps = ps.filter(p => p.life < 1.9);
    } else if (mode === 'pile') {
      const fl = floorY(), cap = fl * 0.34, rate = N / 2.6;
      let maxH = 0; for (const x of hmap) maxH = Math.max(maxH, x);
      if (maxH < cap) { while (spawned < el * rate && spawned < N * 3) { spawned++; ps.push(mk({ x: rnd(colW / 2, W - colW / 2), y: -SZ, vy: rnd(200, 320) * SP, r: rnd(-0.4, 0.4) })); } }
      for (const p of ps) {
        if (!p.rest) {
          p.vy += 900 * SP * dt; p.y += p.vy * dt;
          let c = Math.max(0, Math.min(hmap.length - 1, Math.floor(p.x / colW)));
          const top = fl - hmap[c] - p.s * 0.42;
          if (p.y >= top) {
            /* 옆 칸이 낮으면 그쪽으로 굴러간다 */
            const l = c > 0 ? hmap[c - 1] : 1e9, r = c < hmap.length - 1 ? hmap[c + 1] : 1e9;
            if (Math.min(l, r) + p.s * 0.5 < hmap[c]) { c = l < r ? c - 1 : c + 1; p.x = (c + 0.5) * colW + rnd(-3, 3); }
            p.y = fl - hmap[c] - p.s * 0.42; p.rest = true; hmap[c] += p.s * 0.62;
            if (Snd.ok && tt - lastPop > 0.05) { lastPop = tt; Snd.tick(0.07); }
          }
        }
        drawGlyph(p, 0.9, ms);
      }
    } else if (mode === 'bounce') {
      const fl = floorY();
      while (spawned < Math.min(N, el * N / 1.6)) { spawned++; ps.push(mk({ x: rnd(SZ, W - SZ), y: -SZ - rnd(0, 60), vy: rnd(0, 80), vx: rnd(-40, 40) })); }
      for (const p of ps) {
        if (!p.rest) {
          p.vy += 1500 * SP * dt; p.y += p.vy * dt; p.x += p.vx * dt; p.r += p.vx * 0.004 * dt;
          const bot = fl - p.s * 0.45;
          if (p.y > bot) { p.y = bot; if (Math.abs(p.vy) > 140) { if (Snd.ok && tt - lastPop > 0.04) { lastPop = tt; Snd.pop(rnd(600, 1000), Math.min(0.2, p.vy / 3000)); } p.vy *= -0.6; p.vx *= 0.8; } else { p.vy = 0; p.rest = true; } }
          if (p.x < p.s / 2 || p.x > W - p.s / 2) p.vx *= -1;
        }
        drawGlyph(p, 0.9, ms);
      }
    } else if (mode === 'bleed') {
      const dur = 1.6 / Math.max(0.4, SP), k = Math.min(1, el / dur), e = 1 - Math.pow(1 - k, 2.2), R = Math.hypot(W, H) * 1.05;
      g.globalAlpha = inkA; g.fillStyle = col; g.beginPath();
      for (const b of ink) {
        const rr = R * e * b.k * (v.dir === 'center' ? 0.7 : 0.75);
        g.moveTo(b.x + rr, b.y); g.arc(b.x, b.y, Math.max(0, rr), 0, Math.PI * 2);
        for (let j = 0; j < 7; j++) { const a = b.ph + j * 0.9 + tt * 0.05, d = rr * 0.92; const r2 = rr * 0.22 * (0.7 + 0.3 * Math.sin(j * 2.1 + b.ph)); g.moveTo(b.x + Math.cos(a) * d + r2, b.y + Math.sin(a) * d); g.arc(b.x + Math.cos(a) * d, b.y + Math.sin(a) * d, Math.max(0, r2), 0, Math.PI * 2); }
      }
      g.fill('nonzero');
    } else if (mode === 'strike') {
      if (tt >= nextBurst) strikeSet();
      g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = Math.max(2, SZ);
      for (const L of lines) {
        const k = Math.max(0, Math.min(1, (tt - L.at) / L.len)); if (k <= 0) continue;
        const fade = tt - L.at - L.len > 2 ? Math.max(0, 1 - (tt - L.at - L.len - 2) / 0.8) : 1;
        g.globalAlpha = 0.85 * fade; g.beginPath();
        const n = L.pts.length - 1, upto = k * n;
        g.moveTo(L.pts[0][0], L.pts[0][1]);
        for (let j = 1; j <= Math.ceil(upto); j++) { const f = Math.min(1, upto - (j - 1)), a = L.pts[j - 1], b = L.pts[j]; g.lineTo(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f); }
        g.stroke();
      }
      /* 글자 자리에서는 줄이 흐려진다 */
      g.globalCompositeOperation = 'destination-out'; g.globalAlpha = 0.75; for (const m of ms) g.fillRect(m.l, m.t, m.r - m.l, m.b - m.t); g.globalCompositeOperation = 'source-over';
    } else if (mode === 'shake') {
      if (tt >= nextShake) { shakeNow(); nextShake = tt + 3.2; }
      const hot = tt - (nextShake - 3.2) < 0.6;
      for (const p of ps) { const j = hot ? 5 : 1.5; drawGlyph({ x: p.x + rnd(-j, j), y: p.y + rnd(-j, j), s: p.s, ch: p.ch, r: p.r + rnd(-0.08, 0.08) }, 0.85, ms); }
    }
    g.globalAlpha = 1;
  }
  size(); frame();
  const ro = new ResizeObserver(() => { const ow = W; size(); if (Math.abs(W - ow) > 30 && mode !== 'idle') set(mode, glyphs.join(''), v); }); ro.observe(cv);
  return { set, wind() {}, destroy() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); TT.forEach(clearTimeout); if (snd) snd.stop(); } };
}

/* ───────── 엔진 2: 다음 말 ───────── */
function engNext(root, P, api) {
  const T = []; let dead = false, chosen = null, first = true, cur = '';
  const el = h('div', 'nx'); root.appendChild(el);
  const cv = h('canvas'); el.appendChild(cv);
  el.appendChild(h('div'));
  const sent = h('div', 'sent'), sin = h('div', 'sin'); sent.appendChild(sin); el.appendChild(sent);
  const cmp = h('div', 'cmp'), from = P.cmpFrom ? P.lead.indexOf(P.cmpFrom) : 0, line = h('div'); el.appendChild(cmp);
  line.append((from > 0 ? '…' : '') + leadOf(P).slice(from), h('b', '', P.orig), tailOf(P, P.orig)); cmp.append(h('span', 'by', '원작'), line);
  const chips = h('div', 'chips hide'); el.appendChild(chips);
  const scene = ({ stars: sceneStars, glyph: sceneGlyph }[P.scene] || sceneRain)(cv, P, () => [sin, cmp, chips, root.querySelector('.end'), $('#ui')].filter(Boolean).map(e => e.getBoundingClientRect()), root);
  // 문장: 어절마다 한 덩이, 글자마다 span. 앞말 + 빈칸 + 뒷말
  const chars = [];
  const word = (txt, into) => { [...txt].forEach(ch => { const c = h('span', 'c', ch); into.appendChild(c); chars.push(c); }); return into; };
  const gap = c => c === '\n' ? sin.appendChild(h('br')) : word(' ', sin);  // 시는 행을 살린다
  const lead = leadOf(P).split(/([ \n])/), glued = lead.pop();  // 따옴표처럼 빈칸에 붙는 글자(없으면 '')
  lead.forEach((w, k) => { if (k % 2) gap(w); else sin.appendChild(word(w, h('span', 'w'))); });
  const slot = h('span', 'slot'), spot = sin.appendChild(h('span', 'spot')), head = word(glued, h('span')), nLead = chars.length, foot = h('span'), ji = h('span', 'c', '이');
  if (P.tail.startsWith('(이)')) { foot.appendChild(ji); chars.push(ji); }
  P.tail.replace('(이)', '').split(/([ \n])/).forEach((w, k) => { if (k % 2) gap(w); else word(w, k ? sin.appendChild(h('span', 'w')) : foot); });
  /* 빈칸 자리에 말을 넣는다(w 가 없으면 빈칸). 앞뒤에 붙는 글자는 첫 낱말·끝 낱말과 한 덩이라 줄이 갈라지지 않는다 */
  function putWord(w) {
    ji.style.display = batchim(w || P.orig) ? '' : 'none'; spot.textContent = '';
    const gs = (w ? w.split(' ') : ['']).map(x => { const g = h('span', 'w'); g.appendChild(w ? h('b', 'sw', x) : slot); return g; });
    gs[0].prepend(head); gs[gs.length - 1].append(foot);
    gs.forEach((g, i) => { if (i) spot.append(' '); spot.append(g); });
  }
  const opts = P.opts.slice().sort(() => Math.random() - 0.5);
  buildChips();
  /* 어느 조각을 넣어도 들어가는 크기로 맞추고, 빈칸 너비는 가장 넓은 조각만큼 둔다 */
  function refit(more) {
    const r = sent.getBoundingClientRect(), all = P.opts.map(o => o.w).concat(more || []), rows = (P.lead + P.tail).split('\n').length; let hi = 120, sw = 3; sin.classList.add('meas');
    all.forEach(w => { putWord(w); hi = fit(sin, r.width, r.height, 16, hi + 1); sw = Math.max(sw, [...spot.querySelectorAll('.sw')].reduce((a, x) => a + x.offsetWidth, 0) / hi); });
    /* 시의 행이 덜 꺾이도록 글자를 조금(많아야 0.72배) 줄인다 */
    const lh = parseFloat(getComputedStyle(sin).lineHeight) / parseFloat(getComputedStyle(sin).fontSize);
    if (rows > 1) for (let f = hi, few = 99, top = hi; f >= Math.max(20, top * 0.72) && few > rows; f--) { sin.style.fontSize = f + 'px'; const n = Math.max(...all.map(w => { putWord(w); return Math.round(sin.offsetHeight / lh / f); })); if (n < few) { few = n; hi = f; } }
    slot.style.setProperty('--sw', Math.min(sw, 6.5).toFixed(2) + 'em'); putWord(''); fit(sin, r.width, r.height, 16, hi + 1);
    sin.classList.remove('meas');
  }
  refit();
  // 글자가 흘러나온다. 빈칸은 깜박인다
  let ci = 0;
  const type = () => {
    if (dead) return;
    if (ci === nLead) slot.classList.add('wait');
    if (ci < chars.length) { chars[ci++].classList.add('on'); if (ci % 2 && Snd.ok) Snd.tick(0.05); later(type, 42, T); }
    else { if (Snd.ok) Snd.pop(300, 0.15); showChips(); }
  };
  later(type, 350, T);
  // 조각
  function buildChips() {
    chips.innerHTML = '';
    opts.forEach(o => { const b = h('button', 'chip', o.w); b.dataset.nograb = '1'; b._o = o; chips.appendChild(b); dragable(b); b.addEventListener('click', e => { if (e.detail === 0) choose(o.w, o.mode, b, o.v); }); });
    /* 긴 조각은 글자를 줄이고 낱말 사이에서 접는다 */
    const L = Math.max(...opts.map(o => [...o.w].length));
    chips.style.setProperty('--cf', (L <= 5 ? 24 : L <= 7 ? 21 : L <= 10 ? 18 : 16) + 'px');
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
    const gh = h('div', 'hintg', b.textContent); gh.style.fontSize = getComputedStyle(b).fontSize; gh.style.height = a.height + 'px'; gh.style.color = P.fg; gh.style.left = a.left + 'px'; gh.style.top = a.top + 'px'; gh.style.width = a.width + 'px';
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
      if (!moved || e.clientY < cr.top - 10) choose(b._o.w, b._o.mode, b, b._o.v);
    };
    b.addEventListener('pointerup', up); b.addEventListener('pointercancel', e => { st = null; b.style.opacity = ''; b.classList.remove('cur'); if (gh) { gh.remove(); gh = null; } });
  }
  function choose(word, mode, from, val) {
    if (dead) return;
    chosen = mode; cur = word; api.acted();
    const kb = root.querySelector('.end .fill'); if (kb) kb.classList.remove('done');  // 말을 바꾸면 다시 담을 수 있다
    chips.querySelectorAll('.chip').forEach(c => c.classList.toggle('cur', c === from && mode !== 'custom'));
    if (mode === 'custom') { refit(word); moreFonts().then(() => document.fonts.load(`${P.fw || 700} 40px "${FAM[P.font]}"`, word)).then(() => { if (!dead && cur === word) { refit(word); putWord(word); } }).catch(() => {}); }
    putWord(word);
    if (from) { const a = from.getBoundingClientRect(), s = spot.getBoundingClientRect(); spot.querySelectorAll('.sw').forEach(x => x.animate([{ transform: `translate(${a.left - s.left}px,${a.top - s.top}px) scale(.6)` }, { transform: 'none' }], { duration: 180, easing: 'cubic-bezier(.2,.9,.3,1.2)' })); }
    Snd.pop(700, 0.3); vib(14);
    scene.set(mode, word, val);
    later(() => cmp.classList.add('on'), 700, T);
    if (first) { first = false; chips.querySelectorAll('.chip').forEach(c => delete c.dataset.nograb); later(() => api.finish(() => { const a = leadOf(P).length; return { text: lineOf(P, cur), hl: [a, a + cur.length], ac: P.ac, mod: cur !== P.orig }; }), 1800, T); }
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
  return { resize() { refit(chosen === 'custom' ? cur : null); if (chosen) putWord(cur); }, destroy() { dead = true; T.forEach(clearTimeout); scene.destroy(); document.querySelectorAll('.hintg,.chip.ghost').forEach(x => x.remove()); } };
}

/* ───────── 엔진 3: 받아치기 ───────── */
function engReply(root, P, api) {
  const T = []; let dead = false, round = 0, path = [], waitT = 0, nudged = 0, busy = true, sizeOrig = null; const talk = [[P.npc, P.start.t]];
  const el = h('div', 'rp'); root.appendChild(el);
  el.appendChild(h('div'));
  const npcBox = h('div', 'npc'), meBox = h('div', 'me'), opts = h('div', 'opts hide');
  el.append(npcBox, meBox, opts);
  const vNpc = P.voice || 500, vMe = 520;
  const TONEFX = { 능청: 'sly', 버럭: 'shout', 시치미: 'plain', 애원: 'beg' };
  /* 말 한 줄의 크기를 자리에 맞춘다(폰을 돌려도 다시) */
  function size(box) {
    const ln = box.querySelector('.ln2'); if (!ln) return;
    const r = box.getBoundingClientRect(), fx = ln.dataset.fx, orig = ln.classList.contains('orig');
    ln.classList.add('nofx');
    const big = el.clientWidth > 700, bk = P.font === 'brush' && !orig ? 1.5 : 1;
    const wide = r.width - (fx === 'sly' && box === npcBox ? 24 : 0);  // 기운 글자만큼 오른쪽을 비운다
    const tall = r.height - 28 - (fx === 'tipsy' ? wide * 0.04 : 0);  // 흔들리는 줄은 위아래로도 비운다
    ln.style.maxWidth = wide + 'px';
    if (box === meBox) fit(ln, wide, Math.max(44, tall), 17, (big ? 40 : 32) * bk);
    else fit(ln, wide, Math.max(80, tall), 20, (big ? 64 : 52) * bk);
  }
  function say(box, who, text, fx, orig, voice) {
    box.innerHTML = '';
    box.appendChild(h('div', 'who', who));
    const ln = h('div', 'ln2 fx-' + fx + (orig ? ' orig' : ''));
    const stag = fx === 'shout' ? 12 : fx === 'sly' || fx === 'tipsy' ? 26 : fx === 'beg' ? 30 : 18;
    let k = 0;
    text.split(' ').forEach((w, wi, arr) => {
      const ws = h('span', 'w');
      [...w].forEach(ch => { const c = h('span', 'c', ch); c.style.animationDelay = (k++ * stag) + 'ms'; if (fx === 'beg') c.style.setProperty('--r', ((k % 3) - 1) * 3 + 'deg'); if (fx === 'tipsy') c.style.setProperty('--ty', ((k % 4) - 1.5) * 1.6 + 'px'); ws.appendChild(c); });
      ln.appendChild(ws); if (wi < arr.length - 1) { ln.appendChild(document.createTextNode(' ')); k++; }
    });
    ln.dataset.fx = fx; box.appendChild(ln); size(box); void ln.offsetWidth; ln.classList.remove('nofx');
    // 말소리
    if (Snd.ok) {
      const t0 = Snd.ctx.currentTime, n = Math.min(text.replace(/\s/g, '').length, 22);
      if (fx === 'shout') { Snd.thud(0.8); vib(30); }
      for (let i = 0; i < n; i += 2) Snd.blip(voice * (fx === 'sly' ? 1 + Math.sin(i) * 0.15 : fx === 'tipsy' ? 0.9 * (1 + Math.sin(i * 1.3) * 0.16) : fx === 'beg' ? 1.1 - i * 0.015 : fx === 'huff' ? 0.9 : 1) * (0.94 + Math.random() * 0.12), 0.14, t0 + i * stag / 1000 * 1.2);
    }
    if (fx === 'shout' && !RM) {
      const dx = box === meBox ? -1 : 1;
      root.animate([{ transform: 'none' }, { transform: `translate(${dx * 28}px,${-dx * 10}px) rotate(${dx * 1.2}deg)`, offset: 0.25 }, { transform: `translate(${-dx * 10}px,0)`, offset: 0.6 }, { transform: 'none' }], { duration: 320, easing: 'ease-out' });
    }
    return k * stag + 300;
  }
  /* 이번 차례의 대답을 미리 채워 자리를 잡는다(숨긴 채). 그래야 말 크기를 남은 자리에 맞출 수 있다 */
  function fill() {
    const set = round === 0 ? P.r1.me : round === 1 ? P.r2[path[0]].me : P.r3.me;
    opts.innerHTML = '';
    P.tones.forEach(tn => {
      const b = h('button', 'opt'); b.append(h('b', '', tn), h('span', '', set[tn]));
      b.addEventListener('click', () => pickTone(tn, set[tn]));
      opts.appendChild(b);
    });
    const ln = meBox.querySelector('.ln2'); if (ln) for (let fs = parseFloat(ln.style.fontSize); fs > 16 && ln.offsetHeight > Math.max(50, meBox.clientHeight - 24); ) ln.style.fontSize = --fs + 'px';
  }
  function offer() {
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
    path.push(tn); talk.push([P.me, line]); opts.classList.add('hide'); api.acted();
    const fx = (P.tfx && P.tfx[tn]) || TONEFX[tn] || 'plain';
    const d = say(meBox, P.me, line, fx, false, vMe);
    const rep = round === 0 ? P.r1.npc[tn] : round === 1 ? P.r2[path[0]].npc[tn] : P.r3.npc[tn]; talk.push([P.npc, rep.t]);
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
      round++; if (round < 3) fill();
      const d2 = say(npcBox, P.npc, rep.t, rep.fx || 'plain', false, vNpc);
      if (round < 3) later(() => { busy = false; offer(); }, Math.min(d2, 700), T);
      else later(reveal, d2 + 1500, T);
      }, RM ? 0 : 360, T);
    }, Math.min(d, 520), T);
  }
  function reveal() {
    if (dead) return;
    npcBox.classList.add('dim'); meBox.classList.add('dim');
    const ob = h('div', 'orig-box'); root.appendChild(ob);
    const ttl = h('div', 'ttl', `원작 「${P.title}」 ${P.author}`); ob.appendChild(ttl);
    const qs = P.orig.map((o, i) => { const q = h('div', 'q'); if (!i || P.orig[i - 1].who !== o.who) q.appendChild(h('div', 'who', o.who)); const ln = h('div', 'ln2 orig', o.t); q.appendChild(ln); ob.appendChild(q); return q; });
    requestAnimationFrame(() => ob.classList.add('on'));
    sizeOrig = () => {
      const r = ob.getBoundingClientRect();
      qs.forEach(q => fit(q.lastChild, r.width, 200, 18, Math.min(34, Math.max(19, Math.floor((r.height - 60) / (P.orig.length * 2.6))))));
      let sz = Math.min(...qs.map(q => parseFloat(q.lastChild.style.fontSize)));
      for (; sz >= 14; sz--) { qs.forEach(q => { q.lastChild.style.fontSize = sz + 'px'; }); if (ob.scrollHeight <= ob.clientHeight + 1) break; }
    };
    sizeOrig(); ttl.classList.add('on');
    qs.forEach((q, i) => later(() => { q.classList.add('on'); if (Snd.ok) Snd.pop(420 + i * 90, 0.2); }, 300 + i * 700, T));
    later(() => { api.finish(() => { let text = ''; const hl = []; talk.forEach(([w, t], i) => { if (i) text += '\n'; const a = text.length; text += w + ': ' + t; if (i % 2) hl.push([a, text.length]); }); return { text, hl, ac: P.ac, mod: true }; }); }, 300 + qs.length * 700, T);
  }
  // 시작: 인물이 먼저 던진다
  fill();
  later(() => { if (dead) return; const d = say(npcBox, P.npc, P.start.t, P.start.fx, true, vNpc); later(() => { busy = false; offer(); }, Math.min(d, 650), T); }, 250, T);
  return { resize() { if (sizeOrig) sizeOrig(); else { size(npcBox); size(meBox); } }, destroy() { dead = true; T.forEach(clearTimeout); } };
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
  const big = a.classList.contains('zb');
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
/* 타일을 앞에서부터 빈자리에 채워 넣었을 때 남는 칸 수(CSS grid 의 dense 와 같은 차례) */
function holes(z, cols) {
  const g = []; let sum = 0;
  for (const s of z) {
    const w = Math.min(cols, s === 'b' || s === 'w' ? 2 : 1), t = s === 'b' || s === 't' ? 2 : 1; sum += w * t;
    for (let r = 0, put = false; !put; r++) for (let c = 0; c + w <= cols && !put; c++) {
      put = true; for (let y = r; y < r + t; y++) for (let x = c; x < c + w; x++) if (g[y] && g[y][x]) put = false;
      if (put) for (let y = r; y < r + t; y++) for (let x = c; x < c + w; x++) (g[y] = g[y] || [])[x] = 1;
    }
  }
  return g.length * cols - sum;
}
/* 마지막 줄에 빈칸이 남으면 뒤쪽 타일 몇 개의 크기를 바꿔 벽을 꽉 채운다(가장 적게 바꾸는 쪽) */
function tidy(z, cols) {
  let best = z, low = holes(z, cols);
  const from = Math.max(0, z.length - 9), ALT = ['w', '', 't'];
  const go = (cur, i, left) => {
    for (let k = i; k >= from && low; k--) for (const s of ALT) {
      if (s === cur[k] || !low) continue;
      const nx = cur.slice(); nx[k] = s;
      if (left > 1) go(nx, k - 1, left - 1); else { const n = holes(nx, cols); if (n < low) { low = n; best = nx; } }
    }
  };
  for (let n = 1; n <= 3 && low; n++) go(z, z.length - 1, n);
  return best;
}
/* 판이 적을 때는 줄 높이를 늘려 화면을 채운다 */
function sizeRows() {
  if (View.mode !== 'list') return;
  const cs = getComputedStyle(wall), gap = parseFloat(cs.rowGap) || 0, cols = cs.gridTemplateColumns.split(' ').length, on = tiles.filter(a => !a.hidden);
  tidy(on.map((a, n) => SIZE[n % SIZE.length]), cols).forEach((s, n) => { const c = on[n].classList; for (const x of ['b', 'w', 't']) c.toggle('z' + x, x === s); });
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
  tiles.forEach(a => { a.hidden = !!k && a.dataset.k !== k; a.dataset.fit = ''; });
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
$('#boxX').onclick = closeLayer;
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
if (PANS.some(p => p.id === startId)) View.mode = 'list';
route();
/* 타일 글자는 목록 글꼴이 온 뒤에 맞춘다(늦으면 기기 글꼴로). 판 글꼴은 그다음에 받아 둔다 */
(Fonts.need(['sansL', 'serifL', 'brushL']) || Promise.resolve()).then(() => {
  fontsReady = true; for (const a of fitQ) fitTile(a);
  (window.requestIdleCallback || (f => setTimeout(f, 600)))(() => ['sans', 'serif', 'brush'].forEach(k => Fonts.load(k)));
});
window.addEventListener('hashchange', route);
let rsT = 0;
/* 창 크기가 바뀌거나 폰을 돌리면 목록은 줄을, 판은 글자 크기를 다시 맞춘다(쓰는 칸이 열려 있을 때는 두었다가) */
window.addEventListener('resize', () => { clearTimeout(rsT); rsT = setTimeout(() => { if (View.mode === 'list') sizeRows(); else if ($('#sheet').hidden && Deck.eng && Deck.eng.resize) Deck.eng.resize(); }, 120); });
window.HaniPan = { Deck, Store, View, route };
})();
