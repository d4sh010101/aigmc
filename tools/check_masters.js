// node tools/check_masters.js  — every move of every lesson must be legal and every note must point at a real move
const Chess = require('../offline_pwa/chess.js');
const GAMES = require('../offline_pwa/masters-data.js');
let bad = 0;
for (const g of GAMES) {
  const game = new Chess.Game();
  const words = g.moves.split(/\s+/).filter((w) => w && !/^\d+\.$/.test(w) && !/^(1-0|0-1|1\/2-1\/2)$/.test(w));
  const keys = [];
  let ok = true;
  words.forEach((w, i) => {
    if (!ok) return;
    const legal = game.legal(), want = w.replace(/[+#]/g, '');
    const m = legal.find((x) => game.sanBase(x, legal).replace(/[+#]/g, '') === want);
    if (!m) { console.log(g.id, 'ILLEGAL', Math.floor(i / 2) + 1, w); ok = false; bad++; return; }
    game.result = '*';
    const san = game.play(m);
    if (san !== w) console.log(g.id, 'differs', Math.floor(i / 2) + 1, w, 'engine says', san);
    keys.push(`${Math.floor(i / 2) + 1}${i % 2 ? 'b' : 'w'}`);
  });
  for (const k in g.notes) if (ok && !keys.includes(k)) { console.log(g.id, 'note without a move', k); bad++; }
  console.log(g.id.padEnd(11), words.length, 'plies', ok ? (game.reason || 'open') : '');
}
process.exit(bad ? 1 : 0);
