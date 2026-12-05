/* 국어하니 · 만약에 · 넣어지지 않는 낱말. functions/api/_lib/words.js 의 한국어 목록에서
   욕설·폭력·성적인 말·마약만 옮겼다.
   "보지 않는다", "불이 꺼져", "고문 선생님" 처럼 평범한 글에 섞이기 쉬운 말과 실존 인물 이름은 뺐다.
   걸러야 할 낱말이 다른 낱말 속에 든 경우는 덜 잡는다.
   - OK_AFTER: 낱말마다 "이 말이 뒤따르면 괜찮다"(시발 + 점, 역, 택시 …). 띄어쓰기를 뺀 글에서 본다.
   - 두 글자 이하 낱말은 앞이 글머리·빈칸·글자 아닌 것이고, 뒤가 글끝·빈칸·글자 아닌 것이거나 조사·어미일 때만 잡는다.
   - 세 글자 이상은 글 속 어디에 있어도 잡는다(띄어쓰기 사이사이 빈칸은 무시).
   서버 functions/api/_lib/words.js 와 같은 규칙이다. 걸리면 칸이 흔들리고 칸 아래에 안내 한 줄이 잠깐 뜬다. */
(function (root) {
  var App = (root.App = root.App || {});
  var W = (App.world = App.world || {});

  var BLOCK_KO = [
    '씨발', '시발', 'ㅅㅂ', '병신', '지랄', '새끼', '썅', '존나', '좆', '미친놈', '닥쳐', '엠창', '느금',
    '죽여', '죽인', '살인', '자살', '자해', '학살', '피투성', '시체', '총기', '폭탄', '테러', '칼로찌',
    '섹스', '야동', '포르노', '젖가슴', '알몸', '누드', '강간', '성폭', '변태',
    '마약', '히틀러', '나치', '일베',
    '개새끼', '씨발놈', '씨발년', '시발놈', '시발년', '병신새끼', '미친새끼', '대마초'
  ];
  var EDU = ['예방', '방지', '퇴치', '교육', '반대', '금지', '신고'];
  var OK_AFTER = {
    '시발': ['점', '역', '택시', '약', '지'],
    '씨발': ['점', '역'],
    '새끼': ['고양이', '강아지', '오리', '돼지', '손가락', '발가락', '새', '곰', '토끼', '사자', '호랑이', '늑대', '여우', '염소', '양', '말', '소', '쥐', '펭귄', '거북', '악어', '고래', '물고기', '제비'],
    '개새끼': ['손가락', '발가락'],
    '폭탄': ['주', '세일', '할인', '머리', '돌리기'].concat(EDU),
    '변태': ['곤충', '과정'],
    '마약': EDU.concat(['탐지견']),
    '자살': EDU,
    '자해': EDU,
    '학살': EDU,
    '강간': EDU,
    '성폭': EDU,
    '테러': EDU,
    '총기': ['류']
  };
  /* 두 글자 이하 낱말 뒤에 붙어도 그 낱말로 보는 조사·어미 */
  var FOLLOW = ['이', '가', '은', '는', '을', '를', '의', '도', '만', '아', '야', '에', '로', '랑', '과', '와', '들', '같', '처럼', '한테', '에게', '까지', '부터', '하', '해', '했', '한', '할', '함', '네', '냐', '나', '다', '라', '군', '줘', '버', '당'];

  function esc(c) {
    return c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
  function isHan(ch) {
    return !!ch && /[가-힣]/.test(ch);
  }
  var res = {};
  function re(w) {
    if (!res[w]) res[w] = new RegExp(Array.from(w.toLowerCase()).map(esc).join('\\s*'), 'g');
    res[w].lastIndex = 0;
    return res[w];
  }

  function blocked(t) {
    var s = String(t == null ? '' : t).toLowerCase();
    if (!s.trim()) return false;
    for (var i = 0; i < BLOCK_KO.length; i++) {
      var w = BLOCK_KO[i];
      var short = Array.from(w).length <= 2;
      var rx = re(w);
      var m;
      while ((m = rx.exec(s))) {
        var rest = s.slice(m.index + m[0].length);
        var flat = rest.replace(/\s+/g, '');
        var oks = OK_AFTER[w];
        if (oks && oks.some(function (o) { return flat.indexOf(o) === 0; })) continue;
        if (short) {
          if (m.index > 0 && isHan(s.charAt(m.index - 1))) continue;
          if (isHan(rest.charAt(0)) && !FOLLOW.some(function (f) { return rest.indexOf(f) === 0; })) continue;
        }
        return true;
      }
    }
    return false;
  }

  W.words = { BLOCK_KO: BLOCK_KO, OK_AFTER: OK_AFTER, FOLLOW: FOLLOW, blocked: blocked };
})(typeof window !== 'undefined' ? window : globalThis);
