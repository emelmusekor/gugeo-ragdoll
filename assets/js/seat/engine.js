/* 국어하니 · 자리(seat)의 엔진. 화면 없음.
   브라우저에서는 window.App.seat, node 에서는 globalThis.App.seat 에 붙는다(lines.js 를 먼저 읽는다).
   문장을 지어내지 않는다. 낱말을 끼우고, 조사를 고르고, 다음에 무엇을 물을지만 정한다. */
(function (root) {
  var App = (root.App = root.App || {});
  var E = (App.seat = App.seat || {});

  var MAX_TURNS = 9; // 한 판에서 받는 답(기억이 안 난다고 누른 것 포함)
  var MAIN_DOORS = 3; // 본 문. 그 뒤에 마지막 문 하나

  /* ───────── 받침 ───────── */
  var DIGIT = { 0: 'has', 1: 'rieul', 2: 'no', 3: 'has', 4: 'no', 5: 'no', 6: 'has', 7: 'rieul', 8: 'rieul', 9: 'no' };
  var LETTER_HAS = { l: 'rieul', m: 'has', n: 'has', r: 'rieul' }; // 한 글자(에이 비 씨 …): 엘 엠 엔 알

  /* 끝 글자의 받침: 'no' | 'has' | 'rieul' */
  function batchim(s) {
    s = String(s || '').replace(/[\s"'“”‘’)\]\}.,?!…~·:;]+$/, '');
    if (!s) return 'no';
    var c = s.charAt(s.length - 1);
    var code = c.charCodeAt(0);
    if (code >= 0xac00 && code <= 0xd7a3) {
      var t = (code - 0xac00) % 28;
      return t === 0 ? 'no' : t === 8 ? 'rieul' : 'has';
    }
    if (/[0-9]/.test(c)) return DIGIT[c];
    if (/[A-Za-z]/.test(c)) {
      var low = c.toLowerCase();
      var prev = s.charAt(s.length - 2);
      if (!/[A-Za-z]/.test(prev || '')) return LETTER_HAS[low] || 'no'; // 한 글자로 읽는 말(A, M)
      if (/ng$/i.test(s)) return 'has'; // Spring 스프링
      if (/(l|m|n)$/i.test(s)) return low === 'l' ? 'rieul' : 'has'; // Excel 엑셀, Python 파이썬
      if (/(k|p|b)$/i.test(s)) return 'has'; // Book 북, Cup 컵
      return 'no';
    }
    return 'no';
  }

  var JOSA = {
    '이/가': function (b) { return b === 'no' ? '가' : '이'; },
    '이요/요': function (b) { return b === 'no' ? '요' : '이요'; },
    '이라고/라고': function (b) { return b === 'no' ? '라고' : '이라고'; },
    '을/를': function (b) { return b === 'no' ? '를' : '을'; },
    '은/는': function (b) { return b === 'no' ? '는' : '은'; },
    '과/와': function (b) { return b === 'no' ? '와' : '과'; },
    '으로/로': function (b) { return b === 'no' || b === 'rieul' ? '로' : '으로'; }
  };

  /* 끼움 낱말 {name} 과 조사 {이/가} 를 채운다. 결과에는 { } 가 남지 않는다. */
  function fill(tpl, vars) {
    tpl = String(tpl == null ? '' : tpl);
    vars = vars || {};
    var out = '';
    var last = 0;
    var re = /\{([^{}]*)\}/g;
    var m;
    while ((m = re.exec(tpl))) {
      out += tpl.slice(last, m.index);
      last = re.lastIndex;
      var key = m[1];
      if (JOSA[key]) out += JOSA[key](batchim(out));
      else out += vars[key] != null ? String(vars[key]).replace(/[{}]/g, '') : '';
    }
    out += tpl.slice(last);
    return out.replace(/[{}]/g, '');
  }

  /* ───────── 구절 끝의 조사 한 번 떼기 ───────── */
  var TAILS = ['이라고', '라고', '이랑', '하고', '에게', '한테', '까지', '부터', '에서', '으로', '은', '는', '이', '가', '을', '를', '에', '로', '와', '과', '도', '만', '의'];
  /* 앞 말의 받침에 따라 갈리는 조사: 받침이 맞아야 조사로 본다 */
  var NEEDS = {
    '이라고': function (b) { return b !== 'no'; },
    '이랑': function (b) { return b !== 'no'; },
    '라고': function (b) { return b === 'no'; },
    '으로': function (b) { return b === 'has'; },
    '로': function (b) { return b === 'no' || b === 'rieul'; },
    '은': function (b) { return b !== 'no'; },
    '는': function (b) { return b === 'no'; },
    '이': function (b) { return b !== 'no'; },
    '가': function (b) { return b === 'no'; },
    '을': function (b) { return b !== 'no'; },
    '를': function (b) { return b === 'no'; },
    '과': function (b) { return b !== 'no'; },
    '와': function (b) { return b === 'no'; }
  };

  /* 조사로 끝나 보여도 낱말인 것 */
  var WHOLE = /(고양이|종이|놀이|길이|높이|넓이|깊이|먹이|난이도|만족도|이해도|관심도|완성도|참여도|정확도|신뢰도|선호도|중요도|해상도|습도|온도|농도|속도|강도|밀도|빈도|각도|제도|학과|교과|분과|내과|외과|치과|안과|도로|수로|통로|가로|세로|프로)$/;

  function trimJosa(phrase) {
    var p = String(phrase == null ? '' : phrase).trim();
    if (WHOLE.test(p)) return p;
    for (var i = 0; i < TAILS.length; i++) {
      var j = TAILS[i];
      if (p.length <= j.length || p.slice(-j.length) !== j) continue;
      var rest = p.slice(0, -j.length);
      var restLen = rest.replace(/\s/g, '').length;
      var dep = NEEDS[j];
      if (dep && !dep(batchim(rest))) continue; // 받침이 안 맞으면 낱말의 일부다(나이, 거리)
      if (restLen < 1) continue;
      if (restLen < 2 && (!dep || j === '로')) continue; // 의도, 정도: 받침과 상관없는 조사로 끝나 보이는 두 글자는 그대로
      return rest.replace(/\s+$/, '');
    }
    return p;
  }

  /* ───────── 낱말 찾기 ───────── */
  function words() {
    return E.words || {};
  }
  function hasAny(text, list) {
    var best = '';
    (list || []).forEach(function (w) {
      if (text.indexOf(w) >= 0 && w.length > best.length) best = w;
    });
    return best;
  }
  function firstOf(text, list) {
    for (var i = 0; i < (list || []).length; i++) if (text.indexOf(list[i]) >= 0) return list[i];
    return '';
  }
  function reEsc(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
  /* "저희 조", "우리 팀" 처럼 뒤에 붙은 모임 이름까지 */
  function withNoun(text, w) {
    var nouns = words().teamNoun || [];
    if (!nouns.length) return w;
    var re = new RegExp(reEsc(w) + '\\s?(' + nouns.map(reEsc).join('|') + ')(?=[^가-힣]|$|[은는이가도의를을와과에만])');
    var m = re.exec(text);
    return m ? m[0] : w;
  }
  function teamPhrase(text) {
    var w = firstOf(text.replace(/우리(나라|말|글|집)/g, '  '), words().team);
    return w ? withNoun(text, w) : '';
  }
  function weWord(text) {
    var t = text.replace(/우리(나라|말|글|집)/g, '  ');
    var w = t.indexOf('저희') >= 0 ? '저희' : t.indexOf('우리') >= 0 ? '우리' : '';
    return w ? withNoun(text, w) : '';
  }

  /* ───────── 낱말 셈 ───────── */
  function compact(s) {
    return String(s || '').replace(/\s/g, '').length;
  }
  /* 답을 못 한 말("모르겠어요"). 짧을 때만 */
  function isNonAnswer(t) {
    return compact(t) < 20 && !!hasAny(t, words().nonAnswer);
  }
  /* "없었습니다" 류. 짧을 때만 */
  function isNegative(t) {
    return compact(t) < 25 && !!hasAny(t, words().negative);
  }

  /* ───────── 규칙의 test ───────── */
  var TESTS = {
    kidShort: function (c) {
      return compact(c.text) < 6 ? {} : null;
    },
    short: function (c) {
      return compact(c.text) < 12 ? {} : null;
    },
    soloTeamClash: function (c) {
      var W = words();
      if (!hasAny(c.earlier, W.solo)) return null;
      if (!firstOf(c.text, W.team) || hasAny(c.text, W.me) || hasAny(c.text, W.solo)) return null;
      return {};
    },
    weOnly: function (c) {
      var W = words();
      var we = weWord(c.text);
      if (!we || hasAny(c.text, W.me)) return null;
      return { echo: we };
    },
    plotOnly: function (c) {
      var W = words();
      if (!hasAny(c.text, W.plot) || hasAny(c.text, W.me) || /생각|느낌/.test(c.text)) return null;
      return {};
    },
    interestOnly: function (c) {
      if (!hasAny(c.text, words().interest) || /[0-9]|때|학년|살/.test(c.text)) return null;
      return {};
    },
    noTrouble: function (c) {
      return hasAny(c.text, words().noTrouble) ? {} : null;
    },
    vague: function (c) {
      if (!hasAny(c.text, words().vague) || /[0-9]/.test(c.text) || compact(c.text) >= 40) return null;
      return {};
    },
    kidBetter: function (c) {
      var w = hasAny(c.text, words().kidBetter);
      return w ? { echo: w } : null;
    },
    kidHard: function (c) {
      var w = hasAny(c.text, words().kidHard);
      return w ? { echo: w } : null;
    },
    kidVague: function (c) {
      var w = hasAny(c.text, words().kidVague);
      return w ? { echo: w } : null;
    }
  };

  /* ───────── 판의 계획 ───────── */
  function seatOf(id) {
    return E.seats[id];
  }
  function lines(arr) {
    return arr.filter(function (x) {
      return x != null && String(x).trim() !== '';
    });
  }
  function doorsOf(round) {
    var o = {};
    (round.turns || []).forEach(function (t) {
      if (t.door) o[t.door] = 1;
    });
    return o;
  }
  function byAt(a, b) {
    return (a.at || 0) - (b.at || 0);
  }
  function norm(s) {
    return String(s || '').replace(/[\s.,!?…~]/g, '');
  }
  /* 카드 글을 질문에 끼울 때: 앞뒤 따옴표와 끝의 마침표·물음표를 뗀다 */
  function tidyCard(s) {
    var t = String(s == null ? '' : s).trim();
    for (var i = 0; i < 2; i++) t = t.replace(/[.,!?…。~\s]+$/, '').replace(/^["'“‘「『]+|["'”’」』]+$/g, '').trim();
    return t;
  }

  function filled(K, fields, dk) {
    var d = K.doors[dk];
    return !!(d && d.field && String((fields || {})[d.field] || '').trim());
  }
  /* 끼울 카드 글이 60자를 넘으면 그 템플릿은 쓰지 않는다 */
  function fits(tpl, vars) {
    var re = /\{([^{}]*)\}/g;
    var m;
    while ((m = re.exec(tpl))) {
      if (!JOSA[m[1]] && vars[m[1]] != null && String(vars[m[1]]).length > 60) return false;
    }
    return true;
  }
  function useFilled(K, dk, run, key) {
    var d = K.doors[dk];
    return filled(K, run.fields, dk) && !!d[key] && fits(d[key], run.vars);
  }
  function openOf(K, dk, run) {
    var d = K.doors[dk];
    if (useFilled(K, dk, run, 'openFilled')) return fill(d.openFilled, run.vars);
    return fill(d.open || d.ask, run.vars);
  }
  function askOf(K, dk, run) {
    var d = K.doors[dk];
    if (useFilled(K, dk, run, 'askFilled')) return fill(d.askFilled, run.vars);
    return fill(d.ask, run.vars);
  }
  /* thenFilled 가 빈 문자열이면 칸이 찬 경우 then 을 묻지 않는다 */
  function thenOf(K, dk, run) {
    var d = K.doors[dk];
    if (filled(K, run.fields, dk) && typeof d.thenFilled === 'string' && (!d.askFilled || fits(d.askFilled, run.vars))) return d.thenFilled ? fill(d.thenFilled, run.vars) : '';
    return d.then ? fill(d.then, run.vars) : '';
  }

  function plan(K, fields, prior) {
    var doorKeys = Object.keys(K.doors);
    var lastKeys = K.lastDoors || [];
    function field(dk) {
      return K.doors[dk].field;
    }
    function blank(dk) {
      return !!field(dk) && !String(fields[field(dk)] || '').trim();
    }
    var blanks = (K.blankOrder || []).filter(blank);
    var count = {};
    var firsts = {};
    prior.forEach(function (r) {
      Object.keys(doorsOf(r)).forEach(function (k) {
        count[k] = (count[k] || 0) + 1;
      });
      if (r.turns && r.turns[0] && r.turns[0].door) firsts[r.turns[0].door] = 1;
    });
    var first;
    if (K.firstDoor) first = K.firstDoor;
    else if (blanks.length) first = blanks.filter(function (k) { return !firsts[k]; })[0] || blanks[0];
    else first = K.blankOrder[prior.length % K.blankOrder.length];
    var rest = blanks.filter(function (k) { return k !== first; });
    var idx = {};
    doorKeys.forEach(function (k, i) {
      idx[k] = i;
    });
    function group(k) {
      return !field(k) ? 1 : K.doors[k].askFilled ? 0 : 2;
    }
    var pool = doorKeys.filter(function (k) {
      return k !== first && lastKeys.indexOf(k) < 0 && rest.indexOf(k) < 0;
    });
    /* 빈칸 문 뒤의 자리는 이 카드의 지난 판들에서 가장 덜 쓴 문부터 */
    pool.sort(function (a, b) {
      return (count[a] || 0) - (count[b] || 0) || group(a) - group(b) || idx[a] - idx[b];
    });
    var pool2 = [].concat(rest, pool);
    var doors = [first].concat(pool2).slice(0, MAIN_DOORS);
    var last = lastKeys.slice().sort(function (a, b) {
      return (count[a] || 0) - (count[b] || 0) || lastKeys.indexOf(a) - lastKeys.indexOf(b);
    })[0];
    return { doors: doors, last: last, pool: pool2 };
  }

  /* ───────── 한 판 ───────── */
  function setCur(run, cur) {
    run.cur = cur;
    var l = cur.q[cur.q.length - 1];
    if (l) run.said[norm(l)] = 1;
  }
  function said(run, text) {
    return !!run.said[norm(text)];
  }

  function start(o) {
    var S = seatOf(o.seat);
    var K = S.kinds[o.kind];
    var card = o.card;
    var fields = card.fields || {};
    var prior = (o.prior || []).slice().sort(byAt);
    var vars = {};
    K.fields.forEach(function (f) {
      vars[f.key] = tidyCard(fields[f.key]);
    });
    var p = plan(K, fields, prior);
    var run = {
      seat: o.seat,
      kind: o.kind,
      mode: o.mode === 'pair' ? 'pair' : 'solo',
      cardId: card.id,
      fields: JSON.parse(JSON.stringify(fields)),
      vars: vars,
      doors: p.doors,
      pool: p.pool,
      covered: {},
      last: p.last,
      di: 0,
      turns: [],
      followCount: 0,
      rung: 0,
      usedRules: {},
      thenAsked: {},
      said: {},
      ackK: 0,
      ack2: false,
      echoUsed: false,
      forgotDoors: {},
      tagN: 0,
      tagUsed: {},
      priorCount: prior.length,
      done: false,
      cur: null
    };
    setCur(run, { door: p.doors[0], type: 'door', rule: '', q: lines([S.say.hello, openOf(K, p.doors[0], run)]) });
    return run;
  }

  /* 맨 먼저 맞는 규칙 하나. 지금 답은 아직 run.turns 에 들어가기 전이라 earlier 는 앞 답들 */
  function firstRule(run, text) {
    var S = seatOf(run.seat);
    var cur = run.cur;
    var earlier = String(run.fields.mine || '');
    run.turns.forEach(function (t) {
      earlier += ' ' + (t.a || '');
    });
    var c = { text: text, earlier: earlier, run: run };
    for (var i = 0; i < S.follow.length; i++) {
      var r = S.follow[i];
      if (run.usedRules[r.id]) continue;
      if (r.kinds && r.kinds.indexOf(run.kind) < 0) continue;
      if (r.doors && r.doors.indexOf(cur.door) < 0) continue;
      var res = TESTS[r.test] ? TESTS[r.test](c) : null;
      if (res) {
        var line = fill(r.say[0], Object.assign({}, run.vars, res));
        if (said(run, line)) continue;
        return { rule: r, vars: res, line: line };
      }
    }
    return null;
  }

  /* 이 답 뒤에 되묻기를 하나 더 얹을 수 있는가(답 아홉 번을 넘기지 않는다) */
  function canExtra(run, turnsAfter) {
    return turnsAfter + (MAIN_DOORS - run.di) + 1 <= MAX_TURNS;
  }

  /* 이 문의 then 을 지금 물을 수 있는가(한 문에 한 번, 이미 나온 말이면 건너뜀) */
  function thenFor(run, cur) {
    if (cur.type !== 'door' && cur.type !== 'follow') return '';
    if (cur.rule === 'then' || run.thenAsked[cur.door]) return '';
    var t = thenOf(seatOf(run.seat).kinds[run.kind], cur.door, run);
    return t && !said(run, t) ? t : '';
  }

  function ackFor(run, hadFollow) {
    var a = seatOf(run.seat).say.ack || [];
    if (hadFollow && a[2] && !run.ack2) {
      run.ack2 = true;
      return a[2];
    }
    var s = a[run.ackK % 2] || a[0] || '';
    run.ackK++;
    return s;
  }

  function finish(run, lead) {
    run.done = true;
    run.cur = null;
    run.bye = lines([lead, seatOf(run.seat).say.bye]);
    return { done: true, bye: run.bye };
  }

  /* 규칙이 covers 한 문은 물은 것으로 치고, 앞으로 올 문에서 빼서 다음 후보로 채운다 */
  function cover(run, keys) {
    keys.forEach(function (k) {
      run.covered[k] = 1;
    });
    var keep = run.doors.slice(0, run.di + 1);
    var more = run.pool.filter(function (k) {
      return !run.covered[k] && keep.indexOf(k) < 0;
    });
    run.doors = keep.concat(more).slice(0, MAIN_DOORS);
  }

  function goNext(run, lead) {
    var S = seatOf(run.seat);
    var K = S.kinds[run.kind];
    var hadFollow = run.followCount > 0;
    run.followCount = 0;
    if (run.di >= MAIN_DOORS) return finish(run, lead);
    run.di++;
    if (run.di === MAIN_DOORS) {
      setCur(run, { door: run.last, type: 'last', rule: '', q: lines([lead, S.say.last, askOf(K, run.last, run)]) });
    } else {
      var dk = run.doors[run.di];
      /* 이번 판에 이미 나온 질문이면 그 문은 건너뛴다 */
      var guard = 0;
      while (said(run, askOf(K, dk, run)) && guard++ < 6) {
        var more = run.pool.filter(function (k) {
          return !run.covered[k] && run.doors.indexOf(k) < 0;
        });
        if (!more.length) break;
        run.doors[run.di] = dk = more[0];
      }
      setCur(run, { door: dk, type: 'door', rule: '', q: lines([lead || ackFor(run, hadFollow), askOf(K, dk, run)]) });
    }
    return { done: false, cur: run.cur };
  }

  /* 서버에서 받은 구절이 쓸 만한가. 쓸 만하면 조사를 뗀 구절, 아니면 '' */
  var PRON = ['제', '저', '내', '나', '제가', '저는', '내가', '나는'];
  var PRED = /(습니다|ㅂ니다|어요|아요|해요|했다|였다|이다|했어요|됩니다|네요)$/;
  function cleanEcho(echo, text) {
    text = String(text);
    var e = String(echo == null ? '' : echo).trim().split(/\n/)[0];
    for (var k = 0; k < 2; k++) e = e.replace(/[.,!?…。]+$/g, '').replace(/^["'“”‘’「『(\[]+|["'“”‘’」』)\]]+$/g, '').trim();
    if (!e || text.indexOf(e) < 0 || /[ㄱ-ㅎㅏ-ㅣ]/.test(e)) return '';
    var t = trimJosa(e);
    for (var g = 0; g < 3; g++) {
      var ws = t.split(/\s+/);
      if (ws.length > 1 && PRON.indexOf(ws[ws.length - 1]) >= 0) t = trimJosa(ws.slice(0, -1).join(' '));
      else break;
    }
    if (!t || PRON.indexOf(t) >= 0 || text.indexOf(t) < 0) return '';
    var lw = t.split(/\s+/).pop();
    if (PRED.test(lw)) return '';
    return compact(t) >= 2 && t.length <= 14 ? t : '';
  }

  /* 서버에 구절을 물어볼 차례인가 */
  function wantsEcho(run, text) {
    text = String(text || '').trim();
    var cur = run.cur;
    if (run.mode !== 'solo' || run.done || !cur || run.echoUsed) return false;
    if (cur.type !== 'door' && cur.type !== 'follow') return false;
    if (run.turns.length < 1) return false; // 첫 답은 아니다. 둘째 답부터
    if (text.length < 20 || isNonAnswer(text) || isNegative(text)) return false;
    if (run.followCount >= 2 || !canExtra(run, run.turns.length + 1)) return false;
    if (cur.pendingThen || firstRule(run, text) || thenFor(run, cur)) return false;
    return true;
  }

  function answer(run, text, opts) {
    opts = opts || {};
    var S = seatOf(run.seat);
    var K = S.kinds[run.kind];
    var cur = run.cur;
    if (run.done || !cur) return { done: true, bye: run.bye };
    var forgot = !!opts.forgot;
    text = forgot ? '' : String(text || '').trim();
    /* 답을 못 한 말은 "기억이 안 나요"를 누른 것과 같다 */
    if (!forgot && isNonAnswer(text)) forgot = true;
    var turn = { door: cur.door, q: cur.q.slice(), a: text, rule: cur.rule || '', forgot: forgot, tag: '' };
    var neg = !forgot && cur.type !== 'last' && cur.type !== 'rung' && isNegative(text);
    var precheck = !forgot && !neg && cur.type !== 'last' && cur.type !== 'rung' ? { rule: firstRule(run, text), echoOk: wantsEcho(run, text) } : null;
    run.turns.push(turn);
    var n = run.turns.length;

    if (forgot) {
      run.forgotDoors[cur.door] = 1;
      var ladder = K.forgot;
      var idx = run.rung;
      if (idx < ladder.length - 1 && canExtra(run, n)) {
        run.rung++;
        setCur(run, { door: cur.door, type: 'rung', rule: 'forgot', q: [fill(ladder[idx], run.vars)] });
        return { done: false, cur: run.cur };
      }
      return goNext(run, fill(ladder[ladder.length - 1], run.vars));
    }
    if (cur.type === 'last') return finish(run);
    if (cur.type === 'rung' || neg) return goNext(run);

    if (cur.pendingThen) {
      if (run.followCount < 2 && canExtra(run, n) && !said(run, cur.pendingThen)) {
        run.followCount++;
        setCur(run, { door: cur.door, type: 'follow', rule: 'then', q: [cur.pendingThen] });
        return { done: false, cur: run.cur };
      }
      return goNext(run);
    }
    if (run.followCount < 2 && canExtra(run, n)) {
      var hit = precheck.rule;
      if (hit) {
        run.usedRules[hit.rule.id] = 1;
        run.followCount++;
        var v = Object.assign({}, run.vars, hit.vars);
        setCur(run, { door: cur.door, type: 'follow', rule: hit.rule.id, q: [hit.line], pendingThen: hit.rule.then && !said(run, fill(hit.rule.then, v)) ? fill(hit.rule.then, v) : '' });
        if (hit.rule.covers) cover(run, hit.rule.covers);
        return { done: false, cur: run.cur };
      }
      var thenText = thenFor(run, cur);
      if (thenText) {
        run.followCount++;
        run.thenAsked[cur.door] = 1;
        setCur(run, { door: cur.door, type: 'follow', rule: 'then', q: [thenText] });
        return { done: false, cur: run.cur };
      }
      if (precheck.echoOk && opts.echo) {
        var phrase = cleanEcho(opts.echo, text);
        if (phrase) {
          run.echoUsed = true;
          run.followCount++;
          var list = S.echo || [];
          var tpl = list[run.priorCount % (list.length || 1)];
          if (tpl) {
            setCur(run, { door: cur.door, type: 'follow', rule: 'echo', echo: phrase, q: [fill(tpl, Object.assign({}, run.vars, { echo: phrase }))] });
            return { done: false, cur: run.cur };
          }
        }
      }
    }
    return goNext(run);
  }

  /* ───────── 옆 사람이 묻기 ───────── */
  function pairTag(run, tag) {
    var S = seatOf(run.seat);
    var K = S.kinds[run.kind];
    var cur = run.cur;
    if (run.done || !cur) return { done: true };
    var text;
    var ruleId = tag;
    if (tag === 'stuck') {
      var ladder = K.forgot;
      var idx = Math.min(run.rung, ladder.length - 1);
      run.rung++;
      text = fill(ladder[idx], run.vars);
      run.forgotDoors[cur.door] = 1;
    } else {
      var rule = S.follow.filter(function (r) {
        return r.id === tag;
      })[0];
      if (!rule) return { done: false, cur: cur };
      text = fill(rule.pair || rule.say[0], run.vars);
    }
    run.turns.push({ door: cur.door, q: cur.q.slice(), a: '', rule: cur.rule || '', forgot: false, tag: tag });
    run.tagN++;
    run.tagUsed[tag] = (run.tagUsed[tag] || 0) + 1;
    setCur(run, { door: cur.door, type: 'follow', rule: ruleId, q: [text] });
    return { done: false, cur: run.cur };
  }

  /* 이 문에서 쓸 수 있는 꼬리표인가: 한 문에서 둘까지, 같은 꼬리표는 한 번(막혔다는 사다리가 닿는 데까지) */
  function tagAllowed(run, tag) {
    if (run.done) return false;
    if (run.tagN >= 2) return false;
    var K = seatOf(run.seat).kinds[run.kind];
    if (tag === 'stuck') return run.rung < K.forgot.length;
    return !run.tagUsed[tag];
  }

  function pairNext(run) {
    var S = seatOf(run.seat);
    var K = S.kinds[run.kind];
    var cur = run.cur;
    if (run.done || !cur) return { done: true };
    run.turns.push({ door: cur.door, q: cur.q.slice(), a: '', rule: cur.rule || '', forgot: false, tag: '' });
    run.tagN = 0;
    run.tagUsed = {};
    if (cur.type === 'last') return finish(run);
    run.di++;
    if (run.di === MAIN_DOORS) {
      setCur(run, { door: run.last, type: 'last', rule: '', q: lines([S.say.last, askOf(K, run.last, run)]) });
    } else {
      var dk = run.doors[run.di];
      setCur(run, { door: dk, type: 'door', rule: '', q: [askOf(K, dk, run)] });
    }
    return { done: false, cur: run.cur };
  }

  /* ───────── 판 기록과 셈 ───────── */
  function questionOf(turn) {
    var q = (turn && turn.q) || [];
    return q[q.length - 1] || '';
  }
  function wordsOf(text) {
    return String(text || '').split(/\s+/).filter(Boolean);
  }
  function blankCount(seatId, kind, fields) {
    var K = seatOf(seatId).kinds[kind];
    return K.fields.filter(function (f) {
      return !String((fields || {})[f.key] || '').trim();
    }).length;
  }
  function toRound(run) {
    return {
      cardId: run.cardId,
      seat: run.seat,
      kind: run.kind,
      mode: run.mode,
      turns: run.turns.map(function (t) {
        return { door: t.door, q: t.q.slice(), a: t.a, rule: t.rule, forgot: !!t.forgot, tag: t.tag || '' };
      }),
      marks: {},
      none: false,
      pick: null,
      blank: blankCount(run.seat, run.kind, run.fields),
      forgotN: Object.keys(run.forgotDoors).length
    };
  }

  E.fill = fill;
  E.trimJosa = trimJosa;
  E.batchim = batchim;
  E.cleanEcho = cleanEcho;
  E.start = start;
  E.wantsEcho = wantsEcho;
  E.answer = answer;
  E.pairTag = pairTag;
  E.pairNext = pairNext;
  E.tagAllowed = tagAllowed;
  E.questionOf = questionOf;
  E.wordsOf = wordsOf;
  E.blankCount = blankCount;
  E.toRound = toRound;
  E.MAX_TURNS = MAX_TURNS;
})(typeof window !== 'undefined' ? window : globalThis);
