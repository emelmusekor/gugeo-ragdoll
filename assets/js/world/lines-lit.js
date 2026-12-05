/* 작품에서 시작하는 "만약에".
   남이 지은 세상(작품)의 한 군데를 바꿔 놓고 거기서부터 짓는다.
   work 는 App.ask.works 의 id. if 는 "만약에" 뒤에 그대로 이어진다.
   cards 는 그 한 줄에만 통하는 물음(적힌 차례대로). then 은 그 답을 물고 늘어지는 물음.
   말투와 kind 는 lines.js 와 같다. cover 는 책 표지(새 제목), excerpt 는 밑줄 친 책 한 쪽(작품에서 찾은 대목),
   scene 은 사진 한 장(장면). */
(function () {
  var root = typeof window !== 'undefined' ? window : globalThis;
  var App = (root.App = root.App || {});
  App.world = App.world || {};

  /* 작품 세상 어디에나 통하는 물음. 작품 세상에서는 lines.js 의 여느 카드와 after 를 쓰지 않고
     그 한 줄의 cards 와 이것, 그리고 litAfter 만 낸다. */
  App.world.litCommon = [
    { id: 'lc-who', q: '이렇게 되면 누구 하루가 제일 많이 바뀌어?', kind: 'letter',
      then: { id: 'lc-who-2', q: '어떻게 바뀌어?', kind: 'scene' } },
    { id: 'lc-keep', q: '그래도 그대로 남는 건 뭐야?', kind: 'museum',
      then: { id: 'lc-keep-2', q: '그게 작품 어디에 나와?', kind: 'excerpt' } },
    { id: 'lc-end', q: '그러면 끝은 어떻게 나? 한 줄로.', kind: 'scene',
      then: { id: 'lc-end-2', q: '그 끝을 보고 제일 놀랄 사람은 누구야?', kind: 'nametag' } },
    { id: 'lc-gone', q: '그럼 원래 있던 장면 가운데 뭐가 없어져?', kind: 'scene',
      then: { id: 'lc-gone-2', q: '그 장면이 없어져서 아쉬운 건 뭐야?', kind: 'plain' } },
    { id: 'lc-month', q: '그러고 한 달 뒤엔 어떻게 됐어?', kind: 'history',
      then: { id: 'lc-month-2', q: '그걸 지켜본 사람은 뭐라고 했어?', kind: 'greet' } },
    { id: 'lc-thing', q: '이렇게 되면 새로 생기는 물건이 하나 있어. 뭐야?', kind: 'museum',
      then: { id: 'lc-thing-2', q: '그건 누가 제일 아껴?', kind: 'nametag' } },
    { id: 'lc-reader', q: '이렇게 바뀐 걸 읽은 사람은 뭐라고 할까?', kind: 'letter',
      then: { id: 'lc-reader-2', q: '너는 어느 쪽이 더 마음에 남아?', kind: 'plain' } },
    { id: 'lc-author', q: '지은이가 이걸 보면 뭐라고 할까?', kind: 'greet',
      then: { id: 'lc-author-2', q: '너는 뭐라고 대답할 거야?', kind: 'greet' } },
    { id: 'lc-talk', q: '이렇게 된 뒤 처음 마주친 두 사람, 무슨 말을 주고받아?', kind: 'greet',
      then: { id: 'lc-talk-2', q: '그 말 뒤에 숨긴 속마음은?', kind: 'letter' } },
    { id: 'lc-night', q: '그날 밤 잠 못 든 사람은 누구야?', kind: 'nametag',
      then: { id: 'lc-night-2', q: '뒤척이면서 무슨 생각을 했어?', kind: 'diary' } },
    { id: 'lc-you', q: '네가 그 자리에 있었다면 뭘 했을 것 같아?', kind: 'diary',
      then: { id: 'lc-you-2', q: '그랬으면 누가 제일 고마워했을까?', kind: 'nametag' } },
    { id: 'lc-year', q: '일 년 뒤 같은 날, 그 사람은 어디서 뭘 하고 있어?', kind: 'scene',
      then: { id: 'lc-year-2', q: '작년 그날을 떠올리면 뭐라고 해?', kind: 'greet' } },
    { id: 'lc-line', q: '바뀐 이야기에서 제일 마음에 남을 한 문장을 네가 써 봐.', kind: 'letter',
      then: { id: 'lc-line-2', q: '원래 작품에서 마음에 남은 문장도 하나 찾아 줘.', kind: 'excerpt' } },
    { id: 'lc-miss', q: '이렇게 바뀌고 나서 제일 아쉬워할 사람은 누구야?', kind: 'letter',
      then: { id: 'lc-miss-2', q: '뭐가 아쉽대?', kind: 'greet' } }
  ];

  /* 작품 세상에서, then 이 없는 답 뒤에 오는 물고 늘어지는 물음. 한 세상에서 하나는 한 번만.
     onlyKind: 방금 답이 그 물건일 때만 낸다. notKind: 방금 답이 그 물건이면 내지 않는다. notQ: 방금 물음에 그 말이 들어 있으면 내지 않는다(같은 걸 두 번 묻지 않게). wide: 방금 물음만이 아니라 이 세상에서 이미 한 물음 어디에든 notQ 가 들어 있으면 내지 않는다. */
  App.world.litAfter = [
    { id: 'la-fix', q: '원문 보고 나니 어때? 아까 답, 손볼 데 있으면 고쳐 봐.', kind: 'plain', onlyKind: ['excerpt'] },
    { id: 'la-where', q: '작품 어디를 보고 그렇게 생각했어?', kind: 'excerpt', notKind: ['excerpt'], notQ: '작품|시에서|찾아|어디' },
    { id: 'la-feel', q: '그 장면에서 제일 속 타는 사람은 누구야?', kind: 'letter', notQ: '마음|누구' },
    { id: 'la-next', q: '그러면 원래 작품이랑 뭐가 제일 달라져?', kind: 'plain', notQ: '원래|달라|견주', wide: true }
  ];

  App.world.lit = [
    {
      work: 'unsu',
      ifs: [
        {
          id: 'lit-unsu-1',
          if: '김 첨지가 그날 일을 나가지 않았다면',
          cards: [
            { id: 'l-unsu-1a', q: '아내는 그 말을 듣고 뭐라고 했을까?', kind: 'greet',
              then: { id: 'l-unsu-1a-2', q: '김 첨지는 뭐라고 대꾸했을까? 그 사람 말투로.', kind: 'greet' } },
            { id: 'l-unsu-1b', q: '근데 그럼 그날 저녁은 뭘 먹어?', kind: 'menu',
              then: { id: 'l-unsu-1b-2', q: '그건 어디서 났어?', kind: 'scene' } },
            { id: 'l-unsu-1c', q: '돈이 한 푼도 없잖아. 약은 어떻게 구해?', kind: 'price',
              then: { id: 'l-unsu-1c-2', q: '작품 어디를 보면 그럴 사람 같아?', kind: 'excerpt' } },
            { id: 'l-unsu-1d', q: '그날 밤 김 첨지 일기, 첫 줄만.', kind: 'diary',
              then: { id: 'l-unsu-1d-2', q: '둘째 줄은?', kind: 'diary' } },
            { id: 'l-unsu-1e', q: '그래도 제목이 운수 좋은 날이야? 새로 지어 봐.', kind: 'cover',
              then: { id: 'l-unsu-1e-2', q: '왜 그렇게 지었어?', kind: 'plain' } },
            { id: 'l-unsu-1f', q: '앞집 마마님은 그날 전찻길까지 어떻게 갔을까?', kind: 'scene',
              then: { id: 'l-unsu-1f-2', q: '김 첨지가 그날 처음 번 돈이 얼마였는지 작품에서 찾아 줘.', kind: 'excerpt' } },
            { id: 'l-unsu-1g', q: '아픈 아내 옆에서 하루 종일 뭘 했어?', kind: 'diary',
              then: { id: 'l-unsu-1g-2', q: '개똥이는 그동안 뭐 하고 있었어?', kind: 'scene' } }
          ]
        },
        {
          id: 'lit-unsu-2',
          if: '설렁탕을 사흘 전에 사다 줬다면',
          cards: [
            { id: 'l-unsu-2a', q: '사다 주면서 뭐라고 했을까? 김 첨지 말투로.', kind: 'greet',
              then: { id: 'l-unsu-2a-2', q: '작품에서 그 말투가 제일 잘 보이는 데는 어디야?', kind: 'excerpt' } },
            { id: 'l-unsu-2b', q: '근데 그 돈은 어디서 났어?', kind: 'price',
              then: { id: 'l-unsu-2b-2', q: '그 돈을 모으느라 뭘 못 했어?', kind: 'diary' } },
            { id: 'l-unsu-2c', q: '아내는 그걸 다 먹었을까?', kind: 'diary',
              then: { id: 'l-unsu-2c-2', q: '먹으면서 무슨 말을 했을까?', kind: 'greet' } },
            { id: 'l-unsu-2d', q: '그러면 마지막 장면은 어떻게 달라져?', kind: 'scene',
              then: { id: 'l-unsu-2d-2', q: '원래 마지막 장면이랑 뭐가 제일 달라?', kind: 'plain' } },
            { id: 'l-unsu-2e', q: '그러면 비 오던 그날, 김 첨지는 일을 나갔을까?', kind: 'diary',
              then: { id: 'l-unsu-2e-2', q: '작품 어디를 보고 그렇게 생각했어?', kind: 'excerpt' } },
            { id: 'l-unsu-2f', q: '설렁탕집 주인은 김 첨지를 보고 뭐라고 했을까?', kind: 'greet',
              then: { id: 'l-unsu-2f-2', q: '김 첨지네가 평소에 뭘 먹고 살았는지 작품에서 찾아 줘.', kind: 'excerpt' } },
            { id: 'l-unsu-2g', q: '치삼이를 만나면 그 얘기를 뭐라고 자랑해?', kind: 'greet',
              then: { id: 'l-unsu-2g-2', q: '작품에서 둘이 술집에서 나눈 말 가운데 하나만 찾아 줘.', kind: 'excerpt' } }
          ]
        }
      ]
    },
    {
      work: 'dongbaek',
      ifs: [
        {
          id: 'lit-dongbaek-1',
          if: '그 감자를 받아먹었다면',
          cards: [
            { id: 'l-dong-1a', q: '감자 맛은 어땠어?', kind: 'diary',
              then: { id: 'l-dong-1a-2', q: '먹고 나서 점순이한테 뭐라고 했어?', kind: 'greet' } },
            { id: 'l-dong-1b', q: '점순이는 다음 날 뭐라고 했을까?', kind: 'greet',
              then: { id: 'l-dong-1b-2', q: '작품 속 점순이 말투랑 닮았어? 어디가?', kind: 'excerpt' } },
            { id: 'l-dong-1c', q: '근데 그럼 닭싸움은 붙었을까?', kind: 'news',
              then: { id: 'l-dong-1c-2', q: '그럼 고추장은 누가 먹어?', kind: 'scene' } },
            { id: 'l-dong-1d', q: '어머니가 알면 뭐라고 해?', kind: 'nag',
              then: { id: 'l-dong-1d-2', q: '어머니가 왜 그렇게 조심시키는지, 작품에서 찾아 줘.', kind: 'excerpt' } },
            { id: 'l-dong-1e', q: '동백꽃 속에 쓰러지는 장면은 어떻게 됐어?', kind: 'scene',
              then: { id: 'l-dong-1e-2', q: '그럼 이 이야기는 어디서 끝나?', kind: 'plain' } },
            { id: 'l-dong-1f', q: '점순이네 수탉은 그 뒤로 어떻게 지내?', kind: 'news',
              then: { id: 'l-dong-1f-2', q: '우리 닭은?', kind: 'scene' } },
            { id: 'l-dong-1g', q: '동네에 무슨 소문이 났어?', kind: 'news',
              then: { id: 'l-dong-1g-2', q: '그 소문이 왜 무서운지 작품에서 찾아 줘.', kind: 'excerpt' } }
          ]
        },
        {
          id: 'lit-dongbaek-2',
          if: '점순이가 이 이야기를 쓴다면',
          cards: [
            { id: 'l-dong-2a', q: '첫 문장은 뭐야?', kind: 'diary',
              then: { id: 'l-dong-2a-2', q: '둘째 문장은?', kind: 'diary' } },
            { id: 'l-dong-2b', q: '감자를 내밀 때 속으로 무슨 생각 했어?', kind: 'letter',
              then: { id: 'l-dong-2b-2', q: '작품 어디를 보고 그렇게 생각했어?', kind: 'excerpt' } },
            { id: 'l-dong-2c', q: '점순이는 그 애를 뭐라고 적어? 뜻도.', kind: 'dict', two: ['부르는 말', '뜻'],
              then: { id: 'l-dong-2c-2', q: '그렇게 부를 만한 까닭이 작품에 있어?', kind: 'excerpt' } },
            { id: 'l-dong-2d', q: '닭은 왜 괴롭혔다고 적을까?', kind: 'letter',
              then: { id: 'l-dong-2d-2', q: '그 애가 알아챘으면 어떻게 됐을까?', kind: 'scene' } },
            { id: 'l-dong-2e', q: '제목은 그대로 동백꽃이야?', kind: 'cover',
              then: { id: 'l-dong-2e-2', q: '왜 그렇게 지었어?', kind: 'plain' } },
            { id: 'l-dong-2f', q: '“느 집엔 이거 없지?” 하고 나서 속으로는 뭐라고 했어?', kind: 'letter',
              then: { id: 'l-dong-2f-2', q: '그 말을 들은 그 애 얼굴을 점순이 눈으로 적어 봐.', kind: 'scene' } },
            { id: 'l-dong-2g', q: '마지막 장면, 점순이는 왜 같이 쓰러졌다고 적을까?', kind: 'diary',
              then: { id: 'l-dong-2g-2', q: '작품에서 그때 무슨 냄새가 났지?', kind: 'excerpt' } }
          ]
        }
      ]
    },
    {
      work: 'mannyeon',
      ifs: [
        {
          id: 'lit-mannyeon-1',
          if: '창남이가 끝까지 웃옷을 안 벗었다면',
          cards: [
            { id: 'l-man-1a', q: '체조 선생님은 뭐라고 했을까?', kind: 'nag',
              then: { id: 'l-man-1a-2', q: '작품 속 선생님 말투랑 닮았어? 어디가?', kind: 'excerpt' } },
            { id: 'l-man-1b', q: '반 애들은 그날부터 창남이를 뭐라고 불러?', kind: 'nametag',
              then: { id: 'l-man-1b-2', q: '창남이는 그 별명 듣고 뭐라고 해?', kind: 'greet' } },
            { id: 'l-man-1c', q: '근데 그럼 만년 샤쓰라는 말은 어떻게 돼?', kind: 'museum',
              then: { id: 'l-man-1c-2', q: '그 말이 원래 어떻게 나왔는지 작품에서 찾아 줘.', kind: 'excerpt' } },
            { id: 'l-man-1d', q: '집에 가서 어머니한테는 뭐라고 해?', kind: 'greet',
              then: { id: 'l-man-1d-2', q: '어머니는 뭐라고 했을까?', kind: 'greet' } },
            { id: 'l-man-1e', q: '이 이야기 제목은 뭐가 돼?', kind: 'cover',
              then: { id: 'l-man-1e-2', q: '왜 그렇게 지었어?', kind: 'plain' } },
            { id: 'l-man-1f', q: '그날 창남이 속마음을 한 줄로.', kind: 'letter',
              then: { id: 'l-man-1f-2', q: '작품 속 창남이는 곤란할 때 어떻게 했지? 찾아 줘.', kind: 'excerpt' } },
            { id: 'l-man-1g', q: '다음 체조 시간에는 어떻게 됐어?', kind: 'news',
              then: { id: 'l-man-1g-2', q: '선생님은 그걸 보고 어떻게 했어?', kind: 'scene' } }
          ]
        },
        {
          id: 'lit-mannyeon-2',
          if: '창남이네 동네에 불이 나지 않았다면',
          cards: [
            { id: 'l-man-2a', q: '체조 시간에 웃옷을 벗으라고 했을 때 어떻게 됐어?', kind: 'news',
              then: { id: 'l-man-2a-2', q: '그럼 반 애들은 창남이를 어떤 애로 알았을까?', kind: 'letter' } },
            { id: 'l-man-2b', q: '근데 그럼 이 이야기에서 뭐가 사라져?', kind: 'museum',
              then: { id: 'l-man-2b-2', q: '그게 원래 어디에 나와?', kind: 'excerpt' } },
            { id: 'l-man-2c', q: '그래도 창남이는 반에서 인기 있었을까?', kind: 'letter',
              then: { id: 'l-man-2c-2', q: '작품 어디를 보고 그렇게 생각했어?', kind: 'excerpt' } },
            { id: 'l-man-2d', q: '선생님이 창남이한테 한마디 한다면?', kind: 'greet',
              then: { id: 'l-man-2d-2', q: '창남이는 뭐라고 대답해?', kind: 'greet' } },
            { id: 'l-man-2e', q: '그날 아침 창남이는 뭘 입고 학교에 와?', kind: 'scene',
              then: { id: 'l-man-2e-2', q: '작품에서 창남이가 옷을 누구한테 줬는지 찾아 줘.', kind: 'excerpt' } },
            { id: 'l-man-2f', q: '어머니는 그날 창남이한테 뭐라고 했을까?', kind: 'greet',
              then: { id: 'l-man-2f-2', q: '작품에서 어머니 눈이 어떻다고 했는지 찾아 줘.', kind: 'excerpt' } }
          ]
        }
      ]
    },
    {
      work: 'seosi',
      ifs: [
        {
          id: 'lit-seosi-1',
          if: '바람 한 점 없는 밤이라면',
          cards: [
            { id: 'l-seo-1a', q: '그럼 잎새는 어떻게 하고 있어?', kind: 'scene',
              then: { id: 'l-seo-1a-2', q: '그걸 보는 마음은 어때?', kind: 'letter' } },
            { id: 'l-seo-1b', q: '그래도 괴로웠을까?', kind: 'letter',
              then: { id: 'l-seo-1b-2', q: '시의 어느 줄을 보고 그렇게 생각했어?', kind: 'excerpt' } },
            { id: 'l-seo-1c', q: '별은 이제 뭐에 스쳐? 마지막 줄을 다시 써 봐.', kind: 'song',
              then: { id: 'l-seo-1c-2', q: '원래 줄이랑 느낌이 어떻게 달라?', kind: 'plain' } },
            { id: 'l-seo-1d', q: '그 밤에 한 다짐, 한 줄로.', kind: 'law',
              then: { id: 'l-seo-1d-2', q: '시에 있는 다짐이랑 뭐가 달라?', kind: 'plain' } },
            { id: 'l-seo-1e', q: '그 밤 하늘을 우러러보면 뭐가 보여?', kind: 'scene',
              then: { id: 'l-seo-1e-2', q: '시의 첫 줄을 찾아 줘.', kind: 'excerpt' } },
            { id: 'l-seo-1f', q: '죽어 가는 것들 가운데 하나만 골라 봐. 뭐야?', kind: 'nametag',
              then: { id: 'l-seo-1f-2', q: '그걸 어떻게 사랑할 거야?', kind: 'plain' } }
          ]
        },
        {
          id: 'lit-seosi-2',
          if: '이 시를 쉰 살에 썼다면',
          cards: [
            { id: 'l-seo-2a', q: '첫 줄은 어떻게 바뀌어?', kind: 'song',
              then: { id: 'l-seo-2a-2', q: '둘째 줄은?', kind: 'song' } },
            { id: 'l-seo-2b', q: '부끄러운 게 뭐였을까? 하나만.', kind: 'diary',
              then: { id: 'l-seo-2b-2', q: '시의 어느 줄에서 그런 느낌이 났어?', kind: 'excerpt' } },
            { id: 'l-seo-2c', q: '주어진 길은 어디까지 걸어왔어?', kind: 'sign',
              then: { id: 'l-seo-2c-2', q: '남은 길은 어때 보여?', kind: 'scene' } },
            { id: 'l-seo-2d', q: '제목은 그래도 서시야?', kind: 'cover',
              then: { id: 'l-seo-2d-2', q: '왜 그렇게 지었어?', kind: 'plain' } },
            { id: 'l-seo-2e', q: '“죽는 날까지”는 뭐라고 바뀔까?', kind: 'song',
              then: { id: 'l-seo-2e-2', q: '원래 줄이랑 견주면 어때?', kind: 'plain' } },
            { id: 'l-seo-2f', q: '쉰 살의 밤에도 별이 바람에 스쳐?', kind: 'scene',
              then: { id: 'l-seo-2f-2', q: '시의 마지막 줄을 찾아 줘.', kind: 'excerpt' } }
          ]
        }
      ]
    },
    {
      work: 'jindallae',
      ifs: [
        {
          id: 'lit-jindallae-1',
          if: '가던 사람이 뒤를 돌아본다면',
          cards: [
            { id: 'l-jin-1a', q: '그때 나는 뭐 하고 있어?', kind: 'scene',
              then: { id: 'l-jin-1a-2', q: '눈이 마주치면 어떻게 해?', kind: 'diary' } },
            { id: 'l-jin-1b', q: '돌아보고 한마디 한다면?', kind: 'greet',
              then: { id: 'l-jin-1b-2', q: '나는 뭐라고 대답해? 시의 말투로.', kind: 'greet' } },
            { id: 'l-jin-1c', q: '뿌려 둔 진달래꽃은 어떻게 됐어?', kind: 'scene',
              then: { id: 'l-jin-1c-2', q: '시에서는 그 꽃을 어떻게 하라고 했지?', kind: 'excerpt' } },
            { id: 'l-jin-1d', q: '그러면 마지막 연은 어떻게 끝나?', kind: 'song',
              then: { id: 'l-jin-1d-2', q: '원래 마지막 줄이랑 뭐가 달라?', kind: 'plain' } },
            { id: 'l-jin-1e', q: '나는 정말 눈물을 안 흘렸을까?', kind: 'diary',
              then: { id: 'l-jin-1e-2', q: '시에서는 뭐라고 했지?', kind: 'excerpt' } },
            { id: 'l-jin-1f', q: '그 사람이 다시 걸어오면 뭐라고 할 거야?', kind: 'greet',
              then: { id: 'l-jin-1f-2', q: '시의 첫 연이랑 견주면 어때?', kind: 'plain' } }
          ]
        },
        {
          id: 'lit-jindallae-2',
          if: '떠나는 사람이 답장을 쓴다면',
          cards: [
            { id: 'l-jin-2a', q: '첫 줄은?', kind: 'postcard',
              then: { id: 'l-jin-2a-2', q: '둘째 줄은?', kind: 'postcard' } },
            { id: 'l-jin-2b', q: '꽃을 밟고 갔어, 비켜 갔어?', kind: 'diary',
              then: { id: 'l-jin-2b-2', q: '시에서는 뭐라고 했는데?', kind: 'excerpt' } },
            { id: 'l-jin-2c', q: '왜 떠나는지 한 줄로.', kind: 'letter',
              then: { id: 'l-jin-2c-2', q: '시 속의 나는 그걸 알고 있었을까?', kind: 'plain' } },
            { id: 'l-jin-2d', q: '답장에 붙일 제목.', kind: 'cover',
              then: { id: 'l-jin-2d-2', q: '왜 그렇게 지었어?', kind: 'plain' } },
            { id: 'l-jin-2e', q: '영변의 약산에는 가 본 적이 있다고 쓸까?', kind: 'postcard',
              then: { id: 'l-jin-2e-2', q: '시에서 그 꽃을 어디서 따 온다고 했지?', kind: 'excerpt' } },
            { id: 'l-jin-2f', q: '“말없이 고이 보내 드리우리다”라는 말에 뭐라고 답해?', kind: 'letter',
              then: { id: 'l-jin-2f-2', q: '그 말을 정말 믿었을까?', kind: 'plain' } }
          ]
        }
      ]
    },
    {
      work: 'eomma',
      ifs: [
        {
          id: 'lit-eomma-1',
          if: '정말 강변으로 이사 갔다면',
          cards: [
            { id: 'l-eom-1a', q: '집 앞에는 뭐가 보여?', kind: 'scene',
              then: { id: 'l-eom-1a-2', q: '시에서는 뜰에 뭐가 있다고 했지?', kind: 'excerpt' } },
            { id: 'l-eom-1b', q: '첫날 밤에 무슨 소리가 들려?', kind: 'diary',
              then: { id: 'l-eom-1b-2', q: '시에서 뒷문 밖에서 나는 소리는 뭐였어?', kind: 'excerpt' } },
            { id: 'l-eom-1c', q: '엄마는 뭐라고 해?', kind: 'greet',
              then: { id: 'l-eom-1c-2', q: '누나는?', kind: 'greet' } },
            { id: 'l-eom-1d', q: '거기서 처음 사귄 친구는 누구야?', kind: 'nametag',
              then: { id: 'l-eom-1d-2', q: '둘이 뭐 하고 놀아?', kind: 'scene' } },
            { id: 'l-eom-1e', q: '금모래로 제일 먼저 뭘 만들어?', kind: 'scene',
              then: { id: 'l-eom-1e-2', q: '시에서 모래를 뭐라고 했지?', kind: 'excerpt' } },
            { id: 'l-eom-1f', q: '한 달쯤 살아 보니 불편한 건 뭐야?', kind: 'diary',
              then: { id: 'l-eom-1f-2', q: '그래도 강변이 좋아?', kind: 'plain' } }
          ]
        },
        {
          id: 'lit-eomma-2',
          if: '엄마랑 누나가 싫다고 한다면',
          cards: [
            { id: 'l-eom-2a', q: '엄마는 왜 싫대?', kind: 'letter',
              then: { id: 'l-eom-2a-2', q: '나는 뭐라고 졸라?', kind: 'greet' } },
            { id: 'l-eom-2b', q: '누나는 뭐라고 해?', kind: 'greet',
              then: { id: 'l-eom-2b-2', q: '그 말 듣고 어떻게 했어?', kind: 'diary' } },
            { id: 'l-eom-2c', q: '그럼 지금 사는 데는 어떤 곳일까?', kind: 'scene',
              then: { id: 'l-eom-2c-2', q: '시에 그게 나와 있어?', kind: 'plain' } },
            { id: 'l-eom-2d', q: '한 줄만 더 붙여서 졸라 봐.', kind: 'song',
              then: { id: 'l-eom-2d-2', q: '둘째 줄도?', kind: 'song' } },
            { id: 'l-eom-2e', q: '아빠는 왜 안 불렀을까?', kind: 'letter',
              then: { id: 'l-eom-2e-2', q: '시에서 부른 사람을 다 찾아 줘.', kind: 'excerpt' } },
            { id: 'l-eom-2f', q: '혼자라도 강변에 가 본다면 뭘 하고 와?', kind: 'diary',
              then: { id: 'l-eom-2f-2', q: '돌아와서 엄마한테 뭐라고 해?', kind: 'greet' } }
          ]
        }
      ]
    },
    {
      work: 'byeol',
      ifs: [
        {
          id: 'lit-byeol-1',
          if: '별이 하나도 뜨지 않은 밤이라면',
          cards: [
            { id: 'l-byeol-1a', q: '그럼 뭘 세고 있어?', kind: 'scene',
              then: { id: 'l-byeol-1a-2', q: '그걸 세면서 떠오르는 이름 하나만.', kind: 'nametag' } },
            { id: 'l-byeol-1b', q: '어머니를 뭐라고 불러 봐?', kind: 'greet',
              then: { id: 'l-byeol-1b-2', q: '시에서는 어머니를 어떻게 불렀지?', kind: 'excerpt' } },
            { id: 'l-byeol-1c', q: '흙에 쓴 이름은 어떻게 했어?', kind: 'diary',
              then: { id: 'l-byeol-1c-2', q: '시에서는 그 이름을 어떻게 했는데?', kind: 'excerpt' } },
            { id: 'l-byeol-1d', q: '그래도 봄은 와? 마지막 연을 다시 써 봐.', kind: 'song',
              then: { id: 'l-byeol-1d-2', q: '원래 마지막 연이랑 뭐가 달라?', kind: 'plain' } },
            { id: 'l-byeol-1e', q: '그 밤에 편지를 쓴다면 누구한테 써?', kind: 'postcard',
              then: { id: 'l-byeol-1e-2', q: '시에서 떠올린 이름들을 찾아 줘.', kind: 'excerpt' } },
            { id: 'l-byeol-1f', q: '한여름 밤이었다면 뭐가 달라져?', kind: 'scene',
              then: { id: 'l-byeol-1f-2', q: '시에서 계절이 보이는 줄을 찾아 줘.', kind: 'excerpt' } }
          ]
        },
        {
          id: 'lit-byeol-2',
          if: '별 하나에 붙일 말을 네가 고른다면',
          cards: [
            { id: 'l-byeol-2a', q: '첫 별에는 뭘 붙일 거야?', kind: 'nametag',
              then: { id: 'l-byeol-2a-2', q: '왜 그게 제일 먼저야?', kind: 'plain' } },
            { id: 'l-byeol-2b', q: '시에 있는 것 가운데 하나를 뺀다면?', kind: 'museum',
              then: { id: 'l-byeol-2b-2', q: '그게 빠지면 시가 어떻게 달라져?', kind: 'plain' } },
            { id: 'l-byeol-2c', q: '마지막 별에는?', kind: 'nametag',
              then: { id: 'l-byeol-2c-2', q: '시에서 마지막 별에 붙은 말은 뭐였지?', kind: 'excerpt' } },
            { id: 'l-byeol-2d', q: '네 별에도 봄이 오면 뭐가 돋아나?', kind: 'scene',
              then: { id: 'l-byeol-2d-2', q: '시에서는 뭐가 돋아난다고 했어?', kind: 'excerpt' } },
            { id: 'l-byeol-2e', q: '별 하나에는 사람 이름을 붙여 봐. 누구야?', kind: 'nametag',
              then: { id: 'l-byeol-2e-2', q: '시에서는 누구누구 이름을 불렀지?', kind: 'excerpt' } },
            { id: 'l-byeol-2f', q: '네 별들을 다 세고 나면 무슨 생각이 들어?', kind: 'diary',
              then: { id: 'l-byeol-2f-2', q: '시에서는 왜 다 못 센다고 했어?', kind: 'excerpt' } }
          ]
        }
      ]
    },
    {
      work: 'jahwasang',
      ifs: [
        {
          id: 'lit-jahwasang-1',
          if: '우물 속 사나이가 말을 건다면',
          cards: [
            { id: 'l-jah-1a', q: '첫마디는 뭐야?', kind: 'greet',
              then: { id: 'l-jah-1a-2', q: '나는 뭐라고 대답해?', kind: 'greet' } },
            { id: 'l-jah-1b', q: '왜 자꾸 왔다 갔다 하느냐고 물으면?', kind: 'letter',
              then: { id: 'l-jah-1b-2', q: '시에서는 몇 번 돌아갔지? 찾아 줘.', kind: 'excerpt' } },
            { id: 'l-jah-1c', q: '사나이는 우물 밖 사람을 어떻게 볼까?', kind: 'letter',
              then: { id: 'l-jah-1c-2', q: '미워하다가 가엾어하는 데가 시 어디야?', kind: 'excerpt' } },
            { id: 'l-jah-1d', q: '그러면 마지막 줄은 어떻게 바뀌어?', kind: 'song',
              then: { id: 'l-jah-1d-2', q: '원래 마지막 줄이랑 뭐가 달라?', kind: 'plain' } },
            { id: 'l-jah-1e', q: '사나이는 우물 속이 어떻다고 해?', kind: 'scene',
              then: { id: 'l-jah-1e-2', q: '시에서 우물 속에 뭐가 있었지?', kind: 'excerpt' } },
            { id: 'l-jah-1f', q: '헤어질 때 사나이가 한 말은?', kind: 'greet',
              then: { id: 'l-jah-1f-2', q: '나는 돌아가다가 또 돌아왔을까?', kind: 'plain' } }
          ]
        },
        {
          id: 'lit-jahwasang-2',
          if: '우물이 말라 있었다면',
          cards: [
            { id: 'l-jah-2a', q: '그럼 뭘 들여다봐?', kind: 'scene',
              then: { id: 'l-jah-2a-2', q: '거기서도 그 사나이가 보여?', kind: 'diary' } },
            { id: 'l-jah-2b', q: '달과 구름과 바람은 어디로 갔어?', kind: 'museum',
              then: { id: 'l-jah-2b-2', q: '시에서 우물 속에 있던 걸 다 찾아 줘.', kind: 'excerpt' } },
            { id: 'l-jah-2c', q: '그래도 미워졌다 그리워졌다 했을까?', kind: 'letter',
              then: { id: 'l-jah-2c-2', q: '왜 그렇게 생각해?', kind: 'plain' } },
            { id: 'l-jah-2d', q: '제목은 그래도 자화상이야?', kind: 'cover',
              then: { id: 'l-jah-2d-2', q: '왜 그렇게 지었어?', kind: 'plain' } },
            { id: 'l-jah-2e', q: '마른 우물 바닥에 뭐가 떨어져 있어?', kind: 'scene',
              then: { id: 'l-jah-2e-2', q: '그걸 주워서 어떻게 했어?', kind: 'diary' } },
            { id: 'l-jah-2f', q: '그 우물은 어디에 있는 우물이야?', kind: 'sign',
              then: { id: 'l-jah-2f-2', q: '시에서는 어디에 있다고 했지?', kind: 'excerpt' } }
          ]
        }
      ]
    },
    {
      work: 'cheongpodo',
      ifs: [
        {
          id: 'lit-cheongpodo-1',
          if: '손님이 정말 찾아온 날이라면',
          cards: [
            { id: 'l-che-1a', q: '손님은 어떤 모습으로 와?', kind: 'scene',
              then: { id: 'l-che-1a-2', q: '시에서는 어떤 몸으로 온다고 했지?', kind: 'excerpt' } },
            { id: 'l-che-1b', q: '만나서 첫마디는?', kind: 'greet',
              then: { id: 'l-che-1b-2', q: '손님은 뭐라고 대답해?', kind: 'greet' } },
            { id: 'l-che-1c', q: '식탁에는 뭐가 올라와?', kind: 'menu',
              then: { id: 'l-che-1c-2', q: '시에서 마련해 두라고 한 건 뭐였어?', kind: 'excerpt' } },
            { id: 'l-che-1d', q: '포도를 따 먹은 손은 어떻게 됐어?', kind: 'diary',
              then: { id: 'l-che-1d-2', q: '그 손을 보고 무슨 말을 했을까?', kind: 'greet' } },
            { id: 'l-che-1e', q: '손님은 어디서부터 뭘 타고 왔어?', kind: 'scene',
              then: { id: 'l-che-1e-2', q: '시에서는 뭐가 밀려온다고 했지?', kind: 'excerpt' } },
            { id: 'l-che-1f', q: '둘이 포도를 먹으면서 무슨 얘기를 해?', kind: 'greet',
              then: { id: 'l-che-1f-2', q: '이 마을 전설은 어떤 얘기일까?', kind: 'plain' } }
          ]
        },
        {
          id: 'lit-cheongpodo-2',
          if: '손님이 끝내 오지 않는다면',
          cards: [
            { id: 'l-che-2a', q: '은쟁반과 모시 수건은 어떻게 돼?', kind: 'museum',
              then: { id: 'l-che-2a-2', q: '아이는 뭐라고 물어?', kind: 'greet' } },
            { id: 'l-che-2b', q: '그해 청포도는 누가 먹어?', kind: 'diary',
              then: { id: 'l-che-2b-2', q: '맛은 어땠대?', kind: 'letter' } },
            { id: 'l-che-2c', q: '그래도 다음 칠월에 또 기다릴까?', kind: 'letter',
              then: { id: 'l-che-2c-2', q: '시 어디를 보고 그렇게 생각했어?', kind: 'excerpt' } },
            { id: 'l-che-2d', q: '마지막 연을 다시 써 봐.', kind: 'song',
              then: { id: 'l-che-2d-2', q: '원래 연이랑 뭐가 달라?', kind: 'plain' } },
            { id: 'l-che-2e', q: '하늘 밑 푸른 바다는 그날 어땠어?', kind: 'scene',
              then: { id: 'l-che-2e-2', q: '시에서 바다가 어떻게 했다고 했지?', kind: 'excerpt' } },
            { id: 'l-che-2f', q: '기다리다 지친 날, 혼잣말로 뭐라고 해?', kind: 'greet',
              then: { id: 'l-che-2f-2', q: '그래도 식탁은 차려 둬?', kind: 'plain' } }
          ]
        }
      ]
    },
    {
      work: 'nim',
      ifs: [
        {
          id: 'lit-nim-1',
          if: '님이 한마디 남기고 갔다면',
          cards: [
            { id: 'l-nim-1a', q: '뭐라고 했을까?', kind: 'greet',
              then: { id: 'l-nim-1a-2', q: '나는 그 말을 듣고 뭐라고 했어?', kind: 'greet' } },
            { id: 'l-nim-1b', q: '그 말을 듣고도 슬픔이 희망이 됐을까?', kind: 'letter',
              then: { id: 'l-nim-1b-2', q: '시에서 슬픔을 희망으로 옮기는 데가 어디야?', kind: 'excerpt' } },
            { id: 'l-nim-1c', q: '사랑의 노래는 이제 뭘 휩싸고 돌아?', kind: 'song',
              then: { id: 'l-nim-1c-2', q: '원래 마지막 줄을 찾아 줘.', kind: 'excerpt' } },
            { id: 'l-nim-1d', q: '그럼 제목은 뭐가 돼?', kind: 'cover',
              then: { id: 'l-nim-1d-2', q: '왜 그렇게 지었어?', kind: 'plain' } },
            { id: 'l-nim-1e', q: '님은 어느 길로 갔어?', kind: 'sign',
              then: { id: 'l-nim-1e-2', q: '시에서는 어떤 길로 갔다고 했지?', kind: 'excerpt' } },
            { id: 'l-nim-1f', q: '첫 키스의 추억은 그 뒤로 어떻게 됐어?', kind: 'museum',
              then: { id: 'l-nim-1f-2', q: '시에서는 그 추억이 뭘 어떻게 했다고 했지?', kind: 'excerpt' } }
          ]
        },
        {
          id: 'lit-nim-2',
          if: '님이 돌아온 날에 이 시를 다시 쓴다면',
          cards: [
            { id: 'l-nim-2a', q: '첫 줄은?', kind: 'song',
              then: { id: 'l-nim-2a-2', q: '원래 첫 줄이랑 견주면?', kind: 'plain' } },
            { id: 'l-nim-2b', q: '티끌이 된 옛 맹세는 어떻게 됐어?', kind: 'museum',
              then: { id: 'l-nim-2b-2', q: '시에서는 그 맹세를 뭐에 견줬지?', kind: 'excerpt' } },
            { id: 'l-nim-2c', q: '님한테 제일 먼저 하는 말은?', kind: 'greet',
              then: { id: 'l-nim-2c-2', q: '님은 뭐라고 해?', kind: 'greet' } },
            { id: 'l-nim-2d', q: '그날은 달력에 뭐라고 적어?', kind: 'calendar',
              then: { id: 'l-nim-2d-2', q: '그날엔 뭘 해?', kind: 'diary' } },
            { id: 'l-nim-2e', q: '“님은 갔습니다”는 뭐라고 바뀌어?', kind: 'song',
              then: { id: 'l-nim-2e-2', q: '시에서 그 줄을 찾아 줘.', kind: 'excerpt' } },
            { id: 'l-nim-2f', q: '그동안 부른 사랑의 노래를 님이 들었을까?', kind: 'letter',
              then: { id: 'l-nim-2f-2', q: '들었다면 뭐라고 했을까?', kind: 'greet' } }
          ]
        }
      ]
    },
    {
      work: 'hyangsu',
      ifs: [
        {
          id: 'lit-hyangsu-1',
          if: '그곳에 다시 돌아가 본다면',
          cards: [
            { id: 'l-hya-1a', q: '제일 먼저 어디부터 가 봐?', kind: 'sign',
              then: { id: 'l-hya-1a-2', q: '시에서 그곳을 뭐라고 그렸지?', kind: 'excerpt' } },
            { id: 'l-hya-1b', q: '그대로인 건 뭐야?', kind: 'museum',
              then: { id: 'l-hya-1b-2', q: '달라진 건?', kind: 'scene' } },
            { id: 'l-hya-1c', q: '아버지는 뭐라고 하셔?', kind: 'greet',
              then: { id: 'l-hya-1c-2', q: '시에서 아버지는 뭘 하고 계셨지?', kind: 'excerpt' } },
            { id: 'l-hya-1d', q: '그래도 꿈엔들 잊힐 리 없다고 할까?', kind: 'letter',
              then: { id: 'l-hya-1d-2', q: '왜 그렇게 생각해?', kind: 'plain' } },
            { id: 'l-hya-1e', q: '실개천은 아직도 흘러?', kind: 'scene',
              then: { id: 'l-hya-1e-2', q: '시에서 실개천이 어떻게 흐른다고 했지?', kind: 'excerpt' } },
            { id: 'l-hya-1f', q: '얼룩백이 황소는 어디 있어?', kind: 'news',
              then: { id: 'l-hya-1f-2', q: '시에서 황소가 뭘 한다고 했지?', kind: 'excerpt' } }
          ]
        },
        {
          id: 'lit-hyangsu-2',
          if: '네가 살던 곳으로 이 시를 한 연 쓴다면',
          cards: [
            { id: 'l-hya-2a', q: '무슨 소리가 들리는 곳이야?', kind: 'song',
              then: { id: 'l-hya-2a-2', q: '시에서는 무슨 소리가 났지?', kind: 'excerpt' } },
            { id: 'l-hya-2b', q: '누가 뭘 하고 있어?', kind: 'scene',
              then: { id: 'l-hya-2b-2', q: '시에서는 누가 뭘 하고 있었어?', kind: 'excerpt' } },
            { id: 'l-hya-2c', q: '그 연의 끝줄은?', kind: 'song',
              then: { id: 'l-hya-2c-2', q: '시의 끝줄이랑 견주면?', kind: 'plain' } },
            { id: 'l-hya-2d', q: '거기에 이름을 붙인다면?', kind: 'cover',
              then: { id: 'l-hya-2d-2', q: '왜 그렇게 지었어?', kind: 'plain' } },
            { id: 'l-hya-2e', q: '거기 겨울밤은 어때?', kind: 'scene',
              then: { id: 'l-hya-2e-2', q: '시에서 겨울밤을 그린 데를 찾아 줘.', kind: 'excerpt' } },
            { id: 'l-hya-2f', q: '“그곳이 차마 꿈엔들 잊힐 리야” 자리에 네 말을 넣어 봐.', kind: 'song',
              then: { id: 'l-hya-2f-2', q: '원래 줄이랑 견주면?', kind: 'plain' } }
          ]
        }
      ]
    },
    {
      work: 'bombom',
      ifs: [
        {
          id: 'lit-bombom-1',
          if: '점순이 키가 한 뼘 자랐다면',
          cards: [
            { id: 'l-bom-1a', q: '장인님은 이번엔 무슨 핑계를 대?', kind: 'nag',
              then: { id: 'l-bom-1a-2', q: '작품에서 장인님이 댄 핑계를 찾아 줘.', kind: 'excerpt' } },
            { id: 'l-bom-1b', q: '나는 뭐라고 따져?', kind: 'greet',
              then: { id: 'l-bom-1b-2', q: '장인님은 뭐라고 받아쳐?', kind: 'greet' } },
            { id: 'l-bom-1c', q: '점순이는 뭐라고 해?', kind: 'greet',
              then: { id: 'l-bom-1c-2', q: '작품에서 점순이가 나한테 한 말은 뭐였지?', kind: 'excerpt' } },
            { id: 'l-bom-1d', q: '그러면 성례는 치렀을까?', kind: 'news',
              then: { id: 'l-bom-1d-2', q: '작품 어디를 보고 그렇게 생각했어?', kind: 'excerpt' } },
            { id: 'l-bom-1e', q: '제목은 그래도 봄봄이야?', kind: 'cover',
              then: { id: 'l-bom-1e-2', q: '왜 그렇게 지었어?', kind: 'plain' } },
            { id: 'l-bom-1f', q: '나는 그날 일을 얼마나 열심히 했어?', kind: 'diary',
              then: { id: 'l-bom-1f-2', q: '작품에서 내가 일을 안 하고 버틴 데를 찾아 줘.', kind: 'excerpt' } },
            { id: 'l-bom-1g', q: '뭉태는 이 소식을 듣고 뭐래?', kind: 'greet',
              then: { id: 'l-bom-1g-2', q: '작품에서 뭉태가 나한테 한 말을 찾아 줘.', kind: 'excerpt' } }
          ]
        },
        {
          id: 'lit-bombom-2',
          if: '그 싸움에서 점순이가 내 편을 들었다면',
          cards: [
            { id: 'l-bom-2a', q: '점순이는 뭐라고 소리쳤을까?', kind: 'greet',
              then: { id: 'l-bom-2a-2', q: '작품에서는 뭐라고 소리쳤지?', kind: 'excerpt' } },
            { id: 'l-bom-2b', q: '장인님 얼굴은 어땠어?', kind: 'scene',
              then: { id: 'l-bom-2b-2', q: '그 뒤에 장인님은 뭐라고 했을까?', kind: 'greet' } },
            { id: 'l-bom-2c', q: '구장님은 누구 손을 들어 줘?', kind: 'law',
              then: { id: 'l-bom-2c-2', q: '작품에서 구장님은 뭐라고 했지?', kind: 'excerpt' } },
            { id: 'l-bom-2d', q: '그러면 이야기 끝은 어떻게 돼?', kind: 'scene',
              then: { id: 'l-bom-2d-2', q: '원래 끝이랑 뭐가 제일 달라?', kind: 'plain' } },
            { id: 'l-bom-2e', q: '그날 밤 내 일기, 첫 줄만.', kind: 'diary',
              then: { id: 'l-bom-2e-2', q: '둘째 줄은?', kind: 'diary' } },
            { id: 'l-bom-2f', q: '장모님은 누구 편을 들어?', kind: 'greet',
              then: { id: 'l-bom-2f-2', q: '작품에서는 장모님이 어떻게 했지?', kind: 'excerpt' } },
            { id: 'l-bom-2g', q: '다음 날 아침, 나는 일하러 나갔을까?', kind: 'diary',
              then: { id: 'l-bom-2g-2', q: '작품에서는 싸운 뒤에 어떻게 됐지?', kind: 'excerpt' } }
          ]
        }
      ]
    }
  ];
})();
