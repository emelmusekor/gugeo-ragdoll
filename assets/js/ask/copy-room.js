/* 교실 방에 나오는 글 전부. 화면 코드는 여기 없는 문장을 지어내지 않는다. */
(function () {
  var root = typeof window !== 'undefined' ? window : globalThis;
  var App = (root.App = root.App || {});
  App.ask = App.ask || {};

  App.ask.copyRoom = {
    /* 학생 쪽: 첫 화면 맨 아래 작은 줄 */
    join: {
      works: '작품',
      open: '교실 방',
      code: '방 번호',
      name: '이름',
      enter: '들어가기',
      leave: '나가기',
      inRoom: '{code} 방 · {name}',
      notice: '이 방에 있는 동안 물은 것과 적은 글이 선생님 화면에 보입니다. 열두 시간 뒤에 지워집니다.',
      wrong: '그런 방이 없습니다.',
      fail: '방에 닿지 못했습니다.',
      teacher: '선생님'            // 선생님이 보낸 물음 카드 위에 작게
    },
    /* 선생님 쪽: room.html */
    desk: {
      title: '교실',
      make: '방 열기',
      code: '방 번호',
      close: '방 닫기',
      people: '사람',
      asked: '물음',
      gaps: '작품이 말하지 않은 곳',
      notes: '소견',
      all: '모두',
      empty: '아직 물음이 없습니다.',
      waiting: '방 번호를 알려 주세요.',
      onePerson: '한 사람씩',
      bySeat: '앉힌 사람별로',
      big: '크게 보기',
      back: '돌아가기',
      print: '뽑기',
      printAll: '모두 뽑기',       // 방에 모인 기록을 학생마다 한 장씩 한꺼번에
      gone: '방이 닫혔습니다.',
      fail: '방을 열지 못했습니다.',
      keep: '열두 시간 뒤에 지워집니다.',
      again: '한 번 더',
      worlds: '세상',              // 반 아이들이 지은 "만약에" 세상들
      asks: '물음',                // 작품 속 사람에게 물은 기록들
      poke: '물어보기',            // 크게 띄운 세상의 주인에게 물음을 보낸다
      pokeTo: '{name}에게 묻기',   // 크게 보기의 물음 칸 앞에: 이 학생 한 사람에게만 간다는 것이 보이게
      pokePh: '근데 그럼',
      send: '보내기',
      pokeAll: '모두에게 묻기',    // 세상 모음 위에서 반 전체에 물음 하나를 보낸다
      sent: '보냈습니다.',         // 물음을 보낸 뒤 잠깐
      here: '들어왔어요',          // 방에 들어왔지만 아직 지은 것이 없는 학생의 칸에
      noWorlds: '아직 지은 세상이 없습니다.'
    }
  };
})();
