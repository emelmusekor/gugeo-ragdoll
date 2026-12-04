/* 학습 기록: 가입 없이 이 기기(브라우저)에만 저장합니다. */
(function () {
  var App = (window.App = window.App || {});
  var KEY = (App.config && App.config.storageKey) || 'hani.v1';
  var memory = null;

  /* 저장 이름을 바꾼 것(gugeo-ragdoll.v1* → hani.v1*)을 한 번만 옮긴다.
     새 이름이 비어 있고 옛 이름에 값이 있을 때만 옮기고 옛 것을 지운다. 값은 읽지 않고 글자 그대로 옮기므로 깨진 JSON 이어도 열린다. */
  (function migrate() {
    try {
      var OLD = 'gugeo-ragdoll.v1';
      var keys = [];
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k && k.indexOf(OLD) === 0) keys.push(k);
      }
      keys.forEach(function (from) {
        try {
          var to = 'hani.v1' + from.slice(OLD.length);
          var v = localStorage.getItem(from);
          if (v != null && localStorage.getItem(to) == null) {
            localStorage.setItem(to, v);
            localStorage.removeItem(from);
          }
        } catch (e) {}
      });
    } catch (e) {}
  })();

  function blank() {
    return { name: '', units: {}, last: null, marks: [] };
  }

  function load() {
    if (memory) return memory;
    try {
      memory = Object.assign(blank(), JSON.parse(localStorage.getItem(KEY) || '{}'));
    } catch (e) {
      memory = blank();
    }
    return memory;
  }

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(memory));
    } catch (e) {
      /* 저장할 수 없는 환경(사생활 보호 모드 등)에서는 이번 방문 동안만 기억한다 */
    }
  }

  function unit(id) {
    var s = load();
    if (!s.units[id]) s.units[id] = { seen: [], quiz: {}, done: false };
    return s.units[id];
  }

  App.store = {
    get: load,
    save: save,

    name: function (v) {
      var s = load();
      if (v === undefined) return s.name || '';
      s.name = String(v).slice(0, 12);
      save();
      return s.name;
    },

    /* 단원 기록 */
    unit: unit,
    seeSection: function (id, sectionId) {
      var u = unit(id);
      if (u.seen.indexOf(sectionId) < 0) {
        u.seen.push(sectionId);
        save();
      }
    },
    answer: function (id, quizKey, ok) {
      var u = unit(id);
      if (u.quiz[quizKey] === true) return; // 한 번 맞힌 문제는 그대로 둔다
      u.quiz[quizKey] = !!ok;
      save();
    },
    complete: function (id) {
      var u = unit(id);
      if (!u.done) {
        u.done = true;
        u.at = new Date().toISOString().slice(0, 10);
        save();
      }
    },
    isDone: function (id) {
      var s = load();
      return !!(s.units[id] && s.units[id].done);
    },
    solved: function (id) {
      var s = load();
      var q = (s.units[id] && s.units[id].quiz) || {};
      return Object.keys(q).filter(function (k) {
        return q[k] === true;
      }).length;
    },

    /* 마지막으로 본 단원 */
    last: function (id) {
      var s = load();
      if (id === undefined) return s.last;
      s.last = id;
      save();
    },

    /* 책갈피 */
    isMarked: function (id) {
      return load().marks.indexOf(id) >= 0;
    },
    toggleMark: function (id) {
      var s = load();
      var i = s.marks.indexOf(id);
      if (i >= 0) s.marks.splice(i, 1);
      else s.marks.push(id);
      save();
      return i < 0;
    },

    reset: function () {
      memory = blank();
      save();
    },
  };
})();
