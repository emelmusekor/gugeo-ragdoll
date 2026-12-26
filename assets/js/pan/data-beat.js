/* ── 넘겨 보는 문학 판 자료: 박자 타기 20판 ── 형식은 data.js 머리말.
   원문 글자(lines 의 낱말, hook)는 출처에서 가져왔다. 시는 널리 쓰이는 현대 표기(출처는 tools/pan-src/*.txt 첫 줄). 고치면 node tools/pan-test.mjs 로 원문 대조를 다시 한다.
   ref: 원문 대조용 출처({ f } 는 tools/pan-src/<f>.txt, { site, id } 는 사이트 작품·문학 자료). 화면에는 쓰지 않는다. */
window.PANS.push(
  {
    id: 'nalgae', kind: 'beat', title: '날개', author: '이상',
    ref: [{ f: 'isang_nalgae' }, { f: 'now_nalgae' }], font: 'sans', fw: 900,
    bg: '#111111', fg: '#F2F2F2', ac: '#FF5A3C',
    hook: '날자. 날자. 날자. 한 번만 더 날자꾸나.',
    pages: [
      { bpm: 150, pat: ['덩', '덕', '덕', '덕'], lines: ['온갖 유리와 강철과 대리석과 지폐와 잉크가 부글부글|shake 끓고 수선을 떨고 하는 것 같은 찰나!|acc'] },
      { bpm: 56, pat: ['덩', '쉬', '쉬', '덕'], lines: ['나는 불현듯 겨드랑이가 가렵다.|shake'] },
      { bpm: 84, accel: 160, pat: ['덩', '덕', '덩', '덕'], lines: ['날개야 다시 돋아라.|grow', '날자. 날자. 날자.', '한 번만 더 날자꾸나.', '한 번만 더 날아 보자꾸나.|fly'] },
    ],
  },
  {
    id: 'shirt', link: { t: '창남이에게 묻기', href: 'ask.html#/ask/mannyeon-changnam' }, kind: 'beat', title: '만년 샤쓰', author: '방정환',
    ref: [{ site: 'works', id: 'mannyeon' }], font: 'sans', fw: 900,
    bg: '#1F4FD1', fg: '#FFFFFF', ac: '#FFE066',
    hook: '선생님, 만년 셔츠도 좋습니까?',
    pages: [
      { bpm: 112, pat: ['덩', '덕', '쿵', '덕'], lines: ['>전 후열 모두 웃옷 벗어!', '>한창남! 왜 웃옷을 안 벗나?', '선생님, 만년 셔츠도 좋습니까?', '>무엇? 만년 셔츠? 만년 셔츠란 무어야?', '매, 매, 맨몸|stretch 말씀입니다.', '>벗어랏!|hush'] },
      { bpm: 84, pat: ['덩', '덕', '덕'], lines: ['>한창남! 왜 셔츠를 안 입었니?', '없어서 못 입었습니다.|soft'] },
      { bpm: 72, pat: ['덩', '쉬', '쿵', '쉬'], lines: ['만년 셔츠!|grow'] },
    ],
  },
  {
    id: 'palbok', kind: 'beat', title: '팔복', author: '윤동주',
    ref: [{ f: 'now_palbok' }], font: 'serif', fw: 700,
    bg: '#0E0E10', fg: '#DADADA', ac: '#FFFFFF',
    hook: '슬퍼하는 자는 복이 있나니',
    pages: [
      { bpm: 80, accel: 168, one: 1, pat: ['덩', '덕', '덕', '덕'], lines: ['슬퍼하는 자는 복이 있나니', '슬퍼하는 자는 복이 있나니', '슬퍼하는 자는 복이 있나니', '슬퍼하는 자는 복이 있나니', '슬퍼하는 자는 복이 있나니', '슬퍼하는 자는 복이 있나니', '슬퍼하는 자는 복이 있나니', '슬퍼하는 자는 복이|acc 있나니'] },
      { bpm: 40, pat: ['덩', '쉬', '쉬'], lines: ['저희가|hush 영원히|stretch 슬플|fall 것이오.'] },
    ],
  },
  {
    id: 'bandi', kind: 'beat', title: '반딧불', author: '윤동주',
    ref: [{ f: 'now_bandi' }], font: 'sans', fw: 800,
    bg: '#0B1A3A', fg: '#EAF27A', ac: '#7CF7C9',
    hook: '달조각을 주우러\n숲으로 가자.',
    pages: [
      { bpm: 104, pat: ['덩', '쉬', '덕', '덕'], lines: ['가자|bounce 가자|bounce 가자', '숲으로 가자', '달조각을 주우러', '숲으로 가자.'] },
      { bpm: 60, pat: ['덩', '쉬', '덕'], lines: ['그믐밤 반딧불은', '부서진|shatter 달조각,|acc'] },
      { bpm: 104, accel: 152, pat: ['덩', '쉬', '덕', '덕'], lines: ['가자 가자 가자', '숲으로 가자', '달조각을 주우러', '숲으로 가자.|fly'] },
    ],
  },
  {
    id: 'chohon', kind: 'beat', title: '초혼', author: '김소월',
    ref: [{ f: 'now_chohon' }], font: 'serif', fw: 800,
    bg: '#3B0A0A', fg: '#FFE9E1', ac: '#FF8A6B',
    hook: '산산이 부서진\n이름이여!',
    pages: [
      { bpm: 88, pat: ['덩', '덕', '쿵', '덕'], lines: ['산산이|shatter 부서진 이름이여!', '허공중에|scatter 헤어진 이름이여!', '불러도 주인 없는 이름이여!', '부르다가 내가 죽을 이름이여!'] },
      { bpm: 60, pat: ['덩', '쉬', '덕'], lines: ['심중에 남아 있는 말 한마디는', '끝끝내 마저 하지 못하였구나.'] },
      { bpm: 100, accel: 144, pat: ['덩', '덕', '덩', '덕'], lines: ['사랑하던 그 사람이여!', '사랑하던 그 사람이여!|grow'] },
    ],
  },
  {
    id: 'gail', kind: 'beat', title: '가는 길', author: '김소월',
    ref: [{ f: 'now_gail' }], font: 'serif', fw: 600,
    bg: '#2E3A1F', fg: '#F1F5E6', ac: '#FFB547',
    hook: '그립다\n말을 할까\n하니 그리워',
    pages: [
      { bpm: 60, pat: ['덩', '쉬', '쉬', '덕'], lines: ['그립다', '말을 할까', '하니|hush 그리워'] },
      { bpm: 60, pat: ['덩', '쉬', '쉬', '덕'], lines: ['그냥 갈까', '그래도', '다시 더 한 번……|stretch'] },
      { bpm: 112, accel: 168, pat: ['덩', '덕', '덕', '덕'], lines: ['저 산에도 까마귀, 들에 까마귀,', '서산에는 해 진다고', '지저귑니다.'] },
      { bpm: 168, pat: ['덩', '덕', '덕', '덕'], lines: ['앞 강물, 뒷 강물,', '흐르는 물은', '어서 따라오라고 따라가자고', '흘러도 연달아 흐릅디다려.|flow'] },
    ],
  },
  {
    id: 'geumjandi', kind: 'beat', title: '금잔디', author: '김소월',
    ref: [{ f: 'now_geumjandi' }], font: 'sans', fw: 800,
    bg: '#0F5132', fg: '#FFFFFF', ac: '#FFE066',
    hook: '잔디,\n잔디,\n금잔디,',
    pages: [
      { bpm: 72, pat: ['덩', '덕', '쉬'], lines: ['잔디,|bounce', '잔디,|bounce', '금잔디,|acc', '심심산천에 붙는|bleed 불은', '가신 님 무덤가에 금잔디.'] },
      { bpm: 100, accel: 150, pat: ['덩', '덕', '덩', '덕'], lines: ['봄이 왔네, 봄빛이 왔네.', '버드나무 끝에도 실가지에.', '봄빛이 왔네, 봄날이 왔네,', '심심산천에도 금잔디에.|grow'] },
    ],
  },
  {
    id: 'bae', kind: 'beat', title: '떠나가는 배', author: '박용철',
    ref: [{ f: 'now_bae' }], font: 'sans', fw: 900,
    bg: '#0A3D62', fg: '#FFFFFF', ac: '#FFB3A7',
    hook: '나 두 야 간다',
    pages: [
      { bpm: 100, pat: ['덩', '쉬', '덕', '덩', '쉬', '덕', '덕', '쉬'], lines: ['나 두 야 간다', '나의 이 젊은 나이를', '눈물로야 보낼 거냐', '나 두 야 가련다'] },
      { bpm: 72, pat: ['덩', '덕', '덕'], lines: ['아늑한 이 항군들 손쉽게야 버릴 거냐', '안개같이 물 어린|bleed 눈에도 비치나니'] },
      { bpm: 100, accel: 140, pat: ['덩', '쉬', '덕', '덩', '쉬', '덕', '덕', '쉬'], lines: ['나 두 야 가련다', '나의 이 젊은 나이를', '눈물로야 보낼 거냐', '나 두 야 간다|flow'] },
    ],
  },
  {
    id: 'ome', kind: 'beat', title: '오-매 단풍 들것네', author: '김영랑',
    ref: [{ f: 'now_ome' }], font: 'brush', fw: 400,
    bg: '#8E1B12', fg: '#FFF4E8', ac: '#FFD23F',
    hook: '오-매\n단풍 들것네',
    pages: [
      { bpm: 72, pat: ['덩', '덕', '덕'], lines: ['오-매|stretch 단풍 들것네', '장광에 골붉은 감잎 날러오아|fall', '누이는 놀란 듯이 치어다보며', '오-매 단풍 들것네'] },
      { bpm: 66, pat: ['덩', '쉬', '덕'], lines: ['추석이 내일모레 기둘리니', '바람이 잦이어서 걱정이리', '누이의 마음아 나를 보아라'] },
      { bpm: 96, pat: ['덩', '덕', '덕'], lines: ['오-매|stretch 단풍 들것네|bleed'] },
    ],
  },
  {
    id: 'dukkeobi', kind: 'beat', title: '두꺼비 파리를 물고', author: '작자 미상',
    ref: [{ site: 'lit', id: 'dukkeobi' }], font: 'sans', fw: 900,
    bg: '#245C1A', fg: '#FFFFFF', ac: '#FFE14A',
    hook: '두꺼비 파리를 물고',
    pages: [
      { bpm: 84, pat: ['덩', '덕', '쿵', '덕'], lines: ['두꺼비 파리를 물고 두엄 위에 치달아 앉아'] },
      { bpm: 112, accel: 176, pat: ['덩', '덕', '덕', '덕'], lines: ['건넌 산 바라보니 백송골이 떠 있거늘 가슴이|shake 끔찍하여 풀떡 뛰어 내닫다가 두엄 아래 자빠지거고|fall'] },
      { bpm: 64, pat: ['덩', '쉬', '쿵', '덕'], lines: ['모쳐라|hush 날랜 나일망정 어혈질 뻔하괘라|hammer'] },
    ],
  },
  {
    id: 'hayeo', kind: 'beat', title: '하여가·단심가', author: '이방원·정몽주',
    ref: [{ site: 'lit', id: 'hayeo' }, { site: 'lit', id: 'dansim' }], font: 'serif', fw: 800,
    bg: '#1B1B2F', fg: '#F3F3F3', ac: '#FF6B81',
    hook: '이 몸이 죽고 죽어\n일백 번 고쳐 죽어',
    pages: [
      { bpm: 84, pat: ['덩', '덕', '덕'], lines: ['>이런들 어떠하며 저런들 어떠하리', '이 몸이 죽고|fall 죽어 일백 번 고쳐 죽어', '>만수산 드렁칡이 얽혀진들|spin 어떠하리', '백골이 진토 되어 넋이라도 있고 없고', '>우리도 이같이 얽혀져 백 년까지 누리리라', '임 향한 일편단심이야|acc 가실 줄이 있으랴|hammer'] },
    ],
  },
  {
    id: 'bingjang', link: { t: '장인님에게 묻기', href: 'ask.html#/ask/bombom-jang' }, kind: 'beat', title: '봄봄', author: '김유정',
    ref: [{ site: 'works', id: 'bombom' }], font: 'sans', fw: 900,
    bg: '#5B2A86', fg: '#FFFFFF', ac: '#FFE14A',
    hook: '빙장님! 빙장님! 빙장님!',
    pages: [
      { bpm: 120, pat: ['덩', '덕', '쿵', '덕'], lines: ['빙장님! 빙장님! 빙장님!', '>이자식! 잡아먹어라, 잡아먹어!', '아! 아! 할아버지!|shake 살려줍쇼, 할아버지!'] },
      { bpm: 130, accel: 190, pat: ['덩', '덕', '덕', '덕'], lines: ['>아! 아! 이놈아! 놔라, 놔.', '할아버지! 놔라, 놔, 놔, 놔, 놔라.|shake'] },
      { bpm: 60, pat: ['덩', '쉬', '덕', '쉬'], lines: ['>애 점순아! 점순아!', '에그머니!|hush 이 망할 게 아버지 죽이네!|grow'] },
    ],
  },
  {
    id: 'geunal', kind: 'beat', title: '그날이 오면', author: '심훈',
    ref: [{ f: 'now_geunal' }], font: 'sans', fw: 900,
    bg: '#0D3B66', fg: '#FFFFFF', ac: '#F4D35E',
    hook: '삼각산이 일어나 더덩실 춤이라도 추고',
    pages: [
      { bpm: 92, pat: ['덩', '덕', '쿵', '덕'], lines: ['그날이 오면, 그날이 오면은'] },
      { bpm: 110, accel: 150, pat: ['덩', '덕', '덩', '덕'], lines: ['삼각산이 일어나 더덩실|bounce 춤이라도 추고,', '한강물이 뒤집혀|spin 용솟음칠 그날이'] },
      { bpm: 80, pat: ['덩', '쉬', '덕'], lines: ['이 목숨이 끊기기|hush 전에', '와 주기만 할 양이면'] },
      { bpm: 104, pat: ['덩', '덕', '쿵', '덕'], lines: ['그날이 와서, 오오 그날이 와서', '육조 앞 넓은 길을 울며 뛰며 뒹굴어도|spin', '그래도 넘치는 기쁨에 가슴이 미어질|grow 듯하거든'] },
    ],
  },
  {
    id: 'hyangsu', link: { t: '전문 읽기', href: 'ask.html#/read/hyangsu' }, kind: 'beat', title: '향수', author: '정지용',
    ref: [{ f: 'now_hyangsu' }], font: 'serif', fw: 600,
    bg: '#3E2C1C', fg: '#F7EBDC', ac: '#F2B134',
    hook: '얼룩백이 황소가\n해설피 금빛 게으른\n울음을 우는 곳,',
    pages: [
      { bpm: 76, pat: ['덩', '쉬', '덕'], lines: ['얼룩백이 황소가', '해설피 금빛 게으른|stretch 울음을 우는 곳,'] },
      { bpm: 150, pat: ['덩', '덕', '덩', '덕'], lines: ['비인 밭에 밤바람 소리 말을 달리고,|flow'] },
      { bpm: 60, pat: ['덩', '쉬', '쉬'], lines: ['그곳이|hush 차마 꿈엔들 잊힐 리야.|stretch'] },
    ],
  },
  {
    id: 'dongji', kind: 'beat', title: '동짓달 기나긴 밤을', author: '황진이',
    ref: [{ site: 'lit', id: 'dongji' }], font: 'serif', fw: 700,
    bg: '#1E2A5A', fg: '#EDEFF7', ac: '#FF9EC7',
    hook: '한 허리를 베어 내어',
    pages: [
      { bpm: 66, pat: ['덩', '쉬', '덕'], lines: ['동짓달 기나긴|stretch 밤을', '한 허리를 베어|strike 내어'] },
      { bpm: 92, pat: ['덩', '덕', '덕'], lines: ['춘풍 이불 아래', '서리서리|spin 넣었다가'] },
      { bpm: 76, accel: 100, pat: ['덩', '덕', '덕'], lines: ['어른 님 오신 날 밤이거든', '구뷔구뷔 펴리라|stretch'] },
    ],
  },
  {
    id: 'narut', kind: 'beat', title: '나룻배와 행인', author: '한용운',
    ref: [{ f: 'yongun_narut' }], font: 'serif', fw: 600,
    bg: '#0F4C5C', fg: '#FFFFFF', ac: '#FFC857',
    hook: '나는 나룻배\n당신은 행인',
    pages: [
      { bpm: 66, pat: ['덩', '덕', '덕'], lines: ['>나는 나룻배', '당신은 행인', '당신은 흙발로 나를 짓밟습니다|heavy', '>나는 당신을 안고 물을 건너갑니다|flow'] },
      { bpm: 66, pat: ['덩', '덕', '덕'], lines: ['당신은 물만 건너면 나를 돌아보지도|stretch 않고 가십니다그려', '>나는 나룻배', '당신은 행인|hush'] },
    ],
  },
  {
    id: 'bsagam', kind: 'beat', title: 'B사감과 러브레터', author: '현진건',
    ref: [{ f: 'jingeon_bsagam' }], font: 'sans', fw: 900,
    bg: '#AD1457', fg: '#FFFFFF', ac: '#FFF176',
    hook: '나의 천사, 나의 하늘, 나의 여왕,',
    pages: [
      { bpm: 92, pat: ['덩', '덕', '쿵', '덕'], lines: ['>난 싫어요. 당신 같은 사내는 난 싫어요.'] },
      { bpm: 112, accel: 176, pat: ['덩', '덕', '덕', '덕'], lines: ['나의 천사, 나의 하늘, 나의 여왕, 나의 목숨, 나의 사랑,', '나를 살려|shake 주어요, 나를 구해 주어요.'] },
      { bpm: 72, pat: ['덩', '덕', '덕'], lines: ['정 말씀이야요? 나를 그렇게 사랑하셔요?', '당신의 목숨같이 나를 사랑하셔요?', '나를,|stretch 이 나를.|grow'] },
      { bpm: 60, pat: ['덩', '쉬', '쉬', '덕'], lines: ['>에그머니|hush 저게 웬일이냐!'] },
    ],
  },
  {
    id: 'sewol', kind: 'beat', title: '세월이 가면', author: '박인환',
    ref: [{ f: 'pih_sewol' }], font: 'sans', fw: 500,
    bg: '#264653', fg: '#FFFFFF', ac: '#F4A261',
    hook: '그의 눈동자 입술은 내 가슴에 있어',
    pages: [
      { bpm: 80, pat: ['덩', '덕', '덕'], lines: ['지금 그 사람의 이름은 잊었지만', '그의 눈동자 입술은', '내 가슴에 있어.'] },
      { bpm: 72, pat: ['덩', '덕', '덕'], lines: ['나뭇잎은 떨어지고|fall', '나뭇잎은 흙이 되고|pile', '나뭇잎에 덮여서', '우리들 사랑이 사라진다|scatter 해도'] },
      { bpm: 60, pat: ['덩', '덕', '덕'], lines: ['지금 그 사람 이름은 잊었지만', '그의 눈동자 입술은', '내 가슴에 있어', '내 서늘한 가슴에 있건만|hush'] },
    ],
  },
  {
    id: 'cheongpodo', link: { t: '전문 읽기', href: 'ask.html#/read/cheongpodo' }, kind: 'beat', title: '청포도', author: '이육사',
    ref: [{ f: 'now_cheongpodo' }], font: 'serif', fw: 600,
    bg: '#1E5631', fg: '#F1FAEE', ac: '#C7F464', sky: '#9ED8FF', skyFg: '#0B2A44',
    hook: '내 고장 칠월은\n청포도가 익어 가는 시절',
    pages: [
      { bpm: 72, pat: ['덩', '덕', '덕'], lines: ['내 고장 칠월은', '청포도가 익어 가는 시절'] },
      { bpm: 96, pat: ['덩', '덕', '덩', '덕'], lines: ['이 마을 전설이 주저리주저리|pile 열리고', '먼 데 하늘이 꿈꾸며 알알이 들어와 박혀|hammer'] },
      { bpm: 80, pat: ['덩', '덕', '덕'], lines: ['하늘 밑 푸른 바다가 가슴을 열고|open', '흰 돛단배가 곱게 밀려서|flow 오면'] },
    ],
  },
  {
    id: 'hongsi', kind: 'beat', title: '홍시', author: '정지용',
    ref: [{ f: 'now_hongsi' }], font: 'sans', fw: 900,
    bg: '#A3330B', fg: '#FFFFFF', ac: '#FFE066',
    hook: '까마귀야. 까마귀야.\n우리 남게 왜 앉았나.',
    pages: [
      { bpm: 72, pat: ['덩', '덕', '덕', '쉬'], lines: ['어저께도 홍시 하나.', '오늘에도 홍시 하나.'] },
      { bpm: 92, pat: ['덩', '덕', '쿵', '덕'], lines: ['까마귀야.|bounce 까마귀야.', '우리 남게 왜 앉았나.', '우리 오빠 오시걸랑.', '맛뵐라구 남겨 뒀다.'] },
      { bpm: 120, accel: 170, pat: ['덩', '덕', '덕', '쉬'], lines: ['후락|scatter 딱 딱|hammer', '훠이 훠이!|fly'] },
    ],
  }
);
