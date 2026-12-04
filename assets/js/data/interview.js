/* 면접 문항 등록부. interview-*.js 파일들이 App.interview({...})로 문항을 등록합니다.
   맞고 틀리고를 가리지 않습니다. 말로 답하고, 꼬리 질문에 이어 답하고, 내 답을 다시 듣습니다.

   문항 하나의 모양
   App.interview({
     id: '10-1-04-a',              // 단원 id + 문항 기호(a, b, c …)
     unit: '10-1-04',              // 이어진 단원. 사람을 묻는 문항(type '나')은 unit 없이 band: 'high' | '7-9' | '5-6' | '3-4' | '1-2' | 'all'
     strand: 'read',               // 말하는 자리 줄기: me | show | why | read | face (없으면 type 으로 어림: App.strandOf)
     type: '제시문',               // 제시문 | 개념 설명 | 적용 | 견해 | 비교 | 경험 | 나
     title: '숨은 전제 찾기',      // 목록에 보이는 짧은 이름
     passage: { title, by, lines:[…], note },   // 제시문 (없으면 생략). 빈 줄은 ''
     q: '제시문의 주장을 한 문장으로 요약하고, 근거가 타당한지 평가해 보세요.',
     prep: 90,                     // 준비 시간(초). 인쇄 카드에만 쓰던 값이라 지금은 화면에 나오지 않는다
     time: 120,                    // 답변 시간(초)
     points: [ { text: '주장을 한 문장으로 요약', keys: ['주장', '요약'] }, … ],  // 답에 들어가야 할 요소 3~5개
     look: '면접관이 보는 것 한 줄',
     sample: '예시 답변. 말하듯이, 답변 시간 안에 말할 수 있는 길이',   // type '나' 는 자기 이야기여야 하므로 두지 않는다
     follow: ['꼬리 질문 1', '꼬리 질문 2'],   // 답을 끝내면 차례로 이어서 묻는다
   });
   초등 문항(type '장면')은 아이가 어떤 자리에 서고 하니가 역을 맡아 묻는다. 글자를 몰라도 되게 소리로 읽어 준다.
   App.interviewArc('1-1', { title: '숲속 탐험대', intro: '학기 이야기를 여는 한두 문장' });
   App.interview({
     id: '1-1-06-a', unit: '1-1-06', type: '장면', title: '준비물 챙기기',
     scene: { place: 'forest', role: '탐험대 대장', setup: '상황 한두 문장. 소리로 읽어 준다' },   // place 는 App.SCENE_PLACES 가운데 하나
     q: '하니가 하는 말 그대로', time: 30, points: [ { text } ], look: '곁에서 듣는 어른이 볼 것', sample: '아이 말투의 예시 답', follow: ['…', '…'],
   });
   keys 는 예전에 자동 표시에 쓰던 값으로, 지금은 쓰지 않습니다(새 문항에는 적지 않아도 됩니다). */
(function () {
  var App = (window.App = window.App || {});

  App.interviews = [];

  /* 사이트에 실린 면접 문항 파일. 새 파일 interview-<key>.js 를 다 쓰면 여기에 더한다. */
  App.interviewFiles = ['me-56', 'me-34', 'me-12', '6', '5', '4', '3', '2', '1', 'me', '10-1', '10-2', '7', '8', '9'];

  /* 합치기 전의 문항 id → 지금 id. 기록과 내 답을 읽을 때 이어 준다(interview-me.js 에서 채운다) */
  App.interviewAlias = {};

  /* 말하는 자리 다섯 줄기(초1~고3까지 같은 줄기가 깊어진다) + 면접(줄기들을 이어 묻는 자리) */
  App.STRANDS = [
    { key: 'me', name: '나를 말하기' },
    { key: 'show', name: '그려 주기' },
    { key: 'why', name: '까닭 대기' },
    { key: 'read', name: '읽고 말하기' },
    { key: 'face', name: '맞서 말하기' },
  ];
  App.strandName = function (key) {
    if (key === 'interview') return '면접';
    for (var i = 0; i < App.STRANDS.length; i++) if (App.STRANDS[i].key === key) return App.STRANDS[i].name;
    return '';
  };
  /* 문항의 줄기. strand 칸이 없는 문항은 type 으로 어림한다 */
  App.strandOf = function (q) {
    if (q.strand && App.strandName(q.strand) && q.strand !== 'interview') return q.strand;
    var t = q.type;
    if (t === '나' || t === '경험') return 'me';
    if (t === '개념 설명' || t === '적용') return 'show';
    if (t === '견해') return 'why';
    if (t === '제시문' || t === '비교' || t === '작품') return 'read';
    return 'show';
  };

  App.INTERVIEW_TYPES = ['제시문', '개념 설명', '적용', '견해', '비교', '경험', '나', '장면'];

  /* 장면 배경 그림 키 (scene.place) */
  App.SCENE_PLACES = ['home', 'class', 'yard', 'shop', 'library', 'forest', 'stage', 'studio', 'street', 'room'];

  /* 초등은 학기마다 이야기 하나. 그 학기 장면 8개가 이 이야기의 차례다. */
  App.interviewArcs = {};
  App.interviewArc = function (semKey, def) {
    if (semKey && def) App.interviewArcs[semKey] = def;
  };

  App.interview = function (def) {
    if (!def || !def.id) return;
    var m = /^(\d{1,2})-(\d)-(\d+)/.exec(def.unit || def.id);
    def.semKey = m ? m[1] + '-' + m[2] : def.semKey || '';
    def.grade = m ? Number(m[1]) : def.grade || 0;
    def.points = def.points || [];
    def.follow = def.follow || [];
    def.prep = def.prep || 60;
    def.time = def.time || 90;
    App.interviews.push(def);
  };

  App.interviewById = function (id) {
    for (var i = 0; i < App.interviews.length; i++) if (App.interviews[i].id === id) return App.interviews[i];
    return null;
  };

  App.interviewsOf = function (unitId) {
    return App.interviews.filter(function (q) {
      return q.unit === unitId;
    });
  };

  /* 학년군: high(공통국어) · 7-9(중학교) · 5-6 · 3-4 · 1-2(초등) · all(고등 · 중등 모두). 초등 문항은 학기에서, 초등 나를 묻는 질문은 band 로 정해진다 */
  App.interviewBand = function (q) {
    var s = App.semester && App.semester(q.semKey);
    return q.band || (s ? s.band : q.grade >= 10 ? 'high' : '7-9');
  };

  var loadState = 0;
  var waiting = [];
  App.loadInterviews = function (done) {
    if (loadState === 2) {
      if (done) done();
      return;
    }
    if (done) waiting.push(done);
    if (loadState === 1) return;
    loadState = 1;
    var left = App.interviewFiles.length;
    function finish() {
      loadState = 2;
      waiting.splice(0).forEach(function (f) {
        f();
      });
    }
    if (!left) return finish();
    App.interviewFiles.forEach(function (key) {
      var s = document.createElement('script');
      s.src = 'assets/js/data/interview-' + key + '.js';
      s.async = false;
      s.onload = s.onerror = function () {
        if (--left === 0) finish();
      };
      document.head.appendChild(s);
    });
  };
})();
