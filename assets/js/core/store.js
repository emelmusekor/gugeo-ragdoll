/* 학습 기록: 가입 없이 이 기기(브라우저)에만 저장합니다. */
(function () {
  var App = (window.App = window.App || {});
  var KEY = (App.config && App.config.storageKey) || 'hani.v1';
  var memory = null;

  /* 저장 이름을 바꾼 것(gugeo-ragdoll.v1* → hani.v1*)을 옮긴다. 열 때마다 옛 이름이 남아 있는지 본다.
     - 새 이름이 비어 있으면 값을 글자 그대로 옮긴다(깨진 JSON 이어도 사이트는 열린다).
     - 새 이름에 이미 값이 있으면 항목별로 새 쪽에 없는 것만 채운다(공책 진도, 수능 오답, 방탈출 기록, 마루 기록, 면접 기록, 내 답, 모의 면접).
       새 쪽이나 옛 쪽을 읽을 수 없으면 옛 키를 그대로 두고 건드리지 않는다.
     - 옛 방탈출 소리 설정(gugeo-escape-mute)도 새 이름(hani.v1.escapeMute)으로 옮긴다. */
  (function migrate() {
    function obj(v) {
      return v && typeof v === 'object' && !Array.isArray(v);
    }
    function fill(to, from) {
      Object.keys(from).forEach(function (k) {
        if (to[k] == null) to[k] = from[k];
        else if (obj(to[k]) && obj(from[k])) fill(to[k], from[k]);
      });
    }
    function merge(suffix, to, from) {
      if (suffix === '.mocks') {
        if (!Array.isArray(to) || !Array.isArray(from)) return null;
        var seen = {};
        to.forEach(function (m) {
          seen[m && m.at] = 1;
        });
        from.forEach(function (m) {
          if (!seen[m && m.at]) to.push(m);
        });
        to.sort(function (x, y) {
          return ((y && y.at) || 0) - ((x && x.at) || 0);
        });
        return to.slice(0, 30);
      }
      if (!obj(to) || !obj(from)) return null;
      if (suffix === '') {
        /* 공책 기록: 단원은 새 쪽에 없는 것만, 책갈피는 합치고, maru · kv 는 키별로 채운다 */
        (['units', 'maru', 'kv']).forEach(function (k) {
          if (obj(from[k])) {
            if (!obj(to[k])) to[k] = {};
            fill(to[k], from[k]);
          }
        });
        if (Array.isArray(from.marks)) {
          if (!Array.isArray(to.marks)) to.marks = [];
          from.marks.forEach(function (m) {
            if (to.marks.indexOf(m) < 0) to.marks.push(m);
          });
        }
        if (!to.name && from.name) to.name = from.name;
        if (to.last == null && from.last != null) to.last = from.last;
        return to;
      }
      fill(to, from);
      return to;
    }
    try {
      var OLD = 'gugeo-ragdoll.v1';
      var keys = [];
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k && k.indexOf(OLD) === 0) keys.push(k);
      }
      keys.forEach(function (from) {
        try {
          var suffix = from.slice(OLD.length);
          var to = 'hani.v1' + suffix;
          var v = localStorage.getItem(from);
          if (v == null) return;
          var cur = localStorage.getItem(to);
          if (cur == null) {
            localStorage.setItem(to, v);
            localStorage.removeItem(from);
            return;
          }
          var merged = merge(suffix, JSON.parse(cur), JSON.parse(v));
          if (merged == null) return;
          localStorage.setItem(to, JSON.stringify(merged));
          localStorage.removeItem(from);
        } catch (e) {}
      });
      var mute = localStorage.getItem('gugeo-escape-mute');
      if (mute != null) {
        if (localStorage.getItem('hani.v1.escapeMute') == null) localStorage.setItem('hani.v1.escapeMute', mute);
        localStorage.removeItem('gugeo-escape-mute');
      }
    } catch (e) {}
  })();

  function blank() {
    return { name: '', units: {}, last: null, marks: [], maru: {}, kv: {} };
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

    /* 쉼터(마루)에서 쓰는 작은 기록 */
    maru: function (key, value) {
      var s = load();
      if (!s.maru) s.maru = {};
      if (value === undefined) return s.maru[key];
      s.maru[key] = value;
      save();
    },

    /* 문학 서고·방탈출·실전 문제에서 쓰는 기록 (서재, 최고 기록, 오답 노트 등) */
    kv: function (key, value) {
      var s = load();
      if (!s.kv) s.kv = {};
      if (value === undefined) return s.kv[key];
      s.kv[key] = value;
      save();
    },

    reset: function () {
      memory = blank();
      save();
    },
  };
})();
