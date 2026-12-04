/* 국어하니 · 자리(seat)의 말
 *
 * 묻는 말과 화면 글은 모두 여기에 있다. 엔진(engine.js)과 화면(app.js)은 문장을 지어내지 않는다.
 * 말투는 docs/조사/05_실제_묻는_말_표본.md 에 맞췄다(한 번에 하나, 짧게, 앞 답을 받아 "그럼", 낱말 되받기, 칭찬 없음).
 * 고칠 때 지킬 것: "A가 아니라 B" 꼴, 셋씩 늘어놓기, 맞장구("좋아요!", "그렇군요")를 쓰지 않는다.
 *
 * 끼워 넣는 자리
 *   {name}   카드의 이름 칸            {post}  선거 이름(회장)
 *   {echo}   답에서 그대로 딴 구절       {a} {b} 어긋난 두 말
 *   {이/가} {이요/요} {이라고/라고} {을/를}  바로 앞 말의 받침에 맞춰 엔진이 고른다
 */
(function (root) {
  var App = (root.App = root.App || {});
  var seat = (App.seat = App.seat || {});

  /* ───────── 화면 글 ───────── */
  seat.copy = {
    home: {
      seats: '어떤 자리를 앞두고 있나요',
      shelf: '서고',
      shelfLinks: [
        { href: 'handbook.html', label: '국어 공책' },
        { href: 'archive.html', label: '문학 서고' },
        { href: 'escape.html', label: '방탈출' },
        { href: 'exam.html', label: '수능 지문' },
        { href: 'maru.html', label: '낱말 놀이' },
        { href: 'talk.html', label: '하니와 말하기' }
      ],
      keep: '적은 것과 답은 이 기기에만 남습니다.'
    },
    card: {
      add: '새로 적기',
      start: '시작',
      edit: '고치기',
      remove: '지우기',
      blankOk: '비워 둬도 됩니다. 빈칸부터 묻습니다.',
      solo: '혼자 하기',
      pair: '옆 사람이 묻기'
    },
    round: {
      answerPh: '답을 적으세요',
      send: '답하기',
      mic: '말로 적기',
      micStop: '그만',
      forgot: '기억이 안 나요',
      quit: '그만하기'
    },
    pair: {
      guide: '질문을 소리 내어 읽어 주세요. 답이 끝나면 하나를 누릅니다.',
      next: '다음',
      short: '짧게 말했다',
      we: '우리라고만 했다',
      vague: '두루뭉술했다',
      stuck: '막혔다'
    },
    after: {
      /* 서류 면접 */
      mark: '방금 한 답입니다. 이름, 숫자, 그때 틀렸던 일이 있으면 눌러서 표시하세요.',
      none: '없음',
      more: '면접관이라면 어디를 더 묻겠어요? 한 군데만 고르세요.',
      blank: '비워 둔 칸',
      forgot: '기억이 안 난다고 한 곳',
      /* 초등 */
      hard: '제일 대답하기 어려웠던 질문 하나를 눌러 봐.',
      /* 공통 */
      fix: '카드 고치기',
      again: '다시 하기',
      sheet: '한 장으로 뽑기',
      before: '지난번',
      now: '이번'
    },
    sheet: {
      title: '면접 연습 기록',
      print: '인쇄',
      back: '돌아가기',
      marked: '밑줄은 본인이 표시한 곳',
      moreHere: '본인이 더 물을 곳으로 고른 답',
      teacher: '더 물은 것',
      pairTags: '옆 사람이 누른 것'
    },
    ai: {
      note: '되물을 낱말을 고를 때 답 한 줄이 서버를 거칩니다. 서버에는 남지 않습니다.'
    }
  };

  /* ───────── 자리 1 · 대입 서류 면접 ───────── */
  var docs = {
    id: 'docs',
    name: '대입 서류 면접',
    sub: '학생부 활동과 읽은 책',
    face: 'plain',          // 고양이 없음
    speech: 'formal',
    kinds: {
      act: {
        label: '활동',
        fields: [
          { key: 'name', label: '활동 이름', ph: '미세먼지 측정 동아리', required: true, max: 30 },
          { key: 'why', label: '하게 된 계기', ph: '' },
          { key: 'mine', label: '내가 직접 한 부분', ph: '' },
          { key: 'scene', label: '기억나는 장면이나 숫자 하나', ph: '' }
        ],
        /* 첫 질문은 비어 있는 칸의 문부터. 이 차례로 본다. */
        blankOrder: ['mine', 'why', 'scene'],
        doors: {
          /* openFilled / askFilled: 그 칸을 채워 둔 카드에서는 적어 둔 글을 받아서 묻는다.
             then: 그 문의 답에 규칙이 안 걸렸을 때 한 번 더 묻는 말.
             yn: "있나요?"로 묻는 문. "없었습니다" 같은 답에는 더 묻지 않고 넘어간다. */
          mine: {
            field: 'mine',
            open: '학생부에 {name}{이/가} 있네요. 여기서 학생이 직접 한 건 뭐였어요?',
            ask: '여기서 학생이 직접 한 건 뭐였어요?',
            openFilled: '학생부에 {name}{이/가} 있네요. 직접 한 부분에 {mine}{이라고/라고} 적었던데, 그건 어떻게 했어요?',
            askFilled: '직접 한 부분에 {mine}{이라고/라고} 적었던데, 그건 어떻게 했어요?',
            then: '그건 왜 학생이 맡게 됐어요?'
          },
          why: {
            field: 'why',
            open: '학생부에 {name}{이/가} 있네요. 이건 어떻게 하게 됐어요?',
            ask: '이건 어떻게 하게 됐어요?'
          },
          scene: {
            field: 'scene',
            open: '학생부에 {name}{이/가} 있네요. 하면서 제일 기억에 남는 장면 하나만 말해 볼래요?',
            ask: '하면서 제일 기억에 남는 장면 하나만 말해 볼래요?',
            openFilled: '학생부에 {name}{이/가} 있네요. {scene}{이라고/라고} 적었던데, 그때 얘기 좀 해 볼래요?',
            askFilled: '{scene}{이라고/라고} 적었던데, 그때 얘기 좀 해 볼래요?',
            then: '그때 무슨 생각이 들었어요?'
          },
          stuck: { ask: '하다가 제일 막막했던 때는 언제였나요?', then: '그래서 어떻게 했나요?' },
          method: { ask: '다른 방법도 있었을 텐데, 왜 그렇게 했나요?' },
          others: { ask: '같이 한 사람들은 뭘 했나요?', then: '그럼 학생은요?' },
          changed: { ask: '이걸 하고 나서 달라진 게 있나요?', yn: true, then: '예를 들면요?' },
          link: { ask: '이 활동이 지원한 학과와는 어떻게 이어지나요?' },
          again: { ask: '다시 한다면 뭘 다르게 할 건가요?' }
        },
        /* 마지막 "하나만 더"에 쓰는 문. 앞에서 안 쓴 것을 고른다. */
        lastDoors: ['again', 'changed', 'link'],
        forgot: [
          '괜찮아요. 그럼 기억나는 것부터 말해 볼래요?',
          '그럼 그날 누구랑 같이 했는지는 기억나요?',
          '네, 그건 넘어가죠.'
        ]
      },
      book: {
        label: '읽은 책',
        fields: [
          { key: 'name', label: '책 이름', ph: '침묵의 봄', required: true, max: 40 },
          { key: 'why', label: '읽게 된 계기', ph: '' },
          { key: 'left', label: '읽고 달라진 생각', ph: '' },
          { key: 'argue', label: '고개를 갸웃한 대목', ph: '' }
        ],
        blankOrder: ['left', 'why', 'argue'],
        doors: {
          left: {
            field: 'left', yn: true,
            open: '학생부에 {name}{을/를} 읽었다고 돼 있네요. 읽고 나서 생각이 달라진 게 있나요?',
            ask: '읽고 나서 생각이 달라진 게 있나요?',
            openFilled: '학생부에 {name}{을/를} 읽었다고 돼 있네요. 읽고 {left}{이라고/라고} 적었던데, 그 얘기 좀 해 볼래요?',
            askFilled: '읽고 {left}{이라고/라고} 적었던데, 그 얘기 좀 해 볼래요?',
            then: '예를 들면요?'
          },
          why: {
            field: 'why',
            open: '학생부에 {name}{을/를} 읽었다고 돼 있네요. 이 책은 어떻게 읽게 됐어요?',
            ask: '이 책은 어떻게 읽게 됐어요?'
          },
          argue: {
            field: 'argue', yn: true,
            open: '학생부에 {name}{을/를} 읽었다고 돼 있네요. 읽으면서 이건 좀 아닌데 싶었던 대목이 있었나요?',
            ask: '읽으면서 이건 좀 아닌데 싶었던 대목이 있었나요?',
            then: '왜 그렇게 느꼈어요?'
          },
          scene: { ask: '제일 기억에 남는 대목 하나만 말해 볼래요?', then: '그 대목이 왜 남았을까요?' },
          who: { ask: '이 책을 누구한테 권하고 싶어요?', then: '왜요?' },
          link: { ask: '이 책이 지원한 학과와는 어떻게 이어지나요?' },
          after: { ask: '이 책 다음에는 뭘 읽었나요?' }
        },
        lastDoors: ['after', 'link', 'who'],
        forgot: [
          '괜찮아요. 그럼 기억나는 장면 하나만 말해 볼래요?',
          '그럼 언제쯤 읽었는지는 기억나요?',
          '네, 그건 넘어가죠.'
        ]
      }
    },
    say: {
      hello: '긴장 풀고요. 간단한 것부터 물어볼게요.',
      ack: ['네.', '네, 알겠습니다.', '네, 알겠습니다. 다음 질문입니다.'],
      wait: '시간 많으니까 천천히 생각하고 답하세요.',
      last: '아, 하나만 더 물어볼게요.',
      bye: '네, 끝났습니다. 수고하셨어요.'
    },
    /* 답을 보고 한 번 더 묻는 규칙. 위에서부터 보고 맨 먼저 맞는 것 하나만 쓴다.
       같은 규칙은 한 판에 한 번. test 의 이름은 engine.js 가 구현한다. */
    follow: [
      { id: 'short', test: 'short', say: ['조금만 더 풀어서 말해 줄래요?'] },
      { id: 'clash', test: 'soloTeamClash', say: ['아까는 혼자 했다고 했는데 방금은 같이 했다고 했어요. 어느 쪽인가요?'] },
      { id: 'we', test: 'weOnly', say: ['{echo}{이요/요}? 그럼 그중에 학생이 맡은 건 어디까지였나요?'], pair: '그럼 그중에 학생이 맡은 건 어디까지였나요?' },
      { id: 'plot', test: 'plotOnly', kinds: ['book'], say: ['줄거리 말고요. 학생 생각은 어땠어요?'] },
      { id: 'interest', test: 'interestOnly', doors: ['why'], say: ['그럼 처음 관심 갖게 된 게 언제였나요?'] },
      { id: 'smooth', test: 'noTrouble', kinds: ['act'], doors: ['stuck'], say: ['한 번도 안 막혔어요? 그래도 제일 애먹은 데가 있었을 텐데요.'] },
      { id: 'vague', test: 'vague', say: ['구체적으로는요?'], pair: '구체적으로는요?' }
    ],
    /* 서버가 답에서 구절 하나를 골라 주면 한 판에 한 번 쓴다. 못 고르면 쓰지 않는다. */
    echo: [
      '{echo}{이요/요}? 그 얘기 조금만 더 해 볼래요?'
    ],
    pairTags: ['short', 'we', 'vague', 'stuck'],
    after: 'mark'   // 줄 긋기 + 더 물을 곳
  };

  /* ───────── 자리 2 · 전교 임원 선거 (초등) ───────── */
  var vote = {
    id: 'vote',
    name: '전교 임원 선거',
    sub: '나가는 까닭과 공약',
    face: 'hani',           // 하니가 묻는다
    speech: 'plain',        // 반말
    kinds: {
      run: {
        label: '선거',
        fields: [
          { key: 'post', label: '무슨 선거', ph: '회장', required: true, max: 12, preset: '회장' },
          { key: 'why', label: '나가고 싶은 까닭', ph: '' },
          { key: 'pledge', label: '공약 하나', ph: '' }
        ],
        blankOrder: ['why', 'pledge'],
        firstDoor: 'why',   // 선거는 늘 이 문으로 연다
        doors: {
          why: {
            field: 'why',
            open: '{post} 선거 나간다며. 왜 나가고 싶어?',
            ask: '왜 나가고 싶어?'
          },
          pledge: {
            field: 'pledge',
            open: '{post} 선거 나간다며. 공약은 뭐로 할 거야?',
            ask: '공약은 뭐로 할 거야?',
            askFilled: '공약에 {pledge}{이라고/라고} 적었네. 그게 잘 안 되면 어떡할 거야?',
            then: '그게 잘 안 되면 어떡할 거야?',
            thenFilled: ''
          },
          problem: {
            ask: '지금 우리 학교는 어디가 제일 별로야?',
            then: '그럼 네가 {post} 되면 그걸 어떻게 할 건데?'
          },
          whyYou: { ask: '다른 애도 할 수 있는데 왜 네가 해야 돼?' },
          first: { ask: '{post} 되면 첫날 뭐부터 할 거야?', then: '그다음엔?' },
          against: { ask: '그 공약 싫다는 친구가 있으면 뭐라고 할래?' },
          help: { ask: '혼자서는 못 할 텐데, 누구한테 도와 달라고 할 거야?', then: '그 사람이 싫다고 하면?' }
        },
        lastDoors: ['whyYou', 'first', 'against'],
        forgot: [
          '괜찮아. 생각나는 것부터 말해 봐.',
          '그럼 이건 넘어가고 다음 거 해 보자.'
        ]
      }
    },
    say: {
      hello: '',
      ack: ['응.', '그래.', '응, 다음.'],
      wait: '천천히 해도 돼. 생각나는 것부터 말해 봐.',
      last: '하나만 더 물어볼게.',
      bye: '응, 여기까지. 한 번 더 해 볼래?'
    },
    follow: [
      /* 아이는 짧게 답한다. "몰라요", "그냥요"쯤일 때만 더 말해 달라고 한다(빈칸 빼고 6자 미만) */
      { id: 'short', test: 'kidShort', say: ['조금만 더 말해 줄래?'] },
      /* then: 이 되묻기에 답하면 한 번 더 묻는 말. covers: 이 규칙을 쓰면 그 문은 물은 것으로 친다 */
      { id: 'better', test: 'kidBetter', say: ['{echo}? 지금은 어디가 별로인데?'], pair: '지금은 어디가 별로인데?',
        then: '그럼 네가 {post} 되면 그걸 어떻게 할 건데?', covers: ['problem'] },
      { id: 'hard', test: 'kidHard', say: ['열심히? 뭘 열심히 할 건데?'], pair: '뭘 열심히 할 건데?' },
      { id: 'vague', test: 'kidVague', say: ['예를 들면?'], pair: '예를 들면?' }
    ],
    echo: [
      '{echo}? 그 얘기 좀 더 해 봐.'
    ],
    pairTags: ['short', 'vague', 'stuck'],
    after: 'hard'   // 제일 어려웠던 질문 고르기
  };

  seat.seats = { docs: docs, vote: vote };
  seat.order = ['docs', 'vote'];

  /* ───────── 규칙이 보는 낱말 ───────── */
  seat.words = {
    /* 혼자 했다는 말 / 여럿이 했다는 말 */
    solo: ['혼자', '혼자서', '단독으로', '저 혼자', '제가 다'],
    team: ['저희', '우리', '조원', '팀원', '모둠', '같이', '함께', '친구들과', '친구들이랑'],
    /* "저희 조", "우리 팀"처럼 되받을 구절을 딸 때 뒤에 붙을 수 있는 말 */
    teamNoun: ['조', '팀', '모둠', '동아리', '반', '부', '학교'],
    me: ['저는', '제가', '저도', '저만', '저 혼자', '내가', '나는'],
    /* 뭉뚱그린 말 */
    vague: ['분석', '탐구', '조사', '느꼈', '느끼', '배웠', '배우게', '깨달', '알게 되', '성장', '노력', '열심히', '다양한', '많은 것', '의미 있', '뜻깊', '도움이 되'],
    interest: ['관심', '흥미', '좋아해서', '좋아서', '재미있어 보여', '궁금해서'],
    noTrouble: ['어려움 없', '어려움은 없', '힘든 건 없', '힘든 점은 없', '문제 없', '문제는 없', '별로 없', '딱히 없', '순조'],
    plot: ['줄거리', '내용은', '주인공', '이야기는', '라는 내용', '다루는 책', '에 대한 책'],
    /* 답을 못 한 말. 이런 답은 "기억이 안 나요"를 누른 것처럼 사다리로 받는다. then 도 묻지 않는다 */
    nonAnswer: ['모르겠', '몰라', '기억이 안', '기억 안', '기억이 잘 안', '생각이 안', '생각 안 나', '글쎄요', '그냥요', '잘 모르'],
    /* "없었습니다" 같은 답. 짧고(빈칸 빼고 25자 미만) 이 낱말이 있으면 더 묻지 않고 다음 문으로 간다 */
    negative: ['없었', '없습니다', '없어요', '없는데', '아니요', '아뇨', '딱히', '별로요'],
    /* 초등 */
    kidBetter: ['더 좋게', '더 좋은', '좋은 학교', '행복한 학교', '즐거운 학교', '재미있는 학교', '멋진 학교'],
    kidHard: ['열심히'],
    kidVague: ['모두', '다 같이', '친구들을 위해', '학교를 위해', '도움이 되', '봉사']
  };
})(typeof window !== 'undefined' ? window : globalThis);
