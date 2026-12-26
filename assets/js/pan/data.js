/* ── 넘겨 보는 문학 판 자료(index.html) ── 자료만 보태면 판이 늘어난다. 처음 여섯 판은 이 파일, 나머지는 data-beat·data-next·data-reply.js.
   판을 보태거나 글을 고친 뒤에는: order.js 에 자리 넣기 → node tools/pan-test.mjs → python tools/pan-build.py(글꼴 다시 추리기)

   모든 판   id · kind('beat' 박자 타기 | 'next' 다음 말 | 'reply' 받아치기) · title · author · ref(원문 대조용 출처) · bg fg ac(바탕·글자·강조색)
             font('sans' | 'serif' | 'brush') · fw(굵기) · hook(목록 타일에 크게 보일 구절. 빈칸은 ___, 줄바꿈은 \n) · link(판이 끝나면 나오는 묻기·읽기 링크)
   beat      pages: 쪽마다 bpm · accel(쪽 끝 bpm. 찍을수록 빨라진다) · one(줄을 꺾지 않는다) · pat(북 장단. '쉬'는 소리 없는 박) · lines. 줄 앞 '>' 는 북이 메기는 줄(저절로 찍힌다)
             낱말 뒤 |fx : light heavy soft hammer(두 번 쾅) open(창 열림, sky·skyFg 색) acc(강조색) shake grow fly stretch hush(북이 한 마디 멈춤)
             shatter scatter bounce flow fall spin strike pile bleed
   next      lead(앞말) + 빈칸 + tail(뒷말. '(이)란'처럼 적으면 받침이 있을 때만 '이'가 붙는다. 시는 lead·tail 에 \n 으로 행을 적는다) · orig(원문 말) · opts 넷(원문 하나 + 새로 쓴 셋) · cmpFrom(원문 줄을 보일 때 시작할 말)
             scene 'glyph' 의 mode: fall flow grow scatter pile bleed bounce strike rise shake, v: ch(뿌릴 글자. 없으면 고른 말) n(개수) size sp(빠르기) dir col('fg' | 'ac' | #색) wave stick
   reply     npc · me · tones(말투 셋) · tfx(말투마다 움직임) · voice(목소리 높이) · start · r1~r3 · nudge(대답이 없을 때) · orig(끝에 보이는 원문). r1~r3 과 nudge 는 새로 쓴 대사 */
