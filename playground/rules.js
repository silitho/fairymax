/* Chess and Capablanca Chess rules for the board: move generation, check,
   game end and move notation. Upper case is White; square = rank * W + file. */
const Rules = (() => {
  const VARIANTS = {
    normal:     { w: 8,  h: 8, back: 'rnbqkbnr',   king: 4, promo: 'qrbn' },
    capablanca: { w: 10, h: 8, back: 'rnabqkbcnr', king: 5, promo: 'qcarbn' }
  };
  const DIAG = [[1,1],[1,-1],[-1,1],[-1,-1]], ORTHO = [[1,0],[-1,0],[0,1],[0,-1]];
  const JUMP = [[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]];
  const SLIDE = { b: DIAG, r: ORTHO, q: [...DIAG, ...ORTHO], a: DIAG, c: ORTHO, n: [], k: [] };
  const LEAP = { n: JUMP, a: JUMP, c: JUMP, k: [...DIAG, ...ORTHO] };

  const colorOf = p => p === p.toUpperCase() ? 'w' : 'b';
  const other = c => c === 'w' ? 'b' : 'w';

  function start(name) {
    const v = VARIANTS[name], board = Array(v.w * v.h).fill('');
    for (let f = 0; f < v.w; f++) {
      board[f] = v.back[f].toUpperCase();
      board[v.w + f] = 'P';
      board[(v.h - 2) * v.w + f] = 'p';
      board[(v.h - 1) * v.w + f] = v.back[f];
    }
    return { variant: name, w: v.w, h: v.h, board, turn: 'w', castle: 'KQkq', ep: -1, half: 0 };
  }

  function attacked(s, sq, by) {
    const { w, h, board } = s, f = sq % w, r = Math.floor(sq / w);
    const at = (x, y) => x >= 0 && x < w && y >= 0 && y < h ? board[y * w + x] : null;
    const is = (p, types) => p && colorOf(p) === by && types.includes(p.toLowerCase());
    const pr = by === 'w' ? r - 1 : r + 1;
    if (is(at(f - 1, pr), 'p') || is(at(f + 1, pr), 'p')) return true;
    if (JUMP.some(([dx, dy]) => is(at(f + dx, r + dy), 'nac'))) return true;
    if (LEAP.k.some(([dx, dy]) => is(at(f + dx, r + dy), 'k'))) return true;
    for (const [dirs, types] of [[DIAG, 'bqa'], [ORTHO, 'rqc']])
      for (const [dx, dy] of dirs)
        for (let x = f + dx, y = r + dy; at(x, y) !== null; x += dx, y += dy) {
          if (!at(x, y)) continue;
          if (is(at(x, y), types)) return true;
          break;
        }
    return false;
  }

  const kingSquare = (s, c) => s.board.indexOf(c === 'w' ? 'K' : 'k');
  const inCheck = (s, c = s.turn) => attacked(s, kingSquare(s, c), other(c));

  function pseudoMoves(s) {
    const { w, h, board, turn } = s, v = VARIANTS[s.variant], out = [];
    const up = turn === 'w' ? 1 : -1;
    for (let from = 0; from < board.length; from++) {
      const p = board[from];
      if (!p || colorOf(p) !== turn) continue;
      const t = p.toLowerCase(), f = from % w, r = Math.floor(from / w);
      const add = (x, y, extra) => out.push({ from, to: y * w + x, ...extra });
      const inside = (x, y) => x >= 0 && x < w && y >= 0 && y < h;
      if (t === 'p') {
        const push = (x, y, extra) => {
          if (y === 0 || y === h - 1) for (const promo of v.promo) add(x, y, { ...extra, promo });
          else add(x, y, extra);
        };
        const y = r + up;
        if (!board[y * w + f]) {
          push(f, y);
          if (r === (turn === 'w' ? 1 : h - 2) && !board[(y + up) * w + f])
            add(f, y + up, { ep: y * w + f });
        }
        for (const x of [f - 1, f + 1]) {
          if (!inside(x, y)) continue;
          const to = y * w + x;
          if (board[to] && colorOf(board[to]) !== turn) push(x, y);
          else if (to === s.ep) add(x, y, { capture: r * w + x });
        }
        continue;
      }
      for (const [dx, dy] of LEAP[t] || []) {
        const x = f + dx, y = r + dy;
        if (inside(x, y) && !(board[y * w + x] && colorOf(board[y * w + x]) === turn)) add(x, y);
      }
      for (const [dx, dy] of SLIDE[t])
        for (let x = f + dx, y = r + dy; inside(x, y); x += dx, y += dy) {
          const q = board[y * w + x];
          if (q && colorOf(q) === turn) break;
          add(x, y);
          if (q) break;
        }
      if (t === 'k') {
        const rank = turn === 'w' ? 0 : h - 1;
        if (from !== rank * w + v.king || inCheck(s)) continue;
        for (const [flag, rookFile, kingTo] of [['K', w - 1, w - 2], ['Q', 0, 2]]) {
          const right = turn === 'w' ? flag : flag.toLowerCase();
          if (!s.castle.includes(right) || board[rank * w + rookFile] !== (turn === 'w' ? 'R' : 'r')) continue;
          const step = Math.sign(rookFile - v.king);
          let free = true;
          for (let x = v.king + step; x !== rookFile; x += step) if (board[rank * w + x]) free = false;
          for (let x = v.king + step; free && x !== kingTo; x += step)
            if (attacked(s, rank * w + x, other(turn))) free = false;
          if (free) add(kingTo, rank, { rook: [rank * w + rookFile, rank * w + kingTo - step] });
        }
      }
    }
    return out;
  }

  function play(s, m) {
    const { w, h } = s, board = s.board.slice(), p = board[m.from];
    const capture = board[m.to] || m.capture !== undefined;
    if (m.capture !== undefined) board[m.capture] = '';
    board[m.to] = m.promo ? (s.turn === 'w' ? m.promo.toUpperCase() : m.promo) : p;
    board[m.from] = '';
    if (m.rook) { board[m.rook[1]] = board[m.rook[0]]; board[m.rook[0]] = ''; }
    let castle = s.castle;
    const drop = chars => castle = [...castle].filter(c => !chars.includes(c)).join('');
    if (p === 'K') drop('KQ');
    if (p === 'k') drop('kq');
    for (const sq of [m.from, m.to]) {
      if (sq === 0) drop('Q');
      if (sq === w - 1) drop('K');
      if (sq === (h - 1) * w) drop('q');
      if (sq === h * w - 1) drop('k');
    }
    return { ...s, board, castle, turn: other(s.turn), ep: m.ep ?? -1,
             half: capture || p.toLowerCase() === 'p' ? 0 : s.half + 1 };
  }

  const legalMoves = s => pseudoMoves(s).filter(m => !inCheck(play(s, m), s.turn));

  const squareName = (s, sq) => 'abcdefghij'[sq % s.w] + (Math.floor(sq / s.w) + 1);
  /* WinBoard coordinate notation, as the engine reads and writes it */
  const coord = (s, m) => squareName(s, m.from) + squareName(s, m.to) + (m.promo || '');

  /* Two positions are the same for repetition if pieces, side and rights agree
     (an en passant square only counts when a capture is really possible). */
  const key = s => [s.board.map(p => p || '.').join(''), s.turn, s.castle,
    s.ep >= 0 && legalMoves(s).some(m => m.capture !== undefined) ? s.ep : -1].join(' ');

  function outcome(s, keys) {
    if (!legalMoves(s).length)
      return inCheck(s) ? { winner: other(s.turn), text: 'Matt' } : { winner: null, text: 'Patt' };
    if (s.half >= 100) return { winner: null, text: '50-Züge-Regel' };
    const now = key(s);
    if (keys.filter(k => k === now).length >= 3) return { winner: null, text: 'dreifache Stellungswiederholung' };
    const rest = s.board.filter(p => p && p.toLowerCase() !== 'k').map(p => p.toLowerCase());
    if (!rest.length || rest.length === 1 && 'nb'.includes(rest[0]))
      return { winner: null, text: 'zu wenig Material' };
    return null;
  }

  function san(s, m) {
    const p = s.board[m.from].toUpperCase(), to = squareName(s, m.to);
    let text;
    if (m.rook) text = m.to % s.w > m.from % s.w ? 'O-O' : 'O-O-O';
    else {
      const takes = s.board[m.to] || m.capture !== undefined;
      if (p === 'P') text = (takes ? squareName(s, m.from)[0] + 'x' : '') + to;
      else {
        const rivals = legalMoves(s).filter(o => o.to === m.to && o.from !== m.from && s.board[o.from] === s.board[m.from]);
        let dis = '';
        if (rivals.length) {
          const name = squareName(s, m.from);
          if (rivals.every(o => o.from % s.w !== m.from % s.w)) dis = name[0];
          else if (rivals.every(o => Math.floor(o.from / s.w) !== Math.floor(m.from / s.w))) dis = name.slice(1);
          else dis = name;
        }
        text = p + dis + (takes ? 'x' : '') + to;
      }
      if (m.promo) text += '=' + m.promo.toUpperCase();
    }
    const next = play(s, m);
    if (inCheck(next)) text += legalMoves(next).length ? '+' : '#';
    return text;
  }

  return { VARIANTS, start, legalMoves, play, inCheck, kingSquare, outcome, key, coord, san, squareName, colorOf };
})();
if (typeof module !== 'undefined') module.exports = Rules;
