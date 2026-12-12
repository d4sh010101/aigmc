/* Picks puzzles from the Lichess puzzle file (CC0, https://database.lichess.org/#puzzles) into offline_pwa/puzzles-data.js.
   Run: node tools/make_puzzles.js data/lichess_puzzles/lichess_db_puzzle.csv.zst
   Only well-tested, well-liked puzzles are taken, the same number from every rating step. Every one is replayed with chess.js. */
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const root = path.join(__dirname, '..');
const Chess = require(path.join(root, 'offline_pwa', 'chess.js'));

const PER_STEP = 500, STEPS = [];
for (let r = 500; r < 2500; r += 200) STEPS.push([r, r + 200]);
const KEEP = ['mateIn1', 'mateIn2', 'mateIn3', 'fork', 'pin', 'skewer', 'discoveredAttack', 'hangingPiece', 'sacrifice', 'backRankMate', 'endgame', 'middlegame', 'opening', 'promotion'];

// fixed pseudo-random order, so the same input file always gives the same puzzles
let seed = 12345;
const rnd = () => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return seed / 4294967296; };

function playable(fen, moves) {
  const g = new Chess.Game(fen);
  for (const u of moves) {
    const m = g.legal().find((x) => Chess.uci(x) === u);
    if (!m) return false;
    g.result = '*';
    g.play(m);
  }
  return true;
}

// The file is many zstd frames with small "skippable" frames between them (pzstd); node reads one frame at a time.
function* lines(file) {
  const buf = fs.readFileSync(file), dec = new (require('string_decoder').StringDecoder)('utf8');
  let at = 0, rest = '';
  while (at + 8 <= buf.length) {
    if ((buf.readUInt32LE(at) & 0xfffffff0) >>> 0 !== 0x184d2a50) throw new Error('unexpected data at byte ' + at);
    const skip = buf.readUInt32LE(at + 4), size = buf.readUInt32LE(at + 8);
    at += 8 + skip;
    const parts = (rest + dec.write(zlib.zstdDecompressSync(buf.subarray(at, at + size)))).split('\n');
    at += size; rest = parts.pop();
    for (const l of parts) yield l;
  }
  if (rest) yield rest;
}

(async () => {
  const bins = STEPS.map(() => ({ seen: 0, list: [] }));
  let header = true, total = 0;
  for (const raw of lines(process.argv[2])) {
    const line = raw.replace(/\r$/, '');
    if (header) { header = false; if (!line.startsWith('PuzzleId,FEN,Moves,Rating,RatingDeviation,Popularity,NbPlays,Themes')) throw new Error('unexpected columns: ' + line); continue; }
    total++;
    const [id, fen, moves, rating, rd, pop, plays, themes] = line.split(',');
    const r = +rating, ms = (moves || '').split(' ');
    if (+pop < 90 || +plays < 1000 || +rd > 80 || ms.length < 2 || ms.length > 8) continue;
    const k = STEPS.findIndex(([a, b]) => r >= a && r < b);
    if (k < 0) continue;
    const bin = bins[k]; bin.seen++;
    const item = [id, fen, moves, r, themes.split(' ').filter((t) => KEEP.includes(t)).join(' ')];
    if (bin.list.length < PER_STEP) bin.list.push(item);
    else { const j = Math.floor(rnd() * bin.seen); if (j < PER_STEP) bin.list[j] = item; }
  }
  const all = bins.flatMap((b) => b.list).filter((p) => playable(p[1], p[2].split(' '))).sort((a, b) => a[3] - b[3]);
  const out = "'use strict';\n/* " + all.length + " puzzles from the Lichess puzzle database (CC0). Made by tools/make_puzzles.js. [id, fen, moves, rating, themes] */\n" +
    "(function (root) {\n  const L = " + JSON.stringify(all) + ";\n  if (typeof module !== 'undefined' && module.exports) module.exports = L; else root.PUZZLES = L;\n})(typeof self !== 'undefined' ? self : this);\n";
  fs.writeFileSync(path.join(root, 'offline_pwa', 'puzzles-data.js'), out);
  console.log('read', total, 'puzzles; per step', bins.map((b) => b.list.length).join(' '), '; written', all.length, (out.length / 1024).toFixed(0) + ' KB');
})();
