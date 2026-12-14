/* Stockfish looks at every move of every opening line and reports any that gives away more than a set amount.
   node tools/check_lines.js [movetime ms] */
const path = require('path'), { spawn } = require('child_process');
const C = require('../offline_pwa/chess.js'), T = require('../offline_pwa/train-data.js');
const Game = C.Game || C.default;
const time = +process.argv[2] || 250;
const sf = spawn(process.execPath, [path.join(__dirname, '../offline_pwa/stockfish/stockfish-19-lite-single.js')]);
let buf = '', waiting = null;
sf.stdout.on('data', (d) => {
  buf += d; let i;
  while ((i = buf.indexOf('\n')) >= 0) { const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (waiting) waiting(line); }
});
const send = (s) => sf.stdin.write(s + '\n');
const until = (cmd, test) => new Promise((res) => {
  let score = 0;
  waiting = (l) => { const m = / score (cp|mate) (-?\d+)/.exec(l); if (m) score = m[1] === 'cp' ? +m[2] : (+m[2] > 0 ? 3000 : -3000); if (test(l)) res({ line: l, score }); };
  send(cmd);
});
const seen = new Map();
async function evaluate(g) {          // score for White, in centipawns
  const fen = g.pos.fen();
  if (!seen.has(fen)) {
    send('position fen ' + fen);
    const r = await until('go movetime ' + time, (l) => l.startsWith('bestmove'));
    seen.set(fen, { score: fen.split(' ')[1] === 'w' ? r.score : -r.score, best: r.line.split(' ')[1] });
  }
  return seen.get(fen);
}
(async () => {
  await until('uci', (l) => l === 'uciok');
  send('setoption name Hash value 128');
  for (const o of T.OPENINGS) {
    for (const line of o.lines) {
      const g = new Game();
      let before = await evaluate(g), n = 0;
      for (const w of line.moves.split(' ')) {
        const legal = g.legal(), m = legal.find((x) => g.sanBase(x, legal).replace(/[+#]/g, '') === w.replace(/[+#]/g, ''));
        const white = g.pos.fen().split(' ')[1] === 'w';
        g.result = '*'; g.play(m); n++;
        const after = await evaluate(g), lost = (before.score - after.score) * (white ? 1 : -1);
        if (lost > 90) console.log(`${o.id}:${line.id} move ${n} ${w} loses ${lost} (engine prefers ${before.best})`);
        before = after;
      }
      console.log(`${o.id}:${line.id} ends ${before.score}`);
    }
  }
  send('quit'); process.exit(0);
})();
