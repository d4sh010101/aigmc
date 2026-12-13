'use strict';
/* Offline search engine: alpha-beta + TT + quiescence + null move + LMR. Own code, no Stockfish. */
(function (root) {
  const C = (typeof require !== 'undefined' && typeof module !== 'undefined') ? require('./chess.js') : root.Chess;
  const { KNIGHT, BISHOP, ROOK, QUEEN, KING, FL_EP } = C;
  const { PAWN, FL_CK, FL_CQ, mFrom, mTo, mFlag } = C;
  const INF = 32000, MATE = 30000, MAXPLY = 96;
  const VAL = [0, 100, 320, 330, 500, 900, 0];
  const PHASE = [0, 0, 1, 1, 2, 4, 0];

  // piece-square tables, rank 8 first (white's view)
  const PST = [null,
    [0,0,0,0,0,0,0,0, 50,50,50,50,50,50,50,50, 10,10,20,30,30,20,10,10, 5,5,10,25,25,10,5,5,
     0,0,0,20,20,0,0,0, 5,-5,-10,0,0,-10,-5,5, 5,10,10,-20,-20,10,10,5, 0,0,0,0,0,0,0,0],
    [-50,-40,-30,-30,-30,-30,-40,-50, -40,-20,0,0,0,0,-20,-40, -30,0,10,15,15,10,0,-30, -30,5,15,20,20,15,5,-30,
     -30,0,15,20,20,15,0,-30, -30,5,10,15,15,10,5,-30, -40,-20,0,5,5,0,-20,-40, -50,-40,-30,-30,-30,-30,-40,-50],
    [-20,-10,-10,-10,-10,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,10,10,5,0,-10, -10,5,5,10,10,5,5,-10,
     -10,0,10,10,10,10,0,-10, -10,10,10,10,10,10,10,-10, -10,5,0,0,0,0,5,-10, -20,-10,-10,-10,-10,-10,-10,-20],
    [0,0,0,0,0,0,0,0, 5,10,10,10,10,10,10,5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5,
     -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, 0,0,0,5,5,0,0,0],
    [-20,-10,-10,-5,-5,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,5,5,5,0,-10, -5,0,5,5,5,5,0,-5,
     0,0,5,5,5,5,0,-5, -10,5,5,5,5,5,0,-10, -10,0,5,0,0,0,0,-10, -20,-10,-10,-5,-5,-10,-10,-20],
    null];
  const KMG = [-30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30,
    -30,-40,-40,-50,-50,-40,-40,-30, -20,-30,-30,-40,-40,-30,-30,-20, -10,-20,-20,-20,-20,-20,-20,-10,
    20,20,0,0,0,0,20,20, 20,30,10,0,0,10,30,20];
  const KEG = [-50,-40,-30,-20,-20,-30,-40,-50, -30,-20,-10,0,0,-10,-20,-30, -30,-10,20,30,30,20,-10,-30,
    -30,-10,30,40,40,30,-10,-30, -30,-10,30,40,40,30,-10,-30, -30,-10,20,30,30,20,-10,-30,
    -30,-30,0,0,0,0,-30,-30, -50,-30,-30,-30,-30,-30,-30,-50];

  function evaluate(pos) {
    const b = pos.b;
    const sc = [0, 0], kIdx = [0, 0], bish = [0, 0];
    let phase = 0;
    for (let sq = 0; sq < 128; sq++) {
      if (sq & 0x88) { sq += 7; continue; }
      const p = b[sq]; if (!p) continue;
      const t = p & 7, c = p >> 3;
      const idx = c ? ((sq >> 4) * 8 + (sq & 7)) : ((7 - (sq >> 4)) * 8 + (sq & 7));
      if (t === KING) { kIdx[c] = idx; continue; }
      sc[c] += VAL[t] + PST[t][idx];
      phase += PHASE[t];
      if (t === BISHOP) bish[c]++;
    }
    if (phase > 24) phase = 24;
    for (let c = 0; c < 2; c++) {
      sc[c] += ((KMG[kIdx[c]] * phase + KEG[kIdx[c]] * (24 - phase)) / 24) | 0;
      if (bish[c] >= 2) sc[c] += 30;
    }
    const s = sc[0] - sc[1];
    return (pos.side ? -s : s) + 8;
  }

  // ---- search state
  const TT_BITS = 18, TT_MASK = (1 << TT_BITS) - 1;
  const ttKey = new Int32Array(1 << TT_BITS), ttMove = new Int32Array(1 << TT_BITS);
  const ttScore = new Int16Array(1 << TT_BITS), ttDepth = new Int8Array(1 << TT_BITS), ttFlag = new Int8Array(1 << TT_BITS);
  const killers = new Int32Array(MAXPLY * 2);
  const history = new Int32Array(2 * 128 * 128);
  let nodes = 0, stop = false, deadline = 0, canStop = false, rootBest = 0, rootScore = 0;

  function hasNonPawn(pos) {
    const b = pos.b, side = pos.side;
    for (let sq = 0; sq < 128; sq++) {
      if (sq & 0x88) { sq += 7; continue; }
      const p = b[sq];
      if (p && (p >> 3) === side) { const t = p & 7; if (t >= KNIGHT && t <= QUEEN) return true; }
    }
    return false;
  }
  function orderScore(pos, m, ttm, ply) {
    if (m === ttm) return 1e7;
    const to = (m >> 7) & 127, from = m & 127, flag = (m >> 18) & 7, promo = (m >> 14) & 7;
    const victim = pos.b[to] & 7;
    if (victim || flag === FL_EP) return 1e6 + (victim ? VAL[victim] : 100) * 10 - (pos.b[from] & 7);
    if (promo) return 1e6 + 5000 + promo;
    if (m === killers[ply * 2]) return 9e5;
    if (m === killers[ply * 2 + 1]) return 8.9e5;
    return history[(pos.side * 128 + from) * 128 + to];
  }
  function qsearch(pos, alpha, beta, ply) {
    if ((++nodes & 2047) === 0 && canStop && Date.now() > deadline) stop = true;
    if (stop) return 0;
    const stand = evaluate(pos);
    if (ply >= MAXPLY - 1) return stand;
    if (stand >= beta) return stand;
    if (stand > alpha) alpha = stand;
    const mv = pos.gen(true), n = mv.length, sc = new Array(n);
    for (let i = 0; i < n; i++) sc[i] = orderScore(pos, mv[i], 0, ply);
    const side = pos.side;
    for (let i = 0; i < n; i++) {
      let bi = i; for (let j = i + 1; j < n; j++) if (sc[j] > sc[bi]) bi = j;
      if (bi !== i) { const t = sc[i]; sc[i] = sc[bi]; sc[bi] = t; const u = mv[i]; mv[i] = mv[bi]; mv[bi] = u; }
      const m = mv[i];
      const victim = pos.b[(m >> 7) & 127] & 7;
      if (!((m >> 14) & 7) && stand + (victim ? VAL[victim] : 100) + 200 < alpha) continue;
      pos.make(m);
      if (pos.isAttacked(pos.king[side], side ^ 1)) { pos.unmake(); continue; }
      const s = -qsearch(pos, -beta, -alpha, ply + 1);
      pos.unmake();
      if (stop) return 0;
      if (s > alpha) { alpha = s; if (alpha >= beta) return s; }
    }
    return alpha;
  }
  function negamax(pos, depth, alpha, beta, ply, nullOk) {
    if ((++nodes & 2047) === 0 && canStop && Date.now() > deadline) stop = true;
    if (stop) return 0;
    if (ply > 0 && (pos.half >= 100 || pos.repetitions() >= 2)) return 0;
    if (ply >= MAXPLY - 1) return evaluate(pos);
    const side = pos.side;
    const inChk = pos.isAttacked(pos.king[side], side ^ 1);
    if (inChk) depth++;
    if (depth <= 0) return qsearch(pos, alpha, beta, ply);
    if (ply > 0) {
      alpha = Math.max(alpha, -MATE + ply); beta = Math.min(beta, MATE - ply - 1);
      if (alpha >= beta) return alpha;
    }
    const alpha0 = alpha;
    const ti = pos.h1 & TT_MASK;
    let ttm = 0;
    if (ttKey[ti] === pos.h2) {
      ttm = ttMove[ti];
      if (ply > 0 && ttDepth[ti] >= depth) {
        let s = ttScore[ti];
        if (s > MATE - 1000) s -= ply; else if (s < -MATE + 1000) s += ply;
        const f = ttFlag[ti];
        if (f === 0) return s;
        if (f === 1 && s > alpha) alpha = s;
        else if (f === 2 && s < beta) beta = s;
        if (alpha >= beta) return s;
      }
    }
    if (nullOk && !inChk && depth >= 3 && ply > 0 && beta < MATE - 1000 && hasNonPawn(pos)) {
      pos.makeNull();
      const s = -negamax(pos, depth - 3 - (depth > 6 ? 1 : 0), -beta, -beta + 1, ply + 1, false);
      pos.unmake();
      if (stop) return 0;
      if (s >= beta) return s > MATE - 1000 ? beta : s;
    }
    const mv = pos.gen(false), n = mv.length, sc = new Array(n);
    for (let i = 0; i < n; i++) sc[i] = orderScore(pos, mv[i], ttm, ply);
    let best = -INF, bestMove = 0, legal = 0;
    for (let i = 0; i < n; i++) {
      let bi = i; for (let j = i + 1; j < n; j++) if (sc[j] > sc[bi]) bi = j;
      if (bi !== i) { const t = sc[i]; sc[i] = sc[bi]; sc[bi] = t; const u = mv[i]; mv[i] = mv[bi]; mv[bi] = u; }
      const m = mv[i];
      const isCap = pos.b[(m >> 7) & 127] !== 0 || ((m >> 18) & 7) === FL_EP;
      const isPromo = ((m >> 14) & 7) !== 0;
      pos.make(m);
      if (pos.isAttacked(pos.king[side], side ^ 1)) { pos.unmake(); continue; }
      legal++;
      let s;
      if (legal === 1) s = -negamax(pos, depth - 1, -beta, -alpha, ply + 1, true);
      else {
        let r = 0;
        if (legal > 4 && depth >= 3 && !isCap && !isPromo && !inChk && !pos.inCheck()) r = 1;
        s = -negamax(pos, depth - 1 - r, -alpha - 1, -alpha, ply + 1, true);
        if (s > alpha && r) s = -negamax(pos, depth - 1, -alpha - 1, -alpha, ply + 1, true);
        if (s > alpha && s < beta) s = -negamax(pos, depth - 1, -beta, -alpha, ply + 1, true);
      }
      pos.unmake();
      if (stop) return 0;
      if (s > best) {
        best = s; bestMove = m;
        if (s > alpha) {
          alpha = s;
          if (alpha >= beta) {
            if (!isCap && !isPromo) {
              if (killers[ply * 2] !== m) { killers[ply * 2 + 1] = killers[ply * 2]; killers[ply * 2] = m; }
              const hi = (side * 128 + (m & 127)) * 128 + ((m >> 7) & 127);
              history[hi] += depth * depth;
              if (history[hi] > 800000) for (let k = 0; k < history.length; k++) history[k] >>= 1;
            }
            break;
          }
        }
      }
    }
    if (!legal) return inChk ? -MATE + ply : 0;
    if (ply === 0) { rootBest = bestMove; rootScore = best; }
    let st = best;
    if (st > MATE - 1000) st += ply; else if (st < -MATE + 1000) st -= ply;
    ttKey[ti] = pos.h2; ttMove[ti] = bestMove; ttScore[ti] = st; ttDepth[ti] = depth;
    ttFlag[ti] = best <= alpha0 ? 2 : best >= beta ? 1 : 0;
    return best;
  }
  function clearState() { ttKey.fill(0); killers.fill(0); history.fill(0); }
  function gauss() { let u = 0; for (let i = 0; i < 6; i++) u += Math.random(); return (u - 3) / 0.7071; }

  /** think(pos, {maxDepth, timeMs, noise}) -> {move, score, depth, nodes}; score in centipawns for side to move */
  function think(pos, o) {
    o = o || {};
    clearState();
    nodes = 0; stop = false; canStop = false;
    const maxDepth = o.maxDepth || 4, timeMs = o.timeMs || 1000, noise = o.noise || 0;
    const legal = pos.legalMoves();
    if (!legal.length) return { move: 0, score: pos.inCheck() ? -MATE : 0, depth: 0, nodes: 0 };
    if (legal.length === 1 && !o.analysis) return { move: legal[0], score: 0, depth: 0, nodes: 0 };
    deadline = Date.now() + timeMs;
    if (noise > 0 || o.bias) {
      let bestM = legal[0], bestV = -1e9, bestS = 0, trueBest = -INF;
      canStop = false;
      for (const m of legal) {
        const taste = o.bias ? o.bias(pos, m) : 0;
        pos.make(m);
        const s = -negamax(pos, maxDepth - 1, -INF, INF, 1, true);
        pos.unmake();
        if (s > trueBest) trueBest = s;
        const v = (Math.abs(s) > MATE - 1000) ? s : s + taste + gauss() * noise;
        if (v > bestV) { bestV = v; bestM = m; bestS = s; }
      }
      return { move: bestM, score: trueBest, picked: bestS, depth: maxDepth, nodes };
    }
    let best = legal[0], score = 0, done = 0;
    for (let d = 1; d <= maxDepth; d++) {
      canStop = d > 1;
      rootBest = 0;
      const s = negamax(pos, d, -INF, INF, 0, false);
      if (stop) break;
      if (rootBest) { best = rootBest; score = s; done = d; }
      if (Math.abs(s) > MATE - 100) break;
      if (Date.now() > deadline) break;
    }
    return { move: best, score, depth: done, nodes };
  }

  /* ---------- opponent characters: how far they look and what they like, per stage of the game ---------- */
  const dist = (a, b) => Math.max(Math.abs((a >> 4) - (b >> 4)), Math.abs((a & 7) - (b & 7)));
  function stage(pos) {
    let heavy = 0, queens = 0;
    for (let sq = 0; sq < 128; sq++) { if (sq & 0x88) { sq += 7; continue; } const t = pos.b[sq] & 7; if (t > PAWN && t < KING) { heavy += [0, 0, 3, 3, 5, 9][t]; if (t === 5) queens++; } }
    return heavy <= 13 || (!queens && heavy <= 26) ? 'end' : pos.full <= 10 ? 'open' : 'mid';
  }
  /* extra score (centipawns) a character gives a move it likes, or takes from one it avoids */
  function taste(pos, m, w, st) {
    const from = mFrom(m), to = mTo(m), us = pos.side, piece = pos.b[from] & 7;
    const taken = mFlag(m) === FL_CK || mFlag(m) === FL_CQ ? 0 : mFlag(m) === FL_EP ? PAWN : pos.b[to] & 7;   // in Chess960 castling moves onto the rook
    const rank = (sq) => (us ? 7 - (sq >> 4) : sq >> 4), file = (sq) => sq & 7;
    const theirKing = pos.king[us ^ 1], ourKing = pos.king[us];
    let v = 0;
    if (w.check) { pos.make(m); if (pos.inCheck()) v += w.check; pos.unmake(); }
    if (taken) {
      v += w.capture || 0;
      if (taken === PAWN) v += w.pawnGrab || 0;
      if (VAL[taken] === VAL[piece] || (piece !== PAWN && taken !== PAWN && Math.abs(VAL[taken] - VAL[piece]) < 30)) v += (w.trade || 0) + (piece === 5 ? w.queenTrade || 0 : 0);
    }
    if (mFlag(m) === FL_CK || mFlag(m) === FL_CQ) return v + (w.castle || 0);
    if (piece === KING) {
      if (st === 'end') v += dist(to, 0x33) < dist(from, 0x33) ? w.kingActive || 0 : 0;
      else v -= (w.castle || 0) / 3;                                    // a king that wanders loses the right to castle
    } else if (piece !== PAWN && dist(to, theirKing) < dist(from, theirKing)) v += w.kingHunt || 0;
    if (st === 'open') {
      if ((piece === 2 || piece === 3) && rank(from) === 0) v += w.develop || 0;
      if (piece === PAWN && (rank(to) === 3 || rank(to) === 2) && file(to) >= 2 && file(to) <= 4) v += w.centre || 0;
      if (piece === 5) v += w.earlyQueen || 0;
    }
    if (piece === PAWN) {
      if (st !== 'end' && rank(from) === 1 && dist(from, ourKing) === 1) v -= w.shield || 0;
      if (st === 'end' && rank(to) >= 4) v += w.passer || 0;
    } else if (rank(to) < rank(from)) v += w.retreat || 0;
    return v;
  }
  /* a favourite opening: if the game so far follows one of the lines, play its next move */
  function bookMove(pos, book, history) {
    if (!book || !history) return 0;
    const next = [];
    for (const line of book[pos.side ? 'b' : 'w'] || []) {
      const l = line.split(' ');
      if (l.length > history.length && history.every((u, i) => l[i] === u)) next.push(l[history.length]);
    }
    if (!next.length) return 0;
    const u = next[Math.floor(Math.random() * next.length)];
    return pos.legalMoves().find((m) => C.uci(m) === u) || 0;
  }
  /* style: { book: [..], depth: {open, mid, end}, noise, likes: {...}, open|mid|end: {extra likes for that stage} }
     history: the moves so far as uci strings, only for games from the normal start */
  function playStyle(pos, style, timeMs, history) {
    const fav = bookMove(pos, style.book, history);
    if (fav) return { move: fav, score: 0, depth: 0, nodes: 0, book: true };
    const st = stage(pos), w = Object.assign({}, style.likes, style[st]);
    return think(pos, { maxDepth: style.depth[st], timeMs: timeMs || 1500, noise: style.noise, bias: (p, m) => taste(p, m, w, st) });
  }
  const LEVELS = [
    { id: 1, rating: 500, maxDepth: 1, timeMs: 300, noise: 260 },
    { id: 2, rating: 900, maxDepth: 2, timeMs: 400, noise: 110 },
    { id: 3, rating: 1500, maxDepth: 3, timeMs: 600, noise: 40 },
    { id: 4, rating: 2000, maxDepth: 5, timeMs: 1200, noise: 0 },
    { id: 5, rating: 2800, maxDepth: 9, timeMs: 2500, noise: 0 }
  ];
  const api = { think, evaluate, playStyle, bookMove, stage, taste, LEVELS, MATE, VAL };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Engine = api;
})(typeof self !== 'undefined' ? self : this);
