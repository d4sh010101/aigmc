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
for (const d of T.ENDGAMES) {
  const g = position(d.fen, d.id);
  if (![1, 2, 3].includes(d.level)) fail(d.id, 'no level');
  if (!d.line) { fail(d.id, 'no line to show'); continue; }
  const moves = d.line.split(' ');
  for (const u of moves) {
    const m = g.legal().find((x) => C.uci(x) === u);
    if (m === undefined) { fail(d.id, 'illegal in line', u); break; }
    g.play(m);
  }
  const met = d.goal === 'draw' ? g.result === '1/2-1/2' : g.reason === 'checkmate' && g.result === (d.fen.split(' ')[1] === 'w' ? '1-0' : '0-1');
  if (!met) fail(d.id, 'line does not reach the goal', g.result, g.reason);
  for (const k of Object.keys(d.notes)) if (+k > moves.length || d.notes[k].length !== 2) fail(d.id, 'bad note', k);
}
for (const o of T.OPENINGS) {
  const g = new C.Game();
  for (const w of o.moves.split(' ')) {
    const legal = g.legal(), m = legal.find((x) => g.sanBase(x, legal).replace(/[+#]/g, '') === w);
    if (m === undefined) { fail(o.id, 'illegal', w); break; }
    g.result = '*'; g.play(m);
  }
}
for (const o of T.OPENINGS) {
  if (!o.lines || o.lines.length < 2) { fail(o.id, 'lines'); continue; }
  if (o.lines[0].moves !== o.moves) fail(o.id, 'the first line is not the main line');
  for (const l of o.lines) {
    const g = new C.Game(), moves = l.moves.split(' ');
    for (const w of moves) {
      const legal = g.legal(), m = legal.find((x) => g.sanBase(x, legal).replace(/[+#]/g, '') === w.replace(/[+#]/g, ''));
      if (m === undefined) { fail(o.id, l.id, 'illegal', w); break; }
      g.result = '*'; g.play(m);
    }
    if (l.why.length !== moves.length || l.why.some((v) => !v.en || !v.es)) fail(o.id, l.id, 'a move has no reason');
    if (!l.title.en || !l.title.es) fail(o.id, l.id, 'no name');
  }
  if (new Set(o.lines.map((l) => l.moves)).size !== o.lines.length) fail(o.id, 'two lines are the same');
}
console.log(T.LESSONS.length, 'lessons', T.ENDGAMES.length, 'endgames', T.OPENINGS.length, 'openings,', bad, 'problems');
process.exit(bad ? 1 : 0);
