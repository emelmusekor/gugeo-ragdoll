/* 면접 문항 등록부. interview-*.js 파일들이 App.interview({...})로 문항을 등록합니다.
   맞고 틀리고를 고르는 확인 문제와 달리, 말로(또는 글로) 답하고 스스로 돌아보는 연습입니다.

   문항 하나의 모양
   App.interview({
     id: '10-1-04-a',              // 단원 id + 문항 기호(a, b, c …)
     unit: '10-1-04',              // 이어진 단원 (단원이 없는 공통 문항은 band 만)
     type: '제시문',               // 제시문 | 개념 설명 | 적용 | 견해 | 비교 | 경험
     title: '숨은 전제 찾기',      // 목록에 보이는 짧은 이름
     passage: { title, by, lines:[…], note },   // 제시문 (없으면 생략). 빈 줄은 ''
     q: '제시문의 주장을 한 문장으로 요약하고, 근거가 타당한지 평가해 보세요.',
     prep: 90,                     // 준비 시간(초)
     time: 120,                    // 답변 시간(초)
     points: [ { text: '주장을 한 문장으로 요약', keys: ['주장', '요약'] }, … ],  // 답에 들어가야 할 요소 3~5개
     look: '면접관이 보는 것 한 줄',
     sample: '예시 답변. 말하듯이, 답변 시간 안에 말할 수 있는 길이',
     follow: ['꼬리 질문 1', '꼬리 질문 2'],
   });
   keys 는 받아 적은 답변에 그 낱말이 있으면 요소를 ‘들어간 것 같아요’로 미리 표시하는 데만 씁니다.

   나를 묻는 질문은 unit 없이 kind:'self', band:'all', semKey:'self' 로 등록합니다(interview-self.js).
   정해진 답이 없으므로 points 에 keys 를 두지 않고, 스스로 돌아볼 것만 적습니다. */
(function () {
  var App = (window.App = window.App || {});

  App.interviews = [];

  /* 사이트에 실린 면접 문항 파일. 새 파일 interview-<key>.js 를 다 쓰면 여기에 더한다. */
  App.interviewFiles = ['self', '10-1', '10-2', '7', '8', '9'];

  App.INTERVIEW_TYPES = ['제시문', '개념 설명', '적용', '견해', '비교', '경험'];
  /* 나를 묻는 질문(interview-self.js)의 갈래. kind:'self', band:'all' 로 등록되어 중 · 고 어디서나 나온다. */
  App.SELF_TYPES = ['동기', '읽기', '관심', '기여', '동료', '경험', 'AI', '스피치'];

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

  /* 학년군: high(공통국어) · 7-9(중학교) · all(나를 묻는 질문) */
  App.interviewBand = function (q) {
    if (q.band) return q.band;
    var s = App.semester && App.semester(q.semKey);
    return s ? s.band : q.grade >= 10 ? 'high' : '7-9';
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
