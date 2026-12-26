/* 화면에 나오는 글 전부. 화면 코드는 여기 없는 문장을 지어내지 않는다.
   작품이 하는 말은 works.js 의 원문뿐이고, 이 파일에는 작품의 말이 한 줄도 없다. */
(function () {
  var root = typeof window !== 'undefined' ? window : globalThis;
  var App = (root.App = root.App || {});
  App.ask = App.ask || {};

  App.ask.copy = {
    home: {
      q: '누구에게 물을까요?',
      read: '작품 읽기',      // 만약에 화면의 작품 링크가 쓴다
      past: '지난 기록',      // 지난 기록 목록의 이름
      none: '아직 물은 것이 없습니다.', // 지난 기록이 비었을 때
      mine: '내 기록',        // 위 줄 메뉴
      more: '서고'            // 위 줄 메뉴, 옛 화면 목록의 이름
    },
    room: {
      ph: '물어보세요',
      ask: '보내기',
      voice: '말로 묻기',
      voiceStop: '그만 듣기',
      end: '끝내기',
      toWorks: '‹ 작품',
      holdChip: '‘{w}’ 붙들고 묻기',     // 대목 속 낱말을 눌렀을 때 입력칸 위에 뜨는 조각
      around: '앞뒤 대목',
      other: '다른 대목',
      gapPh: '나는 이렇게 읽었다',      // 선생님 물음 답 칸
      gapSave: '남기기',
      none: '이 물음에 닿는 대목을 찾지 못했습니다.',
      pick: '작품에서 직접 찾기',
      picked: '직접 찾은 대목',
      blank: '작품은 이것을 적어 두지 않았습니다.',
      near: '가까운 대목',
      last: '작품은 여기서 끝납니다.',   // 그 뒤·결말을 물었을 때 마지막 대목 위에
      back: '방금 그 대목',              // 따지는 물음·짧은 되물음에 앞 대목을 다시 내놓을 때
      noteHead: '해설지에 적힌 말'      // 해설지 자리에 앉혔을 때 맨 위
    },
    rec: {
      title: '면접 기록',
      name: '이름',                    // 인쇄할 때 이름 쓸 줄 앞
      asked: '물은 것',
      gaps: '작품이 말하지 않은 곳',
      noAnswer: '닿는 대목 없음',
      note: '소견',
      notePh: '이 사람을 어떻게 봤습니까',
      print: '한 장으로 뽑기',
      again: '다시 앉히기',
      home: '다른 사람 앉히기',
      prev: '지난번',
      now: '이번',
      del: '지우기',
      delAsk: '한 번 더 누르면 지웁니다'  // 지우기를 처음 눌렀을 때 단추 글
    },
    read: {
      back: '돌아가기',
      list: '차례',                    // 대목 자리 이름들로 건너뛰는 목록
      attach: '이 대목을 붙이기',          // 직접 찾는 중일 때 대목마다
      picking: '물음에 닿는 대목을 누르세요'
    }
  };
})();
