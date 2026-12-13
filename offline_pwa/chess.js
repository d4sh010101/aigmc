'use strict';
/* Chess rules: 0x88 board, legal move generation, SAN, PGN, game status. No dependencies. */
(function (root) {
  const PAWN = 1, KNIGHT = 2, BISHOP = 3, ROOK = 4, QUEEN = 5, KING = 6;
  const WHITE = 0, BLACK = 1;
  const FL_EP = 1, FL_CK = 2, FL_CQ = 3, FL_DP = 4;
  const N_D = [-33, -31, -18, -14, 14, 18, 31, 33];
  const K_D = [-17, -16, -15, -1, 1, 15, 16, 17];
  const B_D = [-17, -15, 15, 17];
  const R_D = [-16, -1, 1, 16];
  const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

  const mk = (f, t, p, fl) => f | (t << 7) | ((p || 0) << 14) | ((fl || 0) << 18);
  const mFrom = (m) => m & 127;
  const mTo = (m) => (m >> 7) & 127;
  const mPromo = (m) => (m >> 14) & 7;
  const mFlag = (m) => (m >> 18) & 7;

  // deterministic Zobrist keys
  let seed = 0x9e3779b9;
  function rnd() { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed | 0; }
  const Z1 = new Int32Array(16 * 128), Z2 = new Int32Array(16 * 128);
  for (let i = 0; i < Z1.length; i++) { Z1[i] = rnd(); Z2[i] = rnd(); }
  const ZC1 = new Int32Array(16), ZC2 = new Int32Array(16), ZE1 = new Int32Array(128), ZE2 = new Int32Array(128);
  for (let i = 0; i < 16; i++) { ZC1[i] = rnd(); ZC2[i] = rnd(); }
  for (let i = 0; i < 128; i++) { ZE1[i] = rnd(); ZE2[i] = rnd(); }
  const ZS1 = rnd(), ZS2 = rnd();

  /* Castling rights are bits: 1 white short, 2 white long, 4 black short, 8 black long.
     In Chess960 the king and rooks can start on other files. Such a position is marked by naming the rook
     files in the FEN ("HAha" instead of "KQkq"), and a castling move is written as the king going to its
     own rook, as Stockfish does with UCI_Chess960. In normal chess the king goes to the g or c file. */
  const STD_ROOKS = [7, 0, 119, 112];
  const STD_MASK = new Uint8Array(128).fill(15);
  STD_MASK[0] = 15 & ~2; STD_MASK[7] = 15 & ~1; STD_MASK[4] = 15 & ~3;
  STD_MASK[112] = 15 & ~8; STD_MASK[119] = 15 & ~4; STD_MASK[116] = 15 & ~12;

  const FILES = 'abcdefgh';
  const sqName = (s) => FILES[s & 7] + ((s >> 4) + 1);
  const nameSq = (n) => (n.charCodeAt(0) - 97) + (n.charCodeAt(1) - 49) * 16;
  const PCH = { 1: 'P', 2: 'N', 3: 'B', 4: 'R', 5: 'Q', 6: 'K' };
  const CHP = { p: 1, n: 2, b: 3, r: 4, q: 5, k: 6 };

  class Position {
    constructor(fen) {
      this.b = new Int8Array(128);
      this.king = [0, 0];
      this.stM = new Int32Array(1024); this.stCap = new Int8Array(1024);
      this.stCastle = new Uint8Array(1024); this.stEp = new Int16Array(1024); this.stHalf = new Int16Array(1024);
      this.stH1 = new Int32Array(1024); this.stH2 = new Int32Array(1024);
      this.sp = 0; this.keys = [];
      this.setFen(fen || START_FEN);
    }
    setFen(fen) {
      const parts = fen.trim().split(/\s+/);
      this.b.fill(0);
      const rows = parts[0].split('/');
      for (let r = 0; r < 8; r++) {
        let f = 0;
        for (const ch of rows[7 - r]) {
          if (ch >= '1' && ch <= '8') { f += +ch; continue; }
          const lower = ch.toLowerCase();
          const color = ch === lower ? 1 : 0;
          const sq = r * 16 + f;
          this.b[sq] = CHP[lower] | (color << 3);
          if (CHP[lower] === KING) this.king[color] = sq;
          f++;
        }
      }
      this.side = parts[1] === 'b' ? BLACK : WHITE;
      this.castle = 0;
      const c = parts[2] || '-';
      this.c960 = /[A-Ha-h]/.test(c);
      this.rookSq = STD_ROOKS; this.kingHome = [4, 116]; this.mask = STD_MASK;
      if (this.c960) {
        this.rookSq = STD_ROOKS.slice(); this.kingHome = this.king.slice(); this.mask = new Uint8Array(128).fill(15);
        for (const ch of c) {
          if (!/[A-Ha-h]/.test(ch)) continue;
          const color = ch === ch.toLowerCase() ? 1 : 0, file = ch.toLowerCase().charCodeAt(0) - 97;
          const bit = color * 2 + (file > (this.king[color] & 7) ? 0 : 1), rsq = (color ? 112 : 0) + file;
          this.castle |= 1 << bit; this.rookSq[bit] = rsq;
          this.mask[rsq] &= ~(1 << bit); this.mask[this.king[color]] &= ~(1 << bit);
        }
      } else {
        if (c.includes('K')) this.castle |= 1; if (c.includes('Q')) this.castle |= 2;
        if (c.includes('k')) this.castle |= 4; if (c.includes('q')) this.castle |= 8;
      }
      this.ep = (parts[3] && parts[3] !== '-') ? nameSq(parts[3]) : -1;
      this.half = parseInt(parts[4] || '0', 10) || 0;
      this.full = parseInt(parts[5] || '1', 10) || 1;
      this.sp = 0;
      this.computeHash();
      this.keys = [this.h1];
    }
    fen() {
      let s = '';
      for (let r = 7; r >= 0; r--) {
        let e = 0;
        for (let f = 0; f < 8; f++) {
          const p = this.b[r * 16 + f];
          if (!p) { e++; continue; }
          if (e) { s += e; e = 0; }
          const ch = PCH[p & 7];
          s += (p >> 3) ? ch.toLowerCase() : ch;
        }
        if (e) s += e;
        if (r) s += '/';
      }
      const letter = (i) => { if (!(this.castle & (1 << i))) return ''; if (!this.c960) return 'KQkq'[i]; const f = FILES[this.rookSq[i] & 7]; return i < 2 ? f.toUpperCase() : f; };
      const cs = letter(0) + letter(1) + letter(2) + letter(3);
      return `${s} ${this.side ? 'b' : 'w'} ${cs || '-'} ${this.ep >= 0 ? sqName(this.ep) : '-'} ${this.half} ${this._fullNo()}`;
    }
    _fullNo() {
      const startSide = this._startSide === undefined ? this.side : this._startSide;
      return this.full + Math.floor((this.sp + (startSide === BLACK ? 1 : 0)) / 2);
    }
    computeHash() {
      let h1 = 0, h2 = 0;
      for (let sq = 0; sq < 128; sq++) {
        if (sq & 0x88) { sq += 7; continue; }
        const p = this.b[sq];
        if (p) { h1 ^= Z1[p * 128 + sq]; h2 ^= Z2[p * 128 + sq]; }
      }
      h1 ^= ZC1[this.castle]; h2 ^= ZC2[this.castle];
      if (this.ep >= 0) { h1 ^= ZE1[this.ep]; h2 ^= ZE2[this.ep]; }
      if (this.side) { h1 ^= ZS1; h2 ^= ZS2; }
      this.h1 = h1; this.h2 = h2;
    }
    isAttacked(sq, by) {
      const b = this.b, c = by << 3;
      let s;
      if (by === WHITE) {
        s = sq - 15; if (!(s & 0x88) && b[s] === PAWN) return true;
        s = sq - 17; if (!(s & 0x88) && b[s] === PAWN) return true;
      } else {
        s = sq + 15; if (!(s & 0x88) && b[s] === (PAWN | 8)) return true;
        s = sq + 17; if (!(s & 0x88) && b[s] === (PAWN | 8)) return true;
      }
      for (let i = 0; i < 8; i++) { s = sq + N_D[i]; if (!(s & 0x88) && b[s] === (KNIGHT | c)) return true; }
      for (let i = 0; i < 8; i++) { s = sq + K_D[i]; if (!(s & 0x88) && b[s] === (KING | c)) return true; }
      for (let i = 0; i < 4; i++) {
        const d = B_D[i]; s = sq + d;
        while (!(s & 0x88)) { const p = b[s]; if (p) { if (p === (BISHOP | c) || p === (QUEEN | c)) return true; break; } s += d; }
      }
      for (let i = 0; i < 4; i++) {
        const d = R_D[i]; s = sq + d;
        while (!(s & 0x88)) { const p = b[s]; if (p) { if (p === (ROOK | c) || p === (QUEEN | c)) return true; break; } s += d; }
      }
      return false;
    }
    inCheck() { return this.isAttacked(this.king[this.side], this.side ^ 1); }

    gen(capsOnly) {
      const b = this.b, side = this.side, mv = [];
      for (let sq = 0; sq < 128; sq++) {
        if (sq & 0x88) { sq += 7; continue; }
        const p = b[sq];
        if (!p || (p >> 3) !== side) continue;
        const t = p & 7;
        if (t === PAWN) {
          const dir = side ? -16 : 16, startR = side ? 6 : 1, promoR = side ? 1 : 6, r = sq >> 4;
          let to = sq + dir;
          if (!(to & 0x88) && !b[to]) {
            if (r === promoR) { mv.push(mk(sq, to, 5), mk(sq, to, 4), mk(sq, to, 3), mk(sq, to, 2)); }
            else if (!capsOnly) {
              mv.push(mk(sq, to));
              if (r === startR && !b[to + dir]) mv.push(mk(sq, to + dir, 0, FL_DP));
            }
          }
          for (let k = -1; k <= 1; k += 2) {
            to = sq + dir + k;
            if (to & 0x88) continue;
            const q = b[to];
            if (q && (q >> 3) !== side) {
              if (r === promoR) mv.push(mk(sq, to, 5), mk(sq, to, 4), mk(sq, to, 3), mk(sq, to, 2));
              else mv.push(mk(sq, to));
            } else if (!q && to === this.ep) mv.push(mk(sq, to, 0, FL_EP));
          }
        } else if (t === KNIGHT || t === KING) {
          const D = t === KNIGHT ? N_D : K_D;
          for (let i = 0; i < 8; i++) {
            const to = sq + D[i];
            if (to & 0x88) continue;
            const q = b[to];
            if (!q) { if (!capsOnly) mv.push(mk(sq, to)); }
            else if ((q >> 3) !== side) mv.push(mk(sq, to));
          }
          if (t === KING && !capsOnly && sq === this.kingHome[side] && (this.castle & (side ? 12 : 3)) && !this.isAttacked(sq, side ^ 1)) {
            if (this.canCastle(side * 2)) mv.push(mk(sq, this.castleTo(side * 2), 0, FL_CK));
            if (this.canCastle(side * 2 + 1)) mv.push(mk(sq, this.castleTo(side * 2 + 1), 0, FL_CQ));
          }
        } else {
          const D = t === BISHOP ? B_D : t === ROOK ? R_D : K_D;
          const n = (t === QUEEN) ? 8 : 4;
          for (let i = 0; i < n; i++) {
            const d = D[i];
            let to = sq + d;
            while (!(to & 0x88)) {
              const q = b[to];
              if (!q) { if (!capsOnly) mv.push(mk(sq, to)); }
              else { if ((q >> 3) !== side) mv.push(mk(sq, to)); break; }
              to += d;
            }
          }
        }
      }
      return mv;
    }
    // where king and rook end up for castling right i (0..3)
    castleTo(i) { return this.c960 ? this.rookSq[i] : (i < 2 ? 0 : 112) + (i & 1 ? 2 : 6); }
    canCastle(i) {
      if (!(this.castle & (1 << i))) return false;
      const b = this.b, side = i >> 1, rank = side ? 112 : 0, from = this.kingHome[side], rook = this.rookSq[i];
      if (b[rook] !== (ROOK | (side << 3))) return false;
      const kEnd = rank + (i & 1 ? 2 : 6), rEnd = rank + (i & 1 ? 3 : 5);
      // everything the king and rook cross or land on must be empty, apart from those two themselves
      for (let s = Math.min(from, kEnd, rook, rEnd), hi = Math.max(from, kEnd, rook, rEnd); s <= hi; s++) {
        const inPath = (s >= Math.min(from, kEnd) && s <= Math.max(from, kEnd)) || (s >= Math.min(rook, rEnd) && s <= Math.max(rook, rEnd));
        if (inPath && s !== from && s !== rook && b[s]) return false;
      }
      // the king may not cross an attacked square (the final square is checked like any other move)
      const king = b[from]; b[from] = 0;
      let safe = true;
      for (let s = Math.min(from, kEnd); safe && s <= Math.max(from, kEnd); s++) if (s !== from && this.isAttacked(s, side ^ 1)) safe = false;
      b[from] = king;
      return safe;
    }
    legalMoves() {
      const out = [], side = this.side, mv = this.gen(false);
      for (let i = 0; i < mv.length; i++) {
        this.make(mv[i]);
        if (!this.isAttacked(this.king[side], side ^ 1)) out.push(mv[i]);
        this.unmake();
      }
      return out;
    }
    make(m) {
      const b = this.b, from = m & 127, to = (m >> 7) & 127, promo = (m >> 14) & 7, flag = (m >> 18) & 7;
      const p = b[from], side = this.side, i = this.sp++;
      const castling = flag === FL_CK || flag === FL_CQ;
      let cap = castling ? 0 : b[to];
      this.stM[i] = m; this.stCastle[i] = this.castle; this.stEp[i] = this.ep; this.stHalf[i] = this.half;
      this.stH1[i] = this.h1; this.stH2[i] = this.h2;
      let h1 = this.h1, h2 = this.h2;
      if (this.ep >= 0) { h1 ^= ZE1[this.ep]; h2 ^= ZE2[this.ep]; }
      h1 ^= ZC1[this.castle]; h2 ^= ZC2[this.castle];
      this.half++;
      b[from] = 0;
      h1 ^= Z1[p * 128 + from]; h2 ^= Z2[p * 128 + from];
      let land = to;                              // where the moving piece ends up
      if (castling) {
        const bit = side * 2 + (flag === FL_CK ? 0 : 1), rank = side ? 112 : 0, rp = ROOK | (side << 3);
        const rf = this.rookSq[bit], rt = rank + (bit & 1 ? 3 : 5);
        land = rank + (bit & 1 ? 2 : 6);
        b[rf] = 0; b[rt] = rp;
        h1 ^= Z1[rp * 128 + rf] ^ Z1[rp * 128 + rt]; h2 ^= Z2[rp * 128 + rf] ^ Z2[rp * 128 + rt];
      }
      if (cap) { h1 ^= Z1[cap * 128 + to]; h2 ^= Z2[cap * 128 + to]; this.half = 0; }
      if (flag === FL_EP) {
        const cs = to + (side ? 16 : -16);
        cap = b[cs]; b[cs] = 0;
        h1 ^= Z1[cap * 128 + cs]; h2 ^= Z2[cap * 128 + cs];
        this.half = 0;
      }
      this.stCap[i] = cap;
      const np = promo ? (promo | (side << 3)) : p;
      b[land] = np;
      h1 ^= Z1[np * 128 + land]; h2 ^= Z2[np * 128 + land];
      if ((p & 7) === PAWN) this.half = 0;
      if ((p & 7) === KING) this.king[side] = land;
      this.castle &= castling ? (side ? 3 : 12) : this.mask[from] & this.mask[to];
      this.ep = -1;
      if (flag === FL_DP) {
        const ep = PAWN | ((side ^ 1) << 3);
        if ((!((to - 1) & 0x88) && b[to - 1] === ep) || (!((to + 1) & 0x88) && b[to + 1] === ep)) this.ep = (from + to) >> 1;
      }
      h1 ^= ZC1[this.castle]; h2 ^= ZC2[this.castle];
      if (this.ep >= 0) { h1 ^= ZE1[this.ep]; h2 ^= ZE2[this.ep]; }
      h1 ^= ZS1; h2 ^= ZS2;
      this.side = side ^ 1;
      this.h1 = h1; this.h2 = h2;
      this.keys.push(h1);
    }
    unmake() {
      const i = --this.sp, m = this.stM[i];
      this.keys.pop();
      this.side ^= 1;
      const side = this.side, b = this.b;
      if (m !== -1 && (((m >> 18) & 7) === FL_CK || ((m >> 18) & 7) === FL_CQ)) {
        const bit = side * 2 + (((m >> 18) & 7) === FL_CK ? 0 : 1), rank = side ? 112 : 0, from = m & 127;
        b[rank + (bit & 1 ? 2 : 6)] = 0; b[rank + (bit & 1 ? 3 : 5)] = 0;
        b[from] = KING | (side << 3); b[this.rookSq[bit]] = ROOK | (side << 3);
        this.king[side] = from; this.castle = this.stCastle[i];
      } else if (m !== -1) {
        const from = m & 127, to = (m >> 7) & 127, promo = (m >> 14) & 7, flag = (m >> 18) & 7;
        let p = b[to];
        if (promo) p = PAWN | (side << 3);
        b[from] = p; b[to] = 0;
        if (flag === FL_EP) b[to + (side ? 16 : -16)] = this.stCap[i]; else b[to] = this.stCap[i];
        if ((p & 7) === KING) this.king[side] = from;
        this.castle = this.stCastle[i];
      }
      this.ep = this.stEp[i]; this.half = this.stHalf[i]; this.h1 = this.stH1[i]; this.h2 = this.stH2[i];
    }
    makeNull() {
      const i = this.sp++;
      this.stM[i] = -1; this.stEp[i] = this.ep; this.stHalf[i] = this.half; this.stH1[i] = this.h1; this.stH2[i] = this.h2;
      if (this.ep >= 0) { this.h1 ^= ZE1[this.ep]; this.h2 ^= ZE2[this.ep]; }
      this.ep = -1; this.side ^= 1; this.h1 ^= ZS1; this.h2 ^= ZS2; this.half++;
      this.keys.push(this.h1);
    }
    repetitions() {
      const n = this.keys.length, cur = this.keys[n - 1];
      let c = 1;
      for (let i = n - 3, lim = Math.max(0, n - 1 - this.half); i >= lim; i -= 2) if (this.keys[i] === cur) c++;
      return c;
    }
    insufficient() {
      let minors = 0, bishopsW = [], bishopsB = [];
      for (let sq = 0; sq < 128; sq++) {
        if (sq & 0x88) { sq += 7; continue; }
        const p = this.b[sq]; if (!p) continue;
        const t = p & 7;
        if (t === PAWN || t === ROOK || t === QUEEN) return false;
        if (t === KNIGHT) minors++;
        if (t === BISHOP) { minors++; (((sq >> 4) + (sq & 7)) & 1 ? bishopsW : bishopsB).push(p >> 3); }
      }
      if (minors <= 1) return true;
      // only bishops, all on the same colour of square
      const total = bishopsW.length + bishopsB.length;
      if (total === minors && (bishopsW.length === 0 || bishopsB.length === 0)) return true;
      return false;
    }
    perft(d) {
      if (d === 0) return 1;
      let n = 0; const mv = this.legalMoves();
      if (d === 1) return mv.length;
      for (const m of mv) { this.make(m); n += this.perft(d - 1); this.unmake(); }
      return n;
    }
  }

  const uci = (m) => sqName(mFrom(m)) + sqName(mTo(m)) + (mPromo(m) ? 'nbrq'[mPromo(m) - 2] : '');

  /* Game: Position + move list + SAN + status + PGN */
  class Game {
    constructor(startFen) {
      this.startFen = startFen || START_FEN;
      this.pos = new Position(this.startFen);
      this.pos._startSide = this.pos.side;
      this.moves = []; this.sans = [];
      this.result = '*'; this.reason = '';
    }
    get turn() { return this.pos.side; }
    legal() { return this.pos.legalMoves(); }
    find(from, to, promo) {
      return this.legal().filter((m) => mFrom(m) === from && mTo(m) === to && (!promo || mPromo(m) === promo));
    }
    sanBase(m, legal) {
      const pos = this.pos, b = pos.b, from = mFrom(m), to = mTo(m), flag = mFlag(m), p = b[from], t = p & 7;
      if (flag === FL_CK) return 'O-O';
      if (flag === FL_CQ) return 'O-O-O';
      const cap = b[to] || flag === FL_EP;
      let s = '';
      if (t === PAWN) {
        if (cap) s += FILES[from & 7] + 'x';
        s += sqName(to);
        if (mPromo(m)) s += '=' + PCH[mPromo(m)];
        return s;
      }
      s += PCH[t];
      const others = legal.filter((o) => o !== m && b[mFrom(o)] === p && mTo(o) === to);
      if (others.length) {
        const sameFile = others.some((o) => (mFrom(o) & 7) === (from & 7));
        const sameRank = others.some((o) => (mFrom(o) >> 4) === (from >> 4));
        if (!sameFile) s += FILES[from & 7];
        else if (!sameRank) s += ((from >> 4) + 1);
        else s += sqName(from);
      }
      if (cap) s += 'x';
      return s + sqName(to);
    }
    /** play a legal move; returns san */
    play(m) {
      const legal = this.legal();
      if (!legal.includes(m)) return null;
      let san = this.sanBase(m, legal);
      this.pos.make(m);
      const chk = this.pos.inCheck();
      const has = this.pos.legalMoves().length > 0;
      if (chk) san += has ? '+' : '#';
      this.moves.push(m); this.sans.push(san);
      this.updateStatus(chk, has);
      return san;
    }
    undo() {
      if (!this.moves.length) return;
      this.pos.unmake(); this.moves.pop(); this.sans.pop();
      this.result = '*'; this.reason = '';
    }
    updateStatus(chk, has) {
      const pos = this.pos;
      if (!has) {
        if (chk) { this.result = pos.side === WHITE ? '0-1' : '1-0'; this.reason = 'checkmate'; }
        else { this.result = '1/2-1/2'; this.reason = 'stalemate'; }
      } else if (pos.insufficient()) { this.result = '1/2-1/2'; this.reason = 'insufficient'; }
      else if (pos.half >= 100) { this.result = '1/2-1/2'; this.reason = 'fifty'; }
      else if (pos.repetitions() >= 3) { this.result = '1/2-1/2'; this.reason = 'repetition'; }
      else { this.result = '*'; this.reason = ''; }
    }
    over() { return this.result !== '*'; }
    end(result, reason) { this.result = result; this.reason = reason; }
    pgn(h) {
      h = h || {};
      const tags = [['Event', h.Event || 'Casual game'], ['Site', h.Site || 'AI Grandmaster Chess'],
        ['Date', h.Date || new Date().toISOString().slice(0, 10).replace(/-/g, '.')],
        ['Round', '-'], ['White', h.White || 'White'], ['Black', h.Black || 'Black'], ['Result', this.result]];
      for (const k of ['WhiteElo', 'BlackElo', 'TimeControl', 'Termination']) if (h[k]) tags.push([k, h[k]]);
      if (this.pos.c960) tags.push(['Variant', 'Chess960']);
      if (this.startFen !== START_FEN) { tags.push(['SetUp', '1'], ['FEN', this.startFen]); }
      let out = tags.map(([k, v]) => `[${k} "${String(v).replace(/"/g, "'")}"]`).join('\n') + '\n\n';
      const first = this.pos._startSide === BLACK ? 1 : 0;
      const parts = [];
      this.sans.forEach((s, i) => {
        const ply = i + first;
        if (ply % 2 === 0) parts.push(`${Math.floor(ply / 2) + 1}. ${s}`);
        else if (i === 0) parts.push(`${Math.floor(ply / 2) + 1}... ${s}`);
        else parts.push(s);
      });
      return out + parts.join(' ') + (parts.length ? ' ' : '') + this.result + '\n';
    }
  }

  /* a random Chess960 start: bishops on opposite colours, the king between the rooks, Black mirrors White */
  function start960(random) {
    const r = (n) => Math.floor((random || Math.random)() * n), row = Array(8).fill('');
    const put = (piece, free) => { row[free[r(free.length)]] = piece; };
    const empty = () => row.map((x, i) => (x ? -1 : i)).filter((i) => i >= 0);
    put('B', [0, 2, 4, 6]); put('B', [1, 3, 5, 7]);
    put('Q', empty()); put('N', empty()); put('N', empty());
    const [a, k, h] = empty(); row[a] = 'R'; row[k] = 'K'; row[h] = 'R';
    const back = row.join(''), rights = FILES[h].toUpperCase() + FILES[a].toUpperCase() + FILES[h] + FILES[a];
    return `${back.toLowerCase()}/pppppppp/8/8/8/8/PPPPPPPP/${back} w ${rights} - 0 1`;
  }

  const api = { start960, Position, Game, START_FEN, PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING, WHITE, BLACK,
    FL_EP, FL_CK, FL_CQ, FL_DP, mk, mFrom, mTo, mPromo, mFlag, sqName, nameSq, uci, PCH };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Chess = api;
})(typeof self !== 'undefined' ? self : this);
