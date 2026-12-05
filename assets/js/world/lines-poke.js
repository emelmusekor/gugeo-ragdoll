/* 그 세상에만 통하는 캐묻는 물음.
   "만약에" 한 줄 안에 key 가 들어 있으면 물음 카드 셋 가운데 한 장은 여기서 나온다(다 쓸 때까지, 적힌 차례대로).
   씨앗을 고쳐 써도 key 낱말이 남아 있으면 통한다. 말투와 kind 는 lines.js 와 같다.
   then 은 그 답을 물고 늘어지는 물음이다(이 카드에 답하면 다음 카드 셋의 첫 장에 온다). */
(function () {
  var root = typeof window !== 'undefined' ? window : globalThis;
  var App = (root.App = root.App || {});
  App.world = App.world || {};

  App.world.pokes = [
    {
      key: ['솜사탕'],
      cards: [
        { id: 'p-cotton-1', q: '근데 솜사탕이 쌓이면 누가 치워?', kind: 'job',
          then: { id: 'p-cotton-1-2', q: '그 사람들은 치운 걸 어디다 버려?', kind: 'sign',
            then: { id: 'p-cotton-1-3', q: '거기 몰래 가서 주워 먹는 애도 있어?', kind: 'warn' } } },
        { id: 'p-cotton-2', q: '장마 때는 어떡해? 일주일 내내 오잖아.', kind: 'news',
          then: { id: 'p-cotton-2-2', q: '그때 학교는 가?', kind: 'school',
            then: { id: 'p-cotton-2-3', q: '그럼 그 주 급식은 뭐가 나와?', kind: 'menu' } } },
        { id: 'p-cotton-3', q: '우산은 이제 뭐에 써?', kind: 'ad',
          then: { id: 'p-cotton-3-2', q: '그럼 우산 가게 아저씨는 어떻게 됐어?', kind: 'letter',
            then: { id: 'p-cotton-3-3', q: '아저씨가 새로 내건 간판에는 뭐라고 써 있어?', kind: 'sign' } } },
        { id: 'p-cotton-4', q: '농사는 어떻게 지어? 물이 없잖아.', kind: 'letter',
          then: { id: 'p-cotton-4-2', q: '그래서 밥상엔 뭐가 올라와?', kind: 'menu',
            then: { id: 'p-cotton-4-3', q: '그 밥 먹고 애들은 뭐라고 투덜대?', kind: 'nag' } } },
        { id: 'p-cotton-5', q: '개미들은 어떻게 됐어?', kind: 'scene',
          then: { id: 'p-cotton-5-2', q: '그걸 본 사람들은 뭐라고 했어?', kind: 'greet',
            then: { id: 'p-cotton-5-3', q: '그래서 개미 때문에 생긴 규칙이 있어?', kind: 'law' } } }
      ]
    },
    {
      key: ['겨울잠'],
      cards: [
        { id: 'p-sleep-1', q: '근데 다 자는 동안 집은 누가 지켜?', kind: 'job',
          then: { id: 'p-sleep-1-2', q: '그 사람은 그럼 언제 자?', kind: 'diary',
            then: { id: 'p-sleep-1-3', q: '그 사람이 여름에 꾸는 꿈은 뭐야?', kind: 'scene' } } },
        { id: 'p-sleep-2', q: '겨울 방학 숙제는 어떻게 돼?', kind: 'school',
          then: { id: 'p-sleep-2-2', q: '안 해 온 애는 뭐라고 핑계 대?', kind: 'greet',
            then: { id: 'p-sleep-2-3', q: '선생님은 그 말에 뭐라고 해?', kind: 'greet' } } },
        { id: 'p-sleep-3', q: '안 자고 버티는 사람도 있을 거 아냐. 걔네는 뭐 해?', kind: 'warn',
          then: { id: 'p-sleep-3-2', q: '들키면 어떻게 돼?', kind: 'law',
            then: { id: 'p-sleep-3-3', q: '그래도 또 버티는 까닭이 뭐래?', kind: 'letter' } } },
        { id: 'p-sleep-4', q: '자기 전에 꼭 먹어 둬야 하는 건?', kind: 'menu',
          then: { id: 'p-sleep-4-2', q: '그걸 못 먹고 잠들면?', kind: 'news',
            then: { id: 'p-sleep-4-3', q: '그래서 그 가게 앞은 가을마다 어때?', kind: 'scene' } } },
        { id: 'p-sleep-5', q: '봄에 깨면 제일 먼저 뭐 해?', kind: 'diary',
          then: { id: 'p-sleep-5-2', q: '깨 보니 달라져 있는 건 뭐야?', kind: 'scene',
            then: { id: 'p-sleep-5-3', q: '그걸 보고 제일 먼저 한 말은?', kind: 'greet' } } }
      ]
    },
    {
      key: ['그림자'],
      cards: [
        { id: 'p-shadow-1', q: '근데 그림자는 누구 편이야?', kind: 'letter',
          then: { id: 'p-shadow-1-2', q: '둘이 싸우면 누가 이겨?', kind: 'news',
            then: { id: 'p-shadow-1-3', q: '지면 어떻게 돼?', kind: 'law' } } },
        { id: 'p-shadow-2', q: '밤에는 그림자가 없잖아. 그땐 조용해?', kind: 'diary',
          then: { id: 'p-shadow-2-2', q: '그럼 불을 켜면 뭐라고 해?', kind: 'greet',
            then: { id: 'p-shadow-2-3', q: '그래서 잘 때 불은 어떻게 해?', kind: 'nag' } } },
        { id: 'p-shadow-3', q: '그림자가 내 비밀을 말해 버리면 어떡해?', kind: 'law',
          then: { id: 'p-shadow-3-2', q: '그래도 말해 버린 그림자는 어떻게 돼?', kind: 'warn',
            then: { id: 'p-shadow-3-3', q: '그 뒤로 그 둘은 어떻게 지내?', kind: 'diary' } } },
        { id: 'p-shadow-4', q: '그림자끼리 만나면 뭐라고 해?', kind: 'greet',
          then: { id: 'p-shadow-4-2', q: '사람들 몰래 무슨 얘기를 제일 많이 해?', kind: 'scene',
            then: { id: 'p-shadow-4-3', q: '그걸 엿들은 사람이 있다면 누구야?', kind: 'news' } } },
        { id: 'p-shadow-5', q: '흐린 날이 길어지면 사람들이 어떻게 돼?', kind: 'news',
          then: { id: 'p-shadow-5-2', q: '그럴 때 잘 팔리는 건 뭐야?', kind: 'ad',
            then: { id: 'p-shadow-5-3', q: '그걸 제일 많이 산 사람은 누구야?', kind: 'nametag' } } }
      ]
    },
    {
      key: ['바다 밑', '바닷속', '바다 속'],
      cards: [
        { id: 'p-sea-1', q: '근데 등교는 뭐 타고 해?', kind: 'sign',
          then: { id: 'p-sea-1-2', q: '그거 놓치면 어떡해?', kind: 'diary',
            then: { id: 'p-sea-1-3', q: '그날 선생님한테 뭐라고 했어?', kind: 'greet' } } },
        { id: 'p-sea-2', q: '체육 시간에는 뭐 해?', kind: 'school',
          then: { id: 'p-sea-2-2', q: '제일 못하는 애는 뭐가 안 돼서 그래?', kind: 'letter',
            then: { id: 'p-sea-2-3', q: '그 애가 대신 잘하는 건 뭐야?', kind: 'nametag' } } },
        { id: 'p-sea-3', q: '지각하면 뭐라고 핑계 대?', kind: 'nag',
          then: { id: 'p-sea-3-2', q: '선생님은 그 말 믿어?', kind: 'greet',
            then: { id: 'p-sea-3-3', q: '안 믿으면 어떻게 돼?', kind: 'law' } } },
        { id: 'p-sea-4', q: '책은 안 젖어? 뭘로 만들어?', kind: 'ad',
          then: { id: 'p-sea-4-2', q: '그럼 낙서는 뭘로 해?', kind: 'warn',
            then: { id: 'p-sea-4-3', q: '제일 유명한 낙서는 뭐라고 써 있어?', kind: 'sign' } } },
        { id: 'p-sea-5', q: '창밖에 뭐가 지나가면 수업이 멈춰?', kind: 'news',
          then: { id: 'p-sea-5-2', q: '그때 애들은 뭐 해?', kind: 'scene',
            then: { id: 'p-sea-5-3', q: '선생님은 그때 뭐래?', kind: 'nag' } } }
      ]
    },
    {
      key: ['열 시간', '10시간', '10 시간'],
      cards: [
        { id: 'p-ten-1', q: '근데 그럼 잠은 몇 시간 자?', kind: 'diary',
          then: { id: 'p-ten-1-2', q: '그러면 꿈은 어떻게 돼?', kind: 'scene',
            then: { id: 'p-ten-1-3', q: '꿈이 모자란 사람은 어떻게 채워?', kind: 'ad' } } },
        { id: 'p-ten-2', q: '뭐가 제일 먼저 없어졌어?', kind: 'museum',
          then: { id: 'p-ten-2-2', q: '그게 없어서 제일 아쉬워하는 사람은?', kind: 'letter',
            then: { id: 'p-ten-2-3', q: '그 사람은 그 대신 뭘 해?', kind: 'diary' } } },
        { id: 'p-ten-3', q: '생일은 얼마나 자주 와?', kind: 'calendar',
          then: { id: 'p-ten-3-2', q: '선물은 그때마다 줘?', kind: 'price',
            then: { id: 'p-ten-3-3', q: '선물 주다 지친 사람은 뭐래?', kind: 'greet' } } },
        { id: 'p-ten-4', q: '거기 시계는 어떻게 생겼어?', kind: 'ad',
          then: { id: 'p-ten-4-2', q: '약속 시간은 뭐라고 말해?', kind: 'greet',
            then: { id: 'p-ten-4-3', q: '늦은 애한테는 뭐라고 해?', kind: 'nag' } } },
        { id: 'p-ten-5', q: '제일 바빠진 사람은 누구야?', kind: 'job',
          then: { id: 'p-ten-5-2', q: '그 사람 밥은 언제 먹어?', kind: 'diary',
            then: { id: 'p-ten-5-3', q: '그 사람이 제일 갖고 싶은 건 뭐야?', kind: 'price' } } }
      ]
    },
    {
      key: ['거짓말'],
      cards: [
        { id: 'p-lie-1', q: '근데 착한 거짓말에도 켜져?', kind: 'law',
          then: { id: 'p-lie-1-2', q: '그럼 선물이 마음에 안 들 땐 뭐라고 해?', kind: 'greet',
            then: { id: 'p-lie-1-3', q: '그래서 선물 가게는 어떻게 됐어?', kind: 'news' } } },
        { id: 'p-lie-2', q: '불을 가리는 모자, 팔아도 돼?', kind: 'ad',
          then: { id: 'p-lie-2-2', q: '그 모자 쓴 사람을 보면 다들 무슨 생각 해?', kind: 'scene',
            then: { id: 'p-lie-2-3', q: '그 모자가 벗겨진 날 얘기 해 봐.', kind: 'news' } } },
        { id: 'p-lie-3', q: '제일 곤란해진 직업은 뭐야?', kind: 'job',
          then: { id: 'p-lie-3-2', q: '그 사람들은 이제 어떻게 일해?', kind: 'diary',
            then: { id: 'p-lie-3-3', q: '그 사람들 가게 문에는 뭐라고 써 있어?', kind: 'sign' } } },
        { id: 'p-lie-4', q: '불이 한 번도 안 켜진 사람은 뭐라고 불러?', kind: 'dict', two: ['낱말', '뜻'],
          then: { id: 'p-lie-4-2', q: '그런 사람이랑 친구 하면 어때?', kind: 'letter',
            then: { id: 'p-lie-4-3', q: '그 애한테 딱 하나 물어본다면?', kind: 'greet' } } },
        { id: 'p-lie-5', q: '깜깜한 밤 골목은 어떻게 보여?', kind: 'scene',
          then: { id: 'p-lie-5-2', q: '그걸 보고 지은 노래가 있다면 첫 줄은?', kind: 'song',
            then: { id: 'p-lie-5-3', q: '둘째 줄은?', kind: 'song' } } }
      ]
    },
    {
      key: ['물길'],
      cards: [
        { id: 'p-water-1', q: '근데 걷고 싶은 사람은 어떡해?', kind: 'letter',
          then: { id: 'p-water-1-2', q: '그 사람들끼리 모이는 데가 있어?', kind: 'sign',
            then: { id: 'p-water-1-3', q: '거기 벽에는 뭐라고 써 있어?', kind: 'proverb' } } },
        { id: 'p-water-2', q: '길이 막힌다는 건 뭐가 막는 거야?', kind: 'news',
          then: { id: 'p-water-2-2', q: '그럴 때 다들 뭐 하면서 기다려?', kind: 'scene',
            then: { id: 'p-water-2-3', q: '제일 오래 막힌 날은 무슨 날이었어?', kind: 'calendar' } } },
        { id: 'p-water-3', q: '겨울에 길이 얼면?', kind: 'sign',
          then: { id: 'p-water-3-2', q: '그날 제일 신난 사람은 누구야?', kind: 'diary',
            then: { id: 'p-water-3-3', q: '봄이 와서 녹으면 그 사람은 뭐래?', kind: 'greet' } } },
        { id: 'p-water-4', q: '신발 가게는 이제 뭘 팔아?', kind: 'ad',
          then: { id: 'p-water-4-2', q: '그게 없는 사람은 어떡해?', kind: 'letter',
            then: { id: 'p-water-4-3', q: '그걸 빌려주는 데도 있어?', kind: 'sign' } } },
        { id: 'p-water-5', q: '수영 못 하는 사람은?', kind: 'law',
          then: { id: 'p-water-5-2', q: '수영은 누가 가르쳐?', kind: 'job',
            then: { id: 'p-water-5-3', q: '그 선생님 입버릇은 뭐야?', kind: 'nag' } } }
      ]
    },
    {
      key: ['거꾸로'],
      cards: [
        { id: 'p-back-1', q: '근데 태어날 땐 몇 살이야?', kind: 'history',
          then: { id: 'p-back-1-2', q: '그럼 태어나서 제일 먼저 하는 말은?', kind: 'greet',
            then: { id: 'p-back-1-3', q: '그 말 듣고 식구들은 뭐래?', kind: 'greet' } } },
        { id: 'p-back-2', q: '생일 축하 노래는 어떻게 바뀌어?', kind: 'song',
          then: { id: 'p-back-2-2', q: '초는 몇 개 꽂아?', kind: 'scene',
            then: { id: 'p-back-2-3', q: '초가 하나 남는 생일엔 뭐 해?', kind: 'diary' } } },
        { id: 'p-back-3', q: '누가 누구한테 존댓말 써?', kind: 'greet',
          then: { id: 'p-back-3-2', q: '헷갈려서 실수하면 뭐라고 해?', kind: 'nag',
            then: { id: 'p-back-3-3', q: '제일 큰 실수 얘기 해 봐.', kind: 'news' } } },
        { id: 'p-back-4', q: '학교는 몇 살에 들어가?', kind: 'school',
          then: { id: 'p-back-4-2', q: '졸업하면 뭐가 돼?', kind: 'diary',
            then: { id: 'p-back-4-3', q: '졸업식 날엔 뭐라고 인사해?', kind: 'greet' } } },
        { id: 'p-back-5', q: '맨 마지막 날엔 어떻게 돼?', kind: 'calendar',
          then: { id: 'p-back-5-2', q: '그날 식구들은 뭐라고 인사해?', kind: 'greet',
            then: { id: 'p-back-5-3', q: '그날을 뭐라고 불러?', kind: 'calendar' } } }
      ]
    },
    {
      key: ['저금'],
      cards: [
        { id: 'p-bank-1', q: '근데 이자도 붙어?', kind: 'price',
          then: { id: 'p-bank-1-2', q: '그럼 잠 부자는 하루를 어떻게 보내?', kind: 'diary',
            then: { id: 'p-bank-1-3', q: '잠 부자가 딱 하나 부러워하는 건 뭐야?', kind: 'letter' } } },
        { id: 'p-bank-2', q: '잠 도둑도 있겠네. 어떻게 훔쳐 가?', kind: 'news',
          then: { id: 'p-bank-2-2', q: '도둑맞은 사람은 어떻게 돼?', kind: 'scene',
            then: { id: 'p-bank-2-3', q: '도둑 잡는 방법은 뭐야?', kind: 'job' } } },
        { id: 'p-bank-3', q: '잠을 제일 많이 모은 사람은 그걸로 뭐 해?', kind: 'ad',
          then: { id: 'p-bank-3-2', q: '그 사람한테 잠을 빌리려면 뭘 줘야 해?', kind: 'price',
            then: { id: 'p-bank-3-3', q: '안 빌려주는 사람도 있어? 누구한테?', kind: 'letter' } } },
        { id: 'p-bank-4', q: '빌린 잠을 못 갚으면?', kind: 'law',
          then: { id: 'p-bank-4-2', q: '그래서 생긴 직업이 있어?', kind: 'job',
            then: { id: 'p-bank-4-3', q: '그 사람이 문 두드리면 뭐라고 해?', kind: 'greet' } } },
        { id: 'p-bank-5', q: '시험 전날 은행 앞은 어때?', kind: 'sign',
          then: { id: 'p-bank-5-2', q: '줄 서 있는 애들은 무슨 얘기 해?', kind: 'scene',
            then: { id: 'p-bank-5-3', q: '새치기한 애는 어떻게 됐어?', kind: 'news' } } }
      ]
    },
    {
      key: ['투표'],
      cards: [
        { id: 'p-vote-1', q: '근데 개미도 한 마리에 한 표야?', kind: 'law',
          then: { id: 'p-vote-1-2', q: '그럼 사람은 맨날 지잖아. 어떡해?', kind: 'letter',
            then: { id: 'p-vote-1-3', q: '그래서 사람들이 몰래 한 일은?', kind: 'warn' } } },
        { id: 'p-vote-2', q: '누가 제일 먼저 뽑힐 것 같아?', kind: 'news',
          then: { id: 'p-vote-2-2', q: '뽑히고 나서 제일 먼저 뭘 바꿨어?', kind: 'law',
            then: { id: 'p-vote-2-3', q: '그걸 제일 싫어한 건 누구야?', kind: 'letter' } } },
        { id: 'p-vote-3', q: '고양이는 투표하러 나올까?', kind: 'diary',
          then: { id: 'p-vote-3-2', q: '안 나온 동물은 어떻게 해?', kind: 'warn',
            then: { id: 'p-vote-3-3', q: '고양이는 그 말 듣고 뭐라고 했을까?', kind: 'greet' } } },
        { id: 'p-vote-4', q: '동물들이 제일 먼저 없애자고 할 건 뭐야?', kind: 'letter',
          then: { id: 'p-vote-4-2', q: '사람들은 뭐라고 맞섰어?', kind: 'news',
            then: { id: 'p-vote-4-3', q: '그래서 어떻게 결판났어?', kind: 'history' } } },
        { id: 'p-vote-5', q: '선거 날 동물원 문에는 뭐라고 붙어 있어?', kind: 'sign',
          then: { id: 'p-vote-5-2', q: '그날 동물원 안은 어땠어?', kind: 'scene',
            then: { id: 'p-vote-5-3', q: '사육사는 누구 찍었대?', kind: 'news' } } }
      ]
    },
    {
      key: ['그림만', '글자가 사라'],
      cards: [
        { id: 'p-pic-1', q: '근데 이름은 어떻게 적어?', kind: 'nametag',
          then: { id: 'p-pic-1-2', q: '이름이 비슷하게 생긴 애랑은 어떻게 구별해?', kind: 'scene',
            then: { id: 'p-pic-1-3', q: '이름 그리기 제일 어려운 애는 누구야?', kind: 'nametag' } } },
        { id: 'p-pic-2', q: '멀리 있는 친구한테는 뭘 보내?', kind: 'postcard',
          then: { id: 'p-pic-2-2', q: '친구는 그걸 뭐라고 알아들었어?', kind: 'greet',
            then: { id: 'p-pic-2-3', q: '그래서 무슨 오해가 생겼어?', kind: 'news' } } },
        { id: 'p-pic-3', q: '그림 못 그리는 사람은 어떡해?', kind: 'letter',
          then: { id: 'p-pic-3-2', q: '그런 사람 대신 그려 주는 일도 있어?', kind: 'job',
            then: { id: 'p-pic-3-3', q: '그 사람이 제일 그리기 싫어하는 건 뭐야?', kind: 'diary' } } },
        { id: 'p-pic-4', q: '시험은 어떻게 봐?', kind: 'school',
          then: { id: 'p-pic-4-2', q: '제일 어려운 문제는 뭘 그리라는 거야?', kind: 'scene',
            then: { id: 'p-pic-4-3', q: '그걸 맞힌 애는 뭘 그렸어?', kind: 'scene' } } },
        { id: 'p-pic-5', q: '거짓말은 어떻게 그려?', kind: 'warn',
          then: { id: 'p-pic-5-2', q: '그럼 비밀은?', kind: 'scene',
            then: { id: 'p-pic-5-3', q: '그럼 미안하다는 말은?', kind: 'scene' } } }
      ]
    },
    {
      key: ['달이 두', '달이 2'],
      cards: [
        { id: 'p-moon-1', q: '근데 둘째 달 이름은 뭐야?', kind: 'nametag',
          then: { id: 'p-moon-1-2', q: '그 이름은 누가 붙였어?', kind: 'history',
            then: { id: 'p-moon-1-3', q: '옛날 이름은 뭐였대?', kind: 'museum' } } },
        { id: 'p-moon-2', q: '보름달 둘이 겹치는 밤엔 뭐 해?', kind: 'calendar',
          then: { id: 'p-moon-2-2', q: '그날 밤에 하면 안 되는 건?', kind: 'warn',
            then: { id: 'p-moon-2-3', q: '해 버린 사람은 어떻게 됐어?', kind: 'news' } } },
        { id: 'p-moon-3', q: '바닷가 마을은 어떻게 됐어?', kind: 'news',
          then: { id: 'p-moon-3-2', q: '거기 사는 애들은 뭐 하고 놀아?', kind: 'scene',
            then: { id: 'p-moon-3-3', q: '그러다 주운 것 가운데 제일 신기한 건?', kind: 'museum' } } },
        { id: 'p-moon-4', q: '소원은 어느 달에 빌어?', kind: 'proverb',
          then: { id: 'p-moon-4-2', q: '다른 달은 서운해하지 않아?', kind: 'letter',
            then: { id: 'p-moon-4-3', q: '서운한 달을 달래는 노래가 있다면 첫 줄은?', kind: 'song' } } },
        { id: 'p-moon-5', q: '두 달이 사이가 나쁘다는 옛이야기, 어떻게 시작해?', kind: 'history',
          then: { id: 'p-moon-5-2', q: '그 이야기 끝은 어떻게 나?', kind: 'scene',
            then: { id: 'p-moon-5-3', q: '그 이야기를 제일 잘 들려주는 사람은 누구야?', kind: 'nametag' } } }
      ]
    },
    {
      key: ['달팽이'],
      cards: [
        { id: 'p-snail-1', q: '근데 급할 땐 어떡해?', kind: 'sign',
          then: { id: 'p-snail-1-2', q: '그래서 다들 집에서 몇 시에 나와?', kind: 'diary',
            then: { id: 'p-snail-1-3', q: '그래도 지각하면 뭐라고 해?', kind: 'greet' } } },
        { id: 'p-snail-2', q: '달팽이 밥은 뭘 줘? 얼마야?', kind: 'price',
          then: { id: 'p-snail-2-2', q: '밥을 안 주면 어떻게 돼?', kind: 'news',
            then: { id: 'p-snail-2-3', q: '화난 달팽이는 어떻게 달래?', kind: 'letter' } } },
        { id: 'p-snail-3', q: '비 오는 날 길은 어떻게 돼?', kind: 'news',
          then: { id: 'p-snail-3-2', q: '그날 달팽이들 기분은 어때?', kind: 'scene',
            then: { id: 'p-snail-3-3', q: '그날 운전하는 사람은 뭘 조심해?', kind: 'warn' } } },
        { id: 'p-snail-4', q: '달팽이가 껍데기 속으로 들어가 버리면?', kind: 'warn',
          then: { id: 'p-snail-4-2', q: '어떻게 해야 다시 나와?', kind: 'greet',
            then: { id: 'p-snail-4-3', q: '끝까지 안 나온 적도 있어? 그땐?', kind: 'news' } } },
        { id: 'p-snail-5', q: '지나간 자리가 끈적하잖아. 그건 누가 닦아?', kind: 'job',
          then: { id: 'p-snail-5-2', q: '안 닦고 두면 어떻게 돼?', kind: 'scene',
            then: { id: 'p-snail-5-3', q: '그래서 신발은 어떻게 바뀌었어?', kind: 'ad' } } }
      ]
    },
    {
      key: ['기억'],
      cards: [
        { id: 'p-mem-1', q: '근데 빌려준 동안 나는 그걸 잊어?', kind: 'law',
          then: { id: 'p-mem-1-2', q: '그럼 뭘 빌려줬는지는 어떻게 알아?', kind: 'scene',
            then: { id: 'p-mem-1-3', q: '돌려받으면 제일 먼저 뭐가 떠올라?', kind: 'diary' } } },
        { id: 'p-mem-2', q: '제일 비싸게 빌려주는 기억은 뭐야?', kind: 'price',
          then: { id: 'p-mem-2-2', q: '그걸 빌려 간 사람은 왜 빌렸대?', kind: 'letter',
            then: { id: 'p-mem-2-3', q: '돌려줄 때 뭐라고 했어?', kind: 'greet' } } },
        { id: 'p-mem-3', q: '안 돌려주면 어떡해?', kind: 'news',
          then: { id: 'p-mem-3-2', q: '그런 사람 잡으러 다니는 사람도 있어?', kind: 'job',
            then: { id: 'p-mem-3-3', q: '그 사람은 뭘 보고 찾아내?', kind: 'scene' } } },
        { id: 'p-mem-4', q: '빌려주면 안 되는 기억도 있어?', kind: 'warn',
          then: { id: 'p-mem-4-2', q: '그걸 빌려줘 버린 사람은 어떻게 됐어?', kind: 'diary',
            then: { id: 'p-mem-4-3', q: '되찾으러 어디까지 갔어?', kind: 'postcard' } } },
        { id: 'p-mem-5', q: '남의 기억으로 시험 보면?', kind: 'school',
          then: { id: 'p-mem-5-2', q: '선생님은 그걸 어떻게 알아채?', kind: 'scene',
            then: { id: 'p-mem-5-3', q: '걸린 애는 뭐라고 둘러대?', kind: 'greet' } } }
      ]
    },
    {
      key: ['어른이 되려면', '어른 시험'],
      cards: [
        { id: 'p-adult-1', q: '근데 문제 하나만 내 봐.', kind: 'school',
          then: { id: 'p-adult-1-2', q: '너라면 뭐라고 답할 거야?', kind: 'diary',
            then: { id: 'p-adult-1-3', q: '그 답이면 붙어? 왜?', kind: 'letter' } } },
        { id: 'p-adult-2', q: '떨어진 사람은 뭐라고 불러?', kind: 'dict', two: ['낱말', '뜻'],
          then: { id: 'p-adult-2-2', q: '그 사람들은 어디서 뭐 하고 지내?', kind: 'scene',
            then: { id: 'p-adult-2-3', q: '그 사람들이 붙은 사람보다 잘하는 건?', kind: 'nametag' } } },
        { id: 'p-adult-3', q: '그 시험은 누가 내?', kind: 'job',
          then: { id: 'p-adult-3-2', q: '그 사람은 시험에 붙었대?', kind: 'news',
            then: { id: 'p-adult-3-3', q: '그 사람이 제일 내기 싫어하는 문제는?', kind: 'school' } } },
        { id: 'p-adult-4', q: '학원도 생겼겠네. 뭘 가르쳐?', kind: 'ad',
          then: { id: 'p-adult-4-2', q: '거기 다녀도 떨어지는 애는 왜 떨어져?', kind: 'letter',
            then: { id: 'p-adult-4-3', q: '그 애는 그럼 뭘 잘해?', kind: 'nametag' } } },
        { id: 'p-adult-5', q: '지금 어른들이 보면 몇이나 붙을까?', kind: 'news',
          then: { id: 'p-adult-5-2', q: '떨어진 어른은 어떻게 돼?', kind: 'law',
            then: { id: 'p-adult-5-3', q: '그 어른이 집에 와서 한 말은?', kind: 'greet' } } }
      ]
    },
    {
      key: ['백 마디', '100마디', '100 마디'],
      cards: [
        { id: 'p-word-1', q: '근데 다 쓰면 어떻게 돼?', kind: 'warn',
          then: { id: 'p-word-1-2', q: '그럴 때 급한 일이 생기면?', kind: 'scene',
            then: { id: 'p-word-1-3', q: '그래서 다들 주머니에 뭘 넣고 다녀?', kind: 'ad' } } },
        { id: 'p-word-2', q: '남는 말은 다음 날로 넘겨도 돼?', kind: 'law',
          then: { id: 'p-word-2-2', q: '그럼 말을 제일 많이 모은 사람은 누구야?', kind: 'news',
            then: { id: 'p-word-2-3', q: '그 사람은 그 말을 다 어디다 쓸 거래?', kind: 'letter' } } },
        { id: 'p-word-3', q: '아침에 제일 먼저 쓰는 한 마디는?', kind: 'greet',
          then: { id: 'p-word-3-2', q: '자기 전 마지막 한 마디는?', kind: 'greet',
            then: { id: 'p-word-3-3', q: '하루 중에 제일 아까웠던 한 마디는?', kind: 'diary' } } },
        { id: 'p-word-4', q: '말을 사고팔기도 해?', kind: 'price',
          then: { id: 'p-word-4-2', q: '제일 비싼 말은 뭐야?', kind: 'ad',
            then: { id: 'p-word-4-3', q: '그 말을 산 사람은 누구한테 했어?', kind: 'letter' } } },
        { id: 'p-word-5', q: '선생님은 수업을 어떻게 해?', kind: 'school',
          then: { id: 'p-word-5-2', q: '떠드는 애는 어떻게 혼내?', kind: 'scene',
            then: { id: 'p-word-5-3', q: '애들끼리는 말 대신 뭘로 떠들어?', kind: 'scene' } } }
      ]
    }
  ];


  /* 낱말 갈래. 한 줄에 key 낱말이 들어 있으면 그 갈래의 물음이 물음 카드 셋 가운데 한 장으로 나온다.
     씨앗 물음(pokes)이 있으면 그것을 다 쓴 뒤에. 여러 갈래가 맞으면 갈래를 돌아가며 한 장씩. 작품 세상에서는 쓰지 않는다. */
  App.world.topics = [
    {
      name: 'school',
      key: ['학교', '교실', '수업', '쉬는 시간', '학년', '사물함'],
      cards: [
        { id: 't-school-1', q: '그럼 시간표는 어떻게 바뀌어?', kind: 'school',
          then: { id: 't-school-1-2', q: '제일 인기 없는 시간은 뭐야?', kind: 'nametag',
            then: { id: 't-school-1-3', q: '그 시간 선생님은 어떻게 버텨?', kind: 'diary' } } },
        { id: 't-school-2', q: '급식실은 어떻게 돼?', kind: 'menu',
          then: { id: 't-school-2-2', q: '줄은 누가 제일 앞에 서?', kind: 'nametag',
            then: { id: 't-school-2-3', q: '맨 뒤에 선 애는 뭐라고 해?', kind: 'greet' } } },
        { id: 't-school-3', q: '방학 숙제로 뭐가 나와?', kind: 'school',
          then: { id: 't-school-3-2', q: '그걸 하루 만에 끝내는 방법은?', kind: 'warn',
            then: { id: 't-school-3-3', q: '선생님은 그걸 어떻게 알아채?', kind: 'scene' } } }
      ]
    },
    {
      name: 'teacher',
      key: ['선생님', '쌤', '교장', '담임'],
      cards: [
        { id: 't-teacher-1', q: '선생님들은 교무실에서 무슨 얘기 해?', kind: 'greet',
          then: { id: 't-teacher-1-2', q: '그 얘기 엿들은 애가 있어?', kind: 'news',
            then: { id: 't-teacher-1-3', q: '그 애는 그걸 누구한테 말했어?', kind: 'nametag' } } },
        { id: 't-teacher-2', q: '제일 곤란해진 선생님은 무슨 과목이야?', kind: 'job',
          then: { id: 't-teacher-2-2', q: '그 선생님은 수업을 어떻게 바꿨어?', kind: 'school',
            then: { id: 't-teacher-2-3', q: '애들은 그 수업을 뭐라고 불러?', kind: 'nametag' } } },
        { id: 't-teacher-3', q: '선생님이 칠판에 제일 먼저 쓴 말은?', kind: 'sign',
          then: { id: 't-teacher-3-2', q: '그걸 보고 애들은 뭐랬어?', kind: 'greet',
            then: { id: 't-teacher-3-3', q: '그날 알림장에는 뭐라고 적혔어?', kind: 'diary' } } }
      ]
    },
    {
      name: 'study',
      key: ['숙제', '시험', '성적', '공부', '학원'],
      cards: [
        { id: 't-study-1', q: '그럼 공부 잘하는 애는 어떤 애야?', kind: 'nametag',
          then: { id: 't-study-1-2', q: '그 애가 남몰래 하는 건 뭐야?', kind: 'warn',
            then: { id: 't-study-1-3', q: '들키면 뭐라고 둘러대?', kind: 'greet' } } },
        { id: 't-study-2', q: '학원은 뭘 가르쳐?', kind: 'ad',
          then: { id: 't-study-2-2', q: '거기 다녀도 안 되는 애는 왜 안 돼?', kind: 'letter',
            then: { id: 't-study-2-3', q: '그 애가 대신 잘하는 건?', kind: 'nametag' } } },
        { id: 't-study-3', q: '성적표에는 뭐가 적혀 나와?', kind: 'school',
          then: { id: 't-study-3-2', q: '그걸 본 엄마 첫마디는?', kind: 'nag',
            then: { id: 't-study-3-3', q: '너는 뭐라고 대꾸했어?', kind: 'greet' } } }
      ]
    },
    {
      name: 'food',
      key: ['급식', '밥을', '밥이', '라면', '먹', '음식', '간식', '과자', '치킨', '떡볶이'],
      cards: [
        { id: 't-food-1', q: '그럼 제일 맛없는 건 뭐가 돼?', kind: 'menu',
          then: { id: 't-food-1-2', q: '그걸 좋아하는 사람도 있어? 누구?', kind: 'nametag',
            then: { id: 't-food-1-3', q: '그 사람은 그게 왜 좋대?', kind: 'greet' } } },
        { id: 't-food-2', q: '편식하는 애는 어떻게 돼?', kind: 'nag',
          then: { id: 't-food-2-2', q: '몰래 버리는 방법도 있겠지?', kind: 'warn',
            then: { id: 't-food-2-3', q: '걸리면?', kind: 'news' } } },
        { id: 't-food-3', q: '제일 줄이 긴 데는 어디야?', kind: 'sign',
          then: { id: 't-food-3-2', q: '기다리면서 다들 뭐 해?', kind: 'scene',
            then: { id: 't-food-3-3', q: '새치기한 사람은 어떻게 됐어?', kind: 'news' } } }
      ]
    },
    {
      name: 'animal',
      key: ['고양이', '강아지', '동물', '물고기', '벌레', '공룡', '토끼', '햄스터', '호랑이'],
      cards: [
        { id: 't-animal-1', q: '거기서 사람은 뭐라고 불려?', kind: 'nametag',
          then: { id: 't-animal-1-2', q: '그렇게 불리면 기분이 어때?', kind: 'diary',
            then: { id: 't-animal-1-3', q: '그 이름은 누가 붙였어?', kind: 'nametag' } } },
        { id: 't-animal-2', q: '걔네가 제일 싫어하는 날은 언제야?', kind: 'calendar',
          then: { id: 't-animal-2-2', q: '그날엔 어디 숨어 있어?', kind: 'scene',
            then: { id: 't-animal-2-3', q: '찾으러 가는 사람은 누구야?', kind: 'job' } } },
        { id: 't-animal-3', q: '걔네끼리도 싸워? 뭐 때문에?', kind: 'news',
          then: { id: 't-animal-3-2', q: '화해는 어떻게 해?', kind: 'greet',
            then: { id: 't-animal-3-3', q: '끝까지 화해 안 한 둘은 어떻게 지내?', kind: 'diary' } } }
      ]
    },
    {
      name: 'money',
      key: ['돈이', '돈을', '돈 ', '월급', '용돈', '부자', '가난', '세금', '공짜', '가격'],
      cards: [
        { id: 't-money-1', q: '그럼 제일 비싼 건 뭐가 돼?', kind: 'price',
          then: { id: 't-money-1-2', q: '그걸 제일 많이 사 가는 사람은 누구야?', kind: 'diary',
            then: { id: 't-money-1-3', q: '안 사고 버티는 사람은 뭐라고 해?', kind: 'greet' } } },
        { id: 't-money-2', q: '지갑에는 뭐가 들어 있어?', kind: 'museum',
          then: { id: 't-money-2-2', q: '지갑 잃어버리면 어떡해?', kind: 'news',
            then: { id: 't-money-2-3', q: '주운 사람은 어떻게 했어?', kind: 'diary' } } },
        { id: 't-money-3', q: '은행은 뭘 하는 데가 돼?', kind: 'sign',
          then: { id: 't-money-3-2', q: '거기서 제일 바쁜 사람은?', kind: 'job',
            then: { id: 't-money-3-3', q: '그 사람 점심은 언제 먹어?', kind: 'diary' } } }
      ]
    },
    {
      name: 'phone',
      key: ['휴대폰', '핸드폰', '스마트폰', '게임', '유튜브', '인터넷', '단톡', '카톡', '읽씹', '인스타'],
      cards: [
        { id: 't-phone-1', q: '그럼 프로필 사진은 다들 뭘로 해?', kind: 'scene',
          then: { id: 't-phone-1-2', q: '그거 보고 오해한 적은 없어?', kind: 'news',
            then: { id: 't-phone-1-3', q: '오해는 어떻게 풀었어?', kind: 'greet' } } },
        { id: 't-phone-2', q: '엄마들은 그거 보고 뭐래?', kind: 'nag',
          then: { id: 't-phone-2-2', q: '그래서 몰래 하는 방법은?', kind: 'warn',
            then: { id: 't-phone-2-3', q: '제일 먼저 걸린 애는 누구야?', kind: 'news' } } },
        { id: 't-phone-3', q: '알림은 하루에 몇 번 울려?', kind: 'sign',
          then: { id: 't-phone-3-2', q: '제일 무서운 알림은 뭐야?', kind: 'warn',
            then: { id: 't-phone-3-3', q: '그 알림 오면 다들 어떻게 해?', kind: 'scene' } } }
      ]
    },
    {
      name: 'dream',
      key: ['잠을', '잠이', '잠 ', '꿈', '졸', '밤새', '잔다', '안 자'],
      cards: [
        { id: 't-dream-1', q: '그럼 꿈은 어떻게 꿔?', kind: 'scene',
          then: { id: 't-dream-1-2', q: '제일 인기 있는 꿈은 뭐야?', kind: 'ad',
            then: { id: 't-dream-1-3', q: '그 꿈 꾸려면 어떻게 해야 돼?', kind: 'proverb' } } },
        { id: 't-dream-2', q: '아침에 못 일어나는 애는 어떡해?', kind: 'nag',
          then: { id: 't-dream-2-2', q: '깨우는 사람은 누구야?', kind: 'job',
            then: { id: 't-dream-2-3', q: '그 사람은 누가 깨워?', kind: 'letter' } } },
        { id: 't-dream-3', q: '수업 시간에 조는 애한테 선생님은 뭐래?', kind: 'greet',
          then: { id: 't-dream-3-2', q: '그 애는 뭐라고 둘러대?', kind: 'greet',
            then: { id: 't-dream-3-3', q: '그 말이 통했어?', kind: 'news' } } }
      ]
    },
    {
      name: 'sky',
      key: ['비 대신', '비 오는', '눈 대신', '눈 오는', '바람', '구름', '하늘', '날씨', '무지개', '중력', '날 수', '날아'],
      cards: [
        { id: 't-sky-1', q: '그럼 일기예보는 뭐라고 해?', kind: 'news',
          then: { id: 't-sky-1-2', q: '예보가 틀린 날은 어땠어?', kind: 'diary',
            then: { id: 't-sky-1-3', q: '그날 기상캐스터는 뭐라고 사과했어?', kind: 'greet' } } },
        { id: 't-sky-2', q: '밖에 나갈 때 꼭 챙기는 건 뭐야?', kind: 'ad',
          then: { id: 't-sky-2-2', q: '그거 안 챙기고 나간 애는?', kind: 'news',
            then: { id: 't-sky-2-3', q: '그 애는 그다음부터 어떻게 다녀?', kind: 'scene' } } },
        { id: 't-sky-3', q: '그럼 소풍은 어디로 가?', kind: 'postcard',
          then: { id: 't-sky-3-2', q: '거기서 하면 안 되는 건?', kind: 'warn',
            then: { id: 't-sky-3-3', q: '그래도 한 애는 어떻게 됐어?', kind: 'news' } } }
      ]
    },
    {
      name: 'time',
      key: ['시간', '하루가', '하루에', '내일', '어제', '달력'],
      cards: [
        { id: 't-time-1', q: '그럼 약속 시간에 늦으면 뭐라고 해?', kind: 'greet',
          then: { id: 't-time-1-2', q: '그 말 믿어 줘?', kind: 'letter',
            then: { id: 't-time-1-3', q: '세 번 늦으면 어떻게 돼?', kind: 'law' } } },
        { id: 't-time-2', q: '그럼 제일 길게 느껴지는 시간은 언제야?', kind: 'calendar',
          then: { id: 't-time-2-2', q: '그 시간에 다들 뭐 하면서 버텨?', kind: 'scene',
            then: { id: 't-time-2-3', q: '그럼 제일 빨리 가는 시간은?', kind: 'calendar' } } },
        { id: 't-time-3', q: '달력은 어떻게 생겼어?', kind: 'calendar',
          then: { id: 't-time-3-2', q: '빨간 날은 무슨 날이야?', kind: 'calendar',
            then: { id: 't-time-3-3', q: '그날 꼭 하는 일은?', kind: 'diary' } } }
      ]
    },
    {
      name: 'age',
      key: ['나이', '어른', '아이가', '아이들', '아기', '늙', '젊', '생일'],
      cards: [
        { id: 't-age-1', q: '생일에는 뭘 해?', kind: 'calendar',
          then: { id: 't-age-1-2', q: '선물로 뭐가 제일 인기야?', kind: 'ad',
            then: { id: 't-age-1-3', q: '그 선물 받고 운 애도 있어? 왜?', kind: 'letter' } } },
        { id: 't-age-2', q: '할머니 할아버지는 뭐라고 하셔?', kind: 'nag',
          then: { id: 't-age-2-2', q: '옛날에는 어땠다고 하셔?', kind: 'history',
            then: { id: 't-age-2-3', q: '그 말 듣고 넌 뭐라고 했어?', kind: 'greet' } } },
        { id: 't-age-3', q: '그럼 어린이날은 어떻게 돼?', kind: 'calendar',
          then: { id: 't-age-3-2', q: '어른들은 그날 뭐 해?', kind: 'scene',
            then: { id: 't-age-3-3', q: '그날 제일 억울한 사람은 누구야?', kind: 'letter' } } }
      ]
    },
    {
      name: 'family',
      key: ['엄마', '아빠', '부모', '동생', '형이', '누나', '언니', '오빠', '가족'],
      cards: [
        { id: 't-family-1', q: '그럼 저녁 밥상에서는 무슨 얘기 해?', kind: 'greet',
          then: { id: 't-family-1-2', q: '그 얘기에 제일 화낸 사람은?', kind: 'nametag',
            then: { id: 't-family-1-3', q: '화는 어떻게 풀렸어?', kind: 'diary' } } },
        { id: 't-family-2', q: '동생들은 그걸로 뭘 해?', kind: 'scene',
          then: { id: 't-family-2-2', q: '그러다 뭘 망가뜨렸어?', kind: 'news',
            then: { id: 't-family-2-3', q: '누가 뒤집어썼어?', kind: 'letter' } } },
        { id: 't-family-3', q: '집안일은 누가 해?', kind: 'job',
          then: { id: 't-family-3-2', q: '안 하고 버티면?', kind: 'nag',
            then: { id: 't-family-3-3', q: '그래서 생긴 우리 집 규칙은?', kind: 'law' } } }
      ]
    },
    {
      name: 'friend',
      key: ['친구', '짝꿍', '왕따', '싸우', '화해', '비밀', '고백', '좋아하는'],
      cards: [
        { id: 't-friend-1', q: '그럼 단짝은 어떻게 알아봐?', kind: 'scene',
          then: { id: 't-friend-1-2', q: '단짝끼리만 하는 건 뭐야?', kind: 'proverb',
            then: { id: 't-friend-1-3', q: '그게 깨지는 날은 어떤 날이야?', kind: 'calendar' } } },
        { id: 't-friend-2', q: '절교는 어떻게 해?', kind: 'law',
          then: { id: 't-friend-2-2', q: '다시 친해지고 싶으면?', kind: 'letter',
            then: { id: 't-friend-2-3', q: '그 편지 첫 줄은?', kind: 'letter' } } },
        { id: 't-friend-3', q: '전학 온 애는 뭐부터 배워?', kind: 'school',
          then: { id: 't-friend-3-2', q: '그 애가 제일 헷갈려 하는 건?', kind: 'diary',
            then: { id: 't-friend-3-3', q: '누가 알려 줬어?', kind: 'nametag' } } }
      ]
    },
    {
      name: 'robot',
      key: ['로봇', 'AI', '인공지능', '기계', '컴퓨터'],
      cards: [
        { id: 't-robot-1', q: '걔네는 쉬는 시간에 뭐 해?', kind: 'scene',
          then: { id: 't-robot-1-2', q: '걔네도 하기 싫은 일이 있어?', kind: 'letter',
            then: { id: 't-robot-1-3', q: '하기 싫을 땐 뭐라고 해?', kind: 'greet' } } },
        { id: 't-robot-2', q: '고장 나면 어디로 데려가?', kind: 'sign',
          then: { id: 't-robot-2-2', q: '거기 대기실엔 누가 앉아 있어?', kind: 'scene',
            then: { id: 't-robot-2-3', q: '옆자리 애랑 무슨 얘기 했어?', kind: 'greet' } } },
        { id: 't-robot-3', q: '걔네한테 절대 시키면 안 되는 건?', kind: 'law',
          then: { id: 't-robot-3-2', q: '시킨 사람은 어떻게 됐어?', kind: 'news',
            then: { id: 't-robot-3-3', q: '그 일 뒤로 뭐가 바뀌었어?', kind: 'history' } } }
      ]
    },
    {
      name: 'talk',
      key: ['말을', '말하', '거짓말', '이름이', '언어', '존댓말', '목소리'],
      cards: [
        { id: 't-talk-1', q: '그럼 제일 하기 어려운 말은 뭐야?', kind: 'letter',
          then: { id: 't-talk-1-2', q: '그 말을 해야 할 땐 어떻게 해?', kind: 'scene',
            then: { id: 't-talk-1-3', q: '듣는 사람은 뭐라고 해 줘?', kind: 'greet' } } },
        { id: 't-talk-2', q: '싸울 땐 뭐라고 해?', kind: 'greet',
          then: { id: 't-talk-2-2', q: '그럼 사과는?', kind: 'greet',
            then: { id: 't-talk-2-3', q: '사과 안 받아 주면 어떡해?', kind: 'diary' } } },
        { id: 't-talk-3', q: '조용히 해야 하는 데서는 어떡해?', kind: 'sign',
          then: { id: 't-talk-3-2', q: '거기서 떠들면?', kind: 'warn',
            then: { id: 't-talk-3-3', q: '제일 크게 혼난 애는 뭘 했어?', kind: 'news' } } }
      ]
    },
    {
      name: 'body',
      key: ['키가', '머리', '손이', '몸이', '몸을', '투명', '힘이', '날개', '꼬리'],
      cards: [
        { id: 't-body-1', q: '그럼 병원에는 무슨 과가 새로 생겨?', kind: 'sign',
          then: { id: 't-body-1-2', q: '거기 제일 많이 오는 사람은?', kind: 'nametag',
            then: { id: 't-body-1-3', q: '의사는 뭐라고 해 줘?', kind: 'greet' } } },
        { id: 't-body-2', q: '옷은 어떻게 바뀌어?', kind: 'ad',
          then: { id: 't-body-2-2', q: '그 옷 처음 입고 나간 날 어땠어?', kind: 'diary',
            then: { id: 't-body-2-3', q: '그걸 보고 따라 한 애도 있어?', kind: 'news' } } },
        { id: 't-body-3', q: '체육 시간에는 뭐 해?', kind: 'school',
          then: { id: 't-body-3-2', q: '제일 잘하는 애 별명은?', kind: 'nametag',
            then: { id: 't-body-3-3', q: '그 애도 못하는 건 뭐야?', kind: 'letter' } } }
      ]
    },
    {
      name: 'space',
      key: ['우주', '별이', '별을', '태양', '지구', '외계인', '행성', '달나라', '보름달', '해가 지', '해가 뜨'],
      cards: [
        { id: 't-space-1', q: '밤하늘 보면 뭐가 제일 먼저 보여?', kind: 'scene',
          then: { id: 't-space-1-2', q: '그걸 보고 다들 무슨 소원을 빌어?', kind: 'letter',
            then: { id: 't-space-1-3', q: '그 소원 이뤄진 사람 있어?', kind: 'news' } } },
        { id: 't-space-2', q: '그럼 달력은 어떻게 달라져?', kind: 'calendar',
          then: { id: 't-space-2-2', q: '새로 생긴 쉬는 날은 무슨 날이야?', kind: 'calendar',
            then: { id: 't-space-2-3', q: '그날 꼭 먹는 건?', kind: 'menu' } } },
        { id: 't-space-3', q: '천문대 사람들은 요즘 뭐 하느라 바빠?', kind: 'job',
          then: { id: 't-space-3-2', q: '제일 크게 틀린 예측은 뭐였어?', kind: 'news',
            then: { id: 't-space-3-3', q: '사과는 뭐라고 했어?', kind: 'greet' } } }
      ]
    },
    {
      name: 'plant',
      key: ['나무', '꽃이', '꽃을', '씨앗', '식물', '숲', '열매', '잎'],
      cards: [
        { id: 't-plant-1', q: '그럼 물은 누가 줘?', kind: 'job',
          then: { id: 't-plant-1-2', q: '깜빡하고 안 주면 어떻게 돼?', kind: 'news',
            then: { id: 't-plant-1-3', q: '그 뒤로는 안 까먹으려고 어떻게 해?', kind: 'warn' } } },
        { id: 't-plant-2', q: '꽃집에서는 뭘 제일 많이 팔아?', kind: 'ad',
          then: { id: 't-plant-2-2', q: '그건 누구한테 주려고 사?', kind: 'letter',
            then: { id: 't-plant-2-3', q: '받은 사람은 뭐랬어?', kind: 'greet' } } },
        { id: 't-plant-3', q: '가을이 되면 어떻게 돼?', kind: 'calendar',
          then: { id: 't-plant-3-2', q: '떨어진 건 누가 주워 가?', kind: 'nametag',
            then: { id: 't-plant-3-3', q: '주워다 뭐에 써?', kind: 'diary' } } }
      ]
    },
    {
      name: 'sea',
      key: ['바다', '물속', '강물', '수영', '파도', '섬에', '섬이', '호수', '물에 '],
      cards: [
        { id: 't-sea-1', q: '그럼 수영 못하는 사람은 어떡해?', kind: 'warn',
          then: { id: 't-sea-1-2', q: '가르쳐 주는 사람은 누구야?', kind: 'job',
            then: { id: 't-sea-1-3', q: '첫 시간엔 뭐부터 배워?', kind: 'school' } } },
        { id: 't-sea-2', q: '바닷가에 제일 많이 떠밀려 오는 건 뭐야?', kind: 'museum',
          then: { id: 't-sea-2-2', q: '그걸 주운 사람은 어떻게 했어?', kind: 'diary',
            then: { id: 't-sea-2-3', q: '주인은 찾았어?', kind: 'news' } } },
        { id: 't-sea-3', q: '젖으면 안 되는 건 어디다 둬?', kind: 'sign',
          then: { id: 't-sea-3-2', q: '그래도 젖은 건 어떻게 말려?', kind: 'scene',
            then: { id: 't-sea-3-3', q: '제일 안 마르는 건 뭐야?', kind: 'museum' } } }
      ]
    },
    {
      name: 'feel',
      key: ['슬픔', '슬프', '눈물', '웃음', '기쁨', '행복', '외로', '화가', '분노', '사랑', '마음이', '마음을', '기분', '감정', '용기', '걱정'],
      cards: [
        { id: 't-feel-1', q: '그럼 그걸 숨기고 싶은 날엔 어떡해?', kind: 'warn',
          then: { id: 't-feel-1-2', q: '그래도 들킨 적 있어? 누구한테?', kind: 'nametag',
            then: { id: 't-feel-1-3', q: '그 사람은 보고 뭐랬어?', kind: 'greet' } } },
        { id: 't-feel-2', q: '그게 제일 많이 모이는 데는 어디야?', kind: 'sign',
          then: { id: 't-feel-2-2', q: '거기 처음 간 날 어땠어?', kind: 'diary',
            then: { id: 't-feel-2-3', q: '다시 가고 싶어?', kind: 'letter' } } },
        { id: 't-feel-3', q: '그걸 사고파는 사람도 있겠다. 얼마야?', kind: 'price',
          then: { id: 't-feel-3-2', q: '제일 많이 사 가는 사람은 누구야?', kind: 'nametag',
            then: { id: 't-feel-3-3', q: '그 사람은 사 간 걸 어디다 둬?', kind: 'scene' } } }
      ]
    },
    {
      name: 'power',
      key: ['마법', '초능력', '순간이동', '하늘을 날', '변신', '요술', '시간 여행', '과거로', '미래로', '타임머신', '소원'],
      cards: [
        { id: 't-power-1', q: '그럼 그걸 제일 시시한 데 쓰는 사람은 누구야?', kind: 'nametag',
          then: { id: 't-power-1-2', q: '뭐에 쓰는데?', kind: 'scene',
            then: { id: 't-power-1-3', q: '그걸 본 사람은 뭐랬어?', kind: 'greet' } } },
        { id: 't-power-2', q: '학교에서는 그거 쓰면 안 되지? 왜?', kind: 'law',
          then: { id: 't-power-2-2', q: '그래도 쓴 애는 어떻게 걸렸어?', kind: 'news',
            then: { id: 't-power-2-3', q: '벌로 뭘 했어?', kind: 'diary' } } },
        { id: 't-power-3', q: '그게 딱 한 번 말을 안 들은 날이 있어. 무슨 일이었어?', kind: 'news',
          then: { id: 't-power-3-2', q: '그래서 어떻게 수습했어?', kind: 'diary',
            then: { id: 't-power-3-3', q: '그 뒤로 생긴 버릇은?', kind: 'warn' } } }
      ]
    },
    {
      name: 'nation',
      key: ['나라', '대통령', '왕이', '왕을', '임금', '법률', '헌법', '새 법', '투표', '선거', '세금', '전쟁', '국회', '시장이'],
      cards: [
        { id: 't-nation-1', q: '그럼 뉴스 첫 소식은 뭐야?', kind: 'news',
          then: { id: 't-nation-1-2', q: '그 뉴스 보고 할머니는 뭐라고 하셔?', kind: 'nag',
            then: { id: 't-nation-1-3', q: '넌 뭐라고 대꾸했어?', kind: 'greet' } } },
        { id: 't-nation-2', q: '반대하는 사람들은 어디 모여?', kind: 'sign',
          then: { id: 't-nation-2-2', q: '거기서 뭐라고 외쳐?', kind: 'greet',
            then: { id: 't-nation-2-3', q: '그 말 듣고 바뀐 게 있어?', kind: 'history' } } },
        { id: 't-nation-3', q: '그 일로 제일 바빠진 직업은 뭐야?', kind: 'job',
          then: { id: 't-nation-3-2', q: '그 사람들은 언제 쉬어?', kind: 'calendar',
            then: { id: 't-nation-3-3', q: '쉬는 날엔 뭐 해?', kind: 'diary' } } }
      ]
    },
    {
      name: 'size',
      key: ['거인', '작아', '커진', '커지', '개미만', '손톱만', '집채만', '줄어'],
      cards: [
        { id: 't-size-1', q: '그럼 문은 어떻게 생겼어?', kind: 'sign',
          then: { id: 't-size-1-2', q: '거기 끼인 사람도 있겠다. 어떻게 빼냈어?', kind: 'news',
            then: { id: 't-size-1-3', q: '그 뒤로 뭐가 바뀌었어?', kind: 'law' } } },
        { id: 't-size-2', q: '밥은 얼마나 먹어?', kind: 'menu',
          then: { id: 't-size-2-2', q: '식당 주인은 뭐라고 해?', kind: 'greet',
            then: { id: 't-size-2-3', q: '그래서 메뉴판에 뭐가 새로 생겼어?', kind: 'menu' } } },
        { id: 't-size-3', q: '숨바꼭질하면 누가 유리해?', kind: 'scene',
          then: { id: 't-size-3-2', q: '제일 기막힌 데 숨은 애는 어디 숨었어?', kind: 'news',
            then: { id: 't-size-3-3', q: '어떻게 찾아냈어?', kind: 'diary' } } }
      ]
    },
    {
      name: 'ride',
      key: ['자동차', '버스', '지하철', '비행기', '기차', '자전거', '타고 다', '도로', '운전'],
      cards: [
        { id: 't-ride-1', q: '그럼 출근길은 어떤 모습이야?', kind: 'scene',
          then: { id: 't-ride-1-2', q: '지각한 사람은 뭐라고 둘러대?', kind: 'greet',
            then: { id: 't-ride-1-3', q: '그 말 통했어?', kind: 'news' } } },
        { id: 't-ride-2', q: '면허는 어떻게 따?', kind: 'school',
          then: { id: 't-ride-2-2', q: '시험에서 제일 많이 떨어지는 데는 어디야?', kind: 'warn',
            then: { id: 't-ride-2-3', q: '세 번 떨어진 사람은 어떻게 했어?', kind: 'diary' } } },
        { id: 't-ride-3', q: '주차는 어디다 해?', kind: 'sign',
          then: { id: 't-ride-3-2', q: '아무 데나 대면 어떻게 돼?', kind: 'law',
            then: { id: 't-ride-3-3', q: '딱지엔 뭐라고 적혀 있어?', kind: 'warn' } } }
      ]
    },
    {
      name: 'music',
      key: ['노래', '음악', '소리가', '소리를', '춤', '악기', '피아노'],
      cards: [
        { id: 't-music-1', q: '그럼 조용히 있고 싶은 사람은 어디로 가?', kind: 'sign',
          then: { id: 't-music-1-2', q: '거기 규칙은 뭐야?', kind: 'law',
            then: { id: 't-music-1-3', q: '그걸 어긴 사람은 뭘 했어?', kind: 'news' } } },
        { id: 't-music-2', q: '요즘 제일 유행하는 노래는 제목이 뭐야?', kind: 'cover',
          then: { id: 't-music-2-2', q: '첫 줄만 불러 봐.', kind: 'song',
            then: { id: 't-music-2-3', q: '그 노래 싫어하는 사람은 왜 싫대?', kind: 'letter' } } },
        { id: 't-music-3', q: '음악 시간에는 뭘 해?', kind: 'school',
          then: { id: 't-music-3-2', q: '제일 못하는 애는 어떻게 버텨?', kind: 'diary',
            then: { id: 't-music-3-3', q: '선생님은 그 애한테 뭐랬어?', kind: 'greet' } } }
      ]
    },
    {
      name: 'book',
      key: ['책이', '책을', '글이', '글을', '이야기', '소설', '만화', '도서관', '편지', '글자'],
      cards: [
        { id: 't-book-1', q: '그럼 도서관은 어떤 데가 돼?', kind: 'sign',
          then: { id: 't-book-1-2', q: '거기서 제일 인기 있는 건 뭐야?', kind: 'ad',
            then: { id: 't-book-1-3', q: '그거 빌리려면 얼마나 기다려?', kind: 'calendar' } } },
        { id: 't-book-2', q: '국어 시간에는 뭘 해?', kind: 'school',
          then: { id: 't-book-2-2', q: '숙제는 뭐가 나와?', kind: 'school',
            then: { id: 't-book-2-3', q: '안 해 온 애는 뭐라고 해?', kind: 'greet' } } },
        { id: 't-book-3', q: '그걸로 제일 유명해진 사람은 누구야?', kind: 'nametag',
          then: { id: 't-book-3-2', q: '그 사람 첫 문장은 뭐였어?', kind: 'diary',
            then: { id: 't-book-3-3', q: '그걸 읽고 운 사람은 왜 울었어?', kind: 'letter' } } }
      ]
    },
    {
      name: 'home',
      key: ['집이', '집에', '집을', '침대', '이불', '창문', '아파트'],
      cards: [
        { id: 't-home-1', q: '그럼 이사는 어떻게 해?', kind: 'scene',
          then: { id: 't-home-1-2', q: '제일 옮기기 힘든 건 뭐야?', kind: 'museum',
            then: { id: 't-home-1-3', q: '그건 결국 어떻게 했어?', kind: 'diary' } } },
        { id: 't-home-2', q: '옆집에서는 무슨 소리가 들려?', kind: 'scene',
          then: { id: 't-home-2-2', q: '참다못해 뭐라고 했어?', kind: 'greet',
            then: { id: 't-home-2-3', q: '옆집은 뭐라고 답했어?', kind: 'letter' } } },
        { id: 't-home-3', q: '집들이 선물은 뭘 사 가?', kind: 'ad',
          then: { id: 't-home-3-2', q: '받고 제일 곤란한 선물은?', kind: 'museum',
            then: { id: 't-home-3-3', q: '그건 지금 어디 있어?', kind: 'sign' } } }
      ]
    },
    {
      name: 'shop',
      key: ['가게', '시장에', '마트', '편의점', '장사', '유행', '손님', '사장'],
      cards: [
        { id: 't-shop-1', q: '그럼 제일 잘 팔리는 건 뭐야?', kind: 'ad',
          then: { id: 't-shop-1-2', q: '그거 다 떨어지면 어떡해?', kind: 'news',
            then: { id: 't-shop-1-3', q: '다음 날 줄은 몇 시부터 서?', kind: 'sign' } } },
        { id: 't-shop-2', q: '단골은 어떻게 알아봐 줘?', kind: 'greet',
          then: { id: 't-shop-2-2', q: '단골만 아는 메뉴가 있어?', kind: 'menu',
            then: { id: 't-shop-2-3', q: '그걸 처음 시킨 사람은 누구야?', kind: 'nametag' } } },
        { id: 't-shop-3', q: '망한 가게 자리에는 뭐가 들어와?', kind: 'sign',
          then: { id: 't-shop-3-2', q: '그 가게 사장님은 지금 뭐 해?', kind: 'diary',
            then: { id: 't-shop-3-3', q: '마지막 날 문에 뭐라고 써 붙였어?', kind: 'sign' } } }
      ]
    },
    {
      name: 'loose',
      fallback: true,   // 맞는 갈래가 하나도 없는 한 줄(후회, 운처럼 손에 안 잡히는 것)에 쓴다
      key: [],
      cards: [
        { id: 't-loose-1', q: '그러면 이건 누구 얘기야? 딱 한 사람만 대 봐.', kind: 'nametag',
          then: { id: 't-loose-1-2', q: '그 사람은 어느 날 뭘 했어?', kind: 'diary',
            then: { id: 't-loose-1-3', q: '그걸 본 사람은 뭐랬어?', kind: 'greet' } } },
        { id: 't-loose-2', q: '그게 한 장면이라면 어디서 벌어지는 일이야?', kind: 'scene',
          then: { id: 't-loose-2-2', q: '거기 누가 있어?', kind: 'nametag',
            then: { id: 't-loose-2-3', q: '그 사람 첫마디는?', kind: 'greet' } } },
        { id: 't-loose-3', q: '그게 눈에 보인다면 어떻게 생겼어?', kind: 'museum',
          then: { id: 't-loose-3-2', q: '만지면 어때?', kind: 'diary',
            then: { id: 't-loose-3-3', q: '다들 그걸 어디다 둬?', kind: 'sign' } } }
      ]
    }
  ];
})();
