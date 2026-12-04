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
  var TAILS = ['이라고', '라고', '에게', '한테', '까지', '부터', '에서', '으로', '은', '는', '이', '가', '을', '를', '에', '로', '와', '과', '도', '만', '의'];
  /* 앞 말의 받침에 따라 갈리는 조사: 받침이 맞아야 조사로 본다 */
  var NEEDS = {
    '이라고': function (b) { return b !== 'no'; },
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

  /* ───────── 규칙의 test ───────── */
  var TESTS = {
    kidShort: function (c) {
      return c.text.replace(/s/g, '').length < 6 ? {} : null;
    },
    short: function (c) {
      return c.text.replace(/\s/g, '').length < 12 ? {} : null;
    },
    soloTeamClash: function (c) {
      var W = words();
      var earlier = c.earlier;
      var eSolo = hasAny(earlier, W.solo);
      var eTeam = teamPhrase(earlier);
      var cSolo = hasAny(c.text, W.solo);
      var cTeam = teamPhrase(c.text);
      if (eSolo && cTeam && !cSolo) return { a: eSolo, b: cTeam };
      if (eTeam && cSolo && !cTeam) return { a: eTeam, b: cSolo };
      return null;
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
      if (!hasAny(c.text, words().vague) || /[0-9]/.test(c.text) || c.text.trim().length >= 80) return null;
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

  function filled(K, fields, dk) {
    var d = K.doors[dk];
    return !!(d && d.field && String((fields || {})[d.field] || '').trim());
  }
  /* 칸이 차 있으면 askFilled / thenFilled */
  function askOf(K, dk, run) {
    var d = K.doors[dk];
    return fill(filled(K, run.fields, dk) && d.askFilled ? d.askFilled : d.ask, run.vars);
  }
  function thenOf(K, dk, run) {
    var d = K.doors[dk];
    var t = filled(K, run.fields, dk) && d.thenFilled ? d.thenFilled : d.then;
    return t ? fill(t, run.vars) : '';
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
    var seen = {};
    var firsts = {};
    prior.forEach(function (r) {
      var d = doorsOf(r);
      Object.keys(d).forEach(function (k) {
        seen[k] = 1;
      });
      if (r.turns && r.turns[0] && r.turns[0].door) firsts[r.turns[0].door] = 1;
    });
    var first;
    if (blanks.length) {
      first = blanks.filter(function (k) { return !firsts[k]; })[0] || blanks[0];
    } else {
      var bo = K.blankOrder;
      first = bo[prior.length % bo.length];
    }
    var rest = blanks.filter(function (k) { return k !== first; });
    var pool = doorKeys.filter(function (k) {
      return k !== first && lastKeys.indexOf(k) < 0 && rest.indexOf(k) < 0;
    });
    var unusedPlain = pool.filter(function (k) { return !seen[k] && !field(k); });
    var unusedAsk = pool.filter(function (k) { return !seen[k] && field(k) && K.doors[k].askFilled; });
    var unusedField = pool.filter(function (k) { return !seen[k] && field(k) && !K.doors[k].askFilled; });
    var used = pool.filter(function (k) { return seen[k]; });
    var pool2 = [].concat(rest, unusedAsk, unusedPlain, unusedField, used);
    var doors = [first].concat(pool2).slice(0, MAIN_DOORS);
    /* 마지막: 이 카드의 바로 앞 판에서 안 쓴 첫 문 */
    var prev = prior.length ? doorsOf(prior[prior.length - 1]) : {};
    var last = lastKeys.filter(function (k) { return !prev[k]; })[0] || lastKeys[(prior.length - 1 + lastKeys.length) % lastKeys.length] || lastKeys[0];
    return { doors: doors, last: last, pool: pool2 };
  }

  /* ───────── 한 판 ───────── */
  function start(o) {
    var S = seatOf(o.seat);
    var K = S.kinds[o.kind];
    var card = o.card;
    var fields = card.fields || {};
    var prior = (o.prior || []).slice().sort(byAt);
    var vars = {};
    K.fields.forEach(function (f) {
      vars[f.key] = String(fields[f.key] || '').trim();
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
    var d = K.doors[p.doors[0]];
    run.cur = { door: p.doors[0], type: 'door', rule: '', q: lines([S.say.hello, (filled(K, fields, p.doors[0]) ? (d.askFilled ? fill(d.askFilled, vars) : fill(d.open || d.ask, vars)) : fill(d.open || d.ask, vars))]) };
    return run;
  }

  /* 맨 먼저 맞는 규칙 하나. 지금 답은 아직 run.turns 에 들어가기 전이라 earlier 는 앞 답들 */
  function firstRule(run, text) {
    var S = seatOf(run.seat);
    var cur = run.cur;
    var c = { text: text, earlier: '', run: run };
    var earlier = String(run.fields.mine || '');
    run.turns.forEach(function (t) {
      earlier += ' ' + (t.a || '');
    });
    c.earlier = earlier;
    for (var i = 0; i < S.follow.length; i++) {
      var r = S.follow[i];
      if (run.usedRules[r.id]) continue;
      if (r.kinds && r.kinds.indexOf(run.kind) < 0) continue;
      if (r.doors && r.doors.indexOf(cur.door) < 0) continue;
      var res = TESTS[r.test] ? TESTS[r.test](c) : null;
      if (res) return { rule: r, vars: res };
    }
    return null;
  }

  /* 이 답 뒤에 되묻기를 하나 더 얹을 수 있는가(답 아홉 번을 넘기지 않는다) */
  function canExtra(run, turnsAfter) {
    return turnsAfter + (MAIN_DOORS - run.di) + 1 <= MAX_TURNS;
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
      var ld = K.doors[run.last];
      run.cur = { door: run.last, type: 'last', rule: '', q: lines([lead, S.say.last, askOf(K, run.last, run)]) };
    } else {
      var dk = run.doors[run.di];
      run.cur = { door: dk, type: 'door', rule: '', q: lines([lead || ackFor(run, hadFollow), askOf(K, dk, run)]) };
    }
    return { done: false, cur: run.cur };
  }

  /* 서버에서 받은 구절이 쓸 만한가. 쓸 만하면 조사를 뗀 구절, 아니면 '' */
  function cleanEcho(echo, text) {
    var e = String(echo == null ? '' : echo).trim().split(/\n/)[0];
    for (var k = 0; k < 2; k++) e = e.replace(/[.,!?…。]+$/g, '').replace(/^["'“”‘’「『(\[]+|["'“”‘’」』)\]]+$/g, '').trim();
    if (!e || String(text).indexOf(e) < 0) return '';
    var t = trimJosa(e);
    if (String(text).indexOf(t) < 0) t = e;
    var n = t.replace(/\s/g, '').length;
    return n >= 2 && t.length <= 14 ? t : '';
  }

  /* 서버에 구절을 물어볼 차례인가 */
  function wantsEcho(run, text) {
    text = String(text || '').trim();
    var cur = run.cur;
    if (run.mode !== 'solo' || run.done || !cur || run.echoUsed) return false;
    if (cur.type !== 'door' && cur.type !== 'follow') return false;
    if (run.turns.length < 1) return false; // 첫 답은 아니다. 둘째 답부터
    if (text.length < 20) return false;
    if (run.followCount >= 2 || !canExtra(run, run.turns.length + 1)) return false;
    var S = seatOf(run.seat);
    var K = S.kinds[run.kind];
    if (firstRule(run, text)) return false;
    if (cur.pendingThen || (cur.type === 'door' && thenOf(K, cur.door, run))) return false;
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
    var turn = { door: cur.door, q: cur.q.slice(), a: text, rule: cur.rule || '', forgot: forgot, tag: '' };
    var precheck = !forgot && cur.type !== 'last' && cur.type !== 'rung' ? { rule: firstRule(run, text), echoOk: wantsEcho(run, text) } : null;
    run.turns.push(turn);
    var n = run.turns.length;

    if (forgot) {
      run.forgotDoors[cur.door] = 1;
      var ladder = K.forgot;
      var idx = run.rung;
      if (idx < ladder.length - 1 && canExtra(run, n)) {
        run.rung++;
        run.cur = { door: cur.door, type: 'rung', rule: 'forgot', q: [fill(ladder[idx], run.vars)] };
        return { done: false, cur: run.cur };
      }
      return goNext(run, fill(ladder[ladder.length - 1], run.vars));
    }
    if (cur.type === 'last') return finish(run);
    if (cur.type === 'rung') return goNext(run);

    if (cur.pendingThen) {
      if (run.followCount < 2 && canExtra(run, n)) {
        run.followCount++;
        run.cur = { door: cur.door, type: 'follow', rule: 'then', q: [cur.pendingThen] };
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
        run.cur = { door: cur.door, type: 'follow', rule: hit.rule.id, q: [fill(hit.rule.say[0], v)], pendingThen: hit.rule.then ? fill(hit.rule.then, v) : '' };
        if (hit.rule.covers) cover(run, hit.rule.covers);
        return { done: false, cur: run.cur };
      }
      var thenText = cur.type === 'door' ? thenOf(K, cur.door, run) : '';
      if (thenText) {
        run.followCount++;
        run.cur = { door: cur.door, type: 'follow', rule: 'then', q: [thenText] };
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
            run.cur = { door: cur.door, type: 'follow', rule: 'echo', echo: phrase, q: [fill(tpl, Object.assign({}, run.vars, { echo: phrase }))] };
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
    run.cur = { door: cur.door, type: 'follow', rule: ruleId, q: [text] };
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
      var ld = K.doors[run.last];
      run.cur = { door: run.last, type: 'last', rule: '', q: lines([S.say.last, askOf(K, run.last, run)]) };
    } else {
      var dk = run.doors[run.di];
      run.cur = { door: dk, type: 'door', rule: '', q: [askOf(K, dk, run)] };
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
