/* Board pictures: draw a position as an image, and read a position back from an image.
   A picture made by this app carries the exact position in a small black and white strip under the board.
   Any other screenshot is read from the board itself: find the grid, then compare every square with the
   app's own piece drawings. That reading can be wrong, so the player checks it before using it. */
(function (root) {
  const CODE_COLS = 80, CODE_ROWS = 4, CODE_GAP = 0.2;             // the strip: 320 bits under the board
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const ctx2d = (c) => c.getContext('2d', { willReadFrequently: true });
  const load = (src) => new Promise((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => bad(new Error('image')); i.src = src; });
  const sheets = {};
  const sheet = (style) => sheets[style] || (sheets[style] = load('sprites/p' + style + '.webp'));
  const COL = { 6: 0, 5: 1, 3: 2, 2: 3, 4: 4, 1: 5 };               // column of each piece type on a sprite sheet
  const PIECES = [1, 2, 3, 4, 5, 6, 9, 10, 11, 12, 13, 14];
  const spot = (img, p) => [COL[p & 7] * 128, p >> 3 ? 128 : 0];
  function stamp(g, img, p, turned) {                                  // a piece on an N x N square
    g.save();
    if (turned) { g.translate(N, N); g.rotate(Math.PI); }
    g.drawImage(img, ...spot(img, p), 128, 128, N * 0.02, N * 0.02, N * 0.96, N * 0.96);
    g.restore();
  }

  /* ---------- the code strip ---------- */
  function crc16(bytes) {
    let c = 0xffff;
    for (const b of bytes) { c ^= b << 8; for (let i = 0; i < 8; i++) c = c & 0x8000 ? ((c << 1) ^ 0x1021) & 0xffff : (c << 1) & 0xffff; }
    return c;
  }
  function pack(fen) {
    const [rows, side, castle, ep] = fen.split(' '), out = new Array(40).fill(0), cells = [];
    for (const row of rows.split('/')) for (const ch of row) {
      if (ch >= '1' && ch <= '8') { for (let i = 0; i < +ch; i++) cells.push(0); } else cells.push('PNBRQK'.indexOf(ch.toUpperCase()) + 1 + (ch === ch.toLowerCase() ? 8 : 0));
    }
    out[0] = 0xc5;
    for (let i = 0; i < 64; i++) out[1 + (i >> 1)] |= cells[i] << (i & 1 ? 0 : 4);
    const c960 = /[A-Ha-h]/.test(castle);
    out[33] = (side === 'b' ? 1 : 0) | (c960 ? 32 : 0);
    if (castle !== '-') for (const ch of castle) {
      if (!c960) out[33] |= 2 << 'KQkq'.indexOf(ch);
      else {                                                       // Chess960: remember the rook's file
        const black = ch === ch.toLowerCase() ? 1 : 0, file = ch.toLowerCase().charCodeAt(0) - 97;
        const king = rows.split('/')[black ? 0 : 7].replace(/\d/g, (n) => '.'.repeat(+n)).toLowerCase().indexOf('k');
        const bit = black * 2 + (file > king ? 0 : 1);
        out[33] |= 2 << bit;
        if (bit < 2) out[34] |= file << (bit * 3); else out[35] |= file << ((bit - 2) * 3);
      }
    }
    out[36] = ep && ep !== '-' ? ep.charCodeAt(0) - 96 : 0;
    const crc = crc16(out.slice(0, 38)); out[38] = crc >> 8; out[39] = crc & 255;
    return out;
  }
  function unpack(out) {
    if (out[0] !== 0xc5 || crc16(out.slice(0, 38)) !== (out[38] << 8 | out[39])) return null;
    const rows = [];
    for (let r = 0; r < 8; r++) {
      let s = '', empty = 0;
      for (let f = 0; f < 8; f++) {
        const i = r * 8 + f, p = (out[1 + (i >> 1)] >> (i & 1 ? 0 : 4)) & 15;
        if (!p) { empty++; continue; }
        if (empty) { s += empty; empty = 0; }
        const ch = 'PNBRQK'[(p & 7) - 1]; s += p & 8 ? ch.toLowerCase() : ch;
      }
      rows.push(s + (empty || ''));
    }
    const side = out[33] & 1 ? 'b' : 'w';
    let castle = '';
    for (let bit = 0; bit < 4; bit++) {
      if (!(out[33] & (2 << bit))) continue;
      if (!(out[33] & 32)) castle += 'KQkq'[bit];
      else { const file = 'abcdefgh'[((bit < 2 ? out[34] : out[35]) >> ((bit & 1) * 3)) & 7]; castle += bit < 2 ? file.toUpperCase() : file; }
    }
    const ep = out[36] ? 'abcdefgh'[out[36] - 1] + (side === 'w' ? '6' : '3') : '-';
    return `${rows.join('/')} ${side} ${castle || '-'} ${ep} 0 1`;
  }

  /* ---------- drawing a picture ---------- */
  async function draw({ fen, flipped, style, light, dark, title, caption }) {
    const s = 100, x = 40, y = 90, size = 8 * s, mod = size / CODE_COLS, codeY = y + size + CODE_GAP * s;
    const c = canvas(size + 2 * x, codeY + CODE_ROWS * mod + 70), g = ctx2d(c), img = await sheet(style % 43);
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = '#111111'; g.textBaseline = 'middle'; g.textAlign = 'center';
    g.font = 'bold 34px system-ui, sans-serif'; g.fillText(title, c.width / 2, 45);
    const cells = [];
    for (const row of fen.split(' ')[0].split('/')) for (const ch of row) {
      if (ch >= '1' && ch <= '8') { for (let i = 0; i < +ch; i++) cells.push(0); } else cells.push('PNBRQK'.indexOf(ch.toUpperCase()) + 1 + (ch === ch.toLowerCase() ? 8 : 0));
    }
    for (let i = 0; i < 64; i++) {                                   // i: rows from the top of the picture
      const col = i & 7, row = i >> 3, p = cells[flipped ? 63 - i : i], isLight = !((row + col) & 1);
      g.fillStyle = isLight ? light : dark; g.fillRect(x + col * s, y + row * s, s, s);
      g.fillStyle = isLight ? dark : light; g.font = 'bold 18px system-ui, sans-serif';
      if (!col) { g.textAlign = 'left'; g.fillText(String(flipped ? row + 1 : 8 - row), x + 4, y + row * s + 13); }
      if (row === 7) { g.textAlign = 'right'; g.fillText('abcdefgh'[flipped ? 7 - col : col], x + (col + 1) * s - 4, y + size - 12); }
      if (p) g.drawImage(img, ...spot(img, p), 128, 128, x + col * s + s * 0.02, y + row * s + s * 0.02, s * 0.96, s * 0.96);
    }
    const bytes = pack(fen);
    g.fillStyle = '#000000';
    for (let b = 0; b < CODE_COLS * CODE_ROWS; b++) if (bytes[b >> 3] & (128 >> (b & 7))) g.fillRect(x + (b % CODE_COLS) * mod, codeY + Math.floor(b / CODE_COLS) * mod, mod, mod);
    g.textAlign = 'center'; g.fillStyle = '#444444'; g.font = '26px system-ui, sans-serif'; g.fillText(caption, c.width / 2, c.height - 30);
    return c.toDataURL('image/png');
  }

  /* ---------- finding the board ---------- */
  // corners where four squares meet: opposite quarters alike, neighbouring quarters different
  function corners(data, w, h) {
    const lum = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) lum[i] = 0.3 * data[i * 4] + 0.59 * data[i * 4 + 1] + 0.11 * data[i * 4 + 2];
    const r = 5, hit = new Uint8Array(w * h);
    for (let y = r; y < h - r; y++) for (let x = r; x < w - r; x++) {
      const a = lum[(y - r) * w + x - r], b = lum[(y - r) * w + x + r], c = lum[(y + r) * w + x - r], d = lum[(y + r) * w + x + r];
      const differ = Math.min(Math.abs(a - b), Math.abs(a - c), Math.abs(d - b), Math.abs(d - c));
      if (differ > 18 && differ > 2 * Math.max(Math.abs(a - d), Math.abs(b - c))) hit[y * w + x] = 1;
    }
    const found = [], stack = [];
    for (let i = 0; i < w * h; i++) {
      if (!hit[i]) continue;
      let n = 0, sx = 0, sy = 0; stack.push(i); hit[i] = 0;
      while (stack.length) {
        const k = stack.pop(), x = k % w, y = (k - x) / w; n++; sx += x; sy += y;
        for (const q of [k - 1, k + 1, k - w, k + w]) if (hit[q]) { hit[q] = 0; stack.push(q); }
      }
      if (n >= 12) found.push({ x: sx / n, y: sy / n, n });
    }
    return found.sort((a, b) => b.n - a.n).slice(0, 700);
  }
  function findGrid(data, w, h) {
    const pts = corners(data, w, h), bins = new Map(), key = (x, y) => (x >> 4) + ',' + (y >> 4);
    for (const p of pts) { const k = key(p.x | 0, p.y | 0); if (!bins.has(k)) bins.set(k, []); bins.get(k).push(p); }
    const near = (x, y, tol) => {
      for (let by = (y - tol) >> 4; by <= (y + tol) >> 4; by++) for (let bx = (x - tol) >> 4; bx <= (x + tol) >> 4; bx++) {
        for (const p of bins.get(bx + ',' + by) || []) if (Math.abs(p.x - x) <= tol && Math.abs(p.y - y) <= tol) return p;
      }
      return null;
    };
    let best = null;
    for (const p of pts) for (const q of pts) {
      const s = q.x - p.x;
      if (s < w / 26 || s > w / 7.5 || Math.abs(q.y - p.y) > 4) continue;
      const tol = Math.max(3, s * 0.05), seen = [];
      for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) { const m = near(p.x + i * s, p.y + j * s, tol); if (m) seen.push({ i, j, m }); }
      if (best && seen.length <= best.count) continue;
      for (let oj = -6; oj <= 0; oj++) for (let oi = -6; oi <= 0; oi++) {
        const inside = seen.filter((v) => v.i >= oi && v.i < oi + 7 && v.j >= oj && v.j < oj + 7);
        if (!best || inside.length > best.count) best = { count: inside.length, inside, oi, oj };
      }
    }
    if (!best || best.count < 22) return null;
    // least squares over the corners found: x = x1 + i*s, y = y1 + j*s
    const n = best.count, mean = (f) => best.inside.reduce((a, v) => a + f(v), 0) / n;
    const mi = mean((v) => v.i - best.oi), mj = mean((v) => v.j - best.oj), mx = mean((v) => v.m.x), my = mean((v) => v.m.y);
    let top = 0, bot = 0;
    for (const v of best.inside) { const di = v.i - best.oi - mi, dj = v.j - best.oj - mj; top += di * (v.m.x - mx) + dj * (v.m.y - my); bot += di * di + dj * dj; }
    const s = top / bot;
    return { x: mx - mi * s - s, y: my - mj * s - s, s };
  }

  /* ---------- reading the squares ---------- */
  const N = 48, T = 32;
  const dist = (d, k, c) => Math.abs(d[k] - c[0]) + Math.abs(d[k + 1] - c[1]) + Math.abs(d[k + 2] - c[2]);
  function background(d) {
    const ch = [[], [], []];
    for (let t = 12; t < N - 12; t++) for (const [x, y] of [[t, 2], [t, 3], [2, t], [3, t], [N - 3, t], [N - 4, t]]) for (let c = 0; c < 3; c++) ch[c].push(d[(y * N + x) * 4 + c]);
    return ch.map((v) => v.sort((a, b) => a - b)[v.length >> 1]);
  }
  // the drawing on a square, cut to its own outline and brought to a standard size; null for an empty square
  function shape(src, bg, work) {
    const d = ctx2d(src).getImageData(0, 0, N, N).data;
    let x0 = N, y0 = N, x1 = -1, y1 = -1, count = 0;
    for (let y = 2; y < N - 2; y++) for (let x = 2; x < N - 2; x++) {
      if ((x < 12 && y < 12) || (x > N - 13 && y > N - 13)) continue;            // the coordinate letters
      if (dist(d, (y * N + x) * 4, bg) > 30) { count++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
    if (count < N * N * 0.05) return null;
    const g = ctx2d(work), bw = x1 - x0 + 1, bh = y1 - y0 + 1, k = T / Math.max(bw, bh);
    g.fillStyle = `rgb(${bg})`; g.fillRect(0, 0, T, T);
    g.drawImage(src, x0, y0, bw, bh, (T - bw * k) / 2, (T - bh * k) / 2, bw * k, bh * k);
    return g.getImageData(0, 0, T, T).data;
  }
  const differ = (a, b) => { let s = 0; for (let k = 0; k < a.length; k += 4) s += Math.abs(a[k] - b[k]) + Math.abs(a[k + 1] - b[k + 1]) + Math.abs(a[k + 2] - b[k + 2]); return s / (T * T * 3); };

  async function recognise(source, grid) {
    const cell = canvas(N, N), tc = canvas(N, N), work = canvas(T, T), squares = [];
    for (let i = 0; i < 64; i++) {
      const g = ctx2d(cell), s = grid.s, inset = s * 0.015;
      g.drawImage(source, grid.x + (i & 7) * s + inset, grid.y + (i >> 3) * s + inset, s - 2 * inset, s - 2 * inset, 0, 0, N, N);
      const bg = background(g.getImageData(0, 0, N, N).data);
      squares.push({ i, bg, shape: shape(cell, bg, work) });
    }
    const taken = squares.filter((q) => q.shape);
    if (!taken.length || taken.length > 40) return null;
    const cache = new Map(); let turned = false;
    const templates = async (style, bg) => {
      const rgb = bg.map((v) => v >> 3 << 3), id = style + ':' + rgb + ':' + turned;
      if (!cache.has(id)) {
        const img = await sheet(style), list = [];
        for (const p of PIECES) {
          const g = ctx2d(tc);
          g.fillStyle = `rgb(${rgb})`; g.fillRect(0, 0, N, N);
          stamp(g, img, p, turned && p > 8);
          const sh = shape(tc, rgb, work); if (sh) list.push({ p, sh });
        }
        cache.set(id, list);
      }
      return cache.get(id);
    };
    const closest = async (style, q) => {
      let best = { p: 0, e: 1e9 };
      for (const t of await templates(style, q.bg)) { const e = differ(q.shape, t.sh); if (e < best.e) best = { p: t.p, e }; }
      return best;
    };
    // which of the 43 piece sets is this? judged on a sample of the pieces
    const sample = taken.filter((q, k) => k % Math.max(1, Math.floor(taken.length / 10)) === 0);
    let style = 0, low = 1e9;
    for (let st = 0; st < 43; st++) {
      let sum = 0;
      for (const q of sample) { sum += (await closest(st, q)).e; if (sum > low) break; }
      if (sum < low) { low = sum; style = st; }
    }
    /* A screenshot of this app draws each piece at a known size on its square. Then whole squares can be
       compared, which also finds dark pieces on dark squares, where no outline stands out. */
    const whole = canvas(N, N), tiny = canvas(T, T), flat = new Map();
    const small = (from) => { const g = ctx2d(tiny); g.drawImage(from, 0, 0, N, N, 0, 0, T, T); return g.getImageData(0, 0, T, T).data; };
    const masked = (a, b) => {                                        // as differ(), leaving out the coordinate letters
      let s = 0, n = 0;
      for (let y = 1; y < T - 1; y++) for (let x = 1; x < T - 1; x++) {
        if ((x < 8 && y < 8) || (x > T - 9 && y > T - 9)) continue;
        const k = (y * T + x) * 4; s += Math.abs(a[k] - b[k]) + Math.abs(a[k + 1] - b[k + 1]) + Math.abs(a[k + 2] - b[k + 2]); n += 3;
      }
      return s / n;
    };
    const direct = async (st, q) => {
      if (!q.raw) {
        const g = ctx2d(whole), s = grid.s;
        g.drawImage(source, grid.x + (q.i & 7) * s, grid.y + (q.i >> 3) * s, s, s, 0, 0, N, N);
        q.raw = small(whole);
      }
      const rgb = q.bg.map((v) => v >> 2 << 2), id = st + ':' + rgb + ':' + turned;
      if (!flat.has(id)) {
        const img = await sheet(st), list = [];
        for (const p of [0].concat(PIECES)) {
          const g = ctx2d(tc);
          g.fillStyle = `rgb(${rgb})`; g.fillRect(0, 0, N, N);
          if (p) stamp(g, img, p, turned && p > 8);
          list.push({ p, data: small(tc) });
        }
        flat.set(id, list);
      }
      let best = { p: 0, e: 1e9 };
      for (const t of flat.get(id)) { const e = masked(q.raw, t.data); if (e < best.e) best = { p: t.p, e }; }
      return best;
    };
    let exactStyle = 0, exactLow = 1e9, exactTurned = false;
    for (const t of [false, true]) {
      if (t && exactLow / sample.length < 4) break;
      turned = t;
      for (let st = 0; st < 43; st++) {
        let sum = 0;
        for (const q of sample) { sum += (await direct(st, q)).e; if (sum > exactLow) break; }
        if (sum < exactLow) { exactLow = sum; exactStyle = st; exactTurned = t; }
      }
    }
    turned = exactTurned;
    const board = new Array(64).fill(0); let unsure = 0;
    if (exactLow / sample.length < 9) {                              // our own drawings at our own size
      for (const q of squares) { const r = await direct(exactStyle, q); board[q.i] = r.p; if (r.e > 14) unsure++; }
    } else for (const q of (turned = false, taken)) { const r = await closest(style, q); board[q.i] = r.p; if (r.e > 22) unsure++; }
    return { board, unsure, squares };
  }

  /* Photos shift colours and shade one side of the board, so here each square is compared with our piece drawings
     by its pattern of light and dark only (brightness and contrast are evened out first). Every square is tried
     shifted by a pixel or two, because the corners are placed by hand. */
  const M = 32, CELL = 40;                                     // compared size, and the size a square is sampled at
  const SHIFTS = [0, 2, 4, 6, 8];
  const MASK = (() => {                                        // the middle of the square, coordinate corners left out
    const list = [];
    for (let y = 1; y < M - 1; y++) for (let x = 1; x < M - 1; x++) if (!((x < 8 && y < 8) || (x > M - 9 && y > M - 9))) list.push(y * M + x);
    return list;
  })();
  const grey = (d, k) => 0.3 * d[k] + 0.59 * d[k + 1] + 0.11 * d[k + 2];
  function even(values) {
    let mean = 0; for (const v of values) mean += v; mean /= values.length;
    let sq = 0; for (let i = 0; i < values.length; i++) { values[i] -= mean; sq += values[i] * values[i]; }
    const n = Math.sqrt(sq) || 1; for (let i = 0; i < values.length; i++) values[i] /= n;
    return values;
  }
  const ratio = (values, base) => Float32Array.from(values, (v) => (v - base) / (base + 40));
  const drawn = new Map();
  async function templates(style, bg) {                        // the 12 pieces of a set on a square of this colour
    const id = style + ':' + bg;
    if (!drawn.has(id)) {
      const img = await sheet(style), c = canvas(CELL, CELL), g = ctx2d(c), list = [];
      for (const p of PIECES) {
        g.fillStyle = `rgb(${bg})`; g.fillRect(0, 0, CELL, CELL);
        g.drawImage(img, COL[p & 7] * 128, p >> 3 ? 128 : 0, 128, 128, CELL * 0.02, CELL * 0.02, CELL * 0.96, CELL * 0.96);
        const d = g.getImageData(0, 0, CELL, CELL).data;
        const v = Float32Array.from(MASK, (k) => grey(d, ((((k / M) | 0) + 4) * CELL + (k % M) + 4) * 4));
        const base = 0.3 * bg[0] + 0.59 * bg[1] + 0.11 * bg[2];
        list.push({ p, r: ratio(v, base), v: even(v) });
      }
      drawn.set(id, list);
    }
    return drawn.get(id);
  }
  async function match(style, q) {
    let best = { p: 1, score: -2 };
    for (const t of await templates(style, q.tone)) for (const w of q.views) {
      let dot = 0, off = 0; for (let i = 0; i < t.v.length; i++) { dot += t.v[i] * w.v[i]; off += Math.abs(t.r[i] - w.r[i]); }
      const score = dot - 0.8 * off / t.v.length;
      if (score > best.score) best = { p: t.p, score };
    }
    return best;
  }
  async function readFlat(flat) {
    const s = flat.width / 8, data = ctx2d(flat).getImageData(0, 0, flat.width, flat.height).data;
    const exact = readCode(data, flat.width, flat.height, { x: 0, y: 0, s });
    if (exact) return { fen: exact, exact: true, flipped: false, unsure: 0 };
    const cell = canvas(N, N), g = ctx2d(cell), big = canvas(CELL, CELL), h = ctx2d(big), squares = [];
    for (let i = 0; i < 64; i++) {
      const x = (i & 7) * s, y = (i >> 3) * s;
      g.drawImage(flat, x, y, s, s, 0, 0, N, N);
      const bg = background(g.getImageData(0, 0, N, N).data);
      h.drawImage(flat, x, y, s, s, 0, 0, CELL, CELL);
      const d = h.getImageData(0, 0, CELL, CELL).data, grid = new Float32Array(CELL * CELL);
      for (let k = 0; k < grid.length; k++) grid[k] = grey(d, k * 4);
      const views = [], base = 0.3 * bg[0] + 0.59 * bg[1] + 0.11 * bg[2];
      for (const dy of SHIFTS) for (const dx of SHIFTS) { const v = Float32Array.from(MASK, (k) => grid[(((k / M) | 0) + dy) * CELL + (k % M) + dx]); views.push({ r: ratio(v, base), v: even(v) }); }
      // is anything standing on it: how much of the middle differs from the square's own colour
      let off = 0, all = 0, sum = 0, squared = 0;
      for (let v = 7; v < 34; v++) for (let u = 7; u < 34; u++) { const x = grid[v * CELL + u]; all++; sum += x; squared += x * x; if (Math.abs(x - base) > 18) off++; }
      const spread = Math.sqrt(Math.max(0, squared / all - (sum / all) * (sum / all)));
      squares.push({ i, bg, views, full: off / all > 0.08 || spread > 11 });
    }
    // one colour for all light squares and one for all dark squares
    for (const odd of [0, 1]) {
      const same = squares.filter((q) => (((q.i >> 3) + q.i) & 1) === odd);
      const tone = [0, 1, 2].map((c) => { const v = same.map((q) => q.bg[c]).sort((a, b) => a - b); return v[v.length >> 1] >> 2 << 2; });
      same.forEach((q) => { q.tone = tone; });
    }
    const taken = squares.filter((q) => q.full);
    if (!taken.length || taken.length > 40) return null;
    // which piece set: try a few squares against every set, then keep the best one
    const sample = taken.filter((q, i) => i % Math.max(1, Math.floor(taken.length / 8)) === 0).slice(0, 8);
    let style = 0, high = -1e9;
    for (let st = 0; st < 43; st++) {
      let sum = 0; for (const q of sample) sum += (await match(st, q)).score;
      if (sum > high) { high = sum; style = st; }
    }
    const board = new Array(64).fill(0); let unsure = 0;
    for (const q of taken) {
      const r = await match(style, q);
      if (r.score < 0.15) { unsure++; continue; }              // something there, but not a piece
      board[q.i] = r.p; if (r.score < 0.6) unsure++;
    }
    if (!board.some(Boolean)) return null;
    return Object.assign(toFen({ board, squares }), { exact: false, unsure });
  }
  // where the board probably is, to place the four dots for the player
  function guess(photo) {
    const k = Math.min(1, 700 / photo.width), c = canvas(Math.round(photo.width * k), Math.round(photo.height * k)), g = ctx2d(c);
    g.drawImage(photo, 0, 0, c.width, c.height);
    const grid = findGrid(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height);
    if (!grid) return null;
    const x0 = grid.x / k, y0 = grid.y / k, x1 = (grid.x + 8 * grid.s) / k, y1 = (grid.y + 8 * grid.s) / k;
    if (x0 < -20 || y0 < -20 || x1 > photo.width + 20 || y1 > photo.height + 20) return null;
    return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  }

  // turns what was read (rows from the top of the picture) into a position
  function toFen(read) {
    let { board, squares } = read;
    const height = (p) => { const rows = []; board.forEach((v, i) => { if (v === p) rows.push(i >> 3); }); return rows.length ? rows.reduce((a, b) => a + b, 0) / rows.length : null; };
    let white = height(1), black = height(9);
    if (white === null || black === null || white === black) { white = height(6); black = height(14); }
    const flipped = white !== null && black !== null && white < black;
    // a highlighted square with a piece on it is most likely the last move, so the other side is to move
    const usual = [0, 1].map((odd) => [0, 1, 2].map((c) => { const v = squares.filter((q) => (((q.i >> 3) + q.i) & 1) === odd).map((q) => q.bg[c]).sort((a, b) => a - b); return v[v.length >> 1]; }));
    const lit = squares.filter((q) => board[q.i] && q.bg.reduce((a, v, c) => a + Math.abs(v - usual[((q.i >> 3) + q.i) & 1][c]), 0) > 45);
    const side = lit.length === 1 && !(board[lit[0].i] & 8) ? 'b' : 'w';
    if (flipped) board = board.slice().reverse();
    let rows = [];
    for (let r = 0; r < 8; r++) {
      let s = '', empty = 0;
      for (let f = 0; f < 8; f++) {
        const p = board[r * 8 + f];
        if (!p) { empty++; continue; }
        if (empty) { s += empty; empty = 0; }
        const ch = 'PNBRQK'[(p & 7) - 1]; s += p & 8 ? ch.toLowerCase() : ch;
      }
      rows.push(s + (empty || ''));
    }
    const at = (i) => board[i];
    const castle = (at(60) === 6 && at(63) === 4 ? 'K' : '') + (at(60) === 6 && at(56) === 4 ? 'Q' : '') + (at(4) === 14 && at(7) === 12 ? 'k' : '') + (at(4) === 14 && at(0) === 12 ? 'q' : '');
    return { fen: `${rows.join('/')} ${side} ${castle || '-'} - 0 1`, flipped };
  }

  function readCode(data, w, h, grid) {
    const mod = 8 * grid.s / CODE_COLS, top = grid.y + 8 * grid.s + CODE_GAP * grid.s;
    for (const dy of [0, -2, 2, -4, 4]) for (const dx of [0, -2, 2]) {
      const bytes = new Array(40).fill(0);
      for (let b = 0; b < CODE_COLS * CODE_ROWS; b++) {
        const x = Math.round(grid.x + dx + (b % CODE_COLS + 0.5) * mod), y = Math.round(top + dy + (Math.floor(b / CODE_COLS) + 0.5) * mod);
        if (x < 0 || y < 0 || x >= w || y >= h) return null;
        const k = (y * w + x) * 4;
        if (0.3 * data[k] + 0.59 * data[k + 1] + 0.11 * data[k + 2] < 128) bytes[b >> 3] |= 128 >> (b & 7);
      }
      const fen = unpack(bytes); if (fen) return fen;
    }
    return null;
  }

  /* src: anything an <img> can show. Returns { fen, exact, flipped, unsure } or null when no board is found. */
  async function read(src) {
    const img = await load(src);
    const k = Math.min(1, 900 / img.naturalWidth, 2400 / img.naturalHeight), w = Math.round(img.naturalWidth * k), h = Math.round(img.naturalHeight * k);
    if (w < 120 || h < 120) return null;
    const c = canvas(w, h), g = ctx2d(c); g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.drawImage(img, 0, 0, w, h);
    const data = g.getImageData(0, 0, w, h).data, grid = findGrid(data, w, h);
    if (!grid) return null;
    const exact = readCode(data, w, h, grid);
    if (exact) return { fen: exact, exact: true, flipped: false, unsure: 0 };
    const found = await recognise(c, grid);
    if (!found) return null;
    return Object.assign(toFen(found), { exact: false, unsure: found.unsure });
  }

  root.Picture = { draw, read, readFlat, guess, pack, unpack };
})(self);
