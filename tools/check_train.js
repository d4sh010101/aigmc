// checks every lesson move, endgame position and opening line in offline_pwa/train-data.js
const path = require('path'), C = require(path.join(__dirname, '../offline_pwa/chess.js')), T = require(path.join(__dirname, '../offline_pwa/train-data.js'));
let bad = 0; const fail = (...a) => { bad++; console.log('BAD', ...a); };
function position(fen, where) {
  const g = new C.Game(fen), p = g.pos;
  const kings = [...p.b].filter((x) => (x & 7) === 6).length;
  if (kings !== 2) fail(where, 'kings', kings);
  if (p.isAttacked(p.king[p.side ^ 1], p.side)) fail(where, 'side not to move is in check');
  if (!g.legal().length) fail(where, 'no legal move');
  return g;
}
for (const l of T.LESSONS) l.steps.forEach((s, i) => {
  const g = position(s.fen, `${l.id}#${i}`), legal = g.legal();
  if (s.want === 'mate') {
    const mates = legal.filter((m) => { const h = new C.Game(s.fen); h.play(m); return h.reason === 'checkmate'; });
    if (!mates.length) fail(l.id, i, 'no mate'); else console.log(l.id, i, 'mates:', mates.map(C.uci).join(' '));
  } else for (const u of s.want) if (!legal.some((m) => C.uci(m) === u)) fail(l.id, i, 'not legal', u);
});
for (const d of T.ENDGAMES) position(d.fen, d.id);
for (const o of T.OPENINGS) {
  const g = new C.Game();
  for (const w of o.moves.split(' ')) {
    const legal = g.legal(), m = legal.find((x) => g.sanBase(x, legal).replace(/[+#]/g, '') === w);
    if (m === undefined) { fail(o.id, 'illegal', w); break; }
    g.result = '*'; g.play(m);
  }
}
console.log(T.LESSONS.length, 'lessons', T.ENDGAMES.length, 'endgames', T.OPENINGS.length, 'openings,', bad, 'problems');
process.exit(bad ? 1 : 0);
