'use strict';
/* Position coach: explains any position in plain words (English / Spanish) from facts it can check on the board,
   plus the engine lines from Stockfish. No network, no language model. */
(function (root) {
  const C = typeof require === 'function' && typeof module !== 'undefined' ? require('./chess.js') : root.Chess;
  const { Position, Game, mFrom, mTo, mFlag, sqName, uci, FL_CK, FL_CQ, FL_EP, WHITE, BLACK } = C;
  const VAL = [0, 1, 3, 3, 5, 9, 0];

  const T = {
    en: {
      side: ['White', 'Black'], piece: ['', 'pawn', 'knight', 'bishop', 'rook', 'queen', 'king'],
      h_opening: 'Opening', h_tactic: 'Tactics', h_verdict: 'Who is better', h_best: 'Best move', h_watch: 'Watch out', h_material: 'Material', h_king: 'King safety', h_pawns: 'Pawns', h_pieces: 'Pieces', h_plan: 'What to aim for',
      equal: 'The position is about equal.', slight: '{s} is slightly better.', clear: '{s} is clearly better.', winning: '{s} is winning.', mateIn: '{s} can force checkmate in {n}.',
      mated: '{s} is checkmated.', stale: 'Stalemate: the game is drawn.', inCheck: '{s} is in check and must answer it first.',
      best: '{m}: {why}.', line: 'Expected line: {l}',
      w_mate: 'it is checkmate', w_castle: 'it brings the king to safety and connects the rooks', w_promo: 'it promotes a pawn', w_capture: 'it captures {p} on {sq}',
      w_check: 'it gives check', w_attack: 'it attacks {p} on {sq}', w_save: 'it saves {p} that was in danger', w_develop: 'it develops {p}', w_centre: 'it takes space in the centre',
      w_push: 'it advances a passed pawn', w_improve: 'it improves the position without giving anything away',
      hang: 'Your {n} on {sq} can be won. Protect it or move it.', chance: '{p} on {sq} is weak: see if you can win it.',
      threat: 'If you did nothing, {o} would play {m}. Take that threat into account.', safe: 'No piece is obviously hanging right now.',
      matEq: 'Material is level.', vs: ' against ', matUp: '{s} is ahead by about {n} point(s): {d}.', pair: '{s} has the pair of bishops, which grows stronger in open positions.',
      kSafe: '{s}’s king looks reasonably safe.', kShield: '{s}’s king has few pawns in front of it.', kOpen: 'There is an open file next to {s}’s king.', kCentre: '{s}’s king is still in the centre.',
      passed: '{s} has a passed pawn on {sq}.', isolated: '{s} has an isolated pawn on {sq}.', doubled: '{s} has doubled pawns on the {f}-file.', noPawns: 'The pawn structures are sound on both sides.',
      rookOpen: '{s}’s rook on {sq} controls an open file.', undeveloped: '{s} still has {n} minor piece(s) at home.', piecesOk: 'Nothing special to report about the pieces.',
      p_open: 'Opening: develop knights and bishops, fight for the centre and castle early.', p_mid: 'Middlegame: improve your worst-placed piece and look for checks, captures and threats.',
      p_end: 'Endgame: bring your king into play and push passed pawns.', p_ahead: 'You are ahead in material: trade pieces (not pawns) and avoid risks.',
      p_behind: 'You are behind in material: keep pieces on, look for activity and tactics.', p_target: 'Put pressure on the enemy pawn on {sq}.', p_rook: 'Bring a rook to the {f}-file, which is open.',
      t_dcheck: 'double check: the king has to move', t_disc: 'a discovered attack: moving away opens the line of the {q} on {qsq} to the {p} on {sq}',
      t_fork: 'a fork: it attacks {a} at the same time', t_pin: 'a pin: the {p} on {sq} cannot move without losing the {q} behind it', t_skewer: 'a skewer: when the {p} on {sq} moves, the {q} behind it falls',
      t_backrank: 'a back-rank mate: the king is shut in by its own pieces', t_wins: 'This line wins material: {s} comes out about {n} point(s) better.', t_idea: '{m} is {t}.', and: ' and ',
      pinnedMe: 'Your {n} on {sq} is pinned: moving it would expose your {q}.', pinnedThem: '{p} on {sq} is pinned: you can add pressure on it.',
      kMate: '{s}’s king is in serious danger: there is a forced mate.', kPressure: '{s}’s king is under pressure from several pieces.',
      p_passer: 'Support your passed pawn on {sq}.', p_stop: 'Stop the enemy passed pawn on {sq}, ideally by standing right in front of it.'
    },
    es: {
      side: ['Las blancas', 'Las negras'], piece: ['', 'peón', 'caballo', 'alfil', 'torre', 'dama', 'rey'],
      h_opening: 'Apertura', h_tactic: 'Táctica', h_verdict: 'Quién está mejor', h_best: 'Mejor jugada', h_watch: 'Cuidado', h_material: 'Material', h_king: 'Seguridad del rey', h_pawns: 'Peones', h_pieces: 'Piezas', h_plan: 'Qué buscar',
      equal: 'La posición está más o menos igualada.', slight: '{s} están algo mejor.', clear: '{s} están claramente mejor.', winning: '{s} están ganando.', mateIn: '{s} pueden forzar el mate en {n}.',
      mated: '{s} están en jaque mate.', stale: 'Rey ahogado: tablas.', inCheck: '{s} están en jaque y deben responder primero.',
      best: '{m}: {why}.', line: 'Línea esperada: {l}',
      w_mate: 'es jaque mate', w_castle: 'pone al rey a salvo y conecta las torres', w_promo: 'corona un peón', w_capture: 'captura {p} de {sq}',
      w_check: 'da jaque', w_attack: 'ataca {p} de {sq}', w_save: 'salva {p} que estaba en peligro', w_develop: 'desarrolla {p}', w_centre: 'gana espacio en el centro',
      w_push: 'avanza un peón pasado', w_improve: 'mejora la posición sin conceder nada',
      hang: 'Puedes perder {p} de {sq}. Protégelo o muévelo.', chance: '{p} de {sq} está débil: mira si puedes ganarlo.',
      threat: 'Si no hicieras nada, {o} jugarían {m}. Ten en cuenta esa amenaza.', safe: 'Ahora mismo no hay piezas claramente colgadas.',
      matEq: 'El material está igualado.', vs: ' contra ', matUp: '{s} tienen ventaja de unos {n} punto(s): {d}.', pair: '{s} tienen la pareja de alfiles, que gana fuerza en posiciones abiertas.',
      kSafe: 'El rey de {s} parece razonablemente seguro.', kShield: 'El rey de {s} tiene pocos peones delante.', kOpen: 'Hay una columna abierta junto al rey de {s}.', kCentre: 'El rey de {s} sigue en el centro.',
      passed: '{s} tienen un peón pasado en {sq}.', isolated: '{s} tienen un peón aislado en {sq}.', doubled: '{s} tienen peones doblados en la columna {f}.', noPawns: 'Las estructuras de peones son sólidas en ambos bandos.',
      rookOpen: 'La torre de {s} en {sq} controla una columna abierta.', undeveloped: '{s} todavía tienen {n} pieza(s) menor(es) sin desarrollar.', piecesOk: 'Nada especial que señalar sobre las piezas.',
      p_open: 'Apertura: desarrolla caballos y alfiles, lucha por el centro y enroca pronto.', p_mid: 'Medio juego: mejora tu pieza peor colocada y busca jaques, capturas y amenazas.',
      p_end: 'Final: activa tu rey y avanza los peones pasados.', p_ahead: 'Tienes ventaja de material: cambia piezas (no peones) y evita riesgos.',
      p_behind: 'Tienes menos material: conserva piezas y busca actividad y táctica.', p_target: 'Presiona el peón enemigo de {sq}.', p_rook: 'Lleva una torre a la columna {f}, que está abierta.',
      t_dcheck: 'jaque doble: el rey tiene que moverse', t_disc: 'un ataque a la descubierta: al apartarse abre la línea de {q} de {qsq} sobre {p} de {sq}',
      t_fork: 'una horquilla: ataca a la vez {a}', t_pin: 'una clavada: {p} de {sq} no puede moverse sin perder {q} que está detrás', t_skewer: 'una enfilada: cuando {p} de {sq} se mueva, caerá {q} que está detrás',
      t_backrank: 'un mate del pasillo: el rey está encerrado por sus propias piezas', t_wins: 'Esta línea gana material: {s} quedan con unos {n} punto(s) de ventaja.', t_idea: '{m} es {t}.', and: ' y ',
      pinnedMe: 'Tienes clavada una pieza ({n} en {sq}): moverla dejaría expuesto {q}.', pinnedThem: '{p} de {sq} está clavado: puedes presionarlo más.',
      kMate: 'El rey de {s} corre grave peligro: hay un mate forzado.', kPressure: 'El rey de {s} está presionado por varias piezas.',
      p_passer: 'Apoya tu peón pasado de {sq}.', p_stop: 'Frena el peón pasado enemigo de {sq}, a ser posible poniéndote justo delante.'
    }
  };
  // Spanish needs an article with the piece name
  const ES_ART = ['', 'el peón', 'el caballo', 'el alfil', 'la torre', 'la dama', 'el rey'];
  const EN_ART = ['', 'the pawn', 'the knight', 'the bishop', 'the rook', 'the queen', 'the king'];

  const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => (v && v[k] != null ? v[k] : ''));

  function pieces(pos) {
    const out = [];
    for (let sq = 0; sq < 128; sq++) { if (sq & 0x88) { sq += 7; continue; } const p = pos.b[sq]; if (p) out.push({ sq, t: p & 7, c: p >> 3 }); }
    return out;
  }
  /* pieces of colour c that the other side can win: attacked and undefended, or attacked by something cheaper */
  function hanging(fen, c) {
    const q = new Position(fen); q.side = c ^ 1; q.ep = -1;
    const caps = q.legalMoves();
    return pieces(q).filter((x) => x.c === c && x.t !== 6).filter((x) => {
      const att = caps.filter((m) => mTo(m) === x.sq).map((m) => q.b[mFrom(m)] & 7);
      if (!att.length) return false;
      const defended = q.isAttacked(x.sq, c);
      if (!defended) return true;
      return att.some((t) => t !== 6 && VAL[t] < VAL[x.t]);
    }).sort((a, b) => VAL[b.t] - VAL[a.t]);
  }
  /* ---------- tactics ---------- */
  const RAYS = { 3: [-17, -15, 15, 17], 4: [-16, -1, 1, 16], 5: [-17, -16, -15, -1, 1, 15, 16, 17] };
  const STEPS = { 2: [-33, -31, -18, -14, 14, 18, 31, 33], 6: [-17, -16, -15, -1, 1, 15, 16, 17] };
  const worth = (t) => (t === 6 ? 100 : VAL[t]);
  /* squares of enemy pieces that the piece on sq attacks */
  function targets(b, sq) {
    const p = b[sq], t = p & 7, c = p >> 3, out = [];
    const enemy = (s) => b[s] && (b[s] >> 3) !== c;
    if (t === 1) { for (const d of (c ? [-17, -15] : [15, 17])) { const s = sq + d; if (!(s & 0x88) && enemy(s)) out.push(s); } return out; }
    if (STEPS[t]) { for (const d of STEPS[t]) { const s = sq + d; if (!(s & 0x88) && enemy(s)) out.push(s); } return out; }
    for (const d of RAYS[t]) { let s = sq + d; while (!(s & 0x88)) { if (b[s]) { if (enemy(s)) out.push(s); break; } s += d; } }
    return out;
  }
  /* pins and skewers made by sliding pieces of colour c: [{kind, front, back, by}] */
  function lines2(b, c) {
    const out = [];
    for (let sq = 0; sq < 128; sq++) {
      if (sq & 0x88) { sq += 7; continue; }
      const p = b[sq]; if (!p || (p >> 3) !== c || !RAYS[p & 7]) continue;
      for (const d of RAYS[p & 7]) {
        let s = sq + d, front = -1;
        while (!(s & 0x88)) {
          const x = b[s];
          if (x) {
            if ((x >> 3) === c) break;
            if (front < 0) front = s;
            else {
              const f = b[front] & 7, k = x & 7;
              if (f !== 1 && worth(k) > worth(f) && (k === 6 || worth(k) >= 5)) out.push({ kind: 'pin', front, back: s, by: sq });
              else if (f !== 1 && worth(f) > worth(k) && k !== 1 && (f === 6 || f === 5)) out.push({ kind: 'skewer', front, back: s, by: sq });
              break;
            }
          }
          s += d;
        }
      }
    }
    return out;
  }
  const thing = (L, t) => (L === T.es ? ES_ART[t] : EN_ART[t]);
  /* the tactical idea behind move m in position fen, as a phrase, or '' */
  function tactic(fen, m, L) {
    const pos = new Position(fen), me = pos.side, opp = me ^ 1, from = mFrom(m), before = pos.b.slice();
    const oldLines = lines2(pos.b, me);
    pos.make(m);
    const b = pos.b, to = mTo(m), t = b[to] & 7, chk = pos.inCheck(), replies = pos.legalMoves().length;
    const king = pos.king[opp];
    if (chk && !replies) {
      const home = opp ? 7 : 0;
      return (king >> 4) === home && (t === 4 || t === 5) && (to >> 4) === home ? L.t_backrank : '';
    }
    const after = pos.fen(), safe = !hanging(after, me).some((x) => x.sq === to);
    /* discovered attack: another of our sliders now hits something it did not hit before */
    let disc = null, checkers = 0;
    for (let sq = 0; sq < 128; sq++) {
      if (sq & 0x88) { sq += 7; continue; }
      const p = b[sq]; if (!p || (p >> 3) !== me) continue;
      const hit = targets(b, sq);
      if (hit.includes(king)) checkers++;
      if (sq === to || !RAYS[p & 7]) continue;
      const had = targets(before, sq);
      const fresh = hit.find((s) => !had.includes(s) && (worth(b[s] & 7) > worth(p & 7) || (b[s] & 7) === 6));
      if (fresh !== undefined && !disc) disc = { by: sq, on: fresh };
    }
    if (checkers > 1) return L.t_dcheck;
    if (disc) return fill(L.t_disc, { q: L.piece[b[disc.by] & 7], qsq: sqName(disc.by), p: L.piece[b[disc.on] & 7], sq: sqName(disc.on) });
    if (!safe) return '';
    const big = targets(b, to).filter((s) => { const k = b[s] & 7; return k === 6 || worth(k) > worth(t) || (k !== 1 && !pos.isAttacked(s, opp)); });
    if (big.length >= 2 && t !== 6) return fill(L.t_fork, { a: big.slice(0, 3).map((s) => thing(L, b[s] & 7)).join(L.and) });
    const made = lines2(b, me).find((x) => !oldLines.some((o) => o.front === x.front && o.back === x.back && o.kind === x.kind) && (x.by === to || x.by === from));
    if (made) return fill(made.kind === 'pin' ? L.t_pin : L.t_skewer, { p: L === T.es ? thing(L, b[made.front] & 7) : L.piece[b[made.front] & 7], q: L === T.es ? thing(L, b[made.back] & 7) : L.piece[b[made.back] & 7], sq: sqName(made.front) });
    return '';
  }
  /* material the side to move gains along the engine line, counted only once the captures have stopped */
  function lineGain(fen, ucis) {
    const pos = new Position(fen), me = pos.side;
    const bal = () => pieces(pos).reduce((n, x) => n + (x.c === me ? 1 : -1) * VAL[x.t], 0);
    const start = bal(); let gain = 0, quiet = true;
    for (const u of ucis.slice(0, 8)) {
      const m = pos.legalMoves().find((x) => uci(x) === u); if (!m) break;
      const prev = bal(); pos.make(m);
      quiet = bal() === prev;
      if (quiet) gain = bal() - start;            // a settled position
    }
    return gain;
  }

  function pawnFacts(list) {
    const out = { passed: [[], []], isolated: [[], []], doubled: [[], []] };
    for (const c of [WHITE, BLACK]) {
      const own = list.filter((x) => x.t === 1 && x.c === c), opp = list.filter((x) => x.t === 1 && x.c !== c);
      const files = [0, 0, 0, 0, 0, 0, 0, 0];
      for (const p of own) files[p.sq & 7]++;
      for (const p of own) {
        const f = p.sq & 7, r = p.sq >> 4;
        if (!files[f - 1] && !files[f + 1]) out.isolated[c].push(p.sq);
        if (!opp.some((o) => Math.abs((o.sq & 7) - f) <= 1 && (c === WHITE ? (o.sq >> 4) > r : (o.sq >> 4) < r))) out.passed[c].push(p.sq);
      }
      files.forEach((n, f) => { if (n > 1) out.doubled[c].push('abcdefgh'[f]); });
    }
    return out;
  }
  const openFiles = (list) => [0, 1, 2, 3, 4, 5, 6, 7].filter((f) => !list.some((x) => x.t === 1 && (x.sq & 7) === f));
  function phaseOf(list, pos) {
    const npm = list.reduce((s, x) => s + (x.t > 1 && x.t < 6 ? VAL[x.t] : 0), 0);
    if (npm <= 20) return 'end';
    return pos.full <= 12 && npm >= 50 ? 'open' : 'mid';
  }
  function homeMinors(list, c) {
    const rank = c ? 7 : 0;
    return list.filter((x) => x.c === c && (x.sq >> 4) === rank && ((x.t === 2 && ((x.sq & 7) === 1 || (x.sq & 7) === 6)) || (x.t === 3 && ((x.sq & 7) === 2 || (x.sq & 7) === 5)))).length;
  }

  /* why the engine's move is a good idea, from what changes on the board */
  function reason(fen, m, L) {
    const art = L === T.es ? ES_ART : EN_ART;
    const pos = new Position(fen), me = pos.side, from = mFrom(m), to = mTo(m), fl = mFlag(m), pt = pos.b[from] & 7;
    const cap = fl === FL_CK || fl === FL_CQ ? 0 : (pos.b[to] & 7) || (fl === FL_EP ? 1 : 0);
    const before = hanging(fen, me), oppBefore = hanging(fen, me ^ 1);
    const passer = pt === 1 && pawnFacts(pieces(pos)).passed[me].includes(from);
    pos.make(m);
    const chk = pos.inCheck(), any = pos.legalMoves().length > 0;
    if (chk && !any) return L.w_mate;
    if (fl === FL_CK || fl === FL_CQ) return L.w_castle;
    if (uci(m).length > 4) return L.w_promo;
    if (cap) return fill(L.w_capture, { p: art[cap], sq: sqName(to) });
    if (chk) return L.w_check;
    const nowFen = pos.fen();
    const saved = before.find((x) => !hanging(nowFen, me).some((y) => y.sq === (x.sq === from ? to : x.sq)));
    if (saved) return fill(L.w_save, { p: art[saved.t] });
    const fresh = hanging(nowFen, me ^ 1).find((x) => !oppBefore.some((y) => y.sq === x.sq));
    if (fresh) return fill(L.w_attack, { p: art[fresh.t], sq: sqName(fresh.sq) });
    if ((pt === 2 || pt === 3) && (from >> 4) === (me ? 7 : 0)) return fill(L.w_develop, { p: art[pt] });
    if (pt === 1 && [0x33, 0x34, 0x43, 0x44].includes(to)) return L.w_centre;
    if (passer) return L.w_push;
    return L.w_improve;
  }

  /* a line of UCI moves as numbered SAN, at most `max` plies */
  function sanLine(fen, ucis, max) {
    const g = new Game(fen), parts = [];
    let no = new Position(fen).full;
    for (const u of ucis.slice(0, max || 8)) {
      const side = g.turn, m = g.legal().find((x) => uci(x) === u);
      if (!m) break;
      const san = g.play(m);
      if (side === WHITE) parts.push(`${no}. ${san}`);
      else { parts.push(parts.length ? san : `${no}… ${san}`); no++; }
    }
    return parts.join(' ');
  }

  /* Stockfish score is from the side to move; mate = +-(MATE - plies). Returns White's view. */
  function whiteView(score, side, mateValue) {
    const v = side === WHITE ? score : -score;
    if (Math.abs(v) > mateValue - 1000) return { mate: Math.max(1, Math.ceil((mateValue - Math.abs(v)) / 2)), sign: Math.sign(v), cp: Math.sign(v) * 10000 };
    return { cp: v, sign: Math.sign(v) };
  }
  const fmtEval = (w) => (w.mate ? (w.sign > 0 ? '' : '−') + 'M' + w.mate : (w.cp > 0 ? '+' : w.cp < 0 ? '−' : '') + (Math.abs(w.cp) / 100).toFixed(1));

  /* opts: { lang, lines: [{score, pv:[uci]}], threat: {uci, gain}, mate } -> [{ h, items:[string] }] */
  function explain(fen, opts) {
    const L = T[opts.lang] || T.en, art = L === T.es ? ES_ART : EN_ART;
    const pos = new Position(fen), me = pos.side, opp = me ^ 1, list = pieces(pos), legal = pos.legalMoves(), out = [];
    const add = (h, items) => { if (items.length) out.push({ h: L[h], items }); };
    const s = (c) => L.side[c];
    if (opts.opening) add('h_opening', [opts.opening]);
    if (!legal.length) { add('h_verdict', [pos.inCheck() ? fill(L.mated, { s: s(me) }) : L.stale]); return out; }

    const top = opts.lines && opts.lines[0], verdict = [];
    if (top) {
      const w = whiteView(top.score, me, opts.mate), side = w.sign >= 0 ? WHITE : BLACK, a = Math.abs(w.cp);
      verdict.push(w.mate ? fill(L.mateIn, { s: s(side), n: w.mate }) : a < 60 ? L.equal : fill(a < 150 ? L.slight : a < 350 ? L.clear : L.winning, { s: s(side) }));
    }
    if (pos.inCheck()) verdict.push(fill(L.inCheck, { s: s(me) }));
    add('h_verdict', verdict);

    let bestUci = '';
    if (top && top.pv[0]) {
      const m = legal.find((x) => uci(x) === top.pv[0]);
      if (m) {
        bestUci = top.pv[0];
        const g = new Game(fen), san = g.play(m);
        const idea = tactic(fen, m, L), why = reason(fen, m, L);
        add('h_best', [fill(L.best, { m: san, why }), fill(L.line, { l: sanLine(fen, top.pv, 8) })]);
        const tac = [];
        if (idea) tac.push(fill(L.t_idea, { m: san, t: idea }));
        const gain = lineGain(fen, top.pv);
        if (gain >= 2 && !whiteView(top.score, me, opts.mate).mate) tac.push(fill(L.t_wins, { s: s(me), n: gain }));
        add('h_tactic', tac);
      }
    }

    const watch = [];
    for (const x of hanging(fen, me).slice(0, 2)) watch.push(fill(L.hang, { p: art[x.t], n: L.piece[x.t], sq: sqName(x.sq) }));
    for (const x of hanging(fen, opp).slice(0, 2)) { const txt = fill(L.chance, { p: art[x.t], sq: sqName(x.sq) }); watch.push(txt.charAt(0).toUpperCase() + txt.slice(1)); }
    for (const p of lines2(pos.b, opp).filter((x) => x.kind === 'pin').slice(0, 2))
      watch.push(fill(L.pinnedMe, { n: L.piece[pos.b[p.front] & 7], sq: sqName(p.front), q: L === T.es ? ES_ART[pos.b[p.back] & 7] : L.piece[pos.b[p.back] & 7] }));
    for (const p of lines2(pos.b, me).filter((x) => x.kind === 'pin').slice(0, 2)) { const txt = fill(L.pinnedThem, { p: art[pos.b[p.front] & 7], sq: sqName(p.front) }); watch.push(txt.charAt(0).toUpperCase() + txt.slice(1)); }
    if (opts.threat && opts.threat.san) watch.push(fill(L.threat, { o: L === T.es ? s(opp).toLowerCase() : s(opp), m: opts.threat.san }));
    const winsNow = top && (() => { const w = whiteView(top.score, me, opts.mate); return w.mate && w.sign === (me === WHITE ? 1 : -1); })();
    if (!winsNow) add('h_watch', watch.length ? watch : [L.safe]);      // with a forced mate on the board, warnings are noise

    const count = (c, t) => list.filter((x) => x.c === c && x.t === t).length;
    const total = (c) => list.reduce((n, x) => n + (x.c === c ? VAL[x.t] : 0), 0);
    const diff = total(WHITE) - total(BLACK), mat = [];
    if (!diff) mat.push(L.matEq);
    else {
      const up = diff > 0 ? WHITE : BLACK, more = [];
      for (const t of [5, 4, 3, 2, 1]) { const d = count(up, t) - count(up ^ 1, t); if (d > 0) more.push(`${d > 1 ? d + ' × ' : ''}${L.piece[t]}`); }
      const less = [];
      for (const t of [5, 4, 3, 2, 1]) { const d = count(up ^ 1, t) - count(up, t); if (d > 0) less.push(`${d > 1 ? d + ' × ' : ''}${L.piece[t]}`); }
      mat.push(fill(L.matUp, { s: s(up), n: Math.abs(diff), d: (more.join(', ') || '—') + (less.length ? L.vs + less.join(', ') : '') }));
    }
    for (const c of [WHITE, BLACK]) if (count(c, 3) >= 2 && count(c ^ 1, 3) < 2) mat.push(fill(L.pair, { s: s(c) }));
    add('h_material', mat);

    const phase = phaseOf(list, pos), open = openFiles(list), pf = pawnFacts(list);
    const view = top ? whiteView(top.score, me, opts.mate) : { cp: 0 };
    const whoOf = (c) => (L === T.es ? s(c).toLowerCase() : s(c));
    const pressure = (c) => {                     // enemy pieces bearing on the squares around c's king
      const k = pos.king[c], ring = [k, ...STEPS[6].map((d) => k + d).filter((x) => !(x & 0x88))];
      return list.filter((x) => x.c !== c && x.t !== 6 && (targets(pos.b, x.sq).includes(k) || ring.some((r) => reaches(pos.b, x.sq, r)))).length;
    };
    const mated = view.mate ? (view.sign > 0 ? BLACK : WHITE) : -1;
    if (phase === 'end' && mated >= 0) add('h_king', [fill(L.kMate, { s: whoOf(mated) })]);
    if (phase !== 'end') {
      const kings = [];
      for (const c of [WHITE, BLACK]) {
        const k = pos.king[c], f = k & 7, r = k >> 4, fwd = c ? -1 : 1;
        const shield = list.filter((x) => x.t === 1 && x.c === c && Math.abs((x.sq & 7) - f) <= 1 && ((x.sq >> 4) - r) * fwd >= 1 && ((x.sq >> 4) - r) * fwd <= 2).length;
        const enemyHeavy = list.some((x) => x.c !== c && (x.t === 5 || x.t === 4));
        const nearOpen = enemyHeavy && open.some((o) => Math.abs(o - f) <= 1);
        const centre = f >= 2 && f <= 5 && pos.full > 8 && enemyHeavy;
        const who = L === T.es ? s(c).toLowerCase() : s(c);
        const att = pressure(c), losing = (c === WHITE ? -view.cp : view.cp) >= 250;
        if (c === mated) kings.push(fill(L.kMate, { s: who }));
        else if (att >= 3 || (att >= 2 && losing)) kings.push(fill(L.kPressure, { s: who }));
        else if (centre) kings.push(fill(L.kCentre, { s: who }));
        else if (nearOpen) kings.push(fill(L.kOpen, { s: who }));
        else if (shield < 2 && enemyHeavy) kings.push(fill(L.kShield, { s: who }));
        else kings.push(fill(L.kSafe, { s: who }));
      }
      add('h_king', kings);
    }

    const pawns = [];
    for (const c of [WHITE, BLACK]) {
      for (const sq of pf.passed[c].slice(0, 3)) pawns.push(fill(L.passed, { s: s(c), sq: sqName(sq) }));
      for (const sq of pf.isolated[c].slice(0, 2)) pawns.push(fill(L.isolated, { s: s(c), sq: sqName(sq) }));
      for (const f of pf.doubled[c].slice(0, 2)) pawns.push(fill(L.doubled, { s: s(c), f }));
    }
    add('h_pawns', pawns.length ? pawns : [L.noPawns]);

    const pc = [];
    for (const x of list) if (x.t === 4 && open.includes(x.sq & 7)) pc.push(fill(L.rookOpen, { s: L === T.es ? s(x.c).toLowerCase() : s(x.c), sq: sqName(x.sq) }));
    if (phase === 'open') for (const c of [WHITE, BLACK]) { const n = homeMinors(list, c); if (n) pc.push(fill(L.undeveloped, { s: s(c), n })); }
    add('h_pieces', pc.length ? pc : [L.piecesOk]);

    const plan = [L['p_' + phase]];
    const myDiff = me === WHITE ? diff : -diff;
    if (myDiff >= 2) plan.push(L.p_ahead); else if (myDiff <= -2) plan.push(L.p_behind);
    if (pf.passed[opp].length) plan.push(fill(L.p_stop, { sq: sqName(pf.passed[opp][0]) }));
    if (pf.passed[me].length) plan.push(fill(L.p_passer, { sq: sqName(pf.passed[me][0]) }));
    if (pf.isolated[opp].length) plan.push(fill(L.p_target, { sq: sqName(pf.isolated[opp][0]) }));
    if (open.length && open.length < 6 && list.some((x) => x.t === 4 && x.c === me && !open.includes(x.sq & 7))) plan.push(fill(L.p_rook, { f: 'abcdefgh'[open[0]] }));
    add('h_plan', plan.slice(0, 4));
    return out;
  }

  /* can the piece on sq move to or capture on the (possibly empty) square t? pawns: capture squares only */
  function reaches(b, sq, t) {
    const p = b[sq], k = p & 7, d = t - sq;
    if (k === 1) return ((p >> 3) ? [-17, -15] : [15, 17]).includes(d);
    if (STEPS[k]) return STEPS[k].includes(d);
    for (const dir of RAYS[k]) { let s = sq + dir; while (!(s & 0x88)) { if (s === t) return true; if (b[s]) break; s += dir; } }
    return false;
  }

  /* is a set-up position one a game can continue from? returns '' or an error key */
  function validate(fen) {
    let pos;
    try { pos = new Position(fen); } catch (e) { return 'bad'; }
    const list = pieces(pos);
    for (const c of [WHITE, BLACK]) {
      if (list.filter((x) => x.c === c && x.t === 6).length !== 1) return 'kings';
      if (list.filter((x) => x.c === c).length > 16 || list.filter((x) => x.c === c && x.t === 1).length > 8) return 'many';
    }
    if (list.some((x) => x.t === 1 && ((x.sq >> 4) === 0 || (x.sq >> 4) === 7))) return 'pawns';
    if (pos.isAttacked(pos.king[pos.side ^ 1], pos.side)) return 'check';
    return '';
  }

  const api = { explain, validate, sanLine, whiteView, fmtEval, hanging, tactic: (fen, u, lang) => { const p = new Position(fen), m = p.legalMoves().find((x) => uci(x) === u); return m ? tactic(fen, m, T[lang] || T.en) : ''; } };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PosCoach = api;
})(typeof self !== 'undefined' ? self : this);
