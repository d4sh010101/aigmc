'use strict';
/* Sounds (made on the fly, no audio files), PGN import and the figures for the deeper game review. */
(function (root) {
  /* ---------- sounds ---------- */
  let ctx = null, on = () => true;
  // [frequency, start s, length s, loudness, wave]
  const SOUNDS = {
    move: [[190, 0, 0.07, 0.5, 'triangle']],
    capture: [[150, 0, 0.08, 0.6, 'square'], [95, 0.02, 0.09, 0.4, 'triangle']],
    check: [[620, 0, 0.09, 0.35, 'triangle'], [830, 0.08, 0.12, 0.35, 'triangle']],
    end: [[523, 0, 0.14, 0.3, 'sine'], [392, 0.13, 0.14, 0.3, 'sine'], [262, 0.26, 0.3, 0.3, 'sine']],
    good: [[523, 0, 0.1, 0.3, 'sine'], [784, 0.09, 0.18, 0.3, 'sine']],
    bad: [[220, 0, 0.12, 0.3, 'sawtooth'], [160, 0.11, 0.2, 0.3, 'sawtooth']],
    join: [[523, 0, 0.1, 0.35, 'sine'], [784, 0.12, 0.2, 0.35, 'sine']],               // your friend is here, or back
    gone: [[523, 0, 0.14, 0.35, 'sine'], [349, 0.16, 0.24, 0.35, 'sine']],               // your friend's connection dropped
    ask: [[440, 0, 0.12, 0.35, 'sine'], [659, 0.14, 0.2, 0.35, 'sine']],                  // a friend offers a draw or a rematch
    low: [[988, 0, 0.09, 0.3, 'square'], [988, 0.18, 0.09, 0.3, 'square']]                // 20 seconds left
  };
  function play(name) {
    const notes = SOUNDS[name];
    if (!notes || !on()) return;
    try {
      ctx = ctx || new (root.AudioContext || root.webkitAudioContext)();
      if (ctx.state === 'suspended') ctx.resume();
      for (const [f, at, len, vol, type] of notes) {
        const o = ctx.createOscillator(), g = ctx.createGain(), t0 = ctx.currentTime + at;
        o.type = type; o.frequency.setValueAtTime(f, t0);
        g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol * 0.6, t0 + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + len);
        o.connect(g); g.connect(ctx.destination); o.start(t0); o.stop(t0 + len + 0.02);
      }
    } catch (e) { /* no audio */ }
  }
  const forSan = (san) => play(/[+#]/.test(san) ? 'check' : san.indexOf('x') >= 0 ? 'capture' : 'move');

  /* ---------- PGN ---------- */
  const bare = (s) => s.replace(/[+#!?]+$/g, '').replace(/0-0-0/g, 'O-O-O').replace(/0-0/g, 'O-O').replace(/=/g, '');
  function findSan(game, token) {
    const want = bare(token), legal = game.legal();
    let m = legal.find((x) => bare(game.sanBase(x, legal)) === want);
    if (m) return m;
    // long form (e2e4, Ng1f3) or an over-specified short form (Ngf3 where only one knight can go there)
    const r = /^([KQRBN])?([a-h])?([1-8])?[x-]?([a-h][1-8])([QRBNqrbn])?$/.exec(want);
    if (!r) return 0;
    const piece = r[1] ? ' PNBRQK'.indexOf(r[1]) : 0;
    const list = legal.filter((x) => {
      const from = Chess.sqName(Chess.mFrom(x)), to = Chess.sqName(Chess.mTo(x)), p = game.pos.b[Chess.mFrom(x)] & 7, pr = Chess.mPromo(x);
      if (to !== r[4]) return false;
      if (piece ? p !== piece : (!(r[2] && r[3]) && p !== 1)) return false;
      if (r[2] && from[0] !== r[2]) return false;
      if (r[3] && from[1] !== r[3]) return false;
      return pr ? !!r[5] && 'nbrq'[pr - 2] === r[5].toLowerCase() : !r[5];
    });
    return list.length === 1 ? list[0] : 0;
  }
  // moves text with comments, variations and annotations removed
  function tokens(body) {
    let out = '', depth = 0;
    for (let i = 0; i < body.length; i++) {
      const c = body[i];
      if (c === '{') { const j = body.indexOf('}', i + 1); i = j < 0 ? body.length : j; out += ' '; continue; }
      if (c === ';') { const j = body.indexOf('\n', i + 1); i = j < 0 ? body.length : j; out += ' '; continue; }
      if (c === '(') { depth++; continue; }
      if (c === ')') { if (depth) depth--; out += ' '; continue; }
      if (!depth) out += c;
    }
    return out.replace(/\$\d+/g, ' ').replace(/\d+\.(\.\.)?/g, ' ').replace(/…/g, ' ').split(/\s+/).filter(Boolean);
  }
  function split(text) {
    const games = []; let tags = {}, body = '';
    const push = () => { if (body.trim() || Object.keys(tags).length) games.push({ tags, body }); tags = {}; body = ''; };
    for (const line of String(text).replace(/^﻿/, '').replace(/\r/g, '').split('\n')) {
      const m = /^\s*\[(\w+)\s+"((?:[^"\\]|\\.)*)"\]\s*$/.exec(line);
      if (m) { if (body.trim()) push(); tags[m[1]] = m[2]; }
      else if (line[0] !== '%') body += line + '\n';
    }
    push();
    return games;
  }
  /* returns { games: [...], bad: number of games that could not be read, cut: true when more than max were in the text } */
  function parsePgn(text, max) {
    const all = split(text), games = []; let bad = 0;
    for (const g of all.slice(0, max)) {
      const start = g.tags.FEN || Chess.START_FEN;
      let game;
      try { if (g.tags.FEN && root.PosCoach && root.PosCoach.validate(start)) throw new Error('fen'); game = new Chess.Game(start); } catch (e) { bad++; continue; }
      let ok = true, result = g.tags.Result || '*';
      for (const tk of tokens(g.body)) {
        if (/^(1-0|0-1|1\/2-1\/2|\*)$/.test(tk)) { result = tk; break; }
        if (/^[!?.+#-]+$/.test(tk)) continue;
        const m = findSan(game, tk);
        if (!m) { ok = false; break; }
        game.result = '*';                 // keep reading even after a repetition the players did not claim
        game.play(m);
      }
      if (!ok || !game.moves.length) { bad++; continue; }
      if (!/^(1-0|0-1|1\/2-1\/2)$/.test(result)) result = game.result;
      const day = /^(\d{4})\.(\d\d)\.(\d\d)$/.exec(g.tags.Date || '');
      games.push({ event: (g.tags.Event || '').replace(/^\?+$/, '').slice(0, 60), year: (/^\d{4}/.exec(g.tags.Date || '') || [''])[0], white: (g.tags.White || '?').slice(0, 40), black: (g.tags.Black || '?').slice(0, 40), result, startFen: start,
        date: day ? `${day[1]}-${day[2]}-${day[3]}T12:00:00.000Z` : new Date().toISOString(), moves: game.moves.slice(), sans: game.sans.slice() });
    }
    return { games, bad, cut: all.length > max };
  }

  /* ---------- deeper review ---------- */
  // rows: [{cls, loss, mover, acc, drop}] per ply. Returns counts per side, accuracy per phase and the biggest swings.
  function summary(rows, phases) {
    const counts = [{ best: 0, good: 0, inacc: 0, mistake: 0, blunder: 0 }, { best: 0, good: 0, inacc: 0, mistake: 0, blunder: 0 }];
    const acc = [[[], [], []], [[], [], []]];
    rows.forEach((r, i) => { counts[r.mover][r.cls]++; if (r.acc != null) acc[r.mover][phases[i]].push(r.acc); });
    const avg = (a) => a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : null;
    const key = rows.map((r, i) => ({ i, drop: r.drop })).filter((x) => x.drop >= 8).sort((a, b) => b.drop - a.drop).slice(0, 5).sort((a, b) => a.i - b.i);
    return { counts, phase: acc.map((s) => s.map(avg)), key };
  }
  // 0 opening (first 10 moves), 2 endgame (little material left), 1 everything between
  function phaseOf(board, ply) {
    let heavy = 0;
    for (let sq = 0; sq < 128; sq++) { if (sq & 0x88) continue; const t = board[sq] & 7; heavy += t === 5 ? 9 : t === 4 ? 5 : t === 2 || t === 3 ? 3 : 0; }
    return heavy <= 26 ? 2 : ply < 20 ? 0 : 1;
  }

  /* the game's moves with number labels, the one on the board highlighted. cur = moves shown so far;
     first = 1 if the start position has Black to move; cls(i) = extra class for move i */
  function moveList(sans, cur, o) {
    const first = (o && o.first) || 0, cls = o && o.cls;
    const esc = (x) => String(x).replace(/&/g, '&amp;').replace(/</g, '&lt;');
    return '<div class="moves" style="max-height:110px">' + sans.map((s, i) => {
      const ply = i + first, no = ply % 2 === 0 || i === 0 ? `<span class="no">${Math.floor(ply / 2) + 1}${ply % 2 ? '…' : '.'}</span>` : '';
      return `${no}<span class="mv${cls ? ' ' + cls(i) : ''}${cur === i + 1 ? ' cur' : ''}" data-i="${i + 1}">${esc(s)}</span>`;
    }).join('') + '</div>';
  }
  // scroll the list (not the page) so the highlighted move is in sight
  function showCur(host) {
    const box = host.querySelector('.moves'), cur = box && box.querySelector('.mv.cur');
    if (box) box.scrollTop = cur ? cur.offsetTop - box.clientHeight / 2 : 0;
  }

  const api = { play, forSan, setEnabled(fn) { on = fn; }, parsePgn, findSan, summary, phaseOf, moveList, showCur };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Extras = api;
})(typeof self !== 'undefined' ? self : this);
