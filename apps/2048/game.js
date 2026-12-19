/* 2048 순수 로직 (DOM 비의존). 전역 Game 객체 하나만 노출. */
(function (root) {
  'use strict';

  var SIZE = 4;
  var WIN_VALUE = 2048;

  // dir 방향 기준 k번째 줄의 i번째 칸 좌표 (i=0이 진행 방향의 끝쪽)
  function pos(dir, k, i) {
    switch (dir) {
      case 'left': return [k, i];
      case 'right': return [k, SIZE - 1 - i];
      case 'up': return [i, k];
      case 'down': return [SIZE - 1 - i, k];
    }
    throw new Error('알 수 없는 방향: ' + dir);
  }

  // 한 줄 처리: items는 {value}를 가진 객체/null 배열. 0 제거 → 앞에서 쌍 병합(1회) → 4칸 패딩
  function slide(items) {
    var packed = [];
    var i;
    for (i = 0; i < items.length; i++) if (items[i]) packed.push(items[i]);
    var out = [];
    var gained = 0;
    for (i = 0; i < packed.length; i++) {
      var a = packed[i];
      var b = packed[i + 1];
      if (b && a.value === b.value) {
        out.push({ value: a.value * 2, sources: [a, b] });
        gained += a.value * 2;
        i++;
      } else {
        out.push({ value: a.value, sources: [a] });
      }
    }
    while (out.length < items.length) out.push(null);
    return { out: out, gained: gained };
  }

  function emptyBoard() {
    var b = [];
    for (var r = 0; r < SIZE; r++) b.push([0, 0, 0, 0]);
    return b;
  }

  // 숫자 보드 전용 순수 이동 (테스트/검증용)
  function moveBoard(board, dir) {
    var next = emptyBoard();
    var gained = 0;
    var moved = false;
    for (var k = 0; k < SIZE; k++) {
      var line = [];
      var i, p;
      for (i = 0; i < SIZE; i++) {
        p = pos(dir, k, i);
        line.push({ value: board[p[0]][p[1]] || 0 });
      }
      line = line.map(function (x) { return x.value ? x : null; });
      var res = slide(line);
      gained += res.gained;
      for (i = 0; i < SIZE; i++) {
        p = pos(dir, k, i);
        next[p[0]][p[1]] = res.out[i] ? res.out[i].value : 0;
        if (next[p[0]][p[1]] !== board[p[0]][p[1]]) moved = true;
      }
    }
    return { board: next, gained: gained, moved: moved };
  }

  function hasMoves(board) {
    for (var r = 0; r < SIZE; r++) {
      for (var c = 0; c < SIZE; c++) {
        var v = board[r][c];
        if (!v) return true;
        if (c + 1 < SIZE && board[r][c + 1] === v) return true;
        if (r + 1 < SIZE && board[r + 1][c] === v) return true;
      }
    }
    return false;
  }

  function create(opts) {
    var rng = (opts && opts.rng) || Math.random;
    var grid, nextId, state;

    function reset() {
      grid = [];
      for (var r = 0; r < SIZE; r++) grid.push([null, null, null, null]);
      nextId = 1;
      state = { score: 0, won: false, keepPlaying: false, over: false };
      addRandomTile();
      addRandomTile();
    }

    function addRandomTile() {
      var empty = [];
      for (var r = 0; r < SIZE; r++) {
        for (var c = 0; c < SIZE; c++) if (!grid[r][c]) empty.push([r, c]);
      }
      if (!empty.length) return null;
      var cell = empty[Math.min(empty.length - 1, Math.floor(rng() * empty.length))];
      var tile = {
        id: nextId++,
        value: rng() < 0.9 ? 2 : 4,
        row: cell[0],
        col: cell[1],
        isNew: true,
        merged: false
      };
      grid[cell[0]][cell[1]] = tile;
      return tile;
    }

    function numbers() {
      return grid.map(function (row) {
        return row.map(function (t) { return t ? t.value : 0; });
      });
    }

    function tiles() {
      var list = [];
      for (var r = 0; r < SIZE; r++) {
        for (var c = 0; c < SIZE; c++) if (grid[r][c]) list.push(grid[r][c]);
      }
      return list;
    }

    function move(dir) {
      var result = { moved: false, gained: 0, removed: [], newlyWon: false, over: state.over };
      if (state.over) return result;

      var nextGrid = [];
      var r, c;
      for (r = 0; r < SIZE; r++) nextGrid.push([null, null, null, null]);
      var removed = [];
      var gained = 0;
      var moved = false;
      var newlyWon = false;

      for (var k = 0; k < SIZE; k++) {
        var line = [];
        var i, p;
        for (i = 0; i < SIZE; i++) {
          p = pos(dir, k, i);
          line.push(grid[p[0]][p[1]]);
        }
        var res = slide(line);
        gained += res.gained;
        for (i = 0; i < SIZE; i++) {
          p = pos(dir, k, i);
          var cell = res.out[i];
          if (!cell) continue;
          var tile;
          if (cell.sources.length === 2) {
            cell.sources.forEach(function (s) {
              removed.push({ id: s.id, row: p[0], col: p[1] });
            });
            tile = { id: nextId++, value: cell.value, row: p[0], col: p[1], isNew: false, merged: true };
            moved = true;
            if (cell.value === WIN_VALUE && !state.won) newlyWon = true;
          } else {
            tile = cell.sources[0];
            if (tile.row !== p[0] || tile.col !== p[1]) moved = true;
            tile.row = p[0];
            tile.col = p[1];
            tile.isNew = false;
            tile.merged = false;
          }
          nextGrid[p[0]][p[1]] = tile;
        }
      }

      if (!moved) return result;

      grid = nextGrid;
      state.score += gained;
      addRandomTile();
      if (newlyWon) {
        state.won = true;
        if (!state.keepPlaying) result.newlyWon = true;
      }
      state.over = !hasMoves(numbers());

      result.moved = true;
      result.gained = gained;
      result.removed = removed;
      result.over = state.over;
      return result;
    }

    reset();

    return {
      reset: reset,
      move: move,
      getBoard: numbers,
      getTiles: tiles,
      getScore: function () { return state.score; },
      isOver: function () { return state.over; },
      hasWon: function () { return state.won; },
      continueGame: function () { state.keepPlaying = true; },
      // 테스트용: 숫자 보드를 직접 설정
      setBoard: function (board) {
        grid = [];
        for (var r = 0; r < SIZE; r++) {
          grid.push([]);
          for (var c = 0; c < SIZE; c++) {
            var v = board[r][c];
            grid[r].push(v ? { id: nextId++, value: v, row: r, col: c, isNew: false, merged: false } : null);
          }
        }
        state.over = !hasMoves(numbers());
      }
    };
  }

  root.Game = {
    SIZE: SIZE,
    WIN_VALUE: WIN_VALUE,
    create: create,
    moveBoard: moveBoard,
    hasMoves: hasMoves
  };
})(typeof window !== 'undefined' ? window : globalThis);
