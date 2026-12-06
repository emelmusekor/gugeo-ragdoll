/* 국어하니 · "만약에" 놀이의 엔진. 브라우저와 node 양쪽에서 돈다.
   카드 셋 나누기(첫 장은 늘 방금 한 답을 물고 늘어지는 물음), 답 다듬기, 왜? 물음, 줄기, 벽의 기울기. 화면 글은 lines.js 에만 있다. */
(function (root) {
  var App = (root.App = root.App || {});
  var W = (App.world = App.world || {});

  var MAX_ANSWER = 120;
  var MAX_IF = 60;
  var SHORT = 6;          // 빈칸 빼고 이 글자 수 이하(한 낱말·한 구절)면 왜? 를 묻는다. 한 줄기에 한 번
  var STEM = 6;           // 손으로 쓴 물음만으로는 여섯까지: 여는 물음, then, then 의 then, 그 뒤로는 방금 답의 낱말을 무는 물음(hook)이 맞는 동안(또는 after 하나)
  var STEM_MAX = 7;       // 서버가 방금 답을 물고 지은 물음이 와 있으면 일곱까지
  var SHORT_ESSAY = 8;    // 글로 읽기: 이 글자 수 안쪽(구두점·빈칸 빼고)의 짧은 답은 앞에 그 물음을 붙인다
  var SHORT_PAIR = 8;     // 부딪치기 짝: 이 글자 수가 안 되는 답은 넣지 않는다
  var FROM_MAX = 60;      // 손님 카드의 지난 답
  var WEAR_AT = 2;        // 이만큼 깔리고도 안 고른 카드는 줄 맨 뒤로 물러난다
  var WEAR_TOPIC_AT = 3;  // 갈래 카드는 세 번 안 골라야 물러난다
  var AGAIN_MAX = 5;      // 한 세상에서 다시 물기는 다섯 번
  var CLASH_MAX = 3;      // 한 세상에서 부딪치기는 세 번
  var ANCHOR_MAX = 3;     // 가리킬 것이 없는 여느 카드를 조각을 달아 깔아 주는 것은 한 세상에 셋까지
  var LONG_STEM_END = 30; // 끝 답이 이만큼(빈칸 빼고)을 넘으면 앞선 답으로 가지 않고 줄기를 끝낸다
  var WAS_MAX = 3;        // 고쳐 쓴 답의 앞 글은 셋까지
  var KIND_MAX = 3;      // 같은 kind 는 한 세상에서 세 번까지
  var DONE_AT = 7;        // 물음 일곱이면 한 편이 선다
  /* art: 세상 화면에 표지 그림을 청한다(서버 그림은 아직 꺼 둔다). poke: 직접 적은 한 줄에 서버가 물음 하나를 지어 준다 */
  W.conf = W.conf || { art: false, poke: true };

  function chars(s) {
    return Array.from(String(s));
  }
  function cut(s, n) {
    var a = chars(s);
    return a.length > n ? a.slice(0, n).join('').replace(/\s+$/, '') : s;
  }

  /* 받는 답 다듬기: 앞뒤 빈칸, 끝의 마침표를 뗀다. 120자에서 자른다 */
  function tidy(s, max) {
    var v = String(s == null ? '' : s).replace(/\r\n?/g, '\n').trim();
    v = v.replace(/[.。]+$/, '').trim();
    return cut(v, max || MAX_ANSWER);
  }
  /* 한 줄: "만약에" 는 화면에 이미 있으니 앞에 적었으면 뗀다. 60자 */
  function ifLine(s) {
    var v = String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
    var prev;
    do {
      prev = v;
      v = v.replace(/^만약에\s*[,，…]*\s*/, '');
    } while (v !== prev);
    v = v.replace(/[.。]+$/, '').trim();
    return cut(v, MAX_IF);
  }

  /* ───── 세상 ───── */
  function items(world) {
    return (world && world.items) || [];
  }
  function answered(world) {
    return items(world).filter(function (it) { return !it.hole; }).length;
  }
  /* 세상 화면 아래 단추(차례대로). 답이 하나도 없는 세상에는 뽑기·물음과 답·글로 읽기를 감춘다 */
  function pageButtons(world) {
    var all = ['print', 'list', 'text', 'more', 'again', 'del'];
    return answered(world) ? all : all.slice(3);
  }
  function tiersFor(n) {
    if (n <= 1) return [1, 1, 2];
    if (n <= 4) return [1, 2, 3];
    return [2, 3, 3];
  }
  function randOf(rng, arr) {
    return arr[Math.floor(rng() * arr.length) % arr.length];
  }
  function copyCard(c) {
    var o = { id: c.id, tier: c.tier || 0, q: c.q, kind: c.kind };
    if (c.two) o.two = c.two.slice();
    if (c.poke) o.poke = true;
    if (c.ai) o.ai = true;
    return o;
  }

  /* ───── 카드 찾기 ───── */
  /* 카드를 하나씩 fn 에 준다(여느 카드와 then, after, litAfter, litCommon 과 then, 캐묻는 물음과 then, 작품 물음과 then). fn 이 true 를 돌려주면 거기서 멈춘다 */
  function eachCard(fn) {
    var i, j, k;
    /* 카드와 그 then, then 의 then … 을 끝까지 */
    var two = function (c) { return fn(c) || (c.then && two(c.then)); };
    var cs = W.cards || [];
    for (i = 0; i < cs.length; i++) if (two(cs[i])) return true;
    var one = (W.after || []).concat(W.litAfter || [], W.hooks || [], W.clash || [], W.again || []);
    if (W.guest && two(W.guest)) return true;
    var ga = W.guestAlt || [];
    for (i = 0; i < ga.length; i++) if (two(ga[i])) return true;
    var ts = W.topics || [];
    for (i = 0; i < ts.length; i++) for (j = 0; j < ts[i].cards.length; j++) if (two(ts[i].cards[j])) return true;
    for (i = 0; i < one.length; i++) if (fn(one[i])) return true;
    var lc = W.litCommon || [];
    for (i = 0; i < lc.length; i++) if (two(lc[i])) return true;
    var ps = W.pokes || [];
    for (i = 0; i < ps.length; i++) for (j = 0; j < ps[i].cards.length; j++) if (two(ps[i].cards[j])) return true;
    var ws = W.lit || [];
    for (i = 0; i < ws.length; i++) for (j = 0; j < ws[i].ifs.length; j++) for (k = 0; k < ws[i].ifs[j].cards.length; k++) if (two(ws[i].ifs[j].cards[k])) return true;
    return false;
  }
  /* id 로 카드를 찾는다. 없으면 null */
  function findCard(id) {
    var found = null;
    eachCard(function (c) {
      if (c.id === id) {
        found = c;
        return true;
      }
      return false;
    });
    return found;
  }

  /* ───── 그 세상에만 통하는 캐묻는 물음 ───── */
  /* 작품에서 시작한 세상(lit)이면 그 한 줄의 물음만 쓴다. lit id 로 찾는다 */
  function litFind(id) {
    var ws = W.lit || [];
    for (var i = 0; i < ws.length; i++) {
      for (var j = 0; j < ws[i].ifs.length; j++) {
        if (ws[i].ifs[j].id === id) return { work: ws[i].work, entry: ws[i].ifs[j] };
      }
    }
    return null;
  }
  /* 한 줄에(빈칸을 빼고 견줘) key 가 들어 있는 묶음. 없으면 null */
  function pokeGroup(world) {
    if (world && world.lit) {
      var f = litFind(world.lit);
      return { key: [], cards: f ? f.entry.cards : [] };
    }
    var s = String((world && world.if) || '').replace(/\s+/g, '');
    var gs = W.pokes || [];
    for (var i = 0; i < gs.length; i++) {
      var ks = gs[i].key || [];
      for (var j = 0; j < ks.length; j++) {
        if (s.indexOf(String(ks[j]).replace(/\s+/g, '')) >= 0) return gs[i];
      }
    }
    return null;
  }
  /* 한 줄에 key 낱말이 하나라도 들어 있는 낱말 갈래들(topics 에 적힌 차례). 작품 세상에는 없다.
     끝에 빈칸이 붙은 key 는 빈칸까지 맞춰 보고, 나머지는 빈칸을 뺀 글에서 찾는다 */
  var TOPIC_MAX = 3;   // 한 줄에서 쓰는 낱말 갈래는 셋까지
  function topicsFor(world) {
    if (!world || world.lit) return [];
    /* 말끝(…이라면, …다면)은 낱말이 아니다: '열 시간뿐이라면' 의 '라면' 이 라면(음식) 갈래에 걸리지 않게 뗀다 */
    var raw = String(world.if || '').replace(/\s+/g, ' ').replace(/(이라면|라면|다면|면)\s*$/, '');
    var s = raw.replace(/ /g, '');
    /* 우리말은 알맹이가 문장 끝에 온다: '비 오는 날 우리 집 고양이가 말을 한다면' 은 날씨가 아니라 고양이와 말의 세상이다.
       갈래마다 key 가 걸린 가장 뒤 자리를 재서, 끝에 가까운 갈래부터 셋까지만 쓴다(자리가 같으면 topics 에 적힌 차례) */
    var at = [];
    (W.topics || []).forEach(function (t, n) {
      var pos = -1;
      (t.key || []).forEach(function (k) {
        k = String(k);
        var inRaw = k !== k.trim();
        var hay = inRaw ? raw : s;
        var kk = inRaw ? k.replace(/\s+/g, ' ') : k.replace(/\s+/g, '');
        var i = kk ? hay.lastIndexOf(kk) : -1;
        if (i >= 0) pos = Math.max(pos, (i + kk.length) / Math.max(1, hay.length));
      });
      if (pos >= 0) at.push({ t: t, pos: pos, n: n });
    });
    at.sort(function (x, y) { return (y.pos - x.pos) || (x.n - y.n); });
    var hit = at.slice(0, TOPIC_MAX).map(function (x) { return x.t; });
    /* 맞는 갈래가 하나도 없고 씨앗 물음도 없는 한 줄(손에 안 잡히는 것)에는 fallback 갈래가 맞는 갈래 노릇을 한다 */
    if (!hit.length && !pokeGroup(world)) {
      hit = (W.topics || []).filter(function (t) { return t.fallback; });
    }
    return hit;
  }
  /* 갈래를 돌아가며 한 장: 첫째 갈래의 첫 장 → 둘째 갈래의 첫 장 → 첫째 갈래의 둘째 장 …
     쓴 카드, 그 물건(kind)이 이미 세 번인 카드, 지금 셋에 이미 있는 물건은 건너뛴다. notNames: 건너뛸 갈래 이름 */
  function topicCard(ts, used, counts, kinds, notNames, avoid, there) {
    var most = 0;
    var list = [];
    ts.forEach(function (t) { most = Math.max(most, t.cards.length); });
    for (var r = 0; r < most; r++) {
      for (var i = 0; i < ts.length; i++) {
        var c = ts[i].cards[r];
        if (!c || used[c.id] || kinds[c.kind] || (counts[c.kind] || 0) >= KIND_MAX) continue;
        if (notNames && notNames.indexOf(ts[i].name) >= 0) continue;
        list.push({ card: c, name: ts[i].name });
      }
    }
    if (!list.length) return null;
    if (avoid) {
      /* avoid: 바로 앞 세상들의 첫 셋에 있던 카드. 다른 것이 있는 동안은 피하고, 모자라면 이 학생의 다른 세상들에서 덜 보인 것부터 */
      var fresh = list.filter(function (x) { return !avoid[x.card.id]; });
      if (fresh.length) return fresh[0];
      var best = list[0];
      list.forEach(function (x) { if (((there || {})[x.card.id] || 0) < ((there || {})[best.card.id] || 0)) best = x; });
      return best;
    }
    return list[0];
  }
  /* 서버가 지어 준 물음의 물건: 낱말로 정한다 */
  function pokeKind(q) {
    var s = String(q || '');
    if (/누가|누구/.test(s)) return 'job';
    if (/얼마|비싸|값|돈/.test(s)) return 'price';
    if (/어디/.test(s)) return 'sign';
    if (/해도 돼|되는 거|안 돼/.test(s)) return 'law';
    if (/어떡해|어떻게 돼|되면|하면/.test(s)) return 'news';
    return 'plain';
  }

  /* ───── 줄기 ───── */
  /* 물건마다 id 가 있다. 없던 옛 세상은 읽을 때 붙인다(i1, i2 …) */
  function newId(world) {
    var max = 0;
    items(world).forEach(function (it) {
      var m = /^i(\d+)$/.exec(it.id || '');
      if (m) max = Math.max(max, +m[1]);
    });
    return 'i' + (max + 1);
  }
  function fixIds(world) {
    var its = items(world);
    its.forEach(function (it) {
      if (!it.id) it.id = newId(world);
    });
    return world;
  }
  function byId(world, id) {
    var its = items(world);
    for (var i = 0; i < its.length; i++) if (its[i].id === id) return its[i];
    return null;
  }
  /* 줄기에서 몇째인가(여는 물음 1) */
  function depthOf(world, it) {
    var d = 1;
    var seen = {};
    while (it && it.parent && !it.back && !seen[it.parent] && d < 9) {   // 다시 물기로 붙은 답(back)은 깊이를 새로 센다
      seen[it.parent] = 1;
      it = byId(world, it.parent);
      if (it) d++;
    }
    return d;
  }
  function kindCounts(world) {
    var n = {};
    items(world).forEach(function (it) {
      if (it.kind && it.kind !== 'plain') n[it.kind] = (n[it.kind] || 0) + 1;
    });
    return n;
  }

  function biteOf(c, last, from) {
    var o = copyCard(c);
    o.tier = 0;
    o.bite = true;
    o.from = from || 'after';   // then(그 카드의 물음), ai(서버가 방금 답을 물고 지은 것), hook(방금 답의 낱말을 문 것), after(어느 답에나 붙는 것)
    o.parent = last.id;
    return o;
  }
  function norm(q) {
    return String(q || '').replace(/\s+/g, '');
  }
  /* 방금 답에서 위로 거슬러 오른 줄기(방금 답이 맨 앞) */
  function chainOf(world, last) {
    var out = [];
    var seen = {};
    var it = last;
    while (it && !seen[it.id] && out.length < 9) {
      seen[it.id] = 1;
      out.push(it);
      it = it.parent && !it.back ? byId(world, it.parent) : null;   // 다시 물기로 붙은 답에서 줄기가 새로 시작한다
    }
    return out;
  }
  /* 줄기의 앞 물음과 글이 같은가 */
  function sameQ(chain, q) {
    var n = norm(q);
    return chain.some(function (it) { return norm(it.q) === n; });
  }
  /* 방금 답 뒤에 이 물음을 내도 되는가(줄기의 앞 물음과 글이 같으면 안 된다) */
  function freshQ(world, q) {
    var its = items(world);
    var last = its[its.length - 1];
    return !last || !sameQ(chainOf(world, last), q);
  }
  /* 옆 사람이 적은 물음 글이 답 칸에 그대로(또는 두 번) 들어간 것인가: 빈칸·물음표를 뺀 답이 물음 글로 시작하면 그렇다 */
  function echoesQ(q, a) {
    var f = function (s) { return String(s == null ? '' : s).replace(/[\s?？!！.。,，…]+/g, ''); };
    var nq = f(q);
    return nq.length >= 4 && f(a).indexOf(nq) === 0;
  }
  /* 답 글: 답 + 둘째 칸 + 왜냐면 */
  function textOf(it) {
    return [it.a, it.a2, it.why].filter(Boolean).join(' ');
  }
  function reOf(src) {
    try {
      return new RegExp(src);
    } catch (e) {
      return null;
    }
  }
  function startAt(world, n) {
    return n ? hash(String((world && world.id) || '')) % n : 0;
  }
  /* 되돌아보기(la-fix)가 이미 뜬 답: 원문을 찾은 답(last)의 부모가 고쳐질 답이다. world.fixAsked 에 적고, 고친 답(viaFix)도 친다 */
  function fixAsked(world, last) {
    var tid = last && last.parent;
    if (!tid) return false;
    var t = byId(world, tid);
    return !!((world.fixAsked || []).indexOf(tid) >= 0 || (t && t.viaFix));
  }
  function noteFix(world) {
    var its = items(world);
    var last = its[its.length - 1];
    if (!last || !last.parent) return;
    var fa = (world.fixAsked = Array.isArray(world.fixAsked) ? world.fixAsked : []);
    if (fa.indexOf(last.parent) < 0) fa.push(last.parent);
    if (fa.length > 40) fa.splice(0, fa.length - 40);
  }
  /* 고쳐질 답(la-fix 가 물을 답)의 지금 글. 없으면 '' */
  function fixText(world) {
    var its = items(world);
    var last = its[its.length - 1];
    var t = last && last.parent ? byId(world, last.parent) : null;
    return t && !t.hole && t.a ? String(t.a) : '';
  }
  /* 어느 답에나 붙는 물음 하나(hooks 가 하나도 안 맞을 때만). 세상 id 로 시작 자리가 정해져 늘 같은 것부터 나오지 않는다.
     한 줄기에 한 번만. 작품 세상(lit)에서는 litAfter 를 쓴다: 방금 답이 notKind 이거나 방금 물음에 notQ 가 들어 있으면 내지 않는다 */
  function afterCard(world, used, counts, chain, avoidKind) {
    var lit = !!(world && world.lit);
    var list = (lit ? W.litAfter : W.after) || [];
    var n = list.length;
    if (!n) return null;
    var last = chain[0];
    var qs = {};
    chain.forEach(function (it) {
      qs[norm(it.q)] = 1;
      if (/^af-|^la-/.test(it.card || '')) qs.__after = 1;
    });
    /* onlyKind: 방금 답이 그 물건일 때만 내는 물음(원문을 찾아 답한 뒤의 되돌아보기). 맞으면 이것이 먼저다 */
    for (var o = 0; o < list.length; o++) {
      var oc = list[o];
      if (!oc.onlyKind || used[oc.id] || qs[norm(oc.q)]) continue;
      if (oc.id === 'la-fix' && fixAsked(world, last)) continue;   // 마흔셋째: 같은 줄기에서 그 답을 두고는 한 번만(물러난 카드가 되살아나도 다시 안 뜬다)
      if (oc.onlyKind.indexOf(last.kind || 'plain') >= 0) return oc;
    }
    if (qs.__after) return null;   // 한 줄기에 하나는 한 번
    var start = startAt(world, n);
    var first = null;
    var avoided = null;
    for (var k = 0; k < n; k++) {
      var c = list[(start + k) % n];
      if (used[c.id] || qs[norm(c.q)] || c.onlyKind) continue;
      if (c.notKind && c.notKind.indexOf(last.kind || 'plain') >= 0) continue;
      if (c.notQ) {
        var rq = reOf(c.notQ);
        /* wide: 방금 물음만이 아니라 이 세상에서 이미 한 물음 어디에든 맞으면 내지 않는다 */
        if (rq && (c.wide ? items(world).some(function (it) { return rq.test(String(it.q || '')); }) : rq.test(String(last.q || '')))) continue;
      }
      if (!lit && avoidKind && c.kind === avoidKind) {   // 아직 남은 캐묻는 물음과 물건이 겹치면 그것이 밀려난다(다른 것이 없을 때만 이것을 낸다)
        if (!avoided) avoided = c;
        continue;
      }
      if (!first) first = c;
      if ((counts[c.kind] || 0) < KIND_MAX) return c;
    }
    return first || avoided;
  }
  /* 방금 답의 낱말을 무는 물음: 답 글에 re 가 맞는 첫 물음. 그 세상에서 이미 쓴 것, 줄기의 앞 물음과 글이 같은 것은 건너뛴다 */
  /* alt 가 있는 hook: 그 세상에서는 q·kind 와 alt 의 것들 가운데 하나(세상 id 와 hook id 로 정해져 늘 같다).
     이미 한 물음(줄기 앞 물음과 이 세상의 모든 물음)과 글이 같으면 다른 것을 고른다. 모두 겹치면 null */
  function hookVariant(world, c, asked) {
    var all = [{ q: c.q, kind: c.kind }].concat(c.alt || []);
    var start = all.length > 1 ? hash(String((world && world.id) || '') + ':' + c.id) % all.length : 0;
    for (var k = 0; k < all.length; k++) {
      var v = all[(start + k) % all.length];
      if (!asked[norm(v.q)]) return v;
    }
    return null;
  }
  function askedQs(world, chain) {
    var qs = {};
    items(world).forEach(function (it) { qs[norm(it.q)] = 1; });
    chain.forEach(function (it) { qs[norm(it.q)] = 1; });
    return qs;
  }
  /* it 의 글에 맞는 안 쓴 hook(변형을 고른 꼴로). 없으면 null */
  var LAUGH = /^[ㅋㅎㅠㅜ.!?~…\s]+$/;   // 웃음(과 구두점)뿐인 글
  function hookFor(world, used, asked, it, said) {
    var hs = W.hooks || [];
    var text = textOf(it);
    if (!text || LAUGH.test(text.trim())) return null;   // 웃음뿐인 답에는 물을 낱말이 없다(앞선 답에서 찾거나 줄기가 끝난다)
    for (var i = 0; i < hs.length; i++) {
      var c = hs[i];
      if (used[c.id]) continue;   // 물건(kind)이 겹쳐도 말이 이어지는 것이 먼저라 물건 세 번 제한은 걸지 않는다
      var re = reOf(c.re);
      if (!re || !re.test(text)) continue;
      if (c.not) {   // 답이 이미 그 물음의 답을 말했으면 건너뛴다(쓴 것으로 치지 않는다)
        var rn = reOf(c.not);
        if (rn && (rn.test(text) || (said && rn.test(said)))) continue;   // said: 이 줄기에서 이미 한 답들의 글
      }
      var v = hookVariant(world, c, asked);
      if (!v) continue;
      return v.q === c.q && v.kind === c.kind ? c : { id: c.id, re: c.re, q: v.q, kind: v.kind };
    }
    return null;
  }
  function saidOf(chain) {
    return chain.map(function (x) { return x && !x.hole ? textOf(x) : ''; }).join(' ');
  }
  function hookCard(world, used, counts, chain) {
    return hookFor(world, used, askedQs(world, chain), chain[0], saidOf(chain));
  }
  function isRescueItem(it) {
    var cs = (W.rescue && W.rescue.cards) || [];
    return cs.some(function (c) { return c.id === it.card; });
  }
  /* 벽에서 감출 빈 곳(물건 번호 → true): 받아 주는 물음(rescue)에 답이 붙은 빈 곳, 그리고 나머지 빈 곳 가운데 가장 새 것 하나만 빼고 모두.
     물음과 답에는 그대로 있다(저장된 것은 하나도 안 바뀐다) */
  function wallHidden(world) {
    var its = items(world);
    var hid = {};
    var open = [];
    its.forEach(function (it, i) {
      if (!it || !it.hole) return;
      var answered = !!it.id && its.some(function (x) { return x && x.parent === it.id && !x.hole && isRescueItem(x); });
      if (answered) hid[i] = true;
      else open.push(i);
    });
    open.slice(0, -1).forEach(function (i) { hid[i] = true; });
    return hid;
  }
  /* 조각(따옴표로 다시 보이는 답)으로 쓸 수 있는 답: 구멍·쪽지가 아니고, 되돌아보기(la-fix)로 고친 답과 rescue 물음의 답이 아니다 */
  /* 마흔셋째: 짜증 섞인 토막 답은 조각으로 못 쓴다: 응·아니·어·네 한 낱말로 시작해 바로 끊기는 것, 라니까·말했잖아·했잖아 가 든 것, 빈칸 빼고 여덟 자가 안 되는 것 */
  var PIECE_BAD = /^(응|아니|어|네)[\s.,!?]|라니까|말했잖아|했잖아/;
  function pieceText(it) {
    var a = String((it && it.a) == null ? '' : it.a).trim();
    return !PIECE_BAD.test(a) && chars(a).filter(function (c) { return !/\s/.test(c); }).length >= SHORT_PAIR;
  }
  function pieceOk(it) {
    return !!it && !it.hole && !!it.a && !!it.id && it.kind !== 'plain' && it.by !== 'side' && it.by !== 'teacher' && it.card !== 'la-fix' && !it.viaFix && !isRescueItem(it) && pieceText(it);
  }
  /* 한 답이 조각으로 깔린 횟수(world.pieceN)가 이만큼이면 그 세상에서는 더 안 깔린다 */
  var PIECE_MAX = 2;
  function pieceFull(world, id) {
    var pn = world && world.pieceN;
    return !!(pn && pn[id] >= PIECE_MAX);
  }
  /* 방금 답에 맞는 hook 이 없을 때: 같은 줄기의 앞선 답들(가까운 것부터. 구멍·rescue 답은 뺀다)에서 아직 안 쓴 hook 이 맞는 것.
     부딪치기 답은 그 짝의 두 답, 다시 물기 답은 그 옛 답이 앞선 답이다. 찾으면 { card, about(그 낱말이 든 옛 답) } */
  /* 끝 답이 길다(빈칸 빼고 서른 자 넘음): 길게 답한 것을 버리고 옛 답을 묻지 않는다 */
  function isLongEnd(it) {
    return chars(textOf(it)).filter(function (c) { return !/\s/.test(c); }).length > LONG_STEM_END;
  }
  function hookEarlier(world, used, chain) {
    var asked = askedQs(world, chain);
    var last = chain[0];
    if (isLongEnd(last)) return null;
    var olds = chain.slice(1, 2);   // 바로 앞 답 하나만(방금 답을 건너뛰고 앞 답을 되묻는 꼴을 막는다)
    if (last.pair && last.pair.length === 2) last.pair.forEach(function (id) { olds.push(byId(world, id)); });
    if (last.back && last.parent) olds.push(byId(world, last.parent));
    for (var i = 0; i < olds.length; i++) {
      var it = olds[i];
      if (!it || it.hole || !it.a || isRescueItem(it)) continue;
      var c = hookFor(world, used, asked, it, saidOf(chain));
      if (c) return { card: c, about: it.id };
    }
    return null;
  }
  /* 걸리는 낱말(hook)이 없을 때 한 번 더 받아 주는 물음(W.next, id nx-*). 작품 세상이 아닐 때, 공들인 답(빈칸 빼고 열두 자 이상) 뒤에.
     줄기에 nx- 답이 이미 있거나 세상에 nx- 답이 셋이면 내지 않는다. 방금 답에 re 가 맞는 것이 먼저, 없으면 re 없는 것을 세상마다 다른 차례로 */
  var NEXT_MIN = 12;
  var NEXT_MAX = 3;
  function nextCard(world, used, chain) {
    var list = W.next || [];
    var last = chain[0];
    if (!list.length || !last || last.hole || last.by === 'teacher' || last.by === 'side' || isRescueItem(last)) return null;
    var text = textOf(last);
    if (chars(text).filter(function (c) { return !/\s/.test(c); }).length < NEXT_MIN) return null;
    if (LAUGH.test(text.trim()) || rescueText(text)) return null;
    if (chain.some(function (it) { return /^nx-/.test(it.card || ''); })) return null;
    if (items(world).filter(function (it) { return /^nx-/.test(it.card || ''); }).length >= NEXT_MAX) return null;
    var asked = askedQs(world, chain);
    var plain = [];
    for (var i = 0; i < list.length; i++) {
      var c = list[i];
      if (used[c.id] || asked[norm(c.q)] || sameQ(chain, c.q)) continue;
      if (c.re) {
        var re = reOf(c.re);
        if (re && re.test(text)) return c;
      } else {
        plain.push(c);
      }
    }
    if (!plain.length) return null;
    return plain[startAt(world, plain.length)];
  }
  /* 구멍 뒤에 이어지는 rescue 물음: 구멍에 적어 둔 카드(last.rescue)를, 막혔던 물음의 물건(kind)으로, 한 칸으로 */
  function rescueBite(world, used, last) {
    var c = null;
    ((W.rescue && W.rescue.cards) || []).forEach(function (x) { if (x.id === last.rescue) c = x; });
    if (!c || used[c.id] || (c.notLit && world && world.lit) || (c.onlyLit && !(world && world.lit))) return null;
    return { id: c.id, tier: 0, q: c.q, kind: last.kind, bite: true, from: 'rescue', parent: last.id };
  }
  /* rescue 셋을 다 쓴 뒤의 `모르겠어`: 이 세상에서 가장 길게 답했던 물건의 줄기에서 이어 묻는다(그 답의 낱말 hook 이 남아 있으면 그 답의 따옴표와 함께).
     없으면 null(여느 새 묶음) */
  function holeBite(world, used, last) {
    if (!world || world.lit || last.by === 'teacher' || last.by === 'side' || isRescueItem(last)) return null;
    if (!W.rescue || !W.rescue.cards || rescueNext(world, { id: '' }) !== '') return null;   // rescue 카드가 아직 남았으면 아니다(옛 저장)
    var best = null;
    var bl = 0;
    items(world).forEach(function (it) {
      if (!it || it.hole || !it.a || !it.id || it.kind === 'plain' || it.by === 'side' || it.by === 'teacher' || isRescueItem(it)) return;
      var n = chars(String(textOf(it)).trim()).length;
      if (n >= bl) { best = it; bl = n; }   // 길이가 같으면 나중 답
    });
    if (!best) return null;
    var c = hookFor(world, used, askedQs(world, [last]), best, saidOf(chainOf(world, best)));
    if (!c) return null;
    var o = biteOf(c, last, 'hook');
    o.about = best.id;
    return o;
  }
  /* 답이 "몰라" 같은 말뿐인가(적은 글 첫 칸이 W.rescue.re 에 맞는가). 맞지 않으면 null.
     맞으면 구멍으로 남긴다: 이어서 낼 rescue 카드 id 를 돌려주고, 낼 수 없으면(이미 rescue 물음에 답한 것이거나 셋을 다 썼으면) ''.
     차례는 세상 id 로 정해지고, 한 세상에서 카드 하나는 한 번만 쓴다 */
  function rescueOf(world, card, vals) {
    var R = W.rescue;
    if (!R || !R.cards || !R.cards.length || !card) return null;
    var re = reOf(R.re);
    var raw = String((vals && vals.a) == null ? '' : vals.a).trim();
    var a = tidy(raw) || raw;   // `...` 처럼 마침표뿐인 답은 다듬으면 비지만, 말줄임이니 "몰라"와 같게 받는다
    if (!re || !a || !re.test(a)) return null;
    return rescueNext(world, card);
  }
  /* 글이 "몰라"·"그냥"·웃음·말줄임뿐인가(왜? 에 이렇게 답하면 왜냐면 없이 그 답만 남긴다) */
  function rescueText(t) {
    var re = W.rescue && reOf(W.rescue.re);
    var raw = String(t == null ? '' : t).trim();
    var a = tidy(raw) || raw;
    return !!(re && a && re.test(a));
  }
  /* `모르겠어` 단추: "몰라"라고 적은 것과 같게. 이어 낼 rescue 카드 id, 낼 수 없으면 ''. rescue 가 없는 판이면 null */
  function rescueSkip(world, card) {
    var R = W.rescue;
    if (!R || !R.cards || !R.cards.length || !card) return null;
    return rescueNext(world, card);
  }
  function rescueNext(world, card) {
    var R = W.rescue;
    var n = R.cards.length;
    if (R.cards.some(function (c) { return c.id === card.id; })) return '';
    var used = {};
    items(world).forEach(function (it) {
      used[it.card] = 1;
      if (it.rescue) used[it.rescue] = 1;
    });
    var start = startAt(world, n);
    for (var k = 0; k < n; k++) {
      var c = R.cards[(start + k) % n];
      if (c.notLit && world && world.lit) continue;   // 작품 세상에서는 쓰지 않는 물음(짝꿍)
      if (c.onlyLit && !(world && world.lit)) continue;   // 작품 세상에서만 쓰는 물음
      if (!used[c.id]) return c.id;
    }
    return '';
  }
  /* 손짓(W.moves): 줄기가 끝나 카드 셋이 깔릴 때 방금 답 아래 작게 놓는 이어 묻기 단추. 앱은 답을 읽지 않고 가리키기만 한다.
     조건(모두): 작품 세상이 아니다, 방금 물건이 구멍·받아 주는 물음의 답·선생님/옆 사람 물음의 답이 아니다, 답 글이 빈칸 빼고 여덟 자 이상,
     줄기 깊이가 STEM_MAX 미만, 이 줄기에서 손짓으로 답한 것이 둘 미만. 다섯 가운데 이 줄기에서 쓴 것은 빼고,
     세상 id 와 방금 물건 번호로 정해지는 차례로 셋(새로 고쳐도 같은 셋). 돌려주는 것은 { last, cards }(없으면 null). cards 는 biteOf 꼴(from: 'move') */
  var MOVE_MIN = 8;
  var MOVE_MAX = 2;
  var MOVE_SHOW = 3;
  function moves(world) {
    var list = W.moves || [];
    var its = items(world);
    var last = its[its.length - 1];
    if (!list.length || !world || world.lit || !last || !last.id || last.hole || !last.a) return null;
    if (last.by === 'teacher' || last.by === 'side' || isRescueItem(last)) return null;
    if (chars(textOf(last)).filter(function (c) { return !/\s/.test(c); }).length < MOVE_MIN) return null;
    if (depthOf(world, last) >= STEM_MAX) return null;
    var chain = chainOf(world, last);
    var isMove = function (it) { return /^mv-/.test(it.card || ''); };
    if (chain.filter(isMove).length >= MOVE_MAX) return null;
    var rest = list.filter(function (m) { return !chain.some(function (it) { return it.card === m.id; }); });
    if (!rest.length) return null;
    var start = hash(String(world.id || '') + ':' + (its.length - 1)) % rest.length;
    var cards = [];
    for (var k = 0; k < rest.length && cards.length < MOVE_SHOW; k++) {
      var m = rest[(start + k) % rest.length];
      var o = biteOf(m, last, 'move');
      o.label = m.label;
      cards.push(o);
    }
    return { last: last, cards: cards };
  }

  /* 방금 한 답을 물고 늘어지는 물음(없으면 null). 차례:
     1) 방금 답의 카드에 then 이 있으면 그것(셋째 걸음까지 똑같이)
     2) 서버가 그 답을 물고 지은 물음(ai, forId 가 방금 답)
     3) hooks: 답 글에 re 가 맞는 첫 물음(구멍에는 붙지 않는다)
     3.5) 낱말이 안 걸리면 next(nx-*: 방금 답이 열두 자 이상일 때 한 줄기에 한 번, 세상에 셋까지). 그것도 못 내면 앞 답의 hook(hookEarlier). 길게 답했는데 모두 못 내면 끝
     4) 하나도 안 맞으면 after(작품 세상은 litAfter. 한 줄기에 한 번만)
     손으로 쓴 것만으로는 넷까지, 서버 물음이 끼면 다섯까지. 구멍 뒤에는 이어지지 않는다. 작품 세상에서는 hooks 를 쓰지 않는다 */
  function bite(world, used, ai, counts, avoidKind) {
    var gone = {};
    ((world && world.passed) || []).forEach(function (id) { gone[id] = 1; });
    var all = used;
    used = {};
    Object.keys(all).forEach(function (k) { used[k] = 1; });
    Object.keys(gone).forEach(function (k) { used[k] = 1; });
    var its = items(world);
    var last = its[its.length - 1];
    if (!last || !last.id) return null;
    if (depthOf(world, last) >= STEM_MAX) return null;
    /* "몰라"만 적어 구멍으로 남은 자리(rescue 표시가 있는 것)에는 그 자리에서 바로 이어지는 물음 하나 */
    if (last.hole) return last.rescue ? rescueBite(world, used, last) : holeBite(world, used, last);
    var base = findCard(last.card);
    if (base && base.then && !used[base.then.id]) return biteOf(base.then, last, 'then');
    var chain = chainOf(world, last);
    if (ai && ai.forId === last.id && !used[ai.id] && !sameQ(chain, ai.q)) return biteOf(ai, last, 'ai');
    var hand = chain.filter(function (it) { return it.by !== 'ai'; }).length;
    if (hand >= STEM) return null;
    if (!(world && world.lit)) {
      var hk = hookCard(world, used, counts, chain);
      if (hk) return biteOf(hk, last, 'hook');
      /* 마흔일곱째: 손짓 단추로 바꿈. W.next 로 저절로 물음을 내던 걸음은 껐다(nextCard 와 목록은 남겨 둔다). 줄기가 끝나면 moves() 가 고른 손짓이 단추로 뜬다 */
      var he = hookEarlier(world, used, chain);
      if (he) {
        var bo = biteOf(he.card, last, 'hook');
        bo.about = he.about;
        return bo;
      }
      if (isLongEnd(last)) return null;   // 길게 답했는데 next 도 못 내고 걸리는 낱말도 없으면 줄기는 여기서 끝난다
    }
    var a = afterCard(world, used, counts, chain, avoidKind);
    return a ? biteOf(a, last, 'after') : null;
  }

  /* 서버에 물음을 청할 차례인가. 청할 때 쓸 forId 를 돌려준다(세상을 시작할 때는 '', 아니면 방금 답의 id). 안 청하면 null.
     방금 답이 구멍이거나 줄기가 끝났거나, 방금 답의 카드에 then 이 있어 그것이 먼저 나올 때는 청하지 않는다 */
  function wantsAi(world) {
    var its = items(world);
    var last = its[its.length - 1];
    if (!last) return pokeGroup(world) ? null : '';
    if (last.hole || !last.id || !last.a) return null;
    if (depthOf(world, last) >= STEM_MAX) return null;
    var base = findCard(last.card);
    return base && base.then ? null : last.id;
  }

  /* 카드 셋. opts: { rng, exclude: [방금 놓았던 카드 id], ai: 서버가 지어 준 카드(forId: 어느 답을 문 것인지, 비면 세상 시작) }
     첫 장은 방금 한 답을 물고 늘어지는 물음이다(있을 때). 그 뒤 자리는 세상에 따라 다르다.
     씨앗 세상: 둘째 장이 캐묻는 물음, 나머지는 여느 카드. 작품 세상: 그 한 줄의 물음과 litCommon 만. 직접 적은 한 줄: 여느 카드. */
  function kindsHas(out, id) {
    return out.some(function (c) { return c.id === id; });
  }
  /* 이 학생의 다른 세상들에서 카드가 깔린 횟수(안 고르고 치워진 것의 seen + 답으로 쓴 것). 저장 꼴은 읽기만 한다 */
  function laidElsewhere(world, others) {
    var n = {};
    (others || []).forEach(function (o) {
      if (!o || !world || o.id === world.id) return;
      var got = {};
      Object.keys(o.seen || {}).forEach(function (k) { n[k] = (n[k] || 0) + (o.seen[k] || 0); got[k] = 1; });
      items(o).forEach(function (it) { if (it && it.card) { n[it.card] = (n[it.card] || 0) + 1; got[it.card] = 1; } });
      /* 조각 카드(다시 물기·부딪치기·손님)는 깔렸다는 기록도 센다(안 고르고 넘겼어도 그 학생은 보았다) */
      ['againAt', 'clashAt', 'guestAt'].forEach(function (m) {
        Object.keys(o[m] || {}).forEach(function (k) { if (!got[k]) n[k] = (n[k] || 0) + 1; });
      });
    });
    return n;
  }
  /* 첫 셋에 놓였던 카드 id(기록이 없는 옛 세상은 첫 답의 카드) */
  function firstIdsOf(o) {
    var f = Array.isArray(o && o.firstIds) ? o.firstIds.slice() : [];
    var it0 = items(o)[0];
    if (it0 && it0.card && f.indexOf(it0.card) < 0) f.push(it0.card);
    return f;
  }
  /* 이 세상 바로 앞에 지은 두 세상(작품 세상 말고)의 첫 셋 카드 id 모음 */
  function recentFirsts(world, others) {
    var at = (world && world.at) || 0;
    var list = (others || []).filter(function (o) {
      return o && world && o.id !== world.id && !o.lit && items(o).length && (!at || !o.at || o.at <= at);
    }).sort(function (a, b) { return (b.at || 0) - (a.at || 0); }).slice(0, 2);
    var out = {};
    list.forEach(function (o) { firstIdsOf(o).forEach(function (id) { out[id] = 1; }); });
    return out;
  }
  /* 바로 앞에 지은 세상(가장 나중 것)의 첫 장 카드 id */
  function prevFirst(world, others) {
    var best = null;
    (others || []).forEach(function (o) {
      if (!o || !world || o.id === world.id || o.lit || !items(o).length) return;
      if (!best || (o.at || 0) > (best.at || 0)) best = o;
    });
    return best ? items(best)[0].card : '';
  }
  function dealBase(world, opts, hide) {
    opts = opts || {};
    var rng = opts.rng || Math.random;
    var used = {};
    var itemsUsed = {};
    items(world).forEach(function (it) { used[it.card] = 1; itemsUsed[it.card] = 1; });
    (opts.exclude || []).forEach(function (id) { used[id] = 1; });
    (hide || []).forEach(function (id) { used[id] = 1; });
    var counts = kindCounts(world);
    var kinds = {};
    var out = [];
    var push = function (c) {
      out.push(c);
      kinds[c.kind] = 1;
    };
    var there = laidElsewhere(world, opts.others);
    /* 새 세상의 첫 셋: 바로 앞 두 세상의 첫 셋에 있던 카드는 다른 것이 있는 동안 피한다 */
    var A = world && !world.lit && !items(world).length ? recentFirsts(world, opts.others) : null;
    var pg = world && !world.lit ? pokeGroup(world) : null;
    var nextPoke = pg ? pg.cards.filter(function (c) { return !used[c.id]; })[0] : null;
    var b = bite(world, used, opts.ai, counts, nextPoke && nextPoke.kind);
    if (b) push(b);

    if (world && world.lit) {
      /* 작품 세상: 그 한 줄의 물음(적힌 차례)과 litCommon(섞어서)이 한 묶음에 적어도 한 장씩. 남은 것이 없으면 있는 만큼만 */
      var f = litFind(world.lit);
      var own = ((f && f.entry.cards) || []).filter(function (c) { return !used[c.id]; });
      var com = (W.litCommon || []).filter(function (c) { return !used[c.id]; });
      for (var si = com.length - 1; si > 0; si--) {
        var sj = Math.floor(rng() * (si + 1));
        var tmp = com[si];
        com[si] = com[sj];
        com[sj] = tmp;
      }
      /* 덜 깔린 것부터(깔린 횟수가 같으면 적힌·섞인 차례 그대로) */
      var seenN = (world && world.seen) || {};
      var bySeen = function (list) {
        return list.map(function (c, i) { return { c: c, i: i }; }).sort(function (x, y) { return (seenN[x.c.id] || 0) - (seenN[y.c.id] || 0) || x.i - y.i; }).map(function (x) { return x.c; });
      };
      own = bySeen(own);
      com = bySeen(com);
      var take = function (list) {
        var okc = list.filter(function (c) { return !kinds[c.kind]; });
        var calm = okc.filter(function (c) { return (counts[c.kind] || 0) < KIND_MAX; });
        return (calm.length ? calm : okc)[0] || null;
      };
      for (var turn = 0; out.length < 3 && turn < 6; turn++) {
        var first = turn % 2 ? com : own;
        var second = turn % 2 ? own : com;
        var pickc = take(first) || take(second);
        if (!pickc) break;
        own = own.filter(function (c) { return c !== pickc; });
        com = com.filter(function (c) { return c !== pickc; });
        var ol = copyCard(pickc);
        ol.poke = true;
        push(ol);
      }
      return out;
    }

    var g = pokeGroup(world);
    if (g && out.length < 3) {
      var pokePut = false;
      for (var pp = 0; pp < 2 && !pokePut; pp++) {
        for (var i = 0; i < g.cards.length; i++) {
          var pc = g.cards[i];
          if (used[pc.id] || kinds[pc.kind]) continue;
          if (!pp && A && A[pc.id]) continue;
          var o2 = copyCard(pc);
          o2.poke = true;
          push(o2);
          pokePut = true;
          break;
        }
        if (!A) break;
      }
    }
    /* 직접 적은 한 줄: 세상을 시작할 때 서버가 지은 물음(방금 답이 없는 것)은 첫 셋이나 그다음 셋에 한 번 놓인다 */
    if (!g && out.length < 3 && opts.ai && !opts.ai.forId && !used[opts.ai.id] && !kinds[opts.ai.kind]) {
      var o3 = copyCard(opts.ai);
      o3.poke = true;
      push(o3);
    }
    /* 직접 적은 한 줄의 첫 셋: 어느 한 줄에나 맞는 여는 물음(first) 가운데 세상마다 하나가 첫 장(같은 세상은 늘 같은 것).
       나머지 first 카드는 그 첫 셋에는 나오지 않고, 그 뒤로는 여느 tier 1 카드처럼 나올 수 있다 */
    var firstSet = !g && !items(world).length;
    if (firstSet && !out.length) {
      var fs = (W.cards || []).filter(function (c) { return c.first; });
      /* wake(내일 아침에 눈 뜨자마자…)는 한 줄에 밤·잠·꿈·아침 이야기나, 눈에 보이는 것이 없는 말(말·낱말·마음·사라진 것)이 들어 있으면 고르지 않는다(다음 것으로) */
      var sleepy = /밤|잠|잔다|자고|꿈|아침|말이|말을|낱말|단어|마음|사라|없어진/.test(String(world.if || ''));
      var fat = fs.length ? startAt(world, fs.length) : 0;
      var fc = null;
      var pf = prevFirst(world, opts.others);   // 바로 앞에 지은 세상의 첫 장과 같은 것은 고르지 않는다(다른 것이 있을 때)
      for (var fp = 0; fp < 2 && !fc; fp++) {
        for (var fi = 0; fi < fs.length && !fc; fi++) {
          var fk = fs[(fat + fi) % fs.length];
          if (sleepy && fk.id === 'wake') continue;
          if (!fp && (fk.id === pf || (A && A[fk.id]))) continue;
          fc = fk;
        }
      }
      if (fc && !used[fc.id]) push(copyCard(fc));
    }
    /* 낱말 갈래: 씨앗 물음이 남아 있지 않을 때, 맞는 갈래의 카드가 한 장 나온다(갈래를 돌아가며).
       직접 적은 한 줄의 첫 셋은 맞는 갈래가 둘 이상이면 셋째 장도 다른 갈래의 카드 */
    var pokeLeft = pg && pg.cards.some(function (c) { return !itemsUsed[c.id]; });
    var ts = pokeLeft ? [] : topicsFor(world);
    if (ts.length && out.length < 3) {
      var tc = topicCard(ts, used, counts, kinds, null, A, there);
      if (tc) {
        var ot = copyCard(tc.card);
        ot.poke = true;
        push(ot);
        /* 직접 적은 한 줄의 첫 셋: 맞는 갈래가 하나뿐이면 둘째·셋째 장이 모두 그 갈래의 카드(서로 다른 두 장),
           둘 이상이면 셋째 장은 다른 갈래의 카드, 없으면(fallback loose) 둘째 장만 loose 이고 셋째 장은 여느 카드 */
        if (firstSet && out.length < 3 && !(ts.length === 1 && ts[0].fallback)) {
          var tc2 = topicCard(ts, used, counts, kinds, ts.length >= 2 ? [tc.name] : null, A, there);
          if (tc2) {
            var ot2 = copyCard(tc2.card);
            ot2.poke = true;
            push(ot2);
          }
        }
      }
    }
    var want = tiersFor(answered(world)).slice(out.length);
    /* 첫 셋 뒤에는, 가리킬 것이 없는 카드(그건·그거…)는 deal 이 조각을 달 수 있을 때만 끼므로(opts.anchorOk) 여기서는 빼 둔다 */
    var noAnchor = !opts.anchorOk && !(world && world.lit) && items(world).length;
    var ancs = anchorIds();
    /* 마흔셋째: first(그게 시작된 날…)·leave(그게 싫어서 떠난 사람은…)는 옛 답 조각에 얹혀 깔리면 여섯 판 모두에서 되풀이돼, 첫 묶음(답이 아직 없을 때)에서만 여느 카드로 나온다 */
    var noPiece = !!(opts.anchorOk && !(world && world.lit) && items(world).length);
    var pool = (W.cards || []).filter(function (c) { return !used[c.id] && !kindsHas(out, c.id) && !(firstSet && c.first) && !(noAnchor && ancs[c.id]) && !(noPiece && NO_PIECE[c.id]); });
    want.forEach(function (t) {
      var avail = pool.filter(function (c) { return !kinds[c.kind] && out.indexOf(c) < 0; });
      /* 이미 세 번 쓴 kind 는 뒤로 미룬다 */
      var calm2 = avail.filter(function (c) { return (counts[c.kind] || 0) < KIND_MAX; });
      if (calm2.length) avail = calm2;
      var cand = avail.filter(function (c) { return c.tier === t; });
      if (!cand.length && avail.length) {
        /* 그 단이 바닥나면 가까운 단에서 */
        var near = Math.min.apply(null, avail.map(function (c) { return Math.abs(c.tier - t); }));
        cand = avail.filter(function (c) { return Math.abs(c.tier - t) === near; });
      }
      if (!cand.length) return;
      if (A) {
        var freshC = cand.filter(function (x) { return !A[x.id]; });
        if (freshC.length) cand = freshC;
      }
      /* 이 학생의 다른 세상들에서 덜 깔렸던 카드부터(같은 값이면 무작위) */
      var least = Math.min.apply(null, cand.map(function (x) { return there[x.id] || 0; }));
      cand = cand.filter(function (x) { return (there[x.id] || 0) === least; });
      var c = randOf(rng, cand);
      pool = pool.filter(function (x) { return x !== c; });
      push(copyCard(c));
    });
    return out;
  }


  /* ───── 부딪치기와 손님 ───── */
  var FRAG_MIN = 4;            // 줄기가 끝난 자리에 조각 카드(손님·다시 물기·부딪치기)가 놓이려면 답이 이만큼은 있어야 한다
  var GUEST_AT = 4;            // 이 세상의 답이 넷 모인 뒤 손님 카드가 한 번
  function rootOf(world, it) {
    var seen = {};
    var d = 0;
    while (it && it.parent && !seen[it.parent] && d < 12) {
      seen[it.parent] = 1;
      var p = byId(world, it.parent);
      if (!p) break;
      it = p;
      d++;
    }
    return it;
  }
  function pairKey(a, b) {
    return a < b ? a + '|' + b : b + '|' + a;
  }
  /* its 가운데 아직 부딪친 적 없고 서로 다른 줄기인 둘이 하나라도 있는가 */
  function pairsOf(world, its, done) {
    for (var i = 0; i < its.length; i++) {
      for (var j = i + 1; j < its.length; j++) {
        if (!done[pairKey(its[i].id, its[j].id)] && rootOf(world, its[i]).id !== rootOf(world, its[j]).id) return true;
      }
    }
    return false;
  }
  /* 서로 다른 줄기에서 고른 답 둘. 되도록 물건 종류가 다르고 아직 부딪친 적 없는 둘. 세상 id 와 답 개수로 정해져 새로 고침해도 같다 */
  function pickPair(world, prev) {
    /* 옆 사람이 물은 것·선생님 물음의 답(plain)과 여덟 자가 안 되는 답은 짝에 넣지 않는다 */
    var its = items(world).filter(function (it) {
      return pieceOk(it) && !pieceFull(world, it.id);
    });
    var done = {};
    items(world).forEach(function (it) { if (it.pair && it.pair.length === 2) done[pairKey(it.pair[0], it.pair[1])] = 1; });
    /* 바로 앞 부딪치기 카드에 보였던 답(둘 다)은 쉬게 한다. 다른 후보가 없을 때만 다시 쓴다 */
    var rested = its.filter(function (it) { return !prev || prev.indexOf(it.id) < 0; });
    if (prev && rested.length >= 2 && pairsOf(world, rested, done)) its = rested;
    var tiers = [[], [], [], []];
    for (var i = 0; i < its.length; i++) {
      for (var j = i + 1; j < its.length; j++) {
        if (done[pairKey(its[i].id, its[j].id)]) continue;
        var diffRoot = rootOf(world, its[i]).id !== rootOf(world, its[j]).id;
        if (!diffRoot) continue;   // 한 줄기 안의 둘은 이미 이어져 있다. 줄기가 둘 넘게 생긴 뒤에만 부딪친다
        var diffKind = its[i].kind !== its[j].kind;
        tiers[(diffRoot ? 0 : 2) + (diffKind ? 0 : 1)].push([its[i].id, its[j].id]);
      }
    }
    for (var t = 0; t < tiers.length; t++) {
      if (tiers[t].length) return tiers[t][hash(String((world && world.id) || '') + ':' + its.length) % tiers[t].length];
    }
    return null;
  }
  /* 부딪칠 둘을 바꾼다: pair 의 slot(0|1) 쪽 답을 다음 후보로. 후보는 짝 규칙에 맞는 답(쪽지 아닌 것, 여덟 자 넘는 것) 가운데
     다른 쪽 답과 같은 줄기가 아닌 것을 지은 차례로 돌며, 한 바퀴 돌면 처음으로 온다. 바꿀 것이 없으면 그대로 */
  function swapPair(world, pair, slot) {
    if (!pair || pair.length !== 2 || (slot !== 0 && slot !== 1)) return pair ? pair.slice() : pair;
    var keep = pair.slice();
    var other = byId(world, pair[1 - slot]);
    if (!other) return keep;
    var oroot = rootOf(world, other).id;
    var cand = items(world).filter(function (it) {
      return pieceOk(it) && (!pieceFull(world, it.id) || it.id === pair[slot]) &&
        it.id !== other.id && rootOf(world, it).id !== oroot;
    });
    if (!cand.length) return keep;
    var at = -1;
    cand.forEach(function (it, i) { if (it.id === pair[slot]) at = i; });
    var nx = cand[(at + 1) % cand.length];
    if (nx.id === pair[slot]) return keep;
    var out = pair.slice();
    out[slot] = nx.id;
    return out;
  }
  /* 내 답을 고쳐 쓴다. vals: { a, a2?, why? }. 빈 글이면 null(저장 안 함), 같은 글이면 false(아무 일도 없음), 바뀌면 true:
     앞 글(왜냐면까지 이은 글)이 it.was 에 쌓인다(오래된 것부터, 셋까지). 왜냐면이 있던 답은 왜냐면도 비면 안 된다 */
  function rewrite(it, vals) {
    if (!it || it.hole || !vals) return null;
    var a = tidy(vals.a);
    var a2 = vals.a2 != null ? a2Of(vals.a2) : (it.a2 || '');
    var hasWhy = typeof it.why === 'string' && it.why !== '';
    var why = hasWhy ? tidy(vals.why != null ? vals.why : it.why) : it.why;
    if (!a || (hasWhy && !why)) return null;
    if (a === it.a && a2 === (it.a2 || '') && (!hasWhy || why === it.why)) return false;
    var old = bodyOf(it);
    var was = old.a2 ? old.a + ' — ' + old.a2 : old.a;
    it.was = (Array.isArray(it.was) ? it.was : []).concat(cut(String(was), 360)).slice(-WAS_MAX);
    it.a = a;
    it.a2 = a2;
    if (hasWhy) it.why = why;
    return true;
  }
  /* 목록에서 고친 답 위에 여리게 보이는 앞 글(가장 가까운 하나). 교실 방에서 온 세상은 문자열 하나 */
  function wasOf(it) {
    if (!it) return '';
    if (Array.isArray(it.was)) return it.was.length ? String(it.was[it.was.length - 1]) : '';
    return typeof it.was === 'string' ? it.was : '';
  }
  /* 손님이 올 다른 세상:답이 셋 이상인 내가 지은 세상(작품 세상이 아닌 것), 가장 최근 것부터 셋 가운데 이 세상 id 로 하나 */
  function guestWorld(world, others) {
    var cs = (others || []).filter(function (o) {
      return o && o.id !== world.id && !o.lit && answered(o) >= 3 && o.if;
    }).sort(function (a, b) { return (b.at || 0) - (a.at || 0); });
    if (!cs.length) return null;
    return cs[hash(String(world.id || '')) % Math.min(3, cs.length)];
  }
  /* 손님이 온 세상의 답 하나(구멍 아닌 것, 옆 사람이 물은 쪽지 말고). 이 세상 id 로 정해진다 */
  function guestAnswer(world, gw) {
    var its = items(gw).filter(function (it) { return !it.hole && it.a && it.kind !== 'plain' && it.by !== 'side' && it.by !== 'teacher' && it.card !== 'la-fix' && !it.viaFix && !isRescueItem(it) && pieceText(it); });
    if (!its.length) return null;
    var it = its[hash(String(world.id || '') + ':' + String(gw.id || '')) % its.length];
    return { text: cut(bodyOf(it).a, FROM_MAX), kind: it.kind };
  }
  /* 부딪치기 카드가 깔린 기록: world.clashAt[카드 id] = 그때 답의 수, world.clashPair = 가장 나중에 깔린(바꾼 것까지) 두 답.
     옛 세상은 답으로 남은 부딪치기 물건에서 읽는다 */
  function clashState(world) {
    var at = (world && world.clashAt) || {};
    var laid = {};
    var last = -1;
    Object.keys(at).forEach(function (k) {
      laid[k] = 1;
      last = Math.max(last, at[k]);
    });
    var pair = (world && world.clashPair) || null;
    var made = 0;
    items(world).forEach(function (it) {
      if (/^cl-/.test(it.card || '')) {
        laid[it.card] = 1;
        last = Math.max(last, made);
        if (!(world && world.clashPair) && it.pair && it.pair.length === 2) pair = it.pair;
      }
      if (!it.hole) made++;
    });
    return { laid: laid, last: last, pair: pair };
  }
  /* 지금 깔린 셋(shown)에 부딪치기 카드가 있으면 기록한다(몇 번을 불러도 같다). 부딪치기 카드는 한 묶음에만 깔린다 */
  function laid(world, cards) {
    if (!world) return false;
    var any = false;
    /* 첫 셋(답이 아직 없을 때 깔린 카드들)을 적어 둔다: 다음 세상의 첫 셋이 같은 카드로 시작하지 않게 */
    if (!items(world).length && !world.lit) {
      var fi = (world.firstIds = Array.isArray(world.firstIds) ? world.firstIds : []);
      (cards || []).forEach(function (c) { if (c && c.id && !c.teacher && fi.indexOf(c.id) < 0) fi.push(c.id); });
      if (fi.length > 12) fi.splice(0, fi.length - 12);
    }
    (cards || []).forEach(function (c) {
      if (c && c.guest) {
        var gu = (world.guestAt = world.guestAt || {});
        if (gu[c.id] == null) gu[c.id] = answered(world);
        world.fragAt = items(world).length;   // 조각 카드는 한 묶음에 하나, 그 묶음에만
        any = true;
        return;
      }
      if (c && c.again && anchorIds()[c.id]) {   // 가리킬 것이 없는 여느 카드가 조각을 달고 깔린 것: 다시 물기와 따로 센다
        var an = (world.anchorAt = world.anchorAt || {});
        if (an[c.id] == null) an[c.id] = answered(world);
        notePieces(world, [c.again]);
        world.fragAt = items(world).length;
        any = true;
        return;
      }
      if (c && c.again) {
        var ag = (world.againAt = world.againAt || {});
        if (ag[c.id] == null) ag[c.id] = answered(world);
        notePieces(world, [c.again]);
        world.fragAt = items(world).length;
        any = true;
        return;
      }
      if (!c || !c.clash || c.clash.length !== 2) return;
      var at = (world.clashAt = world.clashAt || {});
      if (at[c.id] == null) at[c.id] = answered(world);
      world.clashPair = c.clash.slice();
      notePieces(world, c.clash);
      world.fragAt = items(world).length;
      any = true;
    });
    return any;
  }
  /* 조각(따옴표로 보인 옛 답)이 깔린 묶음 기록: world.pieces = [{ n: 그때 물건 수, ids }] 최근 넷. 같은 묶음에서 ⇄ 로 바꾸면 그 기록을 고쳐 쓴다 */
  function notePieces(world, ids) {
    var n = items(world).length;
    var ps = (world.pieces = Array.isArray(world.pieces) ? world.pieces : []);
    var pn = (world.pieceN = world.pieceN && typeof world.pieceN === 'object' ? world.pieceN : {});   // 한 답이 조각으로 깔린 횟수(같은 묶음에서 바꾼 것은 바뀐 쪽만 센다)
    var last = ps[ps.length - 1];
    if (last && last.n === n) {
      (last.ids || []).forEach(function (id) { if (ids.indexOf(id) < 0 && pn[id] > 0) pn[id]--; });
      ids.forEach(function (id) { if ((last.ids || []).indexOf(id) < 0) pn[id] = (pn[id] || 0) + 1; });
      last.ids = ids.slice();
    } else {
      ids.forEach(function (id) { pn[id] = (pn[id] || 0) + 1; });
      ps.push({ n: n, ids: ids.slice() });
    }
    if (ps.length > 4) ps.splice(0, ps.length - 4);
  }
  /* 바로 앞 두 묶음에서 조각으로 보였던 답(id 모음). 지금 묶음의 것은 빼고 센다 */
  function recentPieces(world) {
    var n = items(world).length;
    var out = {};
    ((world && world.pieces) || []).filter(function (p) { return p && p.n < n; }).slice(-2).forEach(function (p) {
      (p.ids || []).forEach(function (id) { out[id] = 1; });
    });
    return out;
  }
  /* 맨 위 카드(then 이 아닌 것) 가운데 물음이 그건·그거·그게·그걸·그걸로 로 시작하는 여느 카드(갈래 아닌 것)의 id 모음 */
  var NO_PIECE = { first: 1, leave: 1 };
  var POINTLESS = /^그(건|거|게|걸로|걸)(?=[\s,.!?]|$)/;
  var anchorCache = null;
  function anchorIds() {
    if (anchorCache && anchorCache.n === (W.cards || []).length) return anchorCache.ids;
    var ids = {};
    (W.cards || []).forEach(function (c) { if (c && POINTLESS.test(String(c.q || ''))) ids[c.id] = 1; });
    anchorCache = { n: (W.cards || []).length, ids: ids };
    return ids;
  }
  /* 다시 물기 카드가 깔린 기록: world.againAt[카드 id] = 그때 답의 수. 답으로 남은 ag- 카드도 깔린 것으로 친다 */
  function againLaid(world) {
    var laid = {};
    Object.keys((world && world.againAt) || {}).forEach(function (k) { laid[k] = 1; });
    items(world).forEach(function (it) { if (/^ag-/.test(it.card || '')) laid[it.card] = 1; });
    return laid;
  }
  /* 다시 보일 만한 답인가: 구멍·쪽지가 아니고 여덟 자 이상 */
  function againAnswer(it) {
    return pieceOk(it);
  }
  /* 다시 보일 후보 답(id): 지금 이어 가는 줄기(맨 나중 답이 든 줄기)가 아닌 줄기마다 그 줄기의 맨 끝 답 하나,
     줄기에 마지막 답이 붙은 때가 이른(오래 손대지 않은) 줄기부터. 이미 다시 물기에 쓴 답은 뺀다 */
  function againCands(world, keep) {   // keep: 지금 보이는 조각(두 번 깔렸어도 후보에 남겨 ⇄ 의 자리를 지킨다)
    var its = items(world);
    if (!its.length) return [];
    var spent = {};
    its.forEach(function (it) { if (it.back && it.parent) spent[it.parent] = 1; });
    var gs = groups(world);
    var cur = -1;
    gs.forEach(function (g, k) { if (g.indexOf(its.length - 1) >= 0) cur = k; });
    var out = [];
    var more = [];
    var ok = function (it) { return againAnswer(it) && !spent[it.id] && (!pieceFull(world, it.id) || it.id === keep); };
    gs.forEach(function (g, k) {
      if (k === cur) return;
      if (g.some(function (i) { return its[i].back; })) return;   // 다시 물기를 한 번 받은 줄기는 또 꺼내지 않는다
      var end = null;
      g.forEach(function (i) { if (againAnswer(its[i])) end = its[i]; });
      /* 줄기의 맨 끝 답이 먼저(오래 손대지 않은 줄기부터). 끝 답이 못 쓰이면 그 줄기의 다른 답이, 그리고 끝 답이 후보인 줄기의 앞 답들이 뒤에 */
      if (end && ok(end)) out.push({ id: end.id, at: Math.max.apply(null, g) });
      g.forEach(function (i) {
        if (its[i] !== end && ok(its[i])) more.push({ id: its[i].id, at: Math.max.apply(null, g), i: i });
      });
    });
    out.sort(function (a, b) { return a.at - b.at; });
    more.sort(function (a, b) { return a.at - b.at || a.i - b.i; });
    return out.concat(more).map(function (o) { return o.id; });
  }
  /* 다시 물기 조각을 누르면 다음 후보 답으로(한 바퀴 돌면 처음). 바꿀 것이 없으면 그대로 */
  function swapAgain(world, id) {
    var cs = againCands(world, id);
    if (!cs.length) return id;
    var at = cs.indexOf(id);
    return cs[(at + 1) % cs.length];
  }
  function againOk(world, id) {
    return againAnswer(byId(world, id)) && againCands(world, id).indexOf(id) >= 0;
  }
  /* 손님은 세 가지 꼴(guest, guestAlt 둘) 가운데 세상마다 하나만 쓴다 */
  function guestForms() {
    return [W.guest].concat(W.guestAlt || []).filter(Boolean);
  }
  function guestRootOf(id) {
    var root = '';
    guestForms().forEach(function (g) {
      for (var c = g; c; c = c.then) if (c.id === id) root = g.id;
    });
    return root;
  }
  /* 이 학생의 다른 세상들에서 손님 꼴마다 몇 번 쓰였는가(세상마다 한 번으로 센다) */
  function guestTally(world, others) {
    var n = {};
    (others || []).forEach(function (o) {
      if (!o || !world || o.id === world.id) return;
      var got = {};
      Object.keys(o.guestAt || {}).forEach(function (k) { var r = guestRootOf(k); if (r) got[r] = 1; });
      items(o).forEach(function (it) { var r = it && it.card ? guestRootOf(it.card) : ''; if (r) got[r] = 1; });
      Object.keys(got).forEach(function (r) { n[r] = (n[r] || 0) + 1; });
    });
    return n;
  }
  /* 안 쓴 것부터, 같으면 세상 id 로 정한 차례 */
  function pickGuest(world, others) {
    var gl = guestForms();
    if (!gl.length) return null;
    var t = guestTally(world, others);
    var start = hash(String((world && world.id) || '')) % gl.length;
    var best = null;
    for (var k = 0; k < gl.length; k++) {
      var g = gl[(start + k) % gl.length];
      if (!best || (t[g.id] || 0) < (t[best.id] || 0)) best = g;
    }
    return best;
  }
  /* 줄기가 끝났는데 낼 조각 카드가 없을 때: 첫 장을 이 세상의 다른 줄기 답 가운데 아직 안 쓴 낱말 hook 이 걸리는 가장 긴 답에서 이어 묻는 것으로 놓는다
     (그 답을 따옴표로 보이고, 답은 그 줄기에 붙는다). 없으면 null */
  function stemEnd(world, opts, out) {
    if (!world || world.lit || !out.length || out[0].bite || opts.noFrag) return null;
    var its = items(world);
    var last = its[its.length - 1];
    if (!last || !last.id) return null;
    var used = {};
    its.forEach(function (it) { used[it.card] = 1; });
    (opts.exclude || []).concat(world.passed || []).forEach(function (id) { used[id] = 1; });
    var chain = chainOf(world, last);
    var inChain = {};
    chain.forEach(function (x) { inChain[x.id] = 1; });
    var asked = askedQs(world, chain);
    var recent = recentPieces(world);
    var found = null;
    for (var pass = 0; pass < 2 && !found; pass++) {
      var bl = -1;
      its.forEach(function (it) {
        if (!it || it.hole || !it.a || !it.id || inChain[it.id] || it.kind === 'plain' || it.by === 'side' || it.by === 'teacher' || it.card === 'la-fix' || isRescueItem(it) || !pieceText(it)) return;
        if (!pass && recent[it.id]) return;
        if (depthOf(world, it) > 4) return;
        var len = chars(String(textOf(it)).trim()).filter(function (ch) { return !/\s/.test(ch); }).length;
        if (len < bl) return;
        var hc = hookFor(world, used, asked, it, saidOf(chainOf(world, it)));
        if (!hc) return;
        found = { it: it, card: hc };
        bl = len;
      });
    }
    if (!found) return null;
    var o = biteOf(found.card, last, 'hook');
    o.parent = found.it.id;   // 답은 그 옛 답의 줄기에 붙는다
    o.about = found.it.id;
    var rest = out.filter(function (x) { return x.kind !== o.kind; });
    var tops = rest.filter(function (x) { return /^t-/.test(x.id); });
    var others = rest.filter(function (x) { return !/^t-/.test(x.id); });
    rest = tops.slice(0, 1).concat(others, tops.slice(1)).slice(0, 2);
    rest.unshift(o);
    return rest;
  }
  /* 줄기가 끝난 자리의 조각 카드: 줄기가 끝나고(바로 뜨는 물음이 없이) 새 묶음이 깔릴 때 그 묶음의 첫 장.
     손님(낼 수 있으면, 한 세상에 한 번) → 다시 물기 → 부딪치기 → 다시 물기 → 부딪치기 … 차례로 낼 수 있는 것 하나(조건이 안 되면 다음 것).
     부딪치기 세 번·다시 물기 다섯 번이 한도이고, 한 묶음에만 나오며(안 고르면 다시 안 나온다), 한 묶음에 하나뿐이다.
     물음은 이 세상에서 아직 안 쓴 것 가운데 이 학생의 다른 세상들에서 덜 쓴 것부터. 바로 앞 두 묶음에 조각으로 보인 답은 다른 답이 있는 동안 쉰다.
     맨 처음 줄기가 끝났을 때는 답이 넷이 안 되면 내지 않는다. 그 묶음의 나머지 두 장 가운데 적어도 한 장은 갈래 카드(남아 있으면).
     낼 조각 카드가 없으면 stemEnd 가 이어 묻는 물음을 첫 장으로 놓는다 */
  function special(world, opts, out) {
    if (!world || !out.length) return out;
    var bitten = !!out[0].bite;   // 바로 뜨는 물음이 있으면 줄기가 아직 이어지는 중이라 조각 카드는 기다린다
    var n = answered(world);
    if (bitten || opts.noFrag || world.fragAt === items(world).length) return out;
    var used = {};
    items(world).forEach(function (it) { used[it.card] = 1; });
    (opts.exclude || []).concat(world.passed || [], world.worn || []).forEach(function (id) { used[id] = 1; });
    var cs = clashState(world);
    Object.keys(cs.laid).forEach(function (id) { used[id] = 1; });
    Object.keys((world && world.guestAt) || {}).forEach(function (id) { used[id] = 1; });
    var there = laidElsewhere(world, opts.others);
    var recent = recentPieces(world);
    /* 조각 카드 하나를 첫 자리에 낀다. 갈래 카드와 물건이 겹치면 갈래의 다른 카드로 바꿔 갈래 카드를 지키고(바꿀 카드가 없으면 끼지 않는다),
       나머지 두 장 가운데 갈래 카드가 하나는 남게 한다 */
    var lenient = false;
    var put = function (c) {
      var base = out;
      var tx = out.filter(function (x) { return x.kind === c.kind && /^t-/.test(x.id); })[0];
      if (tx) {
        var ks = {};
        ks[c.kind] = 1;
        out.forEach(function (x) { if (x !== tx) ks[x.kind] = 1; });
        var ids = {};
        Object.keys(used).forEach(function (k) { ids[k] = 1; });
        out.forEach(function (x) { ids[x.id] = 1; });
        var alt = topicCard(topicsFor(world), ids, kindCounts(world), ks);
        if (alt) {
          var oa = copyCard(alt.card);
          oa.poke = true;
          base = out.map(function (x) { return x === tx ? oa : x; });
        } else if (!lenient) return null;   // 바꿀 갈래 카드가 없으면 다른 조각 카드를 먼저 보고, 그것도 안 되면(lenient) 조각 카드가 먼저 자리를 잡고 겹치는 카드가 물러난다
      }
      var rest = base.filter(function (x) { return x.kind !== c.kind; });
      var ti = -1;
      rest.forEach(function (x, k) { if (ti < 0 && /^t-/.test(x.id)) ti = k; });
      if (ti > 1) rest.unshift(rest.splice(ti, 1)[0]);   // 잘려 나가지 않게 갈래 카드를 앞으로
      if (ti < 0 && topicsFor(world).length) {
        var ks2 = {};
        ks2[c.kind] = 1;
        rest.slice(0, 1).forEach(function (x) { ks2[x.kind] = 1; });
        var ids2 = {};
        Object.keys(used).forEach(function (k) { ids2[k] = 1; });
        rest.forEach(function (x) { ids2[x.id] = 1; });
        var t2 = topicCard(topicsFor(world), ids2, kindCounts(world), ks2);
        if (t2) {
          var ot = copyCard(t2.card);
          ot.poke = true;
          if (rest.length >= 2) rest.splice(1, 1, ot);
          else rest.push(ot);
        }
      }
      if (rest.length > 2) rest.length = 2;
      /* 겹쳐서 물러난 자리는 조각 카드의 물건과 안 겹치게 다른 카드로 채운다 */
      if (rest.length < 2) {
        var have = {};
        have[c.kind] = 1;
        var hid = [c.id];
        rest.forEach(function (x) { have[x.kind] = 1; hid.push(x.id); });
        out.forEach(function (x) { hid.push(x.id); });
        var fill = dealBase(world, { rng: opts.rng, others: opts.others, exclude: (opts.exclude || []).concat(hid) }, world.worn || []);
        fill.forEach(function (x) {
          if (rest.length >= 2 || have[x.kind] || x.bite || x.clash || x.again || x.guest) return;
          have[x.kind] = 1;
          rest.push(x);
        });
      }
      rest.unshift(c);
      return rest;
    };
    var tryGuest = function () {
      var gl = guestForms();
      if (world.lit || !gl.length || n < GUEST_AT || gl.some(function (g) { return used[g.id]; })) return null;   // 한 세상에 손님은 한 번
      var gw = guestWorld(world, opts.others);
      if (!gw) return null;
      var pick = pickGuest(world, opts.others);
      if (!pick) return null;
      var g = copyCard(pick);
      g.guest = gw.id;
      var ga = guestAnswer(world, gw);
      if (ga) {
        g.guestA = ga.text;
        g.guestK = ga.kind;
      }
      return put(g);
    };
    /* 작품 세상에서는 cl-scene 하나만(cl-meet·cl-both 는 의견 답 둘에 안 맞는다) */
    var clashList = (W.clash || []).filter(function (c) { return !world.lit || c.id === 'cl-scene'; });
    var clashDone = Object.keys(cs.laid).length;
    var byThere = function (list) {
      return list.map(function (c, i) { return { c: c, i: i }; }).sort(function (x, y) { return (there[x.c.id] || 0) - (there[y.c.id] || 0) || x.i - y.i; }).map(function (x) { return x.c; });
    };
    var tryClash = function () {
      if (clashDone >= CLASH_MAX) return null;
      var cc = byThere(clashList.filter(function (c) { return !used[c.id]; }))[0];
      var prev = Object.keys(recent);
      (cs.pair || []).forEach(function (id) { if (prev.indexOf(id) < 0) prev.push(id); });
      var pr = cc ? pickPair(world, prev) : null;
      if (!cc || !pr) return null;
      var o = copyCard(cc);
      o.clash = pr;
      return put(o);
    };
    var againDone = Object.keys(againLaid(world)).length;
    var tryAgain = function () {
      if (world.lit || !W.again || !W.again.length || againDone >= AGAIN_MAX) return null;
      var cands = againCands(world);
      var fresh = cands.filter(function (id) { return !recent[id]; });   // 바로 앞 두 묶음에 조각으로 보인 답은 다른 답이 있는 동안 쉰다
      var old = fresh.length ? byId(world, fresh[0]) : cands.length ? byId(world, cands[0]) : null;
      if (!old) return null;
      var al = againLaid(world);
      var freeA = W.again.filter(function (c) { return !al[c.id] && !used[c.id]; });
      var at0 = freeA.length ? startAt(world, freeA.length) : 0;
      var rot = freeA.slice(at0).concat(freeA.slice(0, at0));
      /* 물건이 그 답과 다른 것, 이 학생의 다른 세상들에서 덜 깔린 것, 같으면 세상 id 로 정한 차례 */
      var order = rot.map(function (c, i) { return { c: c, i: i }; }).sort(function (x, y) {
        return (x.c.kind === old.kind ? 1 : 0) - (y.c.kind === old.kind ? 1 : 0) || (there[x.c.id] || 0) - (there[y.c.id] || 0) || x.i - y.i;
      }).map(function (x) { return x.c; });
      for (var ai = 0; ai < order.length; ai++) {
        var oa = copyCard(order[ai]);
        oa.again = old.id;
        var r3 = put(oa);
        if (r3) return r3;
      }
      return null;
    };
    var runAll = function () {
      var r0 = tryGuest();
      if (!r0) r0 = againDone <= clashDone ? tryAgain() || tryClash() : tryClash() || tryAgain();
      return r0;
    };
    var r = null;
    if (n >= FRAG_MIN) {
      r = runAll();
      if (!r) {
        lenient = true;   // 갈래 카드와 물건이 겹쳐 못 끼던 곳: 조각 카드가 먼저 자리를 잡는다
        r = runAll();
      }
    }
    return r || stemEnd(world, opts, out) || out;
  }
  /* 작품 세상의 카드들(그 한 줄의 물음·litCommon·litAfter 와 그 then 들)의 id */
  function litIds(world) {
    var ids = {};
    var add = function (c) {
      if (!c) return;
      ids[c.id] = 1;
      if (c.then) add(c.then);
    };
    var f = litFind(world.lit);
    ((f && f.entry.cards) || []).forEach(add);
    (W.litCommon || []).forEach(add);
    (W.litAfter || []).forEach(add);
    return ids;
  }
  /* 작품 세상에서 깔 카드가 하나도 없을 때: 물러났던 카드(worn)와 넘긴 카드(passed)를 모두 되살린다. 되살린 것이 있으면 true */
  function reviveLit(world) {
    var ids = litIds(world);
    var any = false;
    ['worn', 'passed'].forEach(function (k) {
      var list = world[k] || [];
      var keep = list.filter(function (id) { return !ids[id]; });
      if (keep.length !== list.length) any = true;
      world[k] = keep;
    });
    Object.keys(world.seen || {}).forEach(function (id) { if (ids[id]) delete world.seen[id]; });
    return any;
  }
  /* 이 세상에서 아직 답하지 않았고 물러나지도 넘기지도 않은 갈래 카드가 남아 있는가 */
  function pokeLeftOf(world) {
    var pg = world && !world.lit ? pokeGroup(world) : null;
    if (!pg) return false;
    var done = {};
    items(world).forEach(function (it) { done[it.card] = 1; });
    return pg.cards.some(function (c) { return !done[c.id]; });
  }
  function topicLeft(world) {
    var used = {};
    items(world).forEach(function (it) { used[it.card] = 1; });
    var gone = {};
    (world.worn || []).concat(world.passed || []).forEach(function (id) { gone[id] = 1; });
    return topicsFor(world).some(function (t) { return t.cards.some(function (c) { return !used[c.id] && !gone[c.id]; }); });
  }
  /* 갈래 카드가 하나도 안 남았으면 물러났던 갈래 카드(아직 답하지 않은 것)를 한 번 되살린다(작품 세상에서 하는 것과 같은 길). 되살렸으면 true */
  function reviveTopics(world) {
    if (!world || world.lit || world.topicRevived || pokeLeftOf(world) || topicLeft(world)) return false;
    var used = {};
    items(world).forEach(function (it) { used[it.card] = 1; });
    var ids = {};
    topicsFor(world).forEach(function (t) { t.cards.forEach(function (c) { if (!used[c.id]) ids[c.id] = 1; }); });
    var any = false;
    ['worn', 'passed'].forEach(function (k) {
      var list = world[k] || [];
      var keep = list.filter(function (id) { return !ids[id]; });
      if (keep.length !== list.length) any = true;
      world[k] = keep;
    });
    if (!any) return false;
    Object.keys(world.seen || {}).forEach(function (id) { if (ids[id]) delete world.seen[id]; });
    world.topicRevived = true;
    return true;
  }
  /* 가리킬 것이 없는 여느 카드(그건·그거·그게·그걸·그걸로 로 시작하는 물음)는 첫 셋이 지난 뒤에는 옛 답 조각을 위에 달고서만 깔린다.
     다시 물기와 같은 꼴(조각 + ⇄, 답은 그 옛 답의 줄기에 이어 붙고, 그 카드의 then 은 그대로 이어진다). 한 묶음에 조각 카드는 하나, 한 세상에 셋까지.
     조각을 달 수 없으면(옛 답이 없거나 한도를 썼거나 이미 조각 카드가 있으면) 그 카드는 다른 카드로 바뀐다 */
  function anchorFix(world, opts, out, worn) {
    if (!world || world.lit || !items(world).length) return out;
    var ids = anchorIds();
    var idx = [];
    out.forEach(function (c, i) {
      if (c && ids[c.id] && !c.bite && !c.poke && !c.clash && !c.again && !c.guest && !c.ai && !c.teacher) idx.push(i);
    });
    if (!idx.length) return out;
    var hasFrag = out.some(function (c) { return c.clash || c.again || c.guest; }) || world.fragAt === items(world).length;
    var laidN = Object.keys(world.anchorAt || {}).length;
    var recent = recentPieces(world);
    var cands = againCands(world);
    var fresh = cands.filter(function (id) { return !recent[id]; });
    var old = !hasFrag && laidN < ANCHOR_MAX ? (fresh.length ? fresh[0] : cands[0]) : null;
    if (!old || idx.length > 1) {
      /* 조각을 달 수 없으면(옛 답이 없거나 한도를 썼거나 이미 조각 카드가 있으면) 그런 카드가 없는 묶음으로 다시 깐다 */
      var o2 = { rng: opts.rng, ai: opts.ai, others: opts.others, exclude: opts.exclude, noFrag: opts.noFrag };
      return special(world, o2, dealBase(world, o2, worn));
    }
    var res = out.slice();
    var oc = copyCard(res[idx[0]]);
    oc.again = old;
    res[idx[0]] = oc;
    /* 조각 카드는 그 묶음의 첫 장(바로 뜨는 물음 다음)으로 */
    var at = res[0] && (res[0].bite || res[0].teacher) ? 1 : 0;
    if (idx[0] > at) res.splice(at, 0, res.splice(idx[0], 1)[0]);
    return res;
  }
  function deal(world, opts) {
    opts = opts || {};
    reviveTopics(world);
    var worn = (world && world.worn) || [];
    var base = dealBase(world, { rng: opts.rng, ai: opts.ai, others: opts.others, exclude: opts.exclude, noFrag: opts.noFrag, anchorOk: true }, worn);
    /* 두 번 깔리고도 안 골린 카드는 줄 맨 뒤: 다른 카드가 다 떨어져 셋이 안 찰 때만 다시 나온다 */
    if (worn.length && base.length < 3 && !(world && world.lit)) {   // 작품 세상은 다 물러나면 있는 만큼만 깐다
      dealBase(world, opts, null).forEach(function (c) {
        if (base.length < 3 && !kindsHas(base, c.id) && !base.some(function (x) { return x.kind === c.kind; })) base.push(c);
      });
    }
    /* 작품 세상에서 깔 카드가 하나도 없으면 물러났던 카드를 모두 되살려 다시 섞어 깐다(답하지 않은 카드가 정말 없을 때만 0장) */
    /* 마흔다섯째: 고를 카드(바로 뜨는 물음 말고)가 한 장뿐일 때도 되살린다. 한 장만 깔리면 고를 것이 없다 */
    var litFree = base.filter(function (c) { return !c.bite && !c.teacher; }).length;
    if (world && world.lit && litFree < 2 && reviveLit(world)) base = dealBase(world, opts, world.worn || []);
    return anchorFix(world, opts, special(world, opts, base), worn);
  }

  /* 저장해 둔 부딪치기 카드의 짝이 지금 규칙에 맞는가(두 답이 있고 구멍이 아니고 서로 다른 줄기) */
  function clashOk(world, pair) {
    if (!pair || pair.length !== 2) return false;
    var a = byId(world, pair[0]);
    var b = byId(world, pair[1]);
    if (!a || !b || a.id === b.id || a.hole || b.hole) return false;
    return rootOf(world, a).id !== rootOf(world, b).id;
  }
  /* 새로 고침으로 되살리는 카드 묶음에서 짝이 낡은 부딪치기 카드를 빼고 다른 카드로 채운다. 달라질 것이 없으면 그 묶음 그대로 */
  function fixShown(world, cards, opts) {
    opts = opts || {};
    var bad = (cards || []).filter(function (c) { return (c.clash && !clashOk(world, c.clash)) || (c.again && !againOk(world, c.again)); });
    if (!bad.length) return cards;
    var keep = cards.filter(function (c) { return bad.indexOf(c) < 0; });
    var fresh = deal(world, { rng: opts.rng, others: opts.others, exclude: cards.map(function (c) { return c.id; }) });
    fresh.forEach(function (c) {
      if (keep.length < 3 && !kindsHas(keep, c.id) && !keep.some(function (x) { return x.kind === c.kind; })) keep.push(c);
    });
    return keep;
  }

  /* 안 고른 카드 세기: 새 묶음이 깔리면서 치워지는 셋(shown)에서 고른 것(chosen)·바로 뜨는 물음(bite)·선생님 물음 말고는 한 번씩 센다.
     두 번째에 world.worn(물러난 카드 목록)에 들어간다. world.passed(다른 물음으로 넘긴 것)와는 따로다 */
  function wear(world, shown, chosen) {
    var seen = world.seen = world.seen || {};
    var worn = world.worn = world.worn || [];
    var out = [];
    (shown || []).forEach(function (c) {
      if (!c || !c.id || c.id === chosen || c.bite || c.teacher || c.ai) return;
      seen[c.id] = (seen[c.id] || 0) + 1;
      if (seen[c.id] >= (/^t-/.test(c.id) ? WEAR_TOPIC_AT : WEAR_AT) && worn.indexOf(c.id) < 0) {   // 갈래 카드는 세 번 안 골라야 물러난다
        worn.push(c.id);
        out.push(c.id);
      }
    });
    if (worn.length > 80) worn.splice(0, worn.length - 80);
    var ks = Object.keys(seen);
    if (ks.length > 200) ks.slice(0, ks.length - 200).forEach(function (k) { delete seen[k]; });
    return out;
  }

  /* 다른 물음: 방금 셋을 빼고 새로 뽑는다(셋 다 바뀐다). 뺄 수 없으면(모자라면) 있는 대로 */
  /* 마흔셋째: 직전 두 번의 묶음(방금 셋과 그 앞 셋, 답의 수가 같은 동안)에 깔렸던 카드는 아직 안 깔린 카드가 남아 있는 한 다시 깔지 않는다.
     셋을 채울 카드가 모자라면 그 앞 셋(더 오래전에 깔린 것)의 카드부터 되돌아온다. world.redealLog = [{ n: 그때 답의 수, ids }] 최근 셋 */
  function redeal(world, shown, opts) {
    opts = opts || {};
    var noFrag = (shown || []).some(function (c) { return c && c.bite; });   // 바로 뜨던 물음을 넘기는 것은 줄기가 끝난 것이 아니다
    var now = (shown || []).map(function (c) { return c.id; });
    var n = items(world).length;
    var log = world && Array.isArray(world.redealLog) ? world.redealLog.filter(function (e) { return e && e.n === n && Array.isArray(e.ids); }) : [];
    var sets = log.slice().reverse().map(function (e) { return e.ids.filter(function (id) { return now.indexOf(id) < 0; }); });   // 가까운 묶음부터
    if (world && now.length && !(log.length && log[log.length - 1].ids.join() === now.join())) {
      log.push({ n: n, ids: now.slice() });
      world.redealLog = log.slice(-6);
    }
    /* 아직 안 깔린 카드가 남아 있는 동안은 앞서 깔렸던 묶음을 모두 피하고, 모자라면 가장 오래전 묶음부터 되돌아온다(피하는 묶음을 하나씩 줄인다) */
    var cards = [];
    var avoid = [];
    for (var k = sets.length; k >= 1 && cards.length < 3; k--) {
      avoid = now.concat.apply(now.slice(), sets.slice(0, k));
      cards = deal(world, { rng: opts.rng, ai: opts.ai, others: opts.others, noFrag: noFrag, exclude: avoid });
    }
    if (cards.length < 3) {
      avoid = now.slice();
      var more = deal(world, { rng: opts.rng, ai: opts.ai, others: opts.others, noFrag: noFrag, exclude: now });
      if (!cards.length) cards = more;
      else more.forEach(function (c) {
        if (cards.length < 3 && !kindsHas(cards, c.id) && !cards.some(function (x) { return x.kind === c.kind; })) cards.push(c);
      });
    }
    if (!cards.length) cards = deal(world, { rng: opts.rng, ai: opts.ai, others: opts.others, noFrag: noFrag });
    return withTopic(world, cards, opts, avoid);
  }
  /* 새로 깔리는 셋에도, 답하지 않은 갈래 카드가 남아 있으면 적어도 한 장은 갈래 카드다(방금 셋에 있던 갈래 카드를 다시 내서라도) */
  function withTopic(world, cards, opts, avoid) {
    if (!world || world.lit || !cards.length || pokeLeftOf(world) || cards.some(function (c) { return /^t-/.test(c.id); })) return cards;
    var ts = topicsFor(world);
    if (!ts.length) return cards;
    var used = {};
    items(world).forEach(function (it) { used[it.card] = 1; });
    (world.worn || []).concat(world.passed || []).forEach(function (id) { used[id] = 1; });
    var keepAt = cards[0] && (cards[0].bite || cards[0].clash || cards[0].again || cards[0].guest) ? 1 : 0;
    var rest = cards.slice(keepAt);
    var kinds = {};
    cards.slice(0, keepAt).forEach(function (c) { kinds[c.kind] = 1; });
    var ids = {};
    Object.keys(used).forEach(function (k) { ids[k] = 1; });
    cards.forEach(function (c) { ids[c.id] = 1; });
    var ks = {};
    Object.keys(kinds).forEach(function (k) { ks[k] = 1; });
    var ids2 = {};
    Object.keys(ids).forEach(function (k) { ids2[k] = 1; });
    (avoid || []).forEach(function (id) { ids2[id] = 1; });   // 직전 두 묶음의 갈래 카드는 다른 갈래 카드가 남아 있는 동안 다시 안 낸다
    var tc = topicCard(ts, ids2, kindCounts(world), ks);
    if (!tc) {
      /* 안 깔린 갈래 카드가 없으면 가장 오래전에 깔린 것부터(world.redealLog 의 앞 쪽) */
      var lastSeen = {};
      ((world && world.redealLog) || []).forEach(function (e, k) { (e.ids || []).forEach(function (id) { lastSeen[id] = k; }); });
      var best = null;
      [ids, used].forEach(function (pool) {
        if (best) return;
        ts.forEach(function (t) {
          t.cards.forEach(function (c) {
            if (pool[c.id] || ks[c.kind]) return;
            if (!best || (lastSeen[c.id] == null ? -1 : lastSeen[c.id]) < (lastSeen[best.id] == null ? -1 : lastSeen[best.id])) best = c;
          });
        });
      });
      tc = best ? { card: best } : null;
    }
    if (!tc) return cards;
    var ot = copyCard(tc.card);
    ot.poke = true;
    rest = rest.filter(function (c) { return c.kind !== ot.kind; });
    if (rest.length >= 3 - keepAt) rest.length = 2 - keepAt;
    rest.unshift(ot);
    return cards.slice(0, keepAt).concat(rest);
  }

  /* 왜? 를 물을 차례인가: 아주 짧은 답이고, 이 세상에서 아직 두 번 안 물었을 때 */
  function whyAsked(world) {
    return items(world).filter(function (it) { return typeof it.why === 'string'; }).length;
  }
  /* 줄기(card.parent 에서 위로 거슬러 오른 답들)에서 이미 왜? 를 물었으면 다시 묻지 않는다. 새 줄기(여는 물음·부딪치기·다시 물기·손님)는 처음부터 */
  function needsWhy(world, a, a2, card) {
    var n = chars(String(a || '') + String(a2 || '')).filter(function (c) { return !/\s/.test(c); }).length;
    if (!(n > 0 && n <= SHORT)) return false;
    if (LAUGH.test(String(a || '').trim()) && (!a2 || LAUGH.test(String(a2).trim()))) return false;   // 웃음뿐인 답에 왜? 를 되묻지 않는다(닦달하는 느낌)
    if (card && card.id === 'la-fix') return false;   // 고치고 싶은 데를 적은 글에는 왜? 가 없다
    var up = card && card.parent ? byId(world, card.parent) : null;
    return !(up && chainOf(world, up).some(function (it) { return typeof it.why === 'string'; }));
  }

  /* 물건 본문: why 가 있으면 답과 왜냐면을 한 글로 이어(마침표·물음표가 없으면 사이에 '. ') 본문 자리에 넣는다 */
  function joinWhy(a, why) {
    a = String(a == null ? '' : a);
    why = String(why == null ? '' : why).trim();
    if (!why) return a;
    if (!a) return why;
    return a + (/[.!?…。]$/.test(a) ? ' ' : '. ') + why;
  }
  function bodyOf(it) {
    var why = it && it.why;
    if (!why) return { a: it.a, a2: it.a2 || '' };
    return it.a2 ? { a: it.a, a2: joinWhy(it.a2, why) } : { a: joinWhy(it.a, why), a2: '' };
  }

  /* 줄기: 물고 늘어진 답은 그 앞 물건에 달린다. 묶음 하나가 벽의 한 칸. 묶음마다 물건 자리(items 의 번호) 목록 */
  function groups(w) {
    var at = {};
    w.items.forEach(function (it, i) { if (it.id) at[it.id] = i; });
    var kids = {};
    var roots = [];
    w.items.forEach(function (it, i) {
      var pi = it.parent != null ? at[it.parent] : undefined;
      if (pi != null && pi < i) (kids[pi] = kids[pi] || []).push(i);
      else roots.push(i);
    });
    var walk = function (i, out) {
      out.push(i);
      (kids[i] || []).forEach(function (k) { walk(k, out); });
      return out;
    };
    return roots.map(function (r) { return walk(r, []); });
  }

  /* 글로 읽기: 물음을 걷어 내고 답만 줄기마다 한 문단으로 잇는다(새로 짓는 글 없음). 문단은 벽에 놓인 차례(새 묶음이 앞).
     답 끝에 마침표·물음표·느낌표·말줄임이 없으면 마침표를 붙인다. 왜냐면은 답 뒤에(bodyOf), 두 칸 답은 「말」 뜻. 구멍은 건너뛰고, 답이 하나도 안 남은 문단은 없다.
     → { title, sub, paras: [{ at: [물건 번호…], g, lead(그 줄기의 첫 물음), root(그 첫 물건 번호), text }] } (이름이 없으면 title 이 '만약에 …' 이고 sub 는 빈 글) */
  function sentence(t) {
    t = String(t == null ? '' : t).replace(/\s+/g, ' ').trim();
    if (!t) return '';
    return /[.!?…。ㅋㅎㅠㅜ~]['"”’)\]」』]*$/.test(t) ? t : t + '.';
  }
  /* 글에 넣지 않는 답: 웃음·맞장구뿐인 것(ㅋ ㅎ ㅇ ㅠ ㅜ . ! ? 빈칸만), rescue 의 re 에 맞는 것(몰라), 되돌아보기(la-fix)의 답.
     물음과 답·벽에는 그대로 있다 */
  var CHATTER = /^[ㅋㅎㅇㅠㅜ.!?\s]*$/;
  var BACKCHANNEL = /^(ㅇㅇ|ㄴㄴ|응|어|네|아니)[.!?~…\s]*$/;   // 맞장구 한 낱말
  function skipInEssay(it, a, a2) {
    if (it.card === 'la-fix') return true;
    if (CHATTER.test(a) && CHATTER.test(a2)) return true;
    if (BACKCHANNEL.test(a) && !a2) return true;
    var re = W.rescue && reOf(W.rescue.re);
    return !!(re && a && re.test(tidy(a)));
  }
  function essay(w, lead) {
    var line = (lead ? lead + ' ' : '') + w.if;
    var paras = [];
    var gs = groups(w);
    for (var k = 0; k < gs.length; k++) {   // 지은 차례대로
      var at = gs[k].slice().sort(function (x, y) { return x - y; });
      var parts = [];
      var used = [];
      var meta = [];
      at.forEach(function (i) {
        var it = w.items[i];
        if (it.hole) return;
        var bd = bodyOf(it);
        var a = String(bd.a == null ? '' : bd.a).replace(/\s+/g, ' ').trim();
        var a2 = String(bd.a2 == null ? '' : bd.a2).replace(/\s+/g, ' ').trim();
        if (skipInEssay(it, a, a2)) return;
        var t = a2 ? (a ? '「' + a + '」 ' : '') + a2 : a;
        t = sentence(t);
        if (!t) return;
        parts.push(t);
        used.push(i);
        /* 짧은 답(구두점·빈칸 빼고 여덟 자 안쪽)은 무슨 말인지 알 수 있게 그 물음을 앞에 작게 붙여 보인다 */
        var bare = function (x) { return chars(String(x).replace(/[\s.,!?…。，！？'"“”‘’「」『』()\[\]]/g, '')).length; };
        var head = t.split(/[.!?…。！？]/)[0];   // 첫 마디만 짧고 뒤에 한마디 덧붙인 답("민아. 매일 사러 와서.")도 물음이 있어야 읽힌다
        /* 다른 데서 건너온 답(다시 물기로 붙은 답, 부딪치기 답, 앞선 답을 따옴표로 보이며 물은 답)은 길이와 상관없이 그 물음을 앞에 붙인다 */
        var far = !!(it.back || (it.pair && it.pair.length) || it.about);
        /* 마흔다섯째: 첫 마디가 짧은 답("서윤이. 한 번도 안 틀려서…", "응. 밤에…")은 뒤가 길어도 물음이 있어야 읽힌다.
           받아 주는 물음(rescue)의 답은 막혔던 원래 물음을 앞에 붙인다(받아 주는 물음만으로는 무엇을 두고 한 말인지 모른다) */
        var rq = isRescueItem(it) && it.parent ? byId(w, it.parent) : null;
        var q0 = rq && rq.q ? rq.q : it.q;
        meta.push({ i: i, t: t, q: String(q0 || '').replace(/\s+/g, ' ').trim(), far: far, short: far || !!rq || bare(t) <= SHORT_ESSAY || bare(head) <= SHORT_ESSAY });
      });
      if (parts.length) paras.push({ at: used, g: gs[k], lead: String(w.items[gs[k][0]].q || '').replace(/\s+/g, ' ').trim(), root: gs[k][0], text: parts.join(' '), parts: meta });
    }
    return w.name ? { title: w.name, sub: line, paras: paras } : { title: line, sub: '', paras: paras };
  }

  /* 물건 하나. vals: { a, a2 }. 물고 늘어진 카드면 parent(줄기의 바로 앞 물건 id)가 붙는다. id 는 벽에 붙일 때 store 가 준다 */
  /* 두 칸 답의 둘째 칸이 "몰라" 같은 말뿐이면(rescue 의 re) 둘째 칸은 빈 것으로 둔다 */
  function a2Of(v) {
    var t = v ? tidy(v) : '';
    var re = W.rescue && reOf(W.rescue.re);
    return t && re && re.test(t) ? '' : t;
  }
  function make(card, vals, why, by) {
    vals = vals || {};
    var who = by === 'teacher' ? 'teacher' : by === 'side' ? 'side' : card.ai || by === 'ai' ? 'ai' : 'card';
    var it = {
      card: card.id,
      q: card.q,
      kind: who === 'side' || who === 'teacher' ? 'plain' : card.kind,
      a: tidy(vals.a),
      a2: a2Of(vals.a2),
      hole: false,
      by: who
    };
    if (typeof why === 'string') it.why = tidy(why);
    if (card.parent) it.parent = card.parent;
    if (card.again) {
      it.parent = card.again;   // 그 옛 답의 줄기 끝에 이어 붙는다
      it.back = true;
    }
    if (card.about) it.about = card.about;   // 앞선 답에서 낱말을 가져와 물은 물음이면 그 옛 답의 id
    if (card.clash) it.pair = card.clash.slice();
    if (card.guest) it.from = card.guest;
    if (card.guest && card.guestA) it.fromItem = card.guestA;
    return it;
  }
  /* 구멍. rescue: "몰라"만 적어 남은 구멍이면 이어서 낼 rescue 카드 id(적은 글은 버린다) */
  function hole(card, by, rescue) {
    var who = by === 'teacher' ? 'teacher' : by === 'side' ? 'side' : card.ai || by === 'ai' ? 'ai' : 'card';
    var it = { card: card.id, q: card.q, kind: who === 'side' || who === 'teacher' ? 'plain' : card.kind, a: '', a2: '', hole: true, by: who };
    if (rescue) it.rescue = rescue;
    if (card.parent) it.parent = card.parent;
    if (card.again) {
      it.parent = card.again;
      it.back = true;
    }
    if (card.clash) it.pair = card.clash.slice();
    if (card.guest) it.from = card.guest;
    if (card.guest && card.guestA) it.fromItem = card.guestA;
    return it;
  }

  /* 씨앗: 방금 것과 다른 것. avoid: 이미 지은 세상의 한 줄들(그 씨앗은 뒤로: 안 쓴 씨앗이 남아 있는 동안은 안 나온다) */
  function seed(prev, rng, avoid) {
    rng = rng || Math.random;
    var all = W.seeds || [];
    var rest = all.filter(function (s) { return s !== prev; });
    var made = {};
    (avoid || []).forEach(function (l) { made[String(l).replace(/\s+/g, '')] = 1; });
    var fresh = rest.filter(function (s) { return !made[String(s).replace(/\s+/g, '')]; });
    if (fresh.length) rest = fresh;
    return rest.length ? randOf(rng, rest) : all[0] || '';
  }

  /* ───── 벽 ───── */
  function hash(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }
  /* 기울기(±1.5도 안쪽)와 크기, 내려앉은 정도. 세상 id 와 자리로 정해져 늘 같다 */
  function jitter(worldId, i) {
    var h = hash(String(worldId) + ':' + i);
    return {
      rot: ((h % 31) - 15) / 10,
      sc: 0.97 + ((h >>> 5) % 7) / 100,
      dy: (h >>> 9) % 7
    };
  }
  /* 식단표: 쉼표·가운뎃점·줄바꿈으로 나눈다 */
  function menuRows(a) {
    var rows = String(a).split(/[,，、·\/\n]+/).map(function (x) { return x.trim(); }).filter(Boolean);
    return rows.length ? rows : [String(a)];
  }
  /* 이름표: 답 앞쪽 열네 자 안에 문장이 끊기는 데(. , ! ? 줄바꿈)가 있으면 그 앞이 이름, 나머지가 그 아래 작은 글. 아니면 null(벽에서만 쓴다. 저장된 답은 그대로) */
  /* 답에 날짜가 있나(12월 5일, 3일, 토요일, 2026년, 12/5). 일기장의 `월 일 요일` 빈칸 딱지는 날짜가 있을 때만 그린다 */
  function hasDate(a) {
    return /\d\s*[월일]|[월화수목금토일]요일|\d{4}\s*년|\d{1,2}\s*[\/.]\s*\d{1,2}/.test(String(a == null ? '' : a));
  }
  var HESITATE = /^(음+|어+|아+|그+|저+|뭐+|글쎄)$/;
  function nameSplit(a) {
    var cs = chars(String(a == null ? '' : a));
    var lim = Math.min(cs.length, 14);
    for (var i = 0; i < lim; i++) {
      var c = cs[i];
      var dash = c === '-' && cs[i - 1] === ' ' && cs[i + 1] === ' ';   // ' - ' 만 끊는 표(낱말 사이의 붙임표는 아니다)
      if (c === '.' && (cs[i - 1] === '.' || cs[i + 1] === '.' || cs[i - 1] === '…' || cs[i + 1] === '…')) continue;   // 말줄임(..·...)은 끊는 자리가 아니다
      if (dash || /[.,:!?\n。，：！？]/.test(c)) {
        var name = cs.slice(0, i).join('').trim();
        var rest = cs.slice(i + 1).join('').replace(/^[\s.,:!?\-。，：！？]+/, '').trim();
        if (chars(name.replace(/\s/g, '')).length < 2 || name.split(/\s+/).every(function (t) { return HESITATE.test(t); })) return null;   // 머뭇거림 뒤에서 쪼개지 않는다
        return name && rest ? { name: name, rest: rest } : null;
      }
    }
    return null;
  }
  /* 족자: 글자 수에 따라 글자 크기와 높이(가로로 넓어져 칸을 넘지 않게) */
  function scrollFit(n) {
    var fs = n <= 10 ? 22 : n <= 24 ? 18 : n <= 48 ? 14 : 12;
    var maxCols = Math.max(1, Math.floor(104 / (fs * 1.45)));
    var per = Math.max(6, Math.ceil(n / maxCols));
    return { fs: fs, h: Math.max(150, Math.round(per * fs * 1.08)) };
  }

  /* 사진 한 장(scene)의 빛깔: 답의 글로 정해진다(같은 답이면 늘 같다). 색상 셋과 지평선 자리 */
  function tint(a) {
    var h = hash(String(a == null ? '' : a));
    var h1 = h % 360;
    return {
      h1: h1,
      h2: (h1 + 24 + ((h >>> 9) % 40)) % 360,
      h3: (h1 + 180 + ((h >>> 15) % 60)) % 360,
      y: 54 + ((h >>> 21) % 14)
    };
  }

  /* 벽의 물건이 머리말(딱지)을 따로 보이는 물건에서, 답 첫머리가 그 머리말과 겹치면(`제1조` 물건에 `제1조 …`) 겹친 머리말을 뗀다.
     머리말 바로 뒤가 빈칸·구두점·끝일 때만 뗀다(`경고합니다` 는 그대로). 뗄 것이 없거나 떼면 남는 글이 없으면 그대로 */
  function stripLabel(kind, a) {
    var lb = ((W.kinds || {})[kind] || {}).label;
    var t = String(a == null ? '' : a);
    if (!lb) return t;
    var esc = lb.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    var m = new RegExp('^\\s*[\\[\\(「『<]?' + esc + '[\\]\\)」』>]?(?=$|[\\s:.,·\\-—~!?])[\\s:.,·\\-—~]*').exec(t);
    if (!m) return t;
    var rest = t.slice(m[0].length);
    return rest.trim() ? rest : t;
  }

  /* `제1조` 물건에 답이 `제2조 …` 로 시작하면 그 조 번호가 머리말이 된다(`제1조 제2조 …` 로 겹치지 않게). 아니면 null */
  function lawHead(a) {
    var m = /^\s*[\[\(]?(제\s*\d+\s*조)[\]\)]?(?=$|[\s:.,·\-—~!?])[\s:.,·\-—~]*/.exec(String(a == null ? '' : a));
    if (!m) return null;
    var rest = String(a).slice(m[0].length);
    return rest.trim() ? { head: m[1].replace(/\s+/g, ''), rest: rest } : null;
  }

  /* 작품 세상의 la-fix(원문을 다시 보니, 아까 답에서 고치고 싶은 데가 있어?)에 답했을 때: 그 앞 답(원문을 찾기 전의 답, 곧 방금 답의 부모)을 고쳐 쓴다.
     옛 글은 was 에 쌓인다. 빈 답·아니·없어·몰라 같은 말이면 아무것도 안 바꾼다. 고쳐졌으면 { it, i }, 아니면 null */
  var NOFIX = /^(아니|아니야|아니요|아냐|없어|없어요|없음|없다|없는데)[.!?~…\s]*$/;
  function applyFix(world, vals) {
    var its = items(world);
    var last = its[its.length - 1];
    var tgt = last && last.parent ? byId(world, last.parent) : null;
    var a = tidy(vals && vals.a);
    if (!tgt || tgt.hole || !a || NOFIX.test(a)) return null;
    var re = W.rescue && reOf(W.rescue.re);
    if (re && re.test(a)) return null;
    if (rewrite(tgt, { a: a }) !== true) return null;
    tgt.viaFix = true;   // 되돌아보기로 고친 답은 다른 카드의 조각(따옴표로 다시 보이는 답)으로 쓰지 않는다
    return { it: tgt, i: its.indexOf(tgt) };
  }

  /* 짧아야 하는 물건(이름표·가격표·사전·차림표·광고·안내판·달력·족자)에 긴 답(문장 둘이 넘거나 공백 빼고 마흔 자가 넘는 답)이 들어오면
     그릴 때만 쪽지(plain)로 그린다. 저장된 kind 는 그대로 둔다. 사전은 낱말 칸(a)만 본다 */
  var SHORT_KINDS = { nametag: 1, price: 1, dict: 1, menu: 1, ad: 1, sign: 1, calendar: 1, proverb: 1, job: 1 };
  /* 마흔다섯째: 사람 구함(뜯는 쪽지)은 사람 이름처럼 아주 짧은 답일 때만(열두 자, 한 문장). "누구야?"에 문장으로 답하면 쪽지로 */
  var KIND_CHARS = { job: 12 };
  var KIND_SENTENCES = { job: 1 };
  var DRAW_CHARS = 40;
  var DRAW_SENTENCES = 2;
  function drawKind(it) {
    var k = (it && it.kind) || 'plain';
    if (!it || it.hole || !SHORT_KINDS[k]) return k;
    var bd = bodyOf(it);
    var t = k === 'dict' ? String(bd.a || '') : [bd.a, bd.a2].filter(Boolean).join(' ');
    var n = chars(t).filter(function (c) { return !/\s/.test(c); }).length;
    var sent = t.split(/[.!?…。！？]+(?:\s+|$)/).filter(function (x) { return x.replace(/\s/g, ''); }).length;
    return n > (KIND_CHARS[k] || DRAW_CHARS) || sent > (KIND_SENTENCES[k] || DRAW_SENTENCES) ? 'plain' : k;
  }

  W.engine = {
    drawKind: drawKind,
    SHORT_KINDS: SHORT_KINDS,
    DRAW_CHARS: DRAW_CHARS,
    DRAW_SENTENCES: DRAW_SENTENCES,
    stripLabel: stripLabel,
    lawHead: lawHead,
    applyFix: applyFix,
    noteFix: noteFix,
    fixText: fixText,
    reviveLit: reviveLit,
    MAX_ANSWER: MAX_ANSWER,
    STEM_MAX: STEM_MAX,
    cut: cut,
    hash: hash,
    tint: tint,
    eachCard: eachCard,
    MAX_IF: MAX_IF,
    DONE_AT: DONE_AT,
    STEM: STEM,
    KIND_MAX: KIND_MAX,
    tidy: tidy,
    ifLine: ifLine,
    answered: answered,
    tiersFor: tiersFor,
    deal: deal,
    moves: moves,
    MOVE_MIN: MOVE_MIN,
    MOVE_MAX: MOVE_MAX,
    pickPair: pickPair,
    pieceOk: pieceOk,
    laid: laid,
    clashState: clashState,
    FRAG_MIN: FRAG_MIN,
    swapPair: swapPair,
    rewrite: rewrite,
    wasOf: wasOf,
    wear: wear,
    pageButtons: pageButtons,
    clashOk: clashOk,
    fixShown: fixShown,
    wallHidden: wallHidden,
    rescueOf: rescueOf,
    rescueText: rescueText,
    rescueSkip: rescueSkip,
    WEAR_AT: WEAR_AT,
    WAS_MAX: WAS_MAX,
    topicsFor: topicsFor,
    guestAnswer: guestAnswer,
    guestWorld: guestWorld,
    againCands: againCands,
    swapAgain: swapAgain,
    againOk: againOk,
    againLaid: againLaid,
    GUEST_AT: GUEST_AT,
    redeal: redeal,
    anchorIds: anchorIds,
    recentPieces: recentPieces,
    reviveTopics: reviveTopics,
    LONG_STEM_END: LONG_STEM_END,
    findCard: findCard,
    biteOf: biteOf,
    wantsAi: wantsAi,
    chainOf: chainOf,
    freshQ: freshQ,
    textOf: textOf,
    echoesQ: echoesQ,
    bodyOf: bodyOf,
    groups: groups,
    essay: essay,
    pokeGroup: pokeGroup,
    litFind: litFind,
    pokeKind: pokeKind,
    newId: newId,
    fixIds: fixIds,
    byId: byId,
    depthOf: depthOf,
    kindCounts: kindCounts,
    needsWhy: needsWhy,
    whyAsked: whyAsked,
    make: make,
    hole: hole,
    seed: seed,
    jitter: jitter,
    menuRows: menuRows,
    nameSplit: nameSplit,
    hasDate: hasDate,
    scrollFit: scrollFit
  };
})(typeof window !== 'undefined' ? window : globalThis);