window.PANS = [
  {
    id: 'unsu', hook: '비가 ___ 내리었다.', link: { t: '김 첨지에게 묻기', href: 'ask.html#/ask/unsu-kim' }, kind: 'next', title: '운수 좋은 날', author: '현진건',
    src: 'ask/works.js unsu u01', font: 'serif', fw: 600,
    bg: '#87929B', fg: '#0D1317', ac: '#FFFFFF', rain: '#D9DFE3', scene: 'rain',
    lead: '새침하게 흐린 품이 눈이 올 듯하더니 눈은 아니 오고 얼다가 만 비가',
    tail: ' 내리었다.', orig: '추적추적', cmpFrom: '얼다가',
    opts: [
      { w: '추적추적', mode: 'drip' }, { w: '부슬부슬', mode: 'mist' },
      { w: '쫙쫙', mode: 'pour' }, { w: '슬금슬금', mode: 'sneak' },
    ],
  },
  {
    id: 'dongbaek', hook: '느 집엔 이거 없지?', link: { t: '점순이에게 묻기', href: 'ask.html#/ask/dongbaek-jom' }, kind: 'reply', title: '동백꽃', author: '김유정',
    src: 'ask/works.js dongbaek d03', font: 'sans', fw: 900,
    bg: '#F3C00C', fg: '#1A1305', ac: '#D3241B',
    npc: '점순이', me: '나', tones: ['능청', '버럭', '시치미'], voice: 760,
    start: { t: '느 집엔 이거 없지?', fx: 'smug' },
    r1: {
      me: { 능청: '우리 감자는 아직 땅속에서 자는 중이다.', 버럭: '있다! 우리 집 감자가 느 집 거보다 굵다!', 시치미: '감자? 그게 뭐냐. 처음 보는 돌멩이다.' },
      npc: { 능청: { t: '자는 감자 깨우느니 이거나 얼른 먹어 버려.', fx: 'smug' }, 버럭: { t: '굵기는. 느 집 감자도 우리 집 땅에서 나잖니?', fx: 'sly' }, 시치미: { t: '돌멩이를 이렇게 더운 김 나게 굽는 집 봤니?', fx: 'huff' } },
    },
    r2: {
      능청: {
        me: { 능청: '먹으면 남이 다 알지. 배가 불룩해지니까.', 버럭: '남 일하는 데 와서 웬 쌩이질이냐!', 시치미: '누가 감자 달랬니? 난 울타리랑 얘기 중이다.' },
        npc: { 능청: { t: '그럼 다 먹고 울타리 뒤에 숨어 있으면 되지.', fx: 'sly' }, 버럭: { t: '쌩이질은 무슨. 감자 주는 게 쌩이질이냐?', fx: 'shout' }, 시치미: { t: '울타리가 뭐래? 감자 받으래지?', fx: 'smug' } },
      },
      버럭: {
        me: { 능청: '그러니까 이 감자도 원래 우리 거다.', 버럭: '땅 얘기는 왜 해! 감자 얘기 하다가!', 시치미: '땅? 느 집에 땅이 있었니? 처음 듣는다.' },
        npc: { 능청: { t: '어이구, 별 억지를 다 쓴다. 그래서 먹을 거니?', fx: 'huff' }, 버럭: { t: '소리만 크지. 감자는 받을 거지?', fx: 'smug' }, 시치미: { t: '느 집 사람들은 다 그렇게 모르쇠니?', fx: 'sly' } },
      },
      시치미: {
        me: { 능청: '봤다. 느 집이 지금 그러고 있잖니.', 버럭: '뜨거운 걸 왜 남의 턱밑에 들이대!', 시치미: '난 돌은 안 먹는다. 이가 약하다.' },
        npc: { 능청: { t: '봤으면 구경값을 해야지. 하나 먹어.', fx: 'smug' }, 버럭: { t: '턱밑에 대야 먹지, 발밑에 대니?', fx: 'shout' }, 시치미: { t: '이 약한 애가 지게막대기는 잘도 휘두르더라.', fx: 'sly' } },
      },
    },
    r3: {
      me: { 능청: '그럼 그 감자, 우리 닭이나 줘라.', 버럭: '됐다! 난 일하느라 바쁘다!', 시치미: '근데 너 누구더라?' },
      npc: { 능청: { t: '느 닭은 우리 닭한테 쪼이기나 해!', fx: 'shout' }, 버럭: { t: '바쁘긴. 울타리는 한여름에나 하지.', fx: 'huff' }, 시치미: { t: '삼 년을 보고도 몰라? 얼굴 똑똑히 봐라!', fx: 'shout' } },
    },
    nudge: ['왜 대꾸가 없니? 감자 식는다.', '고개라도 좀 돌려 봐라.'],
    orig: [
      { who: '점순이', t: '느 집엔 이거 없지?' },
      { who: '점순이', t: '너 봄 감자가 맛있단다.' },
      { who: '나', t: '난 감자 안 먹는다. 너나 먹어라.' },
    ],
  },
  {
    id: 'changnae', hook: '이 내 가슴에 창 내고자', kind: 'beat', title: '창 내고자 창을 내고자', author: '작자 미상',
    src: 'data/literature-2.js changnae lines', font: 'brush', fw: 400,
    bg: '#0B0B0B', fg: '#FFE300', ac: '#5CC6FF', sky: '#5CC6FF', skyFg: '#0B0B0B',
    pages: [
      { bpm: 96, pat: ['덩', '덕', '쿵', '덕'], lines: ['창|acc 내고자 창을|acc 내고자 이 내 가슴에 창|acc 내고자'] },
      { bpm: 168, pat: ['덩', '덕', '덕', '덕'], lines: ['고모장지 세살장지 들장지 열장지 암돌쩌귀 수톨쩌귀 배목걸새'] },
      { bpm: 108, pat: ['덩', '덕', '쿵', '덕'], lines: ['크나큰 장도리로 뚝딱|hammer 박아|heavy 이 내 가슴에 창|acc 내고자'] },
      { bpm: 76, pat: ['덩', '덕', '덕'], lines: ['이따금 하 답답할 제면 여닫아|open 볼까 하노라'] },
    ],
  },
  {
    id: 'bombom', hook: '성례구 뭐구 미처 자라야지!', link: { t: '장인님에게 묻기', href: 'ask.html#/ask/bombom-jang' }, kind: 'reply', title: '봄봄', author: '김유정',
    src: 'ask/works.js bombom bo01, bo12', font: 'sans', fw: 900,
    bg: '#17853D', fg: '#FFFFFF', ac: '#FFE14A',
    npc: '장인님', me: '나', tones: ['능청', '버럭', '애원'], voice: 300,
    start: { t: '이 자식아! 성례구 뭐구 미처 자라야지!', fx: 'shout' },
    r1: {
      me: { 능청: '그럼 제가 좀 줄어들까유? 키 맞춰서.', 버럭: '삼 년 일곱 달이유! 그새 송아지도 컸어유!', 애원: '장인님, 물동이는 제가 다 일게유.' },
      npc: { 능청: { t: '줄긴 뭘 줄어, 이 자식아. 일이나 해!', fx: 'shout' }, 버럭: { t: '송아지허구 사람이 같으냐, 이 자식아!', fx: 'shout' }, 애원: { t: '물동이허구 키허구 무슨 상관이냐?', fx: 'huff' } },
    },
    r2: {
      능청: {
        me: { 능청: '일 많이 하면 등이 굽어유. 그럼 키가 맞지유.', 버럭: '일은 삼 년 넘게 했어유! 그러니 성례를!', 애원: '일은 할 테니 점순이 크라구 좀 빌어 주슈.' },
        npc: { 능청: { t: '등 굽은 사위를 데려다 뭐에 쓰냐!', fx: 'shout' }, 버럭: { t: '삼 년 넘게 밥도 먹었잖어! 그건 셈 안 하냐?', fx: 'shout' }, 애원: { t: '서낭당엔 왜? 이 자식이 돌을 또 쌓았냐?', fx: 'huff' } },
      },
      버럭: {
        me: { 능청: '그럼 점순이한테두 풀을 좀 먹여 볼까유?', 버럭: '그럼 품삯이라두 쳐 주슈! 고향 갈래유!', 애원: '소 말구 저 좀 봐 주슈. 저두 일 잘해유.' },
        npc: { 능청: { t: '풀 먹구 크면 그게 염소지 사람이냐!', fx: 'shout' }, 버럭: { t: '품삯은 무슨, 밥 먹인 건 어쩌구!', fx: 'shout' }, 애원: { t: '소는 말이라두 잘 듣지. 넌 대들기만 해!', fx: 'huff' } },
      },
      애원: {
        me: { 능청: '동이가 무거워서 키가 못 크는 거지유.', 버럭: '상관이 있으니까 키가 안 크지유!', 애원: '그럼 장모님 키는 어떻게 된 거래유?' },
        npc: { 능청: { t: '그럼 니가 이고 다녀서 니 키는 줄었냐?', fx: 'sly' }, 버럭: { t: '고것이 니 목청만큼만 컸어두 벌써 성례다!', fx: 'shout' }, 애원: { t: '장모 얘긴 왜 꺼내, 이 자식아!', fx: 'shout' } },
      },
    },
    r3: {
      me: { 능청: '아이구 배야! 오늘은 일 못 하겄어유.', 버럭: '구장님한테 가유! 판단 받아유!', 애원: '올 가을엔 꼭이지유? 꼭이유?' },
      npc: { 능청: { t: '밥은 고봉으루 먹구 무슨 배탈이여!', fx: 'shout' }, 버럭: { t: '구장이 뭘 알어! 구장두 내 땅 부쳐!', fx: 'huff' }, 애원: { t: '그려, 그려. 고것이 크기만 하면 말여.', fx: 'sly' } },
    },
    nudge: ['왜 대답이 없어, 이 자식아!', '멍하니 섰지 말구 말을 해!'],
    orig: [
      { who: '장인님', t: '이 자식아! 성례구 뭐구 미처 자라야지!' },
      { who: '장인님', t: '글쎄, 이자식아! 내가 크질 말라구 그랬니. 왜 날 보구 떼냐?' },
    ],
  },
  {
    id: 'seosi', hook: '별이 바람에 ___.', link: { t: '전문 읽기', href: 'ask.html#/read/seosi' }, kind: 'next', title: '서시', author: '윤동주',
    src: 'ask/works.js seosi s5', font: 'serif', fw: 700,
    bg: '#1430B0', fg: '#FFFFFF', ac: '#FFE45C', scene: 'stars',
    lead: '오늘 밤에도 별이 바람에', tail: '.', orig: '스치운다',
    opts: [
      { w: '스치운다', mode: 'brush' }, { w: '흔들린다', mode: 'sway' },
      { w: '날아간다', mode: 'fly' }, { w: '간지럽다', mode: 'tickle' },
    ],
  },
  {
    id: 'jindallae', hook: '나 보기가 역겨워\n가실 때에는', link: { t: '전문 읽기', href: 'ask.html#/read/jindallae' }, kind: 'beat', title: '진달래꽃', author: '김소월',
    src: 'ask/works.js jindallae j1, j3', font: 'serif', fw: 500,
    bg: '#A50E46', fg: '#FFE4EE', ac: '#FFD84A',
    pages: [
      { bpm: 72, pat: ['덩', '덕', '덕'], lines: ['나 보기가 역겨워', '가실 때에는', '말없이|soft 고이|soft 보내드리오리다.'] },
      { bpm: 72, pat: ['덩', '덕', '덕'], lines: ['가시는 걸음 걸음', '놓인 그 꽃을|acc', '사뿐히|light 즈려밟고|heavy 가시옵소서.'] },
    ],
  },
];
