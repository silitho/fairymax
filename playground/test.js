/* Tests the board rules (perft) and cross-checks them against the engine.
   Build first, then:  node playground/test.js [games] */
const fs = require('fs'), path = require('path'), os = require('os');
const assert = require('assert');
const Rules = require('./rules.js');

const perft = (s, d) => d === 0 ? 1 : Rules.legalMoves(s).reduce((n, m) => n + perft(Rules.play(s, m), d - 1), 0);

function fromFen(fen) {
  const [placement, turn, castle, ep] = fen.split(' ');
  const s = Rules.start('normal');
  s.board = placement.split('/').reverse().flatMap(row =>
    [...row].flatMap(c => /\d/.test(c) ? Array(+c).fill('') : [c]));
  s.turn = turn; s.castle = castle === '-' ? '' : castle;
  s.ep = ep === '-' ? -1 : (ep.charCodeAt(1) - 49) * 8 + ep.charCodeAt(0) - 97;
  return s;
}

function loadEngine() {
  const html = fs.readFileSync(path.join(__dirname, '..', 'docs', 'index.html'), 'utf8');
  const src = /<script type="text\/js-worker" id="engine-src">([\s\S]*?)<\/script>/.exec(html)[1];
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'fm-')), 'engine.js');
  fs.writeFileSync(file, src + '\nmodule.exports = runEngine;\n');
  return require(file);
}

(async () => {
  console.log('perft');
  const cases = [
    ['rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -', 4, 197281],
    ['r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq -', 3, 97862],
    ['8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - -', 4, 43238],
    ['rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ -', 3, 62379]
  ];
  for (const [fen, d, n] of cases) assert.strictEqual(perft(fromFen(fen), d), n, fen);
  assert.strictEqual(perft(Rules.start('capablanca'), 3), 25228);

  // The engine must accept every move of random games, then answer with a legal one.
  const runEngine = loadEngine();
  const games = +process.argv[2] || 30;
  for (const variant of Object.keys(Rules.VARIANTS)) {
    let plies = 0, specials = { castle: 0, ep: 0, promo: 0 };
    for (let g = 0; g < games; g++) {
      let s = Rules.start(variant), moves = [], keys = [Rules.key(s)];
      const length = 10 + Math.floor(Math.random() * 150);
      while (moves.length < length && !Rules.outcome(s, keys)) {
        const legal = Rules.legalMoves(s);
        const rare = legal.filter(m => m.rook || m.promo || m.capture !== undefined);
        const pool = rare.length && Math.random() < 0.7 ? rare : legal;
        const m = pool[Math.floor(Math.random() * pool.length)];
        if (m.rook) specials.castle++;
        if (m.promo) specials.promo++;
        if (m.capture !== undefined) specials.ep++;
        moves.push(Rules.coord(s, m));
        s = Rules.play(s, m);
        keys.push(Rules.key(s));
      }
      const out = [];
      await runEngine({ variant, moves, depth: 3, seconds: 5 }, line => out.push(line));
      const bad = out.find(l => /^Illegal|^Error|not supported/.test(l));
      assert(!bad, `${variant}: engine says "${bad}" after ${moves.join(' ')}`);
      if (!Rules.outcome(s, keys)) {
        const reply = out.map(l => /^move (\S+)/.exec(l)).find(Boolean);
        assert(reply, `${variant}: no engine move after ${moves.join(' ')}\n${out.join('\n')}`);
        assert(Rules.legalMoves(s).some(m => Rules.coord(s, m) === reply[1]),
          `${variant}: illegal engine move ${reply[1]} after ${moves.join(' ')}`);
      }
      plies += moves.length;
    }
    console.log(`${variant}: ${games} games, ${plies} plies ok`, specials);
  }
})().catch(e => { console.error(e.message); process.exit(1); });
