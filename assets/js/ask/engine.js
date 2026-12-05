/* 국어하니 · 앉혀 놓고 묻는 엔진. 브라우저와 node 양쪽에서 돈다.
   App.ask.find(seatId, question, ctx) → Promise<{ hits:[{id, paraIdx:[n]}], blank:{id, near}|null }>
   ctx = { shown:[이미 나온 대목 id], anchor:{passageId}|null }
   엔진은 작품의 말을 짓지 않는다. 물음과 원문(works.js)을 견줘서 어느 대목인지만 고른다. */
(function (root) {
  var App = (root.App = root.App || {});
  var A = (App.ask = App.ask || {});

  /* 서버 검색(임베딩)은 remote.js 가 App.ask.remote 를 채운다. 없으면(null) 낱말 찾기만 한다. */
  if (!A.remote) A.remote = null;

  /* 문턱과 가중치: tools/ask-test.mjs 로 잡았다. 값은 여기에만 모아 둔다 */
  var CFG = {
    minS: 0.45,       // 서버 순위 1위의 s 가 이만큼 못 되면 못 찾은 것(임시 값. 실제 벡터로 다시 정한다)
    DISTINCT: 1.6,    // 걸린 서로 다른 낱말이 하나 늘 때마다 더하는 점수
    MID: 0.5,         // 어절 가운데에서 걸린 낱말(3글자 이상)의 곱
    LONG_WORD: 8,     // 어절이 이보다 길면 띄어쓰기 안 한 물음으로 보고 위치를 따지지 않는다
    RRF_K: 60,
    RRF_SCALE: 100,   // 순위 융합 값을 낱말 점수와 비슷한 크기로 키우는 곱
    THRESHOLD: 2.6,   // 맨 위 대목이 이만큼 못 되면 못 찾았다고 한다
    GRAM_ONLY: 3.1,   // 걸린 낱말(tags) 없이 글자 겹침만으로 찾았을 때의 문턱
    SECOND: 0.7,      // 둘째 대목은 맨 위의 이 비율 이상일 때만
    TAG: 1.0,         // 낱말 한 개 기본 무게
    IN_TEXT: 1.4,     // 그 낱말이 대목 원문에도 있을 때 곱
    GRAM: 0.55,       // 글자 겹침 무게
    ANCHOR: 1.2,      // 붙든 말이 있는 대목
    ANCHOR_NEAR: 0.5, // 그 앞뒤 대목
    TERM: 2.8,        // 문제집 말(주제·태도·수미상관 …) 하나가 걸린 대목의 최소 점수
    WEAK: 0.3,        // 흔한 낱말 하나만 걸렸을 때 그 낱말 점수에 곱
    SHOWN: 1.6,       // 이미 나온 대목에서 깎는 점수
    BLANK_OVER: 4.5,  // 빈자리 낱말이 걸려도 맨 위 대목이 문턱의 이 배수를 넘으면 빈자리를 내지 않는다
    SAME_Q: 0.6,      // 앞서 한 물음과 글자 조각이 이만큼 겹치면 같은 물음으로 본다
    VAGUE_MAX: 2      // 묻는 말·지시어를 빼고 남은 글자가 이만큼 이하면 '짧은 물음'
  };
  A.conf = CFG;

  /* 묻는 말 조각: 글자 겹침에서 뺀다 */
  var ASK_WORDS = [
    '어떻게', '어떤', '무엇', '뭐라고', '뭐예요', '뭐에요', '뭔가요', '뭐야', '뭐였', '뭐가', '뭘', '뭐',
    '있었어요', '있었나요', '있었어', '있어요', '있나요', '있었', '했어요', '했나요', '했어', '했을', '하셨',
    '인가요', '이에요', '예요', '였어요', '였나요', '됐어요', '됐나요', '어땠어요', '어땠나요', '어땠', '어때요',
    '어때', '이었어요', '이었나요', '이야', '입니까', '습니까', '나요', '어요', '아요', '지요', '는지', '은지',
    '인지', '왜', '그럼', '그러면', '그니까', '근데', '혹시', '진짜', '정말', '그냥', '좀', '음', '아니'
  ];
  ASK_WORDS.sort(function (a, b) { return b.length - a.length; });

  /* 어미·조사 때문에 생기는 글자 조각: 내용이 없으니 겹침에서 뺀다 */
  var GRAM_STOP = {};
  ('않았 않아 않은 않나 지도 는데 했는 하는 았어 었어 였어 는지 은지 가요 던가 에서 에게 한테 으로 이랑 에는 에도 이나 까지 부터 보다 처럼 만큼 라고 이라 라는 이란 했던 였던 았던 었던 했을 였을 아서 어서 니까 으니 면서 는데 은데 인데 하고 하게 하지 해서 해요 이에 이가 에요 네요 군요 거든 잖아 같아 같은 그런 이런 저런 그게 이게 때는 때에 한다 했다 된다 됐다')
    .split(' ')
    .forEach(function (g) { GRAM_STOP[g] = 1; });

  function norm(s) {
    return String(s || '')
      .replace(/[\s ]+/g, '')
      .replace(/[.,!?~…·'"“”‘’「」『』()\[\]<>《》:;\-—–_\/\\ㅋㅎㅠㅜ]/g, '');
  }
  /* 띄어쓰기를 살려 낱말이 어절 첫머리에서 시작하는지 알아본다 */
  function eojeols(text) {
    var starts = [];
    var elen = [];
    var nq = '';
    String(text || '').split(/[\s ]+/).forEach(function (w) {
      var t = norm(w);
      for (var i = 0; i < t.length; i++) {
        starts.push(i === 0);
        elen.push(t.length);
      }
      nq += t;
    });
    return { nq: nq, starts: starts, elen: elen };
  }
  function stripAsk(s) {
    var t = s;
    for (var i = 0; i < ASK_WORDS.length; i++) t = t.split(ASK_WORDS[i]).join('|');
    return t;
  }
  function grams(s) {
    var out = {};
    stripAsk(s).split('|').forEach(function (seg) {
      for (var i = 0; i + 2 <= seg.length; i++) if (!GRAM_STOP[seg.substr(i, 2)]) out[seg.substr(i, 2)] = 1;
    });
    return out;
  }
  function gramsPlain(s) {
    var out = {};
    for (var i = 0; i + 2 <= s.length; i++) out[s.substr(i, 2)] = 1;
    return out;
  }

  /* 낱말 앞에 '사람:' 을 붙이면 그 자리에 앉힌 사람에게만 걸린다('jom:어머니'), '!사람:' 은 그 사람만 빼고 */
  function bare(t) {
    return String(t).replace(/^!?[A-Za-z0-9_-]+:/, '');
  }
  /* 시험 말: 인물 자리에서는 이 말로 대목을 찾지 않는다(해설지 자리가 받는다) */
  var EXAM = ['주제', '교훈', '의도', '말하고자', '시사', '의의', '갈래', '시점', '성격은', '성격이', '특징', '평가'];
  var EXAM_TAG = ['주제', '교훈', '의도', '말하고자', '시사', '의의', '갈래', '시점', '성격', '특징', '평가'];
  function examTag(t) {
    return EXAM_TAG.some(function (w) { return t.indexOf(w) >= 0; });
  }
  function tagsFor(p, seat) {
    return (p.tags || []).filter(function (t) {
      if (seat && !seat.notes && examTag(bare(t))) return false;
      var m = /^(!?)([A-Za-z0-9_-]+):/.exec(t);
      if (!m) return true;
      var is = seat && seat.who === m[2];
      return m[1] ? !is : is;
    }).map(bare);
  }

  /* 작품별 색인: 대목의 정규화한 원문, 글자 조각, 낱말이 몇 대목에 있는지 */
  var cache = {};
  function indexOf(work) {
    if (cache[work.id]) return cache[work.id];
    var idx = { N: work.passages.length, df: {}, gdf: {}, text: {}, grams: {}, paraText: {}, order: {} };
    work.passages.forEach(function (p, i) {
      idx.order[p.id] = i;
      idx.paraText[p.id] = p.paras.map(norm);
      var t = idx.paraText[p.id].join('');
      idx.text[p.id] = t;
      var g = gramsPlain(t);
      idx.grams[p.id] = g;
      Object.keys(g).forEach(function (k) { idx.gdf[k] = (idx.gdf[k] || 0) + 1; });
      (p.tags || []).forEach(function (tg) { tg = bare(tg); idx.df[tg] = (idx.df[tg] || 0) + 1; });
    });
    cache[work.id] = idx;
    return idx;
  }

  function findSeat(seatId) {
    var ws = A.works || [];
    for (var i = 0; i < ws.length; i++) {
      for (var j = 0; j < ws[i].seats.length; j++) if (ws[i].seats[j].id === seatId) return { work: ws[i], seat: ws[i].seats[j] };
    }
    return null;
  }
  A.seatInfo = findSeat;

  var blankLen = 0;
  function blankFor(work, seat, nq) {
    blankLen = 0;
    var bs = work.blanks || [];
    for (var i = 0; i < bs.length; i++) {
      var b = bs[i];
      if (b.only && b.only.length && b.only.indexOf(seat.id) < 0) continue; // 이 자리에서는 정말 비어 있는 것이 아니다
      var hitTag = '';
      (b.tags || []).forEach(function (t) { if (nq.indexOf(t) >= 0 && t.length > hitTag.length) hitTag = t; });
      if (!hitTag) continue;
      var blocked = (b.unless || []).some(function (u) { return nq.indexOf(u) >= 0; });
      if (!blocked) { blankLen = hitTag.length; return b; }
    }
    return null;
  }

  /* 낱말이 물음에서 걸린 자리의 값: 어절 첫머리 1, 가운데 MID, 2글자 낱말이 가운데에서만 걸리면 0 */
  /* 낱말과 앞머리가 같지만 다른 낱말인 것(아이 ≠ 아이돌) */
  var FALSE_PREFIX = ['아이돌', '아이템', '아이디', '아이스', '아이큐', '아이고'];
  function falsePrefix(t, nq, at) {
    return FALSE_PREFIX.some(function (w) { return w.length > t.length && w.indexOf(t) === 0 && nq.substr(at, w.length) === w; });
  }
  function posFactor(t, nq, pos) {
    var at = nq.indexOf(t);
    if (at < 0) return 0;
    if (!pos) return 1;
    var best = 0;
    while (at >= 0) {
      var f;
      if (falsePrefix(t, nq, at)) {
        at = nq.indexOf(t, at + 1);
        continue;
      }
      if (pos.starts[at] || pos.elen[at] > CFG.LONG_WORD) f = 1;
      else f = t.length >= 3 ? CFG.MID : 0;
      if (f > best) best = f;
      at = nq.indexOf(t, at + 1);
    }
    return best;
  }
  /* 이름이나 아주 흔한 낱말 하나만 걸린 대목은 믿지 않는다 */
  /* 문제집에서 쓰는 말: 대목이 이 낱말을 달고 있으면 그것만으로도 문턱을 넘는다 */
  var TERM = {};
  '주제 태도 어조 정서 시상전개 시상의전개 수미상관 반어 운율 율격 시점 서술자 배경 갈등 인물됨 성격 표현상특징 상징 분위기 심상 구성 화자의태도 화자의정서 인물의성격 주제의식 기승전결 역순행 발단 절정 결말 위기 해학 복선 공간적배경 시간적배경 내적갈등 시간의흐름 전개방식 시간이 시제'.split(' ').forEach(function (w) { TERM[w] = 1; });
  var WEAK = {};
  '오늘 날씨 집 돈 사람 말 이름 우리 일 때 하루 시간 아침 저녁 낮 밤 먹고싶'.split(' ').forEach(function (w) { WEAK[w] = 1; });
  function tagScore(p, nq, idx, pos, seat) {
    var fac = {};
    var matched = tagsFor(p, seat).filter(function (t) {
      if (t.length < 2) return false;
      fac[t] = posFactor(t, nq, pos);
      return fac[t] > 0;
    });
    /* 다른 걸린 낱말 안에 든 낱말은 한 번만 센다 */
    matched = matched.filter(function (t) {
      return !matched.some(function (o) { return o !== t && o.length > t.length && o.indexOf(t) >= 0; });
    });
    var s = 0;
    matched.forEach(function (t) {
      var df = idx.df[t] || 1;
      var w = CFG.TAG * (0.5 + 0.25 * t.length) * (1 + Math.log(idx.N / df));
      if (idx.text[p.id].indexOf(t) >= 0) w *= CFG.IN_TEXT; // 원문에도 있는 낱말이 더 믿을 만하다
      if (TERM[t] && w < CFG.TERM) w = CFG.TERM;
      if (ASK_WORDS.indexOf(t) >= 0) w *= 0.3; // 묻는 말만으로 된 낱말은 가볍게
      s += w * fac[t];
    });
    /* 서로 다른 낱말이 여럿 걸린 대목이 하나만 걸린 대목보다 앞선다 */
    var real = matched.filter(function (t) { return ASK_WORDS.indexOf(t) < 0; });
    if (real.length > 1) s += CFG.DISTINCT * (real.length - 1);
    var weakOnly = real.length === 1 && !!WEAK[real[0]];
    if (weakOnly) s *= CFG.WEAK;
    return { score: s, matched: matched, weakOnly: weakOnly };
  }
  /* 그 자리에서 찾을 수 있는 대목들(cand) 안에서 조각이 얼마나 흔한지 센다 */
  function gramScore(qg, pid, idx, gdf, n) {
    var s = 0;
    var pg = idx.grams[pid];
    Object.keys(qg).forEach(function (k) {
      if (!pg[k]) return;
      var df = gdf[k] || 1;
      if (df > n * 0.3) return; // 흔한 조각은 센 것으로 치지 않는다
      s += CFG.GRAM * Math.log(1 + n / df);
    });
    return s;
  }
  /* 물음과 가장 맞닿은 문단. 근거(낱말·글자 겹침)가 하나도 없으면 -1: 화면은 접지 않고 다 편다 */
  function bestPara(p, matched, qg, idx) {
    var best = -1;
    var bs = 0;
    idx.paraText[p.id].forEach(function (pt, i) {
      var s = 0;
      matched.forEach(function (t) { if (pt.indexOf(t) >= 0) s += 2; });
      Object.keys(qg).forEach(function (k) { if (pt.indexOf(k) >= 0) s += 1; });
      if (s > bs) { bs = s; best = i; }
    });
    return best;
  }

  /* 같은 물음을 앞서 던졌으면 그때 나온 대목은 빼고 다음으로 맞는 것을 낸다 */
  function repeatIds(ctx) {
    var out = {};
    var asked = (ctx && ctx.asked) || [];
    if (!asked.length || !ctx.q) return out;
    var mine = gramsPlain(norm(ctx.q));
    var mk = Object.keys(mine);
    asked.forEach(function (t) {
      var g = gramsPlain(norm(t.q));
      var gk = Object.keys(g);
      var n = Math.min(mk.length, gk.length);
      if (!n) return;
      var same = 0;
      mk.forEach(function (k) { if (g[k]) same++; });
      if (same / n >= CFG.SAME_Q) (t.hits || []).forEach(function (id) { out[id] = 1; });
    });
    return out;
  }

  function score(work, seat, q, ctx) {
    var full = q;
    /* 해설지 문장을 붙들었으면 그 문장의 낱말도 함께 견준다(passageId 가 없는 붙든 말) */
    if (ctx && ctx.anchor && !ctx.anchor.passageId && ctx.anchor.text) full = q + ' ' + ctx.anchor.text;
    var pos = eojeols(full);
    var nq = pos.nq;
    var idx = indexOf(work);
    var qg = grams(nq);
    var shown = (ctx && ctx.shown) || [];
    var rep = repeatIds(ctx);
    var anchor = ctx && ctx.anchor && ctx.anchor.passageId;
    var out = [];
    var gdf = {};
    var n = 0;
    work.passages.forEach(function (p) {
      if (seat.who && (p.who || []).indexOf(seat.who) < 0) return;
      n++;
      Object.keys(idx.grams[p.id]).forEach(function (k) { gdf[k] = (gdf[k] || 0) + 1; });
    });
    work.passages.forEach(function (p, i) {
      if (seat.who && (p.who || []).indexOf(seat.who) < 0) return;
      if (rep[p.id]) return;
      var t = tagScore(p, nq, idx, pos, seat);
      var g = gramScore(qg, p.id, idx, gdf, n);
      var s = t.score + g;
      if (anchor) {
        if (anchor === p.id) s += CFG.ANCHOR;
        else if (idx.order[anchor] != null && Math.abs(idx.order[anchor] - i) === 1) s += CFG.ANCHOR_NEAR;
      }
      var raw = s;
      var adj = raw - (t.score + g);
      if (shown.indexOf(p.id) >= 0) {
        s -= CFG.SHOWN;
        adj -= CFG.SHOWN;
      }
      out.push({ p: p, i: i, s: s, raw: raw, adj: adj, matched: t.matched, weakOnly: t.weakOnly });
    });
    return { list: out, qg: qg, idx: idx };
  }

  /* 묻는 말·지시어를 빼고 남은 글자가 얼마 안 되면 '짧은 물음'이다(왜 그랬어요? 이게 무슨 뜻이에요?) */
  var VAGUE = ['그랬', '그래서', '그렇게', '이렇게', '무슨', '뜻', '이게', '그게', '이건', '그건', '이거', '그거', '이말', '그말', '이문장', '말이', '말은', '말을', '말',
    '의미', '이유', '어째서', '어째', '자세히', '설명', '해주세요', '해줘', '알려', '다시', '이어서', '그리고', '계속', '더'];
  VAGUE.sort(function (a, b) { return b.length - a.length; });
  function isVague(nq) {
    var t = stripAsk(nq);
    VAGUE.forEach(function (w) { t = t.split(w).join('|'); });
    return t.replace(/\|/g, '').length <= CFG.VAGUE_MAX;
  }

  /* 붙든 문장이 있는 대목의 앞 대목과 뒤 대목. 이 판에서 아직 안 나온 것 먼저 */
  function aroundOf(work, seat, anchorPid, ctx) {
    var ord = -1;
    work.passages.forEach(function (p, i) { if (p.id === anchorPid) ord = i; });
    if (ord < 0) return [];
    var vis = [];
    work.passages.forEach(function (p, i) {
      if (i !== ord && (!seat.who || (p.who || []).indexOf(seat.who) >= 0)) vis.push({ p: p, i: i });
    });
    var before = vis.filter(function (v) { return v.i < ord; }).reverse();
    var after = vis.filter(function (v) { return v.i > ord; });
    var cand = [];
    [0, 1].forEach(function (d) {
      if (before[d]) cand.push({ p: before[d].p, before: true });
      if (after[d]) cand.push({ p: after[d].p, before: false });
    });
    var shown = (ctx && ctx.shown) || [];
    var rep = repeatIds(ctx);
    cand = cand.filter(function (c) { return !rep[c.p.id]; });
    var pick = cand.filter(function (c) { return shown.indexOf(c.p.id) < 0; }).slice(0, 2);
    if (!pick.length) pick = cand.slice(0, 2);
    pick.sort(function (x, y) { return (x.before ? 0 : 1) - (y.before ? 0 : 1); });
    return pick.map(function (c) {
      return { id: c.p.id, paraIdx: [c.before ? c.p.paras.length - 1 : 0] };
    });
  }

  /* 그 자리에서 볼 수 있는 대목들을 작품 차례대로 */
  function visibleOf(work, seat) {
    return work.passages.filter(function (p) { return !seat.who || (p.who || []).indexOf(seat.who) >= 0; });
  }
  function dropWords(t, words) {
    words.slice().sort(function (a, b) { return b.length - a.length; }).forEach(function (w) { t = t.split(w).join('|'); });
    return t.replace(/\|/g, '');
  }

  /* 차례와 자리를 묻는 물음: 맨 처음·첫 줄·마지막·끝·둘째 연·3연. 남는 말이 거의 없을 때만 */
  var POS_FIRST = ['맨처음', '첫줄', '첫행', '첫연', '첫문장', '첫장면', '첫대목', '첫부분', '처음에', '처음은', '처음', '시작', '서두', '도입', '첫째줄'];
  var POS_LAST = ['맨마지막', '마지막', '맨끝', '끝부분', '끝줄', '끝행', '끝에', '끝', '결말', '마무리', '엔딩'];
  var POS_FILL = ['알려주세요', '알려줘요', '알려줘', '알려', '말해주세요', '말해줘', '말해', '보여주세요', '보여줘', '보여', '주세요', '줘요', '줘', '봐요', '봐', '어디', '무엇', '이시의', '이작품의', '이소설의', '시의', '소설의', '작품의', '맨', '이', '그', '저', '의', '은', '는', '가', '를', '을', '에서', '에', '도', '요', '로', '부터', '까지', '한번', '좀', '나와요', '나오나요', '나오는', '나온', '써', '쓰여', '적혀', '있는', '있어요', '줄', '행', '연', '부분', '대목', '장면', '문장', '뭐', '뭔', '어떻게', '어떤', '하나요', '이에요', '예요', '소설', '작품', '이야기', '돼요', '돼', '되나요', '되는지', '되죠', '됩니까', '해요', '하나요', '하죠', '합니까', '하는지', '하는', '해'];
  var NUMS = { '첫': 1, '한': 1, '둘': 2, '두': 2, '셋': 3, '세': 3, '넷': 4, '네': 4, '다섯': 5, '여섯': 6, '일곱': 7, '여덟': 8, '아홉': 9, '열': 10 };
  /* where 글("둘째 연", "3연", "1~2행", "마지막 연")에서 그 대목이 맡은 번호 범위 [처음, 끝]을 읽는다. 연·행·줄은 같게 본다. last 는 앞 대목까지의 마지막 번호 */
  function whereRange(where, last) {
    var s = String(where || '').replace(/\s+/g, '');
    var r = /^(\d+)~(\d+)(?:연|행|줄)/.exec(s);
    if (r) return [+r[1], +r[2]];
    r = /^(\d+)(?:번째)?(?:연|행|줄)/.exec(s);
    if (r) return [+r[1], +r[1]];
    r = /^(첫|둘|셋|넷|다섯|여섯|일곱|여덟|아홉|열)(?:째|번째)?(?:연|행|줄)/.exec(s);
    if (r) return [NUMS[r[1]], NUMS[r[1]]];
    if (/^마지막(?:연|행|줄)/.test(s)) return [last + 1, last + 1];
    return null;
  }
  function positional(work, seat, nq) {
    var vis = visibleOf(work, seat);
    if (!vis.length) return null;
    var NUM_RE = '(첫|둘|두|셋|세|넷|네|다섯|여섯|일곱|여덟|아홉|열|\\d{1,2})(?:째|번째)?';
    /* 연과 행을 함께 짚는 물음(1연 3행): 연이 나뉜 시는 그 연의 그 줄, 한 연짜리 시는 행 번호로 */
    var yl = new RegExp(NUM_RE + '연(?:의|에서|에서의)?' + NUM_RE + '(?:행|줄)').exec(nq);
    if (yl) {
      var sn = NUMS[yl[1]] || parseInt(yl[1], 10);
      var ln = NUMS[yl[2]] || parseInt(yl[2], 10);
      var restYl = dropWords(stripAsk(nq), [yl[0]].concat(POS_FILL, ['무슨', '말을', '말이', '말', '내용', '얘기', '했어요', '있어요']));
      if (restYl.length <= 2) {
        var withYeon = vis.some(function (p) { return /연/.test(p.where); });
        var hit = null;
        var hpi = 0;
        var lastN = 0;
        vis.forEach(function (p) {
          var wr = whereRange(p.where, lastN);
          if (!wr) return;
          lastN = Math.max(lastN, wr[1]);
          if (hit) return;
          if (withYeon) {
            if (/연/.test(p.where) && sn >= wr[0] && sn <= wr[1]) { hit = p; hpi = Math.min(ln - 1, p.paras.length - 1); }
          } else if (sn === 1 && ln >= wr[0] && ln <= wr[1]) {
            hit = p;
            hpi = Math.min(ln - wr[0], p.paras.length - 1);
          }
        });
        if (hit) return { id: hit.id, paraIdx: [hpi] };
      }
    }
    var m = /(첫|둘|두|셋|세|넷|네|다섯|여섯|일곱|여덟|아홉|열|\d{1,2})(?:째|번째)?(연|행|줄|장면)/.exec(nq);
    var rest =dropWords(stripAsk(nq).replace(/\|/g, '|'), POS_FIRST.concat(POS_LAST, POS_FILL));
    var pick = null;
    var low = null;
    if (m) {
      var n = NUMS[m[1]] || parseInt(m[1], 10);
      var rest2 = dropWords(stripAsk(nq), [m[0]].concat(POS_FILL, ['무슨', '말을', '말이', '말', '내용', '얘기', '했어요', '있어요']));
      if (rest2.length > 2) return null;
      var pi = 0;
      if (m[2] === '장면') pick = vis[n - 1];
      else {
        var last = 0;
        vis.forEach(function (p) {
          var r = whereRange(p.where, last);
          if (!r) return;
          if (!pick && n >= r[0] && n <= r[1]) { pick = p; pi = Math.min(n - r[0], p.paras.length - 1); }
          last = Math.max(last, r[1]);
        });
      }
      if (!pick) return null;
      return { id: pick.id, paraIdx: [pi] };
    }
    if (rest.length > 1) return null;
    var f = POS_FIRST.some(function (w) { return nq.indexOf(w) >= 0; });
    var l = POS_LAST.some(function (w) { return nq.indexOf(w) >= 0; });
    if (f === l) return null;
    pick = f ? vis[0] : vis[vis.length - 1];
    return { id: pick.id, paraIdx: [f ? 0 : pick.paras.length - 1] };
  }

  /* 짧은 꼬리 물음(왜요? 그다음엔? 진짜요?): 바로 앞 물음에서 나온 대목을 발판으로 삼는다 */
  var TAIL_NEXT = ['그다음', '그담', '그뒤', '그후', '이후', '그래서', '다음', '이어서', '계속', '그리고', '더', '또', '이제', '그러고', '그러자', '그럼'];
  var TAIL_PREV = ['그전', '왜', '어쩌다', '어째서', '어쩌다가', '어찌', '이유', '까닭', '무슨이유', '왜그랬', '그랬', '원인'];
  var TAIL_OTHER = ['진짜', '정말', '그게말이돼', '그게말이되', '말이돼', '말이되', '그래요', '그렇구나', '설마', '에이', '아니', '그런데', '근데', '그게', '이게', '그건', '이건', '그거', '이거', '무슨뜻', '뜻', '무슨', '그렇게', '이렇게', '자세히', '설명', '다시', '그래', '헐', '오'];
  var TAIL_FILL = ['말해', '말해줘', '말해주세요', '해봐', '해줘', '해주세요', '알려', '봐', '요', '죠', '야', '가', '는', '은', '엔', '에는', '에', '도', '를', '을', '이', '어', '나', '지', '네', '데', '라'];
  function tailKind(nq) {
    var kind = '';
    var order = [['next', TAIL_NEXT], ['prev', TAIL_PREV], ['other', TAIL_OTHER]];
    var all = [];
    order.forEach(function (o) {
      o[1].forEach(function (w) {
        if (nq.indexOf(w) >= 0 && !kind) kind = o[0];
        all.push(w);
      });
    });
    /* 앞 물음을 잇는 말이 어느 쪽인지: 다음 계열이 있으면 다음, 없으면 앞, 없으면 그 밖 */
    if (!kind) {
      if (/^(왜|뭐|어떻게)/.test(nq)) kind = 'prev';
      else return '';
    }
    if (TAIL_NEXT.some(function (w) { return nq.indexOf(w) >= 0; })) kind = 'next';
    else if (TAIL_PREV.some(function (w) { return nq.indexOf(w) >= 0; })) kind = 'prev';
    else kind = 'other';
    var rest = dropWords(nq, all.concat(TAIL_FILL, ASK_WORDS));
    return rest.length <= 1 ? kind : '';
  }
  function followUp(work, seat, nq, ctx) {
    var kind = tailKind(nq);
    if (!kind) return null;
    var vis = visibleOf(work, seat);
    var ord = {};
    vis.forEach(function (p, i) { ord[p.id] = i; });
    var base = -1;
    if (ctx.anchor && ctx.anchor.passageId && ord[ctx.anchor.passageId] != null) base = ord[ctx.anchor.passageId];
    else {
      var asked = ctx.asked || [];
      var last = asked.length ? asked[asked.length - 1] : null;
      var ids = ((last && last.hits) || []).filter(function (id) { return ord[id] != null; });
      if (!ids.length) return null;
      var os = ids.map(function (id) { return ord[id]; });
      base = kind === 'next' ? Math.max.apply(null, os) : kind === 'prev' ? Math.min.apply(null, os) : os[0];
    }
    var shown = ctx.shown || [];
    var fresh = function (i) { return vis[i] && shown.indexOf(vis[i].id) < 0; };
    var after = [];
    var before = [];
    for (var i = base + 1; i < vis.length; i++) after.push(i);
    for (var j = base - 1; j >= 0; j--) before.push(j);
    var seq = kind === 'prev' ? before.concat(after) : kind === 'next' ? after.concat(before) : [base + 1, base - 1].concat(after, before);
    var pickI = -1;
    seq.forEach(function (i2) { if (pickI < 0 && fresh(i2)) pickI = i2; });
    if (pickI < 0) return null;
    var p = vis[pickI];
    return { id: p.id, paraIdx: [pickI < base ? p.paras.length - 1 : 0] };
  }

  function enough(x) {
    return x.raw >= CFG.THRESHOLD && ((x.matched.length > 0 && !x.weakOnly) || x.raw >= CFG.GRAM_ONLY);
  }

  /* ───────── 시험 말·따지는 말·짧은 되물음·그 뒤 ───────── */
  /* 대목을 짚는 말: 이런 말이 있으면 시험 말이 들어 있어도 대목을 찾는다 */
  var POINT = ['어디', '어느', '부분', '대목', '찾아', '몇연', '몇행', '몇줄', '몇째', '장면', '구절', '문장', '줄이'];
  var POINT_NOTE = POINT.concat(['무슨말', '무슨뜻', '뜻이', '뜻은', '무슨의미', '의미가']);
  function has(nq, list) {
    return list.some(function (w) { return nq.indexOf(w) >= 0; });
  }
  /* 인물 자리에서 작품 바깥의 말로 작품 전체를 묻는가 */
  function examAsk(nq) {
    return has(nq, EXAM) && !has(nq, POINT);
  }

  /* 따지는 말: 가리키는 낱말은 없고 따지기만 하는 물음 */
  var CHALLENGE = ['너무한', '너무하', '아닌가', '아니에요', '아니예요', '아니야', '말이돼', '말이되', '그게맞', '그게옳', '잘못', '심하', '이해가안', '이해가되지', '이해안', '왜그랬'];
  var CH_FILL = ['그건', '그게', '이건', '이게', '그거', '이거', '거', '건', '게', '것', '너무', '정말', '진짜', '그럼', '그래도', '좀', '요', '는', '은', '이', '가', '를', '을', '에요', '예요', '나요', '인가요', '인데', '그렇게', '이렇게', '아', '네', '그', '이'];
  function isChallenge(nq) {
    if (!has(nq, CHALLENGE)) return false;
    var rest = dropWords(dropWords(nq, CHALLENGE), CH_FILL.concat(ASK_WORDS));
    return rest.length <= 2;
  }
  /* 짧은 되물음: 물음 낱말만 있는 여덟 자 안쪽 */
  var RE_WHY = ['어째서', '왜냐', '왜'];
  var RE_SO = ['그래서'];
  var RE_OTHER = ['진짜', '정말', '그게다', '그게전부', '그뿐', '설마', '그래요', '그렇구나', '정말요'];
  var RE_FILL = ['요', '예요', '에요', '야', '이에요', '냐', '니', '죠', '가', '임', '인가요', '인가', '이야', '다예요', '다', '정말', '진짜'];
  function retortKind(nq) {
    if (nq.length > 8) return '';
    var kind = has(nq, RE_WHY) ? 'why' : has(nq, RE_SO) ? 'so' : has(nq, RE_OTHER) ? 'other' : '';
    if (!kind) return '';
    var rest = dropWords(nq, RE_WHY.concat(RE_SO, RE_OTHER, RE_FILL));
    return rest.length === 0 ? kind : '';
  }
  var REASON = ['까닭', '이유', '왜'];
  /* 앞 물음의 낱말을 이어받아 다시 찾는다. 이미 내놓은 대목은 빼고, 왜 는 까닭을 말하는 대목을 앞세운다 */
  function refind(work, seat, ctx, kind) {
    var asked = ctx.asked || [];
    var baseQ = null;
    for (var i = asked.length - 1; i >= 0; i--) {
      var qq = norm(asked[i].q);
      if (!retortKind(qq) && !isChallenge(qq)) {
        baseQ = asked[i].q;
        break;
      }
    }
    if (!baseQ) return null;
    var used = {};
    (ctx.shown || []).forEach(function (id) { used[id] = 1; });
    asked.forEach(function (t) { (t.hits || []).forEach(function (id) { used[id] = 1; }); });
    var r = score(work, seat, baseQ, { shown: [], anchor: null, asked: [] });
    var list = r.list
      .filter(function (x) {
        if (x.s <= 0 || used[x.p.id]) return false;
        if (enough(x)) return true;
        /* 까닭을 말하는 대목은 문턱을 조금 낮춰 받는다 */
        return kind === 'why' && x.raw >= CFG.THRESHOLD * 0.6 && has(tagsFor(x.p, seat).join('|'), REASON);
      })
      .sort(function (a, c) { return c.s - a.s; });
    if (!list.length) return null;
    if (kind === 'why') {
      var reasoned = list.filter(function (x) { return has(tagsFor(x.p, seat).join('|'), REASON); });
      if (reasoned.length) list = reasoned.concat(list.filter(function (x) { return reasoned.indexOf(x) < 0; }));
    }
    var top = list[0];
    return { id: top.p.id, paraIdx: [bestPara(top.p, top.matched, r.qg, r.idx)] };
  }
  /* 방금 그 대목: 앞 물음에서 나온 대목(첫째 것)과 그때의 문단 번호 */
  function lastShown(ctx) {
    var asked = ctx.asked || [];
    for (var i = asked.length - 1; i >= 0; i--) {
      if (asked[i].hits && asked[i].hits.length) return { id: asked[i].hits[0], pi: asked[i].pi && asked[i].pi[0] >= 0 ? asked[i].pi[0] : 0 };
    }
    return null;
  }

  /* 그 뒤·결말을 묻는 물음에 다른 내용 낱말이 없을 때 */
  var END_SOFT = ['나중에', '결국', '마지막', '끝에', '결말', '끝났', '엔딩'];
  var END_HARD = ['그뒤', '그후', '그다음', '이후'];
  var END_FILL = ['됐', '돼', '되', '됬', '끝나', '어떻게', '가', '이야기', '는', '은', '도', '둘', '두사람', '그', '이', '엔', '에', '요', '나요', '까', '지', '죠', '야', '게', '었', '는지', '며', '어', '다', '니', '까요', '을까', '는데', '이었', '였', '됩', '니까', '된'];
  function endAsk(nq) {
    var soft = has(nq, END_SOFT);
    var hard = has(nq, END_HARD);
    if (!soft && !hard) return false;
    if (!soft && !(nq.indexOf('어떻게') >= 0 || /됐|돼|되/.test(nq))) return false;
    var rest = dropWords(stripAsk(nq), END_SOFT.concat(END_HARD, END_FILL, POS_FILL));
    return rest.length === 0;
  }

  /* 해설지 자리: 해설지에 적힌 말(notes)로만 답한다. 물음과 글자 조각이 겹치는 문장 */
  function noteAsk(seat, nq) {
    var qg = grams(nq);
    var gs = seat.notes.map(function (n) { return gramsPlain(norm(n)); });
    var df = {};
    gs.forEach(function (g) { Object.keys(g).forEach(function (k) { df[k] = (df[k] || 0) + 1; }); });
    var sc = gs.map(function (g) {
      var s = 0;
      Object.keys(qg).forEach(function (k) { if (g[k] && !GRAM_STOP[k]) s += 1 / df[k]; });
      return s;
    });
    var top = Math.max.apply(null, sc);
    if (!(top >= 0.5)) return [];
    var out = [];
    sc.forEach(function (s, i) { if (s >= top * 0.9) out.push(i); });
    return out.slice(0, 2);
  }

  function find(seatId, question, ctx) {
    var info = findSeat(seatId);
    if (!info) return Promise.resolve({ hits: [], blank: null });
    var work = info.work;
    var seat = info.seat;
    var nq = norm(question);
    if (!nq) return Promise.resolve({ hits: [], blank: null });
    ctx = ctx || {};
    ctx.q = question;
    var b = blankFor(work, seat, nq);

    /* 붙든 말(대목 속 문장)에 짧게 물었다(왜 그랬어요?): 그 앞뒤 대목을 내놓는다 */
    var anc = ctx.anchor && ctx.anchor.passageId ? ctx.anchor : null;
    if (anc && isVague(nq)) {
      var ar = aroundOf(work, seat, anc.passageId, ctx);
      if (ar.length) return Promise.resolve({ hits: ar, blank: null, around: true });
    }
    /* 앞 물음의 대목을 받은 뒤에 따지는 말이나 짧은 되물음이 왔다. 맨 첫 물음이면 아래에서 그냥 찾는다 */
    var prev = !anc ? lastShown(ctx) : null;
    if (prev) {
      var rk = retortKind(nq);
      var ch = !rk && isChallenge(nq);
      if (rk === 'why' || rk === 'so') {
        var rf = refind(work, seat, ctx, rk);
        if (rf) return Promise.resolve({ hits: [rf], blank: null, followed: true });
      }
      if (rk || ch) {
        return Promise.resolve({ hits: [{ id: prev.id, paraIdx: [prev.pi] }], blank: { id: 'b-gap', near: null }, back: true });
      }
    }
    /* 해설지 자리는 해설지에 적힌 말로만 답한다. 대목을 짚는 물음이면 아래에서 작품의 대목을 찾는다 */
    if (seat.notes && !anc && !b && has(nq, EXAM) && !has(nq, POINT_NOTE)) {
      var ni = noteAsk(seat, nq);
      return Promise.resolve({ hits: [], blank: null, notes: ni });
    }
    /* 인물 자리에서 시험 말로 작품 전체를 물으면 대목을 내지 않는다 */
    if (!seat.notes && !anc && !b && examAsk(nq)) {
      return Promise.resolve({ hits: [], blank: { id: 'b-exam', near: null }, exam: true });
    }
    /* 그 뒤·결말: 작품의 마지막 대목 */
    var endQ = !b && !anc && !seat.notes && endAsk(nq);
    if (endQ) {
      var visE = visibleOf(work, seat);
      var lastP = visE[visE.length - 1];
      if (lastP) {
        var isEnd = lastP.id === work.passages[work.passages.length - 1].id;
        return Promise.resolve({ hits: [{ id: lastP.id, paraIdx: [lastP.paras.length - 1] }], blank: null, last: isEnd });
      }
    }
    var r = score(work, seat, question, ctx);
    var lateFirst = has(nq, END_SOFT.concat(END_HARD));
    var list = r.list.filter(function (x) { return x.s > 0; }).sort(function (a, c) { return Math.abs(c.s - a.s) < 1e-6 && lateFirst ? c.i - a.i : c.s - a.s; });
    /* 빈자리 낱말이 걸려도 낱말로 찾은 맨 위 대목이 넉넉하면 대목을 낸다 */
    if (b && (blankLen >= 5 || !(list.length && list[0].raw >= CFG.THRESHOLD * CFG.BLANK_OVER && list[0].s > 0))) {
      return Promise.resolve({ hits: [], blank: { id: b.id, near: b.near } });
    }
    function out(items) {
      return {
        hits: items.map(function (x) {
          return { id: x.p.id, paraIdx: [bestPara(x.p, x.matched, r.qg, r.idx)] };
        }),
        blank: null
      };
    }
    var strong = list.length && enough(list[0]) && list[0].s > 0 && list[0].matched.length > 1;
    if (!strong) {
      var pz = positional(work, seat, nq);
      if (pz) return Promise.resolve({ hits: [pz], blank: null });
    }
    if (list.length && enough(list[0]) && list[0].s > 0) {
      var top = list[0];
      var two = [top];
      if (list[1] && list[1].s >= top.s * CFG.SECOND && list[1].raw >= CFG.THRESHOLD * 0.8) two.push(list[1]);
      return Promise.resolve(out(two));
    }
    /* 붙든 말(대목 속 문장)이 있는데 낱말이 안 걸린다 */
    if (anc) {
      if (anc.text && !isVague(nq)) {
        var c2 = {};
        for (var kx in ctx) c2[kx] = ctx[kx];
        c2.anchor = { passageId: null, text: anc.text };
        var r2 = score(work, seat, question, c2);
        var l2 = r2.list.filter(function (x) { return x.p.id !== anc.passageId && x.s > 0; }).sort(function (a, c) { return c.s - a.s; });
        if (l2.length && l2[0].raw >= CFG.THRESHOLD * 1.3) {
          r = r2;
          return Promise.resolve(out([l2[0]]));
        }
      }
    }
    /* 짧은 꼬리 물음은 바로 앞 물음의 대목을 발판으로 삼는다 */
    var fu = followUp(work, seat, nq, ctx);
    if (fu) return Promise.resolve({ hits: [fu], blank: null, around: true });
    /* 낱말로 못 찾았을 때만 서버 검색(뜻)을 부른다 */
    if (typeof A.remote !== 'function') return Promise.resolve(out([]));
    var byId = {};
    r.list.forEach(function (x) { byId[x.p.id] = x; });
    var lexRank = {};
    list.forEach(function (x, i) { lexRank[x.p.id] = i + 1; });
    return Promise.resolve(A.remote(work.id, question)).then(
      function (rk) {
        var ranks = ((rk && rk.ranks) || []).filter(function (e) { return byId[e.id]; });
        if (!ranks.length || !(ranks[0].s >= CFG.minS)) return out([]);
        var fused = ranks.map(function (e, i) {
          var x = byId[e.id];
          var f = CFG.RRF_SCALE / (CFG.RRF_K + i + 1);
          if (lexRank[e.id]) f += CFG.RRF_SCALE / (CFG.RRF_K + lexRank[e.id]);
          return { p: x.p, s: f + x.adj, matched: x.matched, sem: e.s };
        });
        fused.sort(function (a, c) { return c.s - a.s; });
        if (!(fused[0].sem >= CFG.minS)) return out([]);
        var items = [fused[0]];
        if (fused[1] && fused[1].sem >= CFG.minS && fused[1].s >= fused[0].s * CFG.SECOND) items.push(fused[1]);
        return out(items);
      },
      function () { return out([]); }
    );
  }

  /* 시험 도구만 쓴다(화면 코드는 기대지 않는다) */
  A.debug = function (seatId, q, ctx) {
    var info = findSeat(seatId);
    var r = score(info.work, info.seat, q, ctx || {});
    var l = r.list.sort(function (a, c) { return c.raw - a.raw; });
    return { top: l.length ? l[0].raw : 0, id: l.length ? l[0].p.id : '', all: l.slice(0, 4).map(function (x) { return x.p.id + ':' + x.raw.toFixed(2) + '[' + x.matched.join(',') + ']'; }) };
  };

  /* 화면에 그릴 때만 한자 낱말 위에 읽기(ruby)를 단다. work.ruby = { '季節': '계절' }. 저장·검색·시험이 보는 글은 원문 그대로다 */
  var rubyRe = {};
  A.ruby = function (work, text) {
    var frag = document.createDocumentFragment();
    var tbl = work && work.ruby;
    text = String(text == null ? '' : text);
    if (!tbl) { frag.appendChild(document.createTextNode(text)); return frag; }
    var re = rubyRe[work.id];
    if (!re) {
      var keys = Object.keys(tbl).sort(function (a, b) { return b.length - a.length; });
      re = rubyRe[work.id] = keys.length ? new RegExp(keys.join('|'), 'g') : null;
    }
    if (!re) { frag.appendChild(document.createTextNode(text)); return frag; }
    var at = 0;
    text.replace(re, function (w, i) {
      if (i > at) frag.appendChild(document.createTextNode(text.slice(at, i)));
      var ru = document.createElement('ruby');
      ru.appendChild(document.createTextNode(w));
      var rp1 = document.createElement('rp'); rp1.textContent = '(';
      var rt = document.createElement('rt'); rt.textContent = tbl[w];
      var rp2 = document.createElement('rp'); rp2.textContent = ')';
      ru.appendChild(rp1); ru.appendChild(rt); ru.appendChild(rp2);
      frag.appendChild(ru);
      at = i + w.length;
      return w;
    });
    if (at < text.length) frag.appendChild(document.createTextNode(text.slice(at)));
    return frag;
  };
  A.rubyP = function (pid, text) {
    var ws = A.works || [];
    for (var i = 0; i < ws.length; i++) {
      for (var j = 0; j < ws[i].passages.length; j++) if (ws[i].passages[j].id === pid) return A.ruby(ws[i], text);
    }
    return A.ruby(null, text);
  };
  A.norm = norm;
  A.CFG = CFG;
  A.find = find;
})(typeof window !== 'undefined' ? window : globalThis);
