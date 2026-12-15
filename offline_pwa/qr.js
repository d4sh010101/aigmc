/* A small QR code maker (byte mode, error correction level L, versions 1 to 20: up to 858 bytes).
   QR.make(text) -> { size, dark(x, y) }      QR.draw(canvas, text, px) draws it with a quiet zone. */
(function (root) {
  'use strict';
  // per version: [data codewords, error-correction codewords per block, blocks in group 1, data per block in group 1, blocks in group 2, data per block in group 2]
  const V = [null,
    [19, 7, 1, 19, 0, 0], [34, 10, 1, 34, 0, 0], [55, 15, 1, 55, 0, 0], [80, 20, 1, 80, 0, 0], [108, 26, 1, 108, 0, 0],
    [136, 18, 2, 68, 0, 0], [156, 20, 2, 78, 0, 0], [194, 24, 2, 97, 0, 0], [232, 30, 2, 116, 0, 0], [274, 18, 2, 68, 2, 69],
    [324, 20, 4, 81, 0, 0], [370, 24, 2, 92, 2, 93], [428, 26, 4, 107, 0, 0], [461, 30, 3, 115, 1, 116], [523, 22, 5, 87, 1, 88],
    [589, 24, 5, 98, 1, 99], [647, 28, 1, 107, 5, 108], [721, 30, 5, 120, 1, 121], [795, 28, 3, 113, 4, 114], [861, 28, 3, 107, 5, 108]];

  /* arithmetic in GF(256) */
  const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
  for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);
  function generator(n) {
    let g = [1];
    for (let i = 0; i < n; i++) {
      const next = new Array(g.length + 1).fill(0);
      for (let j = 0; j < g.length; j++) { next[j] ^= g[j]; next[j + 1] ^= mul(g[j], EXP[i]); }
      g = next;
    }
    return g;
  }
  function remainder(data, n) {
    const g = generator(n), r = new Array(n).fill(0);
    for (const d of data) {
      const f = d ^ r.shift(); r.push(0);
      if (f) for (let i = 0; i < n; i++) r[i] ^= mul(g[i + 1], f);
    }
    return r;
  }

  const utf8 = (s) => Array.from(new TextEncoder().encode(s));

  function build(bytes, ver) {
    const [dataCw, ecc, n1, d1, n2, d2] = V[ver];
    // the bit stream: mode 0100, length, data, terminator, padding
    const bits = [];
    const put = (v, n) => { for (let i = n - 1; i >= 0; i--) bits.push((v >>> i) & 1); };
    put(4, 4); put(bytes.length, ver < 10 ? 8 : 16);
    for (const b of bytes) put(b, 8);
    const cap = dataCw * 8;
    for (let i = 0; i < 4 && bits.length < cap; i++) bits.push(0);
    while (bits.length % 8) bits.push(0);
    const data = [];
    for (let i = 0; i < bits.length; i += 8) { let v = 0; for (let j = 0; j < 8; j++) v = (v << 1) | bits[i + j]; data.push(v); }
    for (let pad = 0xec; data.length < dataCw; pad ^= 0xec ^ 0x11) data.push(pad);
    // blocks, error correction, interleave
    const blocks = []; let at = 0;
    for (let i = 0; i < n1 + n2; i++) { const len = i < n1 ? d1 : d2; blocks.push(data.slice(at, at + len)); at += len; }
    const eccs = blocks.map((b) => remainder(b, ecc));
    const out = [];
    for (let i = 0; i < Math.max(d1, d2); i++) for (const b of blocks) if (i < b.length) out.push(b[i]);
    for (let i = 0; i < ecc; i++) for (const e of eccs) out.push(e[i]);
    return out;
  }

  function matrix(codewords, ver) {
    const size = ver * 4 + 17;
    const m = Array.from({ length: size }, () => new Int8Array(size));        // 0 light, 1 dark
    const fn = Array.from({ length: size }, () => new Uint8Array(size));      // function modules (not data)
    const set = (x, y, d) => { if (x >= 0 && y >= 0 && x < size && y < size) { m[y][x] = d ? 1 : 0; fn[y][x] = 1; } };
    const finder = (cx, cy) => {
      for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
        const d = Math.max(Math.abs(dx), Math.abs(dy));
        set(cx + dx, cy + dy, d !== 2 && d !== 4);
      }
    };
    finder(3, 3); finder(size - 4, 3); finder(3, size - 4);
    for (let i = 0; i < size; i++) { if (!fn[6][i]) set(i, 6, i % 2 === 0); if (!fn[i][6]) set(6, i, i % 2 === 0); }
    // alignment patterns
    if (ver > 1) {
      const n = Math.floor(ver / 7) + 2, step = Math.ceil((ver * 4 + 4) / (n * 2 - 2)) * 2;
      const pos = [6]; for (let p = size - 7; pos.length < n; p -= step) pos.splice(1, 0, p);
      for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) {
        if ((a === 0 && b === 0) || (a === 0 && b === n - 1) || (a === n - 1 && b === 0)) continue;
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(pos[a] + dx, pos[b] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
      }
    }
    // reserve the format and version areas
    const reserve = () => {
      for (let i = 0; i < 9; i++) if (i !== 6) { set(8, i, 0); set(i, 8, 0); }
      for (let i = 0; i < 8; i++) { set(size - 1 - i, 8, 0); set(8, size - 1 - i, 0); }
      if (ver >= 7) for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) { set(size - 11 + j, i, 0); set(i, size - 11 + j, 0); }
    };
    reserve();
    // data bits in the zigzag
    const bits = []; for (const c of codewords) for (let i = 7; i >= 0; i--) bits.push((c >> i) & 1);
    let k = 0;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let v = 0; v < size; v++) for (let j = 0; j < 2; j++) {
        const x = right - j, y = ((right + 1) & 2) === 0 ? size - 1 - v : v;
        if (!fn[y][x] && k < bits.length) m[y][x] = bits[k++];
      }
    }
    return { m, fn, size };
  }

  const MASKS = [(x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, (x, y) => x % 3 === 0, (x, y) => (x + y) % 3 === 0,
    (x, y) => (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0, (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
    (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0];

  function bch(value, poly, bitsLen, shift) {
    let v = value << shift;
    for (let i = bitsLen - 1; i >= shift; i--) if ((v >> i) & 1) v ^= poly << (i - shift);
    return (value << shift) | v;
  }

  function finish(base, ver, mask) {
    const { m, fn, size } = base;
    const q = m.map((r) => Int8Array.from(r));
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!fn[y][x] && MASKS[mask](x, y)) q[y][x] ^= 1;
    // format bits: error correction level L = 01
    const fmt = bch((1 << 3) | mask, 0x537, 15, 10) ^ 0x5412;
    const bit = (i) => (fmt >> i) & 1;
    for (let i = 0; i <= 5; i++) q[i][8] = bit(i);
    q[7][8] = bit(6); q[8][8] = bit(7); q[8][7] = bit(8);
    for (let i = 9; i < 15; i++) q[8][14 - i] = bit(i);
    for (let i = 0; i < 8; i++) q[8][size - 1 - i] = bit(i);
    for (let i = 8; i < 15; i++) q[size - 15 + i][8] = bit(i);
    q[size - 8][8] = 1;                                                       // the always-dark module
    if (ver >= 7) {
      const v = bch(ver, 0x1f25, 18, 12);
      for (let i = 0; i < 18; i++) { const b = (v >> i) & 1, a = size - 11 + (i % 3), c = Math.floor(i / 3); q[c][a] = b; q[a][c] = b; }
    }
    return q;
  }

  function penalty(q) {
    const n = q.length; let p = 0;
    for (let pass = 0; pass < 2; pass++) {
      for (let a = 0; a < n; a++) {
        let run = 1;
        for (let b = 1; b < n; b++) {
          const cur = pass ? q[b][a] : q[a][b], prev = pass ? q[b - 1][a] : q[a][b - 1];
          if (cur === prev) { run++; if (run === 5) p += 3; else if (run > 5) p++; } else run = 1;
        }
        // 1:1:3:1:1 patterns with four light modules on either side
        for (let b = 0; b + 10 < n; b++) {
          const g = (i) => (pass ? q[b + i][a] : q[a][b + i]);
          if (g(0) && !g(1) && g(2) && g(3) && g(4) && !g(5) && g(6) && !g(7) && !g(8) && !g(9) && !g(10)) p += 40;
          if (!g(0) && !g(1) && !g(2) && !g(3) && g(4) && !g(5) && g(6) && g(7) && g(8) && !g(9) && g(10)) p += 40;
        }
      }
    }
    for (let y = 0; y + 1 < n; y++) for (let x = 0; x + 1 < n; x++) { const c = q[y][x]; if (c === q[y][x + 1] && c === q[y + 1][x] && c === q[y + 1][x + 1]) p += 3; }
    let dark = 0; for (const r of q) for (const v of r) dark += v;
    p += Math.floor(Math.abs((dark * 100) / (n * n) - 50) / 5) * 10;
    return p;
  }

  function make(text) {
    const bytes = typeof text === 'string' ? utf8(text) : Array.from(text);
    let ver = 1;
    while (ver <= 20 && V[ver][0] * 8 < 4 + (ver < 10 ? 8 : 16) + bytes.length * 8) ver++;
    if (ver > 20) throw new Error('too long for a QR code');
    const base = matrix(build(bytes, ver), ver);
    let best = null, bestScore = Infinity;
    for (let mask = 0; mask < 8; mask++) {
      const q = finish(base, ver, mask), s = penalty(q);
      if (s < bestScore) { bestScore = s; best = q; }
    }
    return { size: best.length, version: ver, dark: (x, y) => best[y][x] === 1 };
  }

  function draw(canvas, text, px) {
    const qr = make(text), quiet = 4, cells = qr.size + quiet * 2, s = Math.max(2, Math.floor((px || 280) / cells));
    canvas.width = canvas.height = s * cells;
    const g = canvas.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, canvas.width, canvas.height);
    g.fillStyle = '#000';
    for (let y = 0; y < qr.size; y++) for (let x = 0; x < qr.size; x++) if (qr.dark(x, y)) g.fillRect((x + quiet) * s, (y + quiet) * s, s, s);
    return qr;
  }

  const api = { make, draw };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.QR = api;
})(typeof self !== 'undefined' ? self : globalThis);
