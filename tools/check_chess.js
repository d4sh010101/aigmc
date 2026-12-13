// move-generator counts for normal chess and Chess960, against the published numbers
const C = require(require('path').join(__dirname, '../offline_pwa/chess.js'));
const CASES = [
  [C.START_FEN, [20, 400, 8902, 197281]],
  ['r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', [48, 2039, 97862]],
  ['8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', [14, 191, 2812, 43238]],
  ['r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', [6, 264, 9467]],
  ['bqnb1rkr/pp3ppp/3ppn2/2p5/5P2/P2P4/NPP1P1PP/BQ1BNRKR w HFhf - 2 9', [21, 528, 12189, 326672]],
  ['2nnrbkr/p1qppppp/8/1ppb4/6PP/3PP3/PPP2P2/BQNNRBKR w HEhe - 1 9', [21, 807, 18002, 667366]],
  ['b1q1rrkb/pppppppp/3nn3/8/P7/1PPP4/4PPPP/BQNNRKRB w GE - 1 9', [20, 479, 10471, 273318]]
];
let bad = 0;
for (const [fen, want] of CASES) {
  const p = new C.Position(fen), h = p.h1, f = p.fen();
  want.forEach((n, i) => { const got = p.perft(i + 1); if (got !== n) { bad++; console.log('BAD', fen, 'depth', i + 1, got, 'expected', n); } });
  if (p.h1 !== h || p.fen() !== f) { bad++; console.log('BAD position not restored', fen, p.fen()); }
}
for (let i = 0; i < 2000; i++) {
  const fen = C.start960(), g = new C.Game(fen), back = fen.split('/')[7].split(' ')[0];
  const ok = [...back].sort().join('') === 'BBKNNQRR' && back.indexOf('R') < back.indexOf('K') && back.indexOf('K') < back.lastIndexOf('R')
    && back.indexOf('B') % 2 !== back.lastIndexOf('B') % 2 && g.pos.fen() === fen && g.legal().length >= 16;
  if (!ok) { bad++; console.log('BAD start', fen); break; }
}
console.log('positions', CASES.length, 'problems', bad);
process.exit(bad ? 1 : 0);
