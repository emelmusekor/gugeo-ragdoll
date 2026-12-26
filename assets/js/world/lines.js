/* "만약에" 놀이에 나오는 말 전부. 화면 코드는 여기 없는 문장을 지어내지 않는다.
   묻는 말은 친구가 옆에서 묻는 반말이다. 한 번에 하나만, 짧게.
   물음 하나에 답 하나, 답 하나에 그 세상의 물건 하나(kind)가 생긴다. */
(function () {
  var root = typeof window !== 'undefined' ? window : globalThis;
  var App = (root.App = root.App || {});
  App.world = App.world || {};

  App.world.copy = {
    home: {
      lead: '만약에',
      ph: '비 대신 솜사탕이 내린다면',
      go: '지어 보기',
      seed: '아무거나',          // 누르면 seeds 에서 하나가 칸에 들어간다
      mine: '내가 지은 세상',
      others: '남이 지은 세상',  // 작품 속 사람에게 묻는 화면(#/works)으로
      more: '서고',
      no: '다른 말로 적어 주세요.'   // 칸이 받지 않는 말을 적었을 때 칸 아래 잠깐
    },
    play: {
      ph: '답',
      say: '말로 하기',
      sayStop: '그만 듣기',
      put: '넣기',
      skip: '모르겠어',           // 누르면 그 자리에 구멍이 남는다
      pick: '뭐부터 물어볼까',     // 물음 카드 셋 위에 놓이는 한 줄
      pickNext: '이번엔 뭘 물어볼까',  // 답이 하나라도 붙은 뒤의 묶음 위에
      other: '다른 물음',          // 카드 셋을 새로 뽑는다
      ask: '옆 사람이 묻기',       // 옆 사람이 직접 물음을 적는다
      askPh: '근데 그럼',
      askGo: '묻기',
      done: '여기까지',
      why: '왜?',                  // 답이 아주 짧을 때 한 번
      whyPh: '왜냐면',
      name: '이 세상 이름은?', namePh: '이름', nameGo: '붙이기', nameSkip: '그냥 두기'
    },
    page: {
      holes: '아직 빈 곳',
      fill: '채우기',
      more: '더 짓기',
      print: '한 장으로 뽑기',
      again: '새 세상',
      del: '지우기',
      delAsk: '한 번 더 누르면 지웁니다',
      asked: '물음',              // 물건 뒤집었을 때 그 물건을 낳은 물음 위에
      list: '물음과 답', text: '글로 읽기',           // 벽 대신 물음과 답을 차례대로 적은 목록으로
      wall: '벽으로',
      fix: '고쳐 쓰기',            // 글이나 목록에서 내 답을 그 자리에서 고친다(앞 글은 남는다)
      name: '이름'                // 뽑을 때 이름 쓸 줄 앞에
    },
    diary: { m: '월', d: '일', w: '요일' }  // 일기장 맨 위 줄(숫자는 비워 둔다)
  };

  /* 막막할 때 꺼내는 씨앗. "만약에" 뒤에 그대로 이어진다. */
  App.world.seeds = [
    '비 대신 솜사탕이 내린다면',
    '사람도 겨울잠을 잔다면',
    '그림자가 말을 한다면',
    '학교가 바다 밑에 있다면',
    '하루가 열 시간뿐이라면',
    '거짓말을 하면 머리 위에 불이 켜진다면',
    '세상 모든 길이 물길이라면',
    '나이를 거꾸로 먹는다면',
    '잠을 저금할 수 있다면',
    '동물도 투표를 한다면',
    '글자가 사라지고 그림만 남는다면',
    '달이 두 개라면',
    '자동차 대신 거대한 달팽이를 탄다면',
    '기억을 빌려줄 수 있다면',
    '어른이 되려면 시험을 봐야 한다면',
    '말을 하루에 백 마디만 할 수 있다면'
  ];

  /* 물음 카드: 이야기를 여는 물음.
     tier 1 그 세상의 살림, 2 그 세상의 탈, 3 그 세상의 말과 뒤집기.
     kind 는 답이 담길 물건(App.world.kinds). two 가 있으면 칸이 둘(낱말과 뜻처럼. 둘째 칸은 비워도 된다).
     then 은 그 답을 물고 늘어지는 물음이다. 이 카드에 답하면 다음 카드 셋의 첫 장에 반드시 then 이 온다.
     then 안의 then 은 셋째 걸음이다(한 줄기가 세 걸음까지 손으로 쓴 말로 이어진다).
     then 은 방금 한 답을 "그거", "그 사람"으로 가리킨다(화면이 방금 답을 그 카드 위에 작게 같이 보여 준다).
     여기 카드는 어느 "만약에" 에나 말이 되는 것만 둔다(비 오는 날, 급식처럼 세상을 가리는 물음은 lines-poke.js 에).
     first 는 직접 적은 한 줄의 첫 셋에서 첫 장으로 놓이는 여는 물음이다(여럿 가운데 세상마다 하나). */
  App.world.cards = [
    { id: 'start', tier: 1, first: true, q: '그럼 제일 먼저 뭐가 달라져?', kind: 'scene',
      then: { id: 'start-2', q: '그래서 제일 곤란해진 사람은 누구야?', kind: 'letter',
        then: { id: 'start-3', q: '그 사람은 어떻게 버텨?', kind: 'diary' } } },
    { id: 'wake', tier: 1, q: '그러면 내일 아침에 눈 뜨자마자 뭐가 보여?', kind: 'scene',
      then: { id: 'wake-2', q: '그걸 보고 넌 뭐라고 했어?', kind: 'greet',
        then: { id: 'wake-3', q: '옆집에서는 무슨 소리가 났어?', kind: 'news' } } },
    { id: 'notice', tier: 1, first: true, q: '그걸 제일 먼저 알아챈 사람은 누구야?', kind: 'letter',
      then: { id: 'notice-2', q: '그 사람은 뭘 보고 알았어?', kind: 'scene',
        then: { id: 'notice-3', q: '그래서 누구한테 제일 먼저 말했어?', kind: 'greet' } } },
    { id: 'morning', tier: 1, first: true, q: '그렇게 된 첫날, 네 일기 첫 줄은?', kind: 'diary',
      then: { id: 'morning-2', q: '둘째 줄은?', kind: 'diary',
        then: { id: 'morning-3', q: '그날 밤 꿈엔 뭐가 나왔어?', kind: 'scene' } } },
    { id: 'except', tier: 1, first: true, q: '이게 안 통하는 데가 딱 한 군데 있어. 어디야?', kind: 'sign',
      then: { id: 'except-2', q: '거기서는 왜 안 통해?', kind: 'plain',
        then: { id: 'except-3', q: '그 소문 듣고 거기로 간 사람은 누구야?', kind: 'nametag' } } },
    { id: 'today', tier: 1, first: true, q: '이것 때문에 오늘 벌어진 일 하나만 말해 줘.', kind: 'news',
      then: { id: 'today-2', q: '그걸 본 사람들은 뭐라고 했어?', kind: 'greet',
        then: { id: 'today-3', q: '내일은 어떻게 될 것 같아?', kind: 'diary' } } },
    { id: 'firstword', tier: 1, first: true, q: '이거 처음 본 날, 네 입에서 나온 첫마디는?', kind: 'greet',
      then: { id: 'firstword-2', q: '옆에 있던 사람은 뭐라고 받았어?', kind: 'greet',
        then: { id: 'firstword-3', q: '그날 집에 가서는 누구한테 말했어?', kind: 'nametag' } } },
    { id: 'glad', tier: 1, q: '제일 먼저 신난 사람은 누구야?', kind: 'letter',
      then: { id: 'glad-2', q: '그 사람은 그래서 뭘 했어?', kind: 'news',
        then: { id: 'glad-3', q: '그러다 어떻게 됐어?', kind: 'news' } } },
    { id: 'kids', tier: 1, q: '애들은 그걸로 뭐 하고 놀아?', kind: 'scene',
      then: { id: 'kids-2', q: '그러다 혼난 적은 없어?', kind: 'nag',
        then: { id: 'kids-3', q: '그래서 요즘은 어디 숨어서 해?', kind: 'sign' } } },
    { id: 'adults', tier: 1, q: '어른들은 그걸 보고 뭐래?', kind: 'nag',
      then: { id: 'adults-2', q: '애들은 뭐라고 대꾸해?', kind: 'greet',
        then: { id: 'adults-3', q: '그래서 누가 이겼어?', kind: 'news' } } },
    { id: 'shop', tier: 1, q: '그럼 제일 잘되는 가게는 뭘 팔아?', kind: 'ad',
      then: { id: 'shop-2', q: '그건 누가 만들어?', kind: 'job',
        then: { id: 'shop-3', q: '그 사람만 아는 비법이 있다면?', kind: 'proverb' } } },
    { id: 'closed', tier: 1, q: '제일 먼저 문 닫은 가게는 어디야?', kind: 'museum',
      then: { id: 'closed-2', q: '그 가게 주인은 요즘 뭐 해?', kind: 'job',
        then: { id: 'closed-3', q: '문에 뭐라고 써 붙이고 떠났어?', kind: 'sign' } } },
    { id: 'hello', tier: 1, q: '거기 사람들은 만나면 뭐라고 인사해?', kind: 'greet',
      then: { id: 'hello-2', q: '그럼 헤어질 땐 뭐라고 해?', kind: 'greet',
        then: { id: 'hello-3', q: '그 인사 안 하면 어떻게 돼?', kind: 'nag' } } },
    { id: 'job', tier: 1, q: '새로 생긴 직업도 있겠네. 뭐야?', kind: 'job',
      then: { id: 'job-2', q: '그 일 하는 사람은 뭐가 제일 힘들대?', kind: 'diary',
        then: { id: 'job-3', q: '그래도 그 일을 하는 까닭은?', kind: 'letter' } } },
    { id: 'play', tier: 1, q: '거기 애들이 하다가 제일 많이 혼나는 놀이는?', kind: 'warn',
      then: { id: 'play-2', q: '그 놀이 제일 잘하는 애 별명은?', kind: 'nametag',
        then: { id: 'play-3', q: '그 애는 커서 뭐가 됐어?', kind: 'job' } } },
    { id: 'accident', tier: 2, q: '처음엔 사고도 많았겠다. 무슨 사고?', kind: 'news',
      then: { id: 'accident-2', q: '사고 나면 누가 달려와?', kind: 'job',
        then: { id: 'accident-3', q: '그 사람은 뭘 들고 와?', kind: 'ad' } } },
    { id: 'hater', tier: 2, q: '그거 싫다는 사람도 있을 거 아냐. 누구야?', kind: 'letter',
      then: { id: 'hater-2', q: '그 사람은 그래서 뭘 하고 다녀?', kind: 'news',
        then: { id: 'hater-3', q: '그 사람 말에도 맞는 데가 있어? 어디가?', kind: 'letter' } } },
    { id: 'law', tier: 2, q: '법도 새로 생겼겠네. 제일 먼저 생긴 법은?', kind: 'law',
      then: { id: 'law-2', q: '근데 그거 몰래 어기는 방법도 있겠지?', kind: 'warn',
        then: { id: 'law-3', q: '걸리면?', kind: 'news' } } },
    { id: 'punish', tier: 2, q: '그럼 절대 하면 안 되는 짓은 뭐야?', kind: 'warn',
      then: { id: 'punish-2', q: '그거 하다 걸린 애 얘기 해 봐.', kind: 'news',
        then: { id: 'punish-3', q: '그 애는 그 뒤로 어떻게 지내?', kind: 'diary' } } },
    { id: 'gone', tier: 2, q: '그래서 사라진 건 뭐야?', kind: 'museum',
      then: { id: 'gone-2', q: '그게 아직 남아 있는 데는 없어?', kind: 'news',
        then: { id: 'gone-3', q: '거기 가면 뭐라고 적혀 있어?', kind: 'sign' } } },
    { id: 'sneak', tier: 2, q: '몰래 나쁜 짓 하는 애들도 있지? 뭘 해?', kind: 'warn',
      then: { id: 'sneak-2', q: '그건 누가 잡으러 다녀?', kind: 'job',
        then: { id: 'sneak-3', q: '잡히면 어떻게 돼?', kind: 'law' } } },
    { id: 'lose', tier: 2, q: '그래서 제일 손해 본 사람은 누구야?', kind: 'letter',
      then: { id: 'lose-2', q: '그 사람은 요즘 뭐 해서 먹고살아?', kind: 'job',
        then: { id: 'lose-3', q: '그 사람이 제일 자주 하는 말은?', kind: 'greet' } } },
    { id: 'rich', tier: 2, q: '그걸로 부자 된 사람도 있겠다. 뭘 팔았어?', kind: 'ad',
      then: { id: 'rich-2', q: '그 사람 집은 어떻게 생겼어?', kind: 'scene',
        then: { id: 'rich-3', q: '그 집에 딱 하나 없는 건 뭐야?', kind: 'museum' } } },
    { id: 'rare', tier: 2, q: '거기서 돈 주고도 못 구하는 건 뭐야?', kind: 'price',
      then: { id: 'rare-2', q: '그걸 가진 사람은 어디다 숨겨 둬?', kind: 'scene',
        then: { id: 'rare-3', q: '그걸 노리는 사람은 누구야?', kind: 'news' } } },
    { id: 'word', tier: 3, q: '거기서만 쓰는 말이 있다면? 뜻도 알려 줘.', kind: 'dict', two: ['말', '뜻'],
      then: { id: 'word-2', q: '그 말 넣어서 한마디 해 봐.', kind: 'greet',
        then: { id: 'word-3', q: '그 말 처음 쓴 사람은 누구야?', kind: 'history' } } },
    { id: 'proverb', tier: 3, q: '그래서 생긴 속담이 있다면?', kind: 'proverb',
      then: { id: 'proverb-2', q: '그 속담은 언제 쓰는 말이야?', kind: 'history',
        then: { id: 'proverb-3', q: '그 말 듣고 제일 뜨끔할 사람은?', kind: 'letter' } } },
    { id: 'weird', tier: 3, q: '거기 사람들이 우리 세상을 보면 뭐가 제일 이상할까?', kind: 'postcard',
      then: { id: 'weird-2', q: '우리가 답장을 쓴다면 첫 줄은?', kind: 'postcard',
        then: { id: 'weird-3', q: '거기서 우리한테 선물을 보낸다면 뭘까?', kind: 'ad' } } },
    { id: 'leave', tier: 3, q: '그게 싫어서 떠난 사람은 어디로 가?', kind: 'postcard',
      then: { id: 'leave-2', q: '가서 제일 그리운 건 뭐래?', kind: 'letter',
        then: { id: 'leave-3', q: '돌아오는 사람도 있어? 왜?', kind: 'news' } } },
    { id: 'later', tier: 3, q: '백 년 뒤엔 어떻게 돼 있어?', kind: 'history',
      then: { id: 'later-2', q: '그 교과서에서 쏙 빠진 얘기는 뭐야?', kind: 'museum',
        then: { id: 'later-3', q: '그걸 끝까지 기억하는 사람은 누구야?', kind: 'letter' } } },
    { id: 'song', tier: 3, q: '거기 애들이 부르는 노래, 첫 줄만 불러 봐.', kind: 'song',
      then: { id: 'song-2', q: '둘째 줄은?', kind: 'song',
        then: { id: 'song-3', q: '그 노래는 언제 불러?', kind: 'calendar' } } },
    { id: 'sad', tier: 3, q: '그렇게 되고 제일 슬픈 날은 언제야?', kind: 'calendar',
      then: { id: 'sad-2', q: '그날엔 다들 뭐 해?', kind: 'diary',
        then: { id: 'sad-3', q: '그날이 지나면 뭐가 달라져?', kind: 'news' } } },
    { id: 'past', tier: 3, q: '백 년 전 사람이 여기 뚝 떨어지면 뭐부터 물어봐?', kind: 'greet',
      then: { id: 'past-2', q: '넌 뭐라고 대답해 줄 거야?', kind: 'greet',
        then: { id: 'past-3', q: '그 사람이 끝내 못 믿는 건 뭐야?', kind: 'museum' } } },
    { id: 'myjob', tier: 3, q: '거기서 네가 맡고 싶은 일은 뭐야?', kind: 'job',
      then: { id: 'myjob-2', q: '첫날 무슨 실수를 해?', kind: 'diary',
        then: { id: 'myjob-3', q: '그걸 누가 덮어 줬어?', kind: 'nametag' } } },
    { id: 'oneday', tier: 3, q: '거기서 딱 하루만 살 수 있다면 뭐 할 거야?', kind: 'diary',
      then: { id: 'oneday-2', q: '그날 저녁엔 누구랑 있어?', kind: 'scene',
        then: { id: 'oneday-3', q: '돌아와서 제일 먼저 누구한테 말해?', kind: 'letter' } } },
    { id: 'same', tier: 3, q: '그래도 절대 안 바뀌는 건 뭐야?', kind: 'museum',
      then: { id: 'same-2', q: '왜 그것만 안 바뀌어?', kind: 'letter',
        then: { id: 'same-3', q: '그걸 바꾸려던 사람은 없었어?', kind: 'news' } } },
    { id: 'name', tier: 3, q: '거기서 태어난 아기 이름은 어떻게 지어?', kind: 'nametag',
      then: { id: 'name-2', q: '그렇게 지으면 안 되는 이름도 있어?', kind: 'law',
        then: { id: 'name-3', q: '그래서 별명은 어떻게 붙여?', kind: 'nametag' } } },
    { id: 'first', tier: 3, q: '그게 시작된 날, 뉴스에서 뭐라고 했어?', kind: 'news',
      then: { id: 'first-2', q: '그날 사람들은 뭐부터 했어?', kind: 'scene',
        then: { id: 'first-3', q: '그날 혼자 딴짓한 사람은 뭘 했어?', kind: 'diary' } } }
  ];

  /* 어느 답에나 붙는 물음(마지막 수). 방금 답의 낱말을 무는 물음(lines-hook.js)이 하나도 안 맞을 때만 온다.
     한 세상에서 하나는 한 번만. */
  App.world.after = [];   // 다섯째 검토 뒤 비웠다

  /* 방금 답에 걸리는 낱말이 없을 때 한 번 더 받아 주는 물음(열째 검토: 공들인 답 뒤에 대꾸 없이 줄기가 끝난다).
     한 줄기에 한 번, 한 세상에서 하나는 한 번만, 한 세상에 셋까지. 문장으로 답했을 때만(빈칸 빼고 열두 자 넘게).
     re 가 있는 것은 답에 그 말이 있을 때만 쓰고, 맞으면 그것이 먼저다. 작품 세상에서는 쓰지 않는다. */
  /* 손짓: 줄기가 끝난 자리에서, 방금 답을 따옴표로 둔 채 학생이 고르는 이어 묻기. 앱은 답을 읽지 않고 가리키기만 한다.
     label 은 작은 단추 글, q 는 누르면 크게 뜨는 물음. 한 줄기에서 같은 손짓은 한 번. */
  App.world.moves = [
    { id: 'mv-so', label: '그래서?', q: '그래서 어떻게 됐어?', kind: 'scene' },
    { id: 'mv-who', label: '누가 봤어?', q: '그걸 옆에서 본 사람이 있어. 뭐래?', kind: 'greet' },
    { id: 'mv-why', label: '왜 하필?', q: '왜 하필 그렇게 됐을까?', kind: 'plain' },
    { id: 'mv-once', label: '딱 한 번은?', q: '딱 한 번 안 그런 날이 있었대. 무슨 일이었어?', kind: 'news' },
    { id: 'mv-anti', label: '싫다는 사람은?', q: '이걸 싫어하는 사람이 있어. 뭐라고 해?', kind: 'greet' }
  ];

  App.world.next = [
    { id: 'nx-say', q: '방금 그 사람, 한마디만 시켜 봐.', kind: 'greet', re: '사람|아저씨|아줌마|선생님|쌤|엄마|아빠|할머니|할아버지|형이|형은|누나|언니|오빠|동생|친구|짝꿍|애가|애는|걔가|걔는' },
    { id: 'nx-so', q: '그래서 어떻게 됐어?', kind: 'scene' },
    { id: 'nx-who', q: '그때 옆에 누가 있었어? 뭐래?', kind: 'greet' },
    { id: 'nx-next', q: '그다음 날은?', kind: 'diary' },
    { id: 'nx-smell', q: '그때 무슨 냄새가 났어?', kind: 'scene' },
    { id: 'nx-after', q: '그 뒤로 달라진 게 하나 있어. 뭐야?', kind: 'news' }
  ];

  /* "몰라", "그냥"만 적은 답을 받아 주는 물음. 그 답은 구멍으로 남고, 이 가운데 하나가 그 자리에서 바로 이어진다.
     한 세상에서 하나는 한 번만. 답이 담길 물건은 막혔던 그 물음의 물건을 그대로 쓴다. */
  App.world.rescue = {
    re: '^((몰라|모름|몰겠|모르겠어|모르겠음|모르겠다|글쎄|그냥|ㅁㄹ|ㅁㄹㄱㄷ)[요.!?… ㅋㅎㅠㅜ]*|[ㅋㅎㅠㅜ.~!?… ]+)$',
    cards: [
      { id: 'rs-mate', q: '그럼 네 옆자리 애라면 뭐라고 했을 것 같아?', notLit: true },
      { id: 'rs-pick', q: '아무거나 하나만 찍는다면?' },
      { id: 'rs-not', q: '그럼 이것만은 절대 아니다 싶은 건?', notLit: true },
      { id: 'rs-like', q: '그럼 그 세상, 넌 좋아 싫어?', notLit: true },
      { id: 'rs-word', q: '그럼 지금 머리에 남은 낱말 하나만. 뭐야?', onlyLit: true },
      { id: 'rs-face', q: '그럼 그때 그 사람 얼굴만 떠올려 봐. 어땠을 것 같아?', onlyLit: true }
    ]
  };

  /* 부딪치기: 학생이 이미 한 답 둘을 따옴표로 보여 주고 그 위에 얹는 물음. */
  App.world.clash = [
    { id: 'cl-meet', q: '이 두 얘기가 만나는 날, 무슨 일이 벌어져?', kind: 'news' },
    { id: 'cl-both', q: '이 두 얘기에 다 나오는 사람이 있어. 누구야?', kind: 'nametag' },
    { id: 'cl-scene', q: '이 둘을 한 장면에 담아 봐.', kind: 'scene' },
    { id: 'cl-day', q: '이 두 일이 같은 날 벌어졌어. 뭐가 먼저야?', kind: 'news' },
    { id: 'cl-keep', q: '이 둘 가운데 하나만 남긴다면 뭘 남겨?', kind: 'plain' }
  ];

  /* 손님: 내가 지은 다른 세상의 한 줄을 카드 위에 보여 주고 묻는다. */
  /* 다시 물기: 한참 전에 한 답 하나를 따옴표로 다시 보여 주고 묻는다. 답은 그 옛 답의 줄기에 이어 붙는다. */
  App.world.again = [
    { id: 'ag-before', q: '이렇게 되기 바로 전날엔 어땠어?', kind: 'diary' },
    { id: 'ag-hate', q: '이걸 제일 못마땅해하는 사람은 누구야?', kind: 'nametag' },
    { id: 'ag-lie', q: '이 일로 제일 덕 본 사람은 누구야?', kind: 'nametag' },
    { id: 'ag-kid', q: '이걸 다섯 살짜리한테 설명해 봐.', kind: 'greet' },
    { id: 'ag-later', q: '이건 십 년 뒤에도 그대로야?', kind: 'history' },
    { id: 'ag-first', q: '이건 누가 맨 처음 시작했어?', kind: 'nametag' },
    { id: 'ag-gran', q: '할머니가 이 얘기를 들으면 뭐라고 하셔?', kind: 'greet' },
    { id: 'ag-museum', q: '백 년 뒤 박물관에는 이게 뭐라고 적혀 있어?', kind: 'history' },
    { id: 'ag-year', q: '이 일이 있고 일 년 뒤, 같은 자리에 가 보면 뭐가 보여?', kind: 'scene' },
    { id: 'ag-witness', q: '이걸 옆에서 다 본 사람이 있어. 뭐라고 소문냈어?', kind: 'news' },
    { id: 'ag-doubt', q: '이 얘기를 못 믿는 사람이 있어. 뭘 보여 주면 믿어?', kind: 'scene' },
    { id: 'ag-once', q: '이게 딱 한 번 어긋난 날이 있었대. 무슨 일이었어?', kind: 'news' }
  ];

  App.world.guest = { id: 'gs-come', q: '그 세상 사람이 여기 놀러 왔어. 뭘 보고 제일 놀라?', kind: 'postcard',
    then: { id: 'gs-come-2', q: '그 손님이 돌아가서 뭐라고 소문냈어?', kind: 'news',
      then: { id: 'gs-come-3', q: '그 소문 듣고 또 누가 왔어?', kind: 'nametag' } } };
  /* 손님의 다른 꼴. 세상마다 셋 가운데 하나만 쓴다. */
  App.world.guestAlt = [
    { id: 'gs-move', q: '그 세상 사람이 여기로 이사 왔어. 첫날 뭘 못 해서 쩔쩔매?', kind: 'diary',
      then: { id: 'gs-move-2', q: '옆집 사람은 그걸 보고 뭘 알려 줬어?', kind: 'greet' } },
    { id: 'gs-sleep', q: '그 세상 사람이 여기서 하룻밤 잤어. 아침에 눈 뜨자마자 뭘 찾아?', kind: 'scene',
      then: { id: 'gs-sleep-2', q: '여긴 그런 거 없다고 하니까 뭐라고 해?', kind: 'greet' } },
    { id: 'gs-letter', q: '그 세상에서 편지가 왔어. 첫 줄이 뭐야?', kind: 'postcard',
      then: { id: 'gs-letter-2', q: '답장 첫 줄은 뭐라고 써?', kind: 'postcard' } },
    { id: 'gs-take', q: '그 세상 사람이 여기 물건 하나를 몰래 가져갔어. 뭐야?', kind: 'museum',
      then: { id: 'gs-take-2', q: '거기 가서 그걸 어디에 써?', kind: 'scene' } }
  ];

  /* 답이 담기는 물건. label 은 그 물건 위에 찍히는 글자. */
  App.world.kinds = {
    diary: { label: '일기' },
    ad: { label: '광고' },
    job: { label: '사람 구함' },
    school: { label: '알림장' },
    greet: { label: '인사' },
    sign: { label: '안내' },
    price: { label: '가격표' },
    nag: { label: '잔소리' },
    menu: { label: '오늘의 급식' },
    news: { label: '속보' },
    letter: { label: '독자 투고' },
    law: { label: '제1조' },
    warn: { label: '경고' },
    museum: { label: '박물관' },
    dict: { label: '사전' },
    proverb: { label: '속담' },
    postcard: { label: '엽서' },
    history: { label: '백 년 뒤 교과서' },
    song: { label: '노래' },
    calendar: { label: '달력' },
    nametag: { label: '이름표' },
    cover: { label: '' },         // 책 표지. 새로 지은 제목을 받는다(lines-lit.js)
    scene: { label: '' },         // 필름 한 칸. 답은 그 장면의 자막
    excerpt: { label: '' },       // 밑줄 친 책 한 쪽. 작품에서 찾은 대목
    plain: { label: '' }          // 옆 사람이 직접 물은 물음의 답
  };
})();
