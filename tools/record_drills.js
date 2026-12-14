// Records one line for each endgame drill with the app's own Stockfish (both sides play its best move),
// so "Show me how" works offline and never changes. Prints what goes into train-data.js.
//   node tools/record_drills.js [id ...]
const path = require('path'), { spawn } = require('child_process');
const C = require(path.join(__dirname, '../offline_pwa/chess.js')), T = require(path.join(__dirname, '../offline_pwa/train-data.js'));
// the textbook moves where the engine would show a less useful way; the engine finishes the line
const TEXTBOOK = {
  lucena: 'c1d1 d8e7 d1d4 a2a1 b8c7 a1c1 c7b6 c1b1 b6c6 b1c1 c6b5 c1b1 d4b4',                    // the bridge
  rookpawn: 'h8g7 g2g3 g7h6 g3g4 h6h7 g4g5 h7g7 h5h6 g7h7 g5h5 h7h8 h5g6 h8g8 h6h7 g8h8 g6h6',   // the corner
  philidor: 'a6b6 h7a7 b6c6 e5e6 c6c1 f5f6 c1f1 f6e5 f1e1 e5f6 e1f1 f6e5 f1e1 e5f6 e1f1',      // sixth row, then checks from behind
  bishops: 'b6c7 e4f4 c7b8 f4e4 b8c7 d5d6 c7d6 e5d6 e7d6'                                         // the blockade, and White's try
};
const sf = spawn(process.execPath, [path.join(__dirname, '../offline_pwa/stockfish/stockfish-19-lite-single.js')]);
let buf = '', waiting = null;
sf.stdout.on('data', (d) => {
  buf += d; let i;
  while ((i = buf.indexOf('\n')) >= 0) { const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (waiting) waiting(line); }
});
const send = (s) => sf.stdin.write(s + '\n');
const until = (cmd, test) => new Promise((res) => { let score = ''; waiting = (l) => { const m = / score (cp|mate) (-?\d+)/.exec(l); if (m) score = m[1] + ' ' + m[2]; if (test(l)) res({ line: l, score }); }; send(cmd); });
(async () => {
  await until('uci', (l) => l === 'uciok');
  send('setoption name Hash value 256');
  for (const d of T.ENDGAMES.filter((x) => process.argv.length < 3 || process.argv.includes(x.id))) {
    send('ucinewgame'); await until('isready', (l) => l === 'readyok');
    const g = new C.Game(d.fen), moves = [], sans = [], scores = [];
    for (const u of (TEXTBOOK[d.id] || '').split(' ').filter(Boolean)) {
      const legal = g.legal(), m = legal.find((x) => C.uci(x) === u);
      if (m === undefined) throw new Error(d.id + ': illegal textbook move ' + u);
      moves.push(u); sans.push(g.play(m));
    }
    while (!g.over() && moves.length < 150) {
      send(`position fen ${d.fen}${moves.length ? ' moves ' + moves.join(' ') : ''}`);
      const r = await until('go movetime 1500', (l) => l.startsWith('bestmove'));
      const u = r.line.split(' ')[1], legal = g.legal(), m = legal.find((x) => C.uci(x) === u);
      if (m === undefined) break;
      moves.push(u); scores.push(r.score); sans.push(g.play(m));
    }
    console.log(JSON.stringify({ id: d.id, plies: moves.length, result: g.result, reason: g.reason, line: moves.join(' '), sans: sans.join(' '), first: scores[0] }));
  }
  send('quit'); process.exit(0);
})();
