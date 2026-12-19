/* Tic Tac Toe game engine: board rules and computer players.
   Human is always "X", computer is always "O". Cells hold "", "X" or "O". */
(function (root) {
  "use strict";

  // Every run of k cells in a row, column or diagonal on an n x n board.
  function linesFor(n, k) {
    var out = [], dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
    for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) dirs.forEach(function (d) {
      var er = r + d[0] * (k - 1), ec = c + d[1] * (k - 1);
      if (er < 0 || er >= n || ec < 0 || ec >= n) return;
      var line = [];
      for (var i = 0; i < k; i++) line.push((r + d[0] * i) * n + c + d[1] * i);
      out.push(line);
    });
    return out;
  }

  function winner(cells, lines) {
    for (var i = 0; i < lines.length; i++) {
      var l = lines[i], p = cells[l[0]];
      if (p && l.every(function (x) { return cells[x] === p; })) return { p: p, line: l };
    }
    return null;
  }

  function empties(cells) {
    var e = [];
    cells.forEach(function (c, i) { if (!c) e.push(i); });
    return e;
  }

  function rnd(a) { return a[Math.floor(Math.random() * a.length)]; }

  // Perfect play for 3x3 (full minimax with memo). Picks randomly among equally good moves.
  function perfectMove(cells, ai, hu, lines) {
    var memo = {};
    function mm(turn, d) {
      var w = winner(cells, lines);
      if (w) return w.p === ai ? 10 - d : d - 10;
      if (cells.every(Boolean)) return 0;
      var key = cells.map(function (c) { return c || "."; }).join("") + turn;
      if (key in memo) return memo[key];
      var best = turn === ai ? -Infinity : Infinity;
      for (var i = 0; i < cells.length; i++) {
        if (cells[i]) continue;
        cells[i] = turn;
        var s = mm(turn === ai ? hu : ai, d + 1);
        cells[i] = "";
        best = turn === ai ? Math.max(best, s) : Math.min(best, s);
      }
      return (memo[key] = best);
    }
    var scored = [], top = -Infinity;
    empties(cells).forEach(function (i) {
      cells[i] = ai;
      var s = mm(hu, 1);
      cells[i] = "";
      scored.push([i, s]);
      if (s > top) top = s;
    });
    return rnd(scored.filter(function (x) { return x[1] === top; }).map(function (x) { return x[0]; }));
  }

  // Depth-limited alpha-beta with a line-count heuristic, for bigger boards.
  function searchMove(cells, ai, hu, lines, n) {
    var centre = (n - 1) / 2;
    var order = cells.map(function (_, i) { return i; }).sort(function (a, b) {
      var da = Math.abs((a % n) - centre) + Math.abs(Math.floor(a / n) - centre);
      var db = Math.abs((b % n) - centre) + Math.abs(Math.floor(b / n) - centre);
      return da - db;
    });
    var free = empties(cells).length;
    var depth = free > 12 ? 3 : free > 8 ? 4 : 6;

    function heuristic() {
      var s = 0;
      for (var i = 0; i < lines.length; i++) {
        var a = 0, h = 0, l = lines[i];
        for (var j = 0; j < l.length; j++) { var v = cells[l[j]]; if (v === ai) a++; else if (v === hu) h++; }
        if (a && !h) s += Math.pow(10, a);
        else if (h && !a) s -= Math.pow(10, h);
      }
      return s;
    }

    function ab(turn, d, alpha, beta) {
      var w = winner(cells, lines);
      if (w) return (w.p === ai ? 1 : -1) * (100000 + d);
      if (cells.every(Boolean)) return 0;
      if (d === 0) return heuristic();
      var maxing = turn === ai, best = maxing ? -Infinity : Infinity;
      for (var k = 0; k < order.length; k++) {
        var i = order[k];
        if (cells[i]) continue;
        cells[i] = turn;
        var s = ab(maxing ? hu : ai, d - 1, alpha, beta);
        cells[i] = "";
        if (maxing) { if (s > best) best = s; if (best > alpha) alpha = best; }
        else { if (s < best) best = s; if (best < beta) beta = best; }
        if (beta <= alpha) break;
      }
      return best;
    }

    var scored = [], top = -Infinity;
    empties(cells).forEach(function (i) {
      cells[i] = ai;
      var s = ab(hu, depth - 1, -Infinity, Infinity);
      cells[i] = "";
      scored.push([i, s]);
      if (s > top) top = s;
    });
    return rnd(scored.filter(function (x) { return x[1] === top; }).map(function (x) { return x[0]; }));
  }

  // Immediate win for the computer, otherwise block the human. -1 if neither.
  function tactical(cells, lines, ai, hu) {
    var order = [ai, hu];
    for (var p = 0; p < order.length; p++) {
      var free = empties(cells);
      for (var k = 0; k < free.length; k++) {
        cells[free[k]] = order[p];
        var w = winner(cells, lines);
        cells[free[k]] = "";
        if (w) return free[k];
      }
    }
    return -1;
  }

  var LEVELS = [
    { id: 1, name: "Rookie", tag: "Plays at random. Good for a warm-up.", size: 3, k: 3 },
    { id: 2, name: "Easy", tag: "Sometimes spots a win or a block.", size: 3, k: 3 },
    { id: 3, name: "Clever", tag: "Always wins or blocks when it can.", size: 3, k: 3 },
    { id: 4, name: "Hard", tag: "Thinks ahead. Rarely slips.", size: 3, k: 3 },
    { id: 5, name: "Unbeatable", tag: "Perfect play. A draw is the best you can do.", size: 3, k: 3 },
    { id: 6, name: "Grand 4×4", tag: "Bigger board. Line up four to win.", size: 4, k: 4 }
  ];

  // cells: current board, level: 1..6. Returns the index the computer plays.
  function cpuPick(cells, level) {
    var cfg = LEVELS[level - 1], n = cfg.size, lines = linesFor(n, cfg.k);
    var ai = "O", hu = "X", free = empties(cells);
    function smart() {
      var t = tactical(cells, lines, ai, hu);
      if (t >= 0) return t;
      var pref = n === 3 ? [4, 0, 2, 6, 8].filter(function (i) { return !cells[i]; }) : [];
      return pref.length && Math.random() < 0.6 ? rnd(pref) : rnd(free);
    }
    switch (level) {
      case 1: return rnd(free);
      case 2: return Math.random() < 0.6 ? smart() : rnd(free);
      case 3: return smart();
      case 4: return Math.random() < 0.8 ? perfectMove(cells, ai, hu, lines) : smart();
      case 5: return perfectMove(cells, ai, hu, lines);
      default: return searchMove(cells, ai, hu, lines, n);
    }
  }

  var api = { linesFor: linesFor, winner: winner, empties: empties, cpuPick: cpuPick, LEVELS: LEVELS };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.TTT = api;
})(typeof self !== "undefined" ? self : this);
