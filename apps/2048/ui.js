/* 2048 UI: 렌더링, 입력, 저장소, 오버레이, 테마 */
(function () {
  'use strict';

  var BEST_KEY = '2048-best';
  var THEME_KEY = 'theme';
  var MOVE_MS = 120;
  var SWIPE_MIN = 30;

  var memory = {};
  function load(key) {
    try { return localStorage.getItem(key); } catch (e) { return memory[key] == null ? null : memory[key]; }
  }
  function save(key, value) {
    memory[key] = String(value);
    try { localStorage.setItem(key, String(value)); } catch (e) { /* 메모리로만 동작 */ }
  }

  var $ = function (id) { return document.getElementById(id); };
  var boardEl = $('board');
  var tilesEl = $('tiles');
  var scoreEl = $('score');
  var bestEl = $('best');
  var statusEl = $('status');
  var overlayEl = $('overlay');
  var overlayTitle = $('overlay-title');
  var continueBtn = $('overlay-continue');
  var restartBtn = $('overlay-restart');
  var newBtn = $('new-game');
  var themeBtn = $('theme-toggle');
  var themeIcon = $('theme-icon');

  var game = Game.create();
  var best = parseInt(load(BEST_KEY), 10) || 0;
  var els = {}; // tile id -> element
  var locked = false;
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var cells = boardEl.querySelector('.cells');
  for (var i = 0; i < 16; i++) cells.appendChild(document.createElement('div'));

  function place(el, t) {
    el.style.setProperty('--r', t.row);
    el.style.setProperty('--c', t.col);
  }

  function setValue(el, t) {
    el.textContent = t.value;
    el.dataset.v = t.value;
    el.dataset.len = String(t.value).length;
    el.setAttribute('role', 'gridcell');
    el.setAttribute('aria-label', t.value + ', ' + (t.row + 1) + '행 ' + (t.col + 1) + '열');
  }

  function makeTile(t) {
    var el = document.createElement('div');
    el.className = 'tile' + (t.merged ? ' is-merged' : t.isNew ? ' is-new' : '');
    setValue(el, t);
    place(el, t);
    tilesEl.appendChild(el);
    els[t.id] = el;
    return el;
  }

  function renderAll() {
    tilesEl.textContent = '';
    els = {};
    game.getTiles().forEach(function (t) {
      var el = makeTile(t);
      el.classList.remove('is-new', 'is-merged');
    });
    updateScore();
  }

  function updateScore() {
    var s = game.getScore();
    scoreEl.textContent = s;
    if (s > best) {
      best = s;
      save(BEST_KEY, best);
    }
    bestEl.textContent = best;
  }

  function announce(msg) { statusEl.textContent = msg; }

  function showOverlay(kind) {
    if (kind === 'win') {
      overlayTitle.textContent = '2048 달성!';
      continueBtn.hidden = false;
      restartBtn.textContent = '새 게임';
      announce('2048 달성! 계속하기 또는 새 게임을 선택하세요.');
    } else {
      overlayTitle.textContent = '게임 오버';
      continueBtn.hidden = true;
      restartBtn.textContent = '다시 시작';
      announce('게임 오버. 최종 점수 ' + game.getScore() + '점.');
    }
    overlayEl.hidden = false;
    (kind === 'win' ? continueBtn : restartBtn).focus();
  }

  function hideOverlay() { overlayEl.hidden = true; }

  function newGame() {
    game.reset();
    hideOverlay();
    locked = false;
    renderAll();
    announce('새 게임을 시작했습니다. 점수 0점.');
    if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
  }

  function doMove(dir) {
    if (locked || !overlayEl.hidden) return;
    var res = game.move(dir);
    if (!res.moved) return;

    locked = !reduceMotion;

    // 병합되어 사라질 타일은 목적지까지 이동 후 제거
    res.removed.forEach(function (r) {
      var el = els[r.id];
      if (!el) return;
      place(el, { row: r.row, col: r.col });
      delete els[r.id];
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, reduceMotion ? 0 : MOVE_MS);
    });

    game.getTiles().forEach(function (t) {
      var el = els[t.id];
      if (el) {
        place(el, t);
      } else {
        makeTile(t);
      }
    });

    updateScore();
    if (res.gained) announce('점수 ' + game.getScore() + '점');

    var finish = function () {
      locked = false;
      if (res.newlyWon) showOverlay('win');
      else if (res.over) showOverlay('over');
    };
    if (reduceMotion) finish();
    else setTimeout(finish, MOVE_MS + 30);
  }

  // 키보드
  var KEYMAP = {
    ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down',
    a: 'left', d: 'right', w: 'up', s: 'down',
    A: 'left', D: 'right', W: 'up', S: 'down'
  };

  document.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    var dir = KEYMAP[e.key];
    if (!dir) return;
    var t = e.target;
    var onControl = t && t !== document.body && (t.closest && t.closest('button, a, input, select, textarea'));
    if (onControl || !overlayEl.hidden) return;
    e.preventDefault();
    doMove(dir);
  });

  // 터치
  var sx = 0, sy = 0, tracking = false;
  boardEl.addEventListener('touchstart', function (e) {
    if (e.touches.length !== 1) { tracking = false; return; }
    sx = e.touches[0].clientX;
    sy = e.touches[0].clientY;
    tracking = true;
  }, { passive: true });
  boardEl.addEventListener('touchmove', function (e) {
    e.preventDefault();
  }, { passive: false });
  boardEl.addEventListener('touchend', function (e) {
    if (!tracking) return;
    tracking = false;
    var t = e.changedTouches[0];
    var dx = t.clientX - sx;
    var dy = t.clientY - sy;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_MIN) return;
    if (Math.abs(dx) > Math.abs(dy)) doMove(dx > 0 ? 'right' : 'left');
    else doMove(dy > 0 ? 'down' : 'up');
  }, { passive: true });
  boardEl.addEventListener('touchcancel', function () { tracking = false; }, { passive: true });

  // 버튼
  newBtn.addEventListener('click', newGame);
  restartBtn.addEventListener('click', newGame);
  continueBtn.addEventListener('click', function () {
    game.continueGame();
    hideOverlay();
    announce('계속 진행합니다.');
  });

  // 테마
  function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;
    themeBtn.setAttribute('aria-label', theme === 'dark' ? '라이트 모드로 전환' : '다크 모드로 전환');
    themeIcon.textContent = theme === 'dark' ? '☀️' : '🌙';
  }
  applyTheme(document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
  themeBtn.addEventListener('click', function () {
    var next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    save(THEME_KEY, next);
  });
  if (window.matchMedia) {
    var mq = window.matchMedia('(prefers-color-scheme: dark)');
    var onChange = function (e) { if (!load(THEME_KEY)) applyTheme(e.matches ? 'dark' : 'light'); };
    if (mq.addEventListener) mq.addEventListener('change', onChange);
  }

  renderAll();
})();
