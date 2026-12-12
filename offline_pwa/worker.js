'use strict';
importScripts('chess.js', 'engine.js');
const { Position } = Chess;

function build(startFen, moves) {
  const pos = new Position(startFen);
  pos._startSide = pos.side;
  for (const m of moves) pos.make(m);
  return pos;
}

self.onmessage = (e) => {
  const d = e.data;
  try {
    if (d.cmd === 'move' && d.style) {                       // an opponent character: always the app's own engine
      const pos = build(d.startFen, d.moves);
      const t = Date.now();
      const history = d.startFen === Chess.START_FEN ? d.moves.map((m) => Chess.uci(m)) : null;
      const r = Engine.playStyle(pos, d.style, d.maxMs, history);
      self.postMessage({ id: d.id, type: 'move', move: r.move, score: r.score, depth: r.depth, ms: Date.now() - t });
    } else if (d.cmd === 'move') {
      const pos = build(d.startFen, d.moves);
      const lv = Engine.LEVELS[d.level - 1];
      const t = Date.now();
      const r = Engine.think(pos, { maxDepth: lv.maxDepth, timeMs: Math.min(lv.timeMs, d.maxMs || lv.timeMs), noise: lv.noise });
      self.postMessage({ id: d.id, type: 'move', move: r.move, score: r.score, depth: r.depth, ms: Date.now() - t });
    } else if (d.cmd === 'analyze') {
      const pos = build(d.startFen, d.moves);
      const r = Engine.think(pos, { maxDepth: d.depth || 4, timeMs: d.timeMs || 800, analysis: true });
      self.postMessage({ id: d.id, type: 'analysis', move: r.move, score: r.score, depth: r.depth });
    } else if (d.cmd === 'review') {
      // analyse every position of a finished game
      const pos = new Position(d.startFen);
      pos._startSide = pos.side;
      const out = [];
      for (let i = 0; i <= d.moves.length; i++) {
        const r = Engine.think(pos, { maxDepth: d.depth || 4, timeMs: d.timeMs || 500, analysis: true });
        out.push({ move: r.move, score: r.score });
        self.postMessage({ id: d.id, type: 'progress', i, n: d.moves.length + 1 });
        if (i < d.moves.length) pos.make(d.moves[i]);
      }
      self.postMessage({ id: d.id, type: 'review', result: out });
    }
  } catch (err) {
    self.postMessage({ id: d.id, type: 'error', message: String(err && err.message || err) });
  }
};
