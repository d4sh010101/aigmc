'use strict';
/* Analysis tab: set up any position, then get Stockfish lines and coaching on it. app.js passes in its helpers. */
(function (root) {
  const { Position, Game, START_FEN, mFrom, mTo, mPromo, mFlag, sqName, uci, WHITE, BLACK } = Chess;

  const T = {
    en: {
      tab: 'Analyze', title: 'Set up a position', hand: 'Move pieces', erase: 'Erase', toMove: 'To move', castling: 'Castling rights', start: 'Start position', clear: 'Clear', flip: 'Flip',
      fromGame: 'Copy my game', picLoad: 'From a picture', picCam: 'Take a photo', corners: 'Drag the four circles onto the corners of the board (the squares, not the frame).', readPhoto: 'Read the board', reading: 'Reading the board…', cancel: 'Cancel', photoExact: 'Position read from the picture code.', photoCheck: 'Read from your photo. Compare every piece with the photo before you analyze.', photoCopy: 'The pieces could not be read. Place them while looking at your photo.', picShare: 'Share picture', codeShare: 'Share position code', picTurn: 'Turn the pieces round', fen: 'FEN (position code)', load: 'Load', copy: 'Copy', go: 'Analyze position', edit: 'Edit position', back: 'Take back', reset: 'Reset', play: 'Play from here',
      thinking: 'Analyzing…', lines: 'Engine lines', coach: 'Coach', engineFail: 'The engine could not analyze this position.',
      bad: 'That is not a valid position code.', kings: 'Each side needs exactly one king.', many: 'Too many pieces for one side.', pawns: 'Pawns cannot be on the first or last rank.',
      check: 'The side that just moved cannot be in check. Change who is to move.',
      onlineNo: 'No analysis here: this position belongs to a game you are still playing against a person. It can be analysed when that game ends.', cancel: 'Cancel',
      prevMove: 'Previous move', nextMove: 'Next move', moveOf: 'Step {i} of {n}', inGame: 'In the game: {m}', gameEnd: 'End of the game', toGame: 'Back to the game', review: 'Game review', board: 'Play board',
      youPlay: 'You play', level: 'Level', startBtn: 'Start', practice: 'A practice game from this position. It does not change your rating.', toPlay: '{s} to move', sides: ['White', 'Black'], promo: 'Promote to'
    },
    es: {
      tab: 'Analizar', title: 'Prepara una posición', hand: 'Mover piezas', erase: 'Borrar', toMove: 'Juegan', castling: 'Derechos de enroque', start: 'Posición inicial', clear: 'Vaciar', flip: 'Girar',
      fromGame: 'Copiar mi partida', picLoad: 'Desde una imagen', picCam: 'Hacer una foto', corners: 'Arrastra los cuatro círculos a las esquinas del tablero (las casillas, no el marco).', readPhoto: 'Leer el tablero', reading: 'Leyendo el tablero…', cancel: 'Cancelar', photoExact: 'Posición leída del código de la imagen.', photoCheck: 'Leída de tu foto. Compara cada pieza con la foto antes de analizar.', photoCopy: 'No se pudieron leer las piezas. Colócalas mirando tu foto.', picShare: 'Compartir imagen', codeShare: 'Compartir código', picTurn: 'Girar las piezas', fen: 'FEN (código de la posición)', load: 'Cargar', copy: 'Copiar', go: 'Analizar posición', edit: 'Editar posición', back: 'Deshacer', reset: 'Reiniciar', play: 'Jugar desde aquí',
      thinking: 'Analizando…', lines: 'Líneas del motor', coach: 'Entrenador', engineFail: 'El motor no pudo analizar esta posición.',
      bad: 'Ese código de posición no es válido.', kings: 'Cada bando necesita exactamente un rey.', many: 'Demasiadas piezas en un bando.', pawns: 'No puede haber peones en la primera o la última fila.',
      check: 'El bando que acaba de jugar no puede estar en jaque. Cambia quién juega.',
      onlineNo: 'Sin análisis: esta posición pertenece a una partida que aún juegas contra una persona. Podrás analizarla cuando termine.', cancel: 'Cancelar',
      prevMove: 'Jugada anterior', nextMove: 'Jugada siguiente', moveOf: 'Paso {i} de {n}', inGame: 'En la partida: {m}', gameEnd: 'Final de la partida', toGame: 'Volver a la partida', review: 'Revisión de la partida', board: 'Tablero de juego',
      youPlay: 'Juegas con', level: 'Nivel', startBtn: 'Empezar', practice: 'Una partida de práctica desde esta posición. No cambia tu puntuación.', toPlay: 'Juegan las {s}', sides: ['Blancas', 'Negras'], promo: 'Coronar en'
    }
  };

  function init(api) {
    const { $, esc, host, makeBoard, pieceText, prefs, sheet, choosePromotion, closeSheet, toast, copyText, worker, mate } = api;
    const L = () => T[prefs.lang] || T.en;
    const A = { b: new Int8Array(128), side: WHITE, castle: 15, mode: 'edit', brush: 0, sel: -1, flip: false, base: '', game: null, rec: null, lines: null, threat: null, tok: 0, busy: false, fail: false };
    let board = null;

    const loadFen = (fen) => { const p = new Position(fen); A.b.set(p.b); A.side = p.side; A.castle = p.castle; };
    loadFen(api.saved() || START_FEN);

    /* castling rights are only possible with king and rook still on their home squares */
    const possible = () => {
      const b = A.b;
      return (b[4] === 6 && b[7] === 4 ? 1 : 0) | (b[4] === 6 && b[0] === 4 ? 2 : 0) | (b[116] === 14 && b[119] === 12 ? 4 : 0) | (b[116] === 14 && b[112] === 12 ? 8 : 0);
    };
    function editFen() {
      let s = '';
      for (let r = 7; r >= 0; r--) {
        let e = 0;
        for (let f = 0; f < 8; f++) {
          const p = A.b[r * 16 + f];
          if (!p) { e++; continue; }
          if (e) { s += e; e = 0; }
          const ch = 'PNBRQK'[(p & 7) - 1]; s += (p >> 3) ? ch.toLowerCase() : ch;
        }
        if (e) s += e; if (r) s += '/';
      }
      const c = A.castle & possible();
      const cs = (c & 1 ? 'K' : '') + (c & 2 ? 'Q' : '') + (c & 4 ? 'k' : '') + (c & 8 ? 'q' : '');
      return `${s} ${A.side ? 'b' : 'w'} ${cs || '-'} - 0 1`;
    }

    /* ---------- drawing ---------- */
    function draw() {
      if (A.mode === 'edit') renderEdit(); else renderGo();
    }
    const shareRow = () => `<div class="row" style="margin-top:8px"><button id="aShare">📤 ${L().picShare}</button><button id="aCode">🔤 ${L().codeShare}</button></div>`;
    function wireShare(fen) {
      $('#aShare', host).onclick = () => api.sharePicture(fen(), A.flip);
      $('#aCode', host).onclick = () => api.shareFen(fen());
    }
    function mountBoard(where) {
      const div = document.createElement('div'); div.id = 'aGrid'; where.appendChild(div);
      board = makeBoard(div, tap, (from) => {
        if (A.mode !== 'edit') { if (A.sel !== from) tap(from); return A.sel === from; }
        if (A.brush) return false;
        A.sel = -1; tap(from); return A.sel === from;
      });
    }
    function paint() {
      if (!board) return;
      if (A.mode === 'edit') { board.render({ b: A.b, flipped: A.flip, sel: A.sel }); return; }
      const pos = A.game.pos, best = A.lines && A.lines[0] && A.lines[0].pv[0];
      const targets = new Set(A.sel >= 0 ? A.game.legal().filter((m) => mFrom(m) === A.sel).map(mTo) : []);
      const last = A.game.moves.length ? [mFrom(A.game.moves[A.game.moves.length - 1]), mTo(A.game.moves[A.game.moves.length - 1])] : null;
      board.render({ b: pos.b, flipped: A.flip, sel: A.sel, targets, last, check: pos.inCheck() ? pos.king[pos.side] : -1,
        hint: best && A.sel < 0 ? [Chess.nameSq(best.slice(0, 2)), Chess.nameSq(best.slice(2, 4))] : null });
    }
    function renderEdit() {
      const l = L(), poss = possible();
      const brush = (p, label) => `<button type="button" data-b="${p}" class="${A.brush === p ? 'on' : ''}" aria-label="${esc(label)}">${p > 0 ? `<span class="pc ${(p >> 3) ? 'b' : 'w'}">${pieceText(prefs.pieces | 0, p)}</span>` : (p === 0 ? '✋' : '⌫')}</button>`;
      const names = ['', 'P', 'N', 'B', 'R', 'Q', 'K'];
      host.innerHTML = `<div class="status"><span>${l.title}</span></div>
        <div class="row" style="margin-top:8px"><button id="aCam">📷 ${l.picCam}</button><button id="aPic">🖼 ${l.picLoad}</button></div><input type="file" id="aPicFile" accept="image/*" hidden><input type="file" id="aCamFile" accept="image/*" capture="environment" hidden>
        ${A.note ? `<div class="card" style="margin:8px 0 0"><b>${esc(A.note)}</b>${A.note === l.photoExact ? '' : `<p style="margin:8px 0 0"><button id="aTurn" style="width:100%">🔄 ${l.picTurn}</button></p>`}</div>` : ''}
        ${A.photo ? `<img class="aphoto" src="${A.photo}" alt="">` : ''}
        <div id="aBoard"></div>${shareRow()}
        <div class="pal">${[6, 5, 4, 3, 2, 1].map((t) => brush(t, names[t])).join('')}${brush(0, l.hand)}</div>
        <div class="pal">${[14, 13, 12, 11, 10, 9].map((t) => brush(t, names[t & 7])).join('')}${brush(-1, l.erase)}</div>
        <div class="card" style="margin-top:8px"><div class="muted">${l.toMove}</div><div class="row seg" style="margin:4px 0 8px"><button data-side="0" class="${A.side === 0 ? 'on' : ''}">♔ ${l.sides[0]}</button><button data-side="1" class="${A.side === 1 ? 'on' : ''}">♚ ${l.sides[1]}</button></div>
          <div class="muted">${l.castling}</div><div class="row">${[[1, '♔ O-O'], [2, '♔ O-O-O'], [4, '♚ O-O'], [8, '♚ O-O-O']].map(([bit, name]) => `<label class="ck"><input type="checkbox" data-c="${bit}" ${(A.castle & bit) && (poss & bit) ? 'checked' : ''} ${(poss & bit) ? '' : 'disabled'}> ${name}</label>`).join('')}</div></div>
        <div class="row"><button id="aStart">${l.start}</button><button id="aClear">${l.clear}</button><button id="aFlip">⇅ ${l.flip}</button></div>
        ${api.gameFen() ? `<p style="margin:8px 0 0"><button id="aFrom" style="width:100%">${l.fromGame}</button></p>` : ''}
        <p style="margin:8px 0"><button class="primary" id="aGo" style="width:100%">🔍 ${l.go}</button></p>
        <div class="card"><div class="muted">${l.fen}</div><input id="aFen" class="fen" value="${esc(editFen())}" autocomplete="off" autocapitalize="none" spellcheck="false">
          <div class="row" style="margin-top:6px"><button id="aLoad">${l.load}</button><button id="aCopy">${l.copy}</button></div></div>`;
      mountBoard($('#aBoard', host)); paint();
      host.querySelectorAll('[data-b]').forEach((b) => b.onclick = () => { A.brush = +b.dataset.b; A.sel = -1; renderEdit(); });
      host.querySelectorAll('[data-side]').forEach((b) => b.onclick = () => { A.side = +b.dataset.side; renderEdit(); });
      host.querySelectorAll('[data-c]').forEach((c) => c.onchange = () => { const bit = +c.dataset.c; A.castle = c.checked ? A.castle | bit : A.castle & ~bit; $('#aFen', host).value = editFen(); });
      $('#aStart', host).onclick = () => { loadFen(START_FEN); A.sel = -1; renderEdit(); };
      $('#aClear', host).onclick = () => { A.b.fill(0); A.b[4] = 6; A.b[116] = 14; A.castle = 0; A.sel = -1; renderEdit(); };
      $('#aFlip', host).onclick = () => { A.flip = !A.flip; paint(); };
      const from = $('#aFrom', host); if (from) from.onclick = () => { const fen = api.gameFen(); if (fen) { loadFen(fen); A.sel = -1; renderEdit(); } };
      $('#aLoad', host).onclick = () => {
        const fen = $('#aFen', host).value.trim();
        const shape = /^([pnbrqkPNBRQK1-8]+\/){7}[pnbrqkPNBRQK1-8]+(\s+[wb].*)?$/.test(fen) && fen.split(/\s+/)[0].split('/').every((r) => [...r].reduce((n, ch) => n + (+ch || 1), 0) === 8);
        if (!shape) { toast(l.bad); return; }
        loadFen(fen); A.sel = -1; renderEdit();
      };
      $('#aCopy', host).onclick = () => copyText(editFen());
      $('#aPic', host).onclick = () => $('#aPicFile', host).click();
      $('#aPicFile', host).onchange = (ev) => {
        const f = ev.target.files && ev.target.files[0]; if (!f) return;
        const reader = new FileReader(); reader.onload = () => api.fromPicture(reader.result); reader.readAsDataURL(f);
      };
      wireShare(editFen);
      $('#aCam', host).onclick = () => $('#aCamFile', host).click();
      $('#aCamFile', host).onchange = (ev) => {
        const f = ev.target.files && ev.target.files[0]; if (!f) return;
        const reader = new FileReader(); reader.onload = () => { api.photoRead(); fromPhoto(reader.result); }; reader.readAsDataURL(f);
      };
      const turn = $('#aTurn', host);                        // a picture seen from the other side: rotate the position
      if (turn) turn.onclick = () => { const old = A.b.slice(); for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) A.b[r * 16 + f] = old[(7 - r) * 16 + 7 - f]; A.castle = 15; A.flip = !A.flip; A.sel = -1; renderEdit(); };
      $('#aGo', host).onclick = start;
    }

    function tap(sq) {
      if (A.mode === 'edit') {
        if (A.brush > 0) A.b[sq] = A.b[sq] === A.brush ? 0 : A.brush;
        else if (A.brush < 0) A.b[sq] = 0;
        else if (A.sel < 0) { if (A.b[sq]) A.sel = sq; }
        else { if (sq !== A.sel) { A.b[sq] = A.b[A.sel]; A.b[A.sel] = 0; } A.sel = -1; }
        renderEdit(); return;
      }
      const g = A.game, pos = g.pos, p = pos.b[sq];
      if (A.sel >= 0) {
        const moves = g.find(A.sel, sq);
        if (moves.length === 1) { playMove(moves[0]); return; }
        if (moves.length > 1) {
          const at = A.game, fen = at.pos.fen();
          choosePromotion(moves, pos.side, (m) => { if (A.game === at && at.pos.fen() === fen) playMove(m); });
          return;
        }
      }
      A.sel = p && (p >> 3) === pos.side && A.sel !== sq ? sq : -1;
      paint();
    }
    /* the game plays itself, one move every few seconds (the Settings choice), until paused or finished */
    function halt() { clearTimeout(A.timer); A.auto = false; }
    const seek = (k) => { A.game = new Game(A.base); for (const m of A.rec.moves.slice(0, k)) A.game.play(m); A.sel = -1; analyze(); };
    const shared = () => { let n = 0; while (n < A.game.moves.length && A.game.moves[n] === A.rec.moves[n]) n++; return n; };
    function tick() {
      A.timer = setTimeout(() => {
        if (!A.auto || !A.rec) return;
        const next = shared() + 1;
        if (next >= A.rec.moves.length) A.auto = false;
        seek(next); if (A.auto) tick();
      }, (prefs.autoSec || 1) * 1000);
    }
    function toggleAuto() {
      if (A.auto) { halt(); renderGo(); return; }
      A.auto = true;                                             // at the end: from the start again
      seek(following() && A.game.moves.length >= A.rec.moves.length ? 0 : shared()); tick();
    }
    function playMove(m) { halt(); A.game.play(m); A.sel = -1; analyze(); }

    /* ---------- analysis ---------- */
    function start() {
      const fen = editFen(), err = PosCoach.validate(fen), l = L();
      if (err) { toast(l[err]); return; }
      const run = () => { api.save(fen); A.rec = null; A.base = fen; A.game = new Game(fen); A.mode = 'go'; A.sel = -1; analyze(); };
      run();
    }
    async function analyze() {
      const tok = ++A.tok, fen = A.game.pos.fen();
      A.lines = null; A.threat = null; A.fail = false;
      const legal = A.game.legal();
      worker.kill();
      if (api.offLimits(fen)) { halt(); A.busy = false; renderGo(); return; }
      if (!legal.length) { A.lines = []; A.busy = false; renderGo(); return; }
      A.busy = true; renderGo();
      try {
        const r = await worker.req({ cmd: 'lines', startFen: fen, moves: [], n: 3, timeMs: 1800 });
        if (tok !== A.tok) return;
        A.lines = r.lines; A.busy = false; renderGo();
        const pos = new Position(fen);
        if (!pos.inCheck() && r.lines.length) {           // what would the other side do if we passed?
          const parts = fen.split(' '); parts[1] = parts[1] === 'w' ? 'b' : 'w'; parts[3] = '-';
          const flipped = parts.join(' ');
          if (!PosCoach.validate(flipped)) {
            const q = await worker.req({ cmd: 'lines', startFen: flipped, moves: [], n: 1, timeMs: 700 });
            if (tok !== A.tok) return;
            const t = q.lines[0];
            // a real threat: passing would cost us at least 1.5 pawns compared with our best move
            if (t && t.pv[0] && t.score + r.lines[0].score > 150) {
              const idea = PosCoach.tactic(flipped, t.pv[0], prefs.lang);
              A.threat = { san: PosCoach.sanLine(flipped, t.pv, 1).replace(/^\d+[.…]+\s*/, '') + (idea ? ' (' + idea + ')' : '') }; renderGo();
            }
          }
        }
      } catch (e) {
        if (tok !== A.tok || e.message === 'cancelled') return;
        A.busy = false; A.fail = true; renderGo();
      }
    }
    function renderGo() {
      if (A.mode !== 'go') return;
      const l = L(), g = A.game, pos = g.pos, fen = pos.fen(), off = api.offLimits(fen);
      if (off) { A.lines = null; A.threat = null; }
      const top = A.lines && A.lines[0];
      let w = top ? PosCoach.whiteView(top.score, pos.side, mate) : null;
      if (!g.legal().length) w = pos.inCheck() ? { sign: pos.side ? 1 : -1, cp: pos.side ? 10000 : -10000, mate: 0 } : { sign: 0, cp: 0 };
      const pct = w ? Math.max(3, Math.min(97, 50 + 50 * (2 / (1 + Math.exp(-0.004 * Math.max(-1000, Math.min(1000, w.cp)))) - 1))) : 50;
      const evalTxt = !g.legal().length ? (pos.inCheck() ? '#' : '½') : (w ? PosCoach.fmtEval(w) : off ? '—' : '…');
      const seen = [A.base], replay = new Game(A.base);
      for (const m of g.moves) { replay.play(m); seen.push(replay.pos.fen()); }
      const sections = A.lines ? PosCoach.explain(fen, { lang: prefs.lang, lines: A.lines, threat: A.threat, mate, opening: Openings.find(seen) }) : [];
      const y = api.scroller().scrollTop;
      let rec = '';
      if (A.rec) {                                          // stepping through a game from History
        const k = g.moves.length, on = following(), n = A.rec.moves.length;
        rec = `<div class="card"><div class="row" style="align-items:center"><button id="aReview" style="flex:0 0 auto">‹ ${A.rec.fromPlay ? l.board : l.review}</button><div class="muted" style="text-align:right">${esc(A.rec.vs)}${on ? ' · ' + l.moveOf.replace('{i}', k).replace('{n}', n) : ''}</div></div>
          ${on ? `<p style="margin:8px 0 0">${k < n ? l.inGame.replace('{m}', `<b>${esc(A.rec.sans[k])}</b>`) : l.gameEnd}</p>`
          : `<p style="margin:8px 0 0"><button id="aToGame" style="width:100%">↶ ${l.toGame}</button></p>`}</div>`;
      }
      // how many moves on the board are still the game's own
      let common = 0; if (A.rec) while (common < g.moves.length && g.moves[common] === A.rec.moves[common]) common++;
      const nav = A.rec ? `<div class="navb five"><button data-g="first" ${g.moves.length ? '' : 'disabled'}>|‹</button><button data-g="prev" ${g.moves.length ? '' : 'disabled'}>‹</button><button id="aAuto" class="primary" aria-label="play" ${A.rec.moves.length ? '' : 'disabled'}>${A.auto ? '❚❚' : '▶'}</button><button data-g="next" ${common < A.rec.moves.length ? '' : 'disabled'}>›</button><button data-g="last" ${following() && common === A.rec.moves.length ? 'disabled' : ''}>›|</button></div>
        ${Extras.moveList(A.rec.sans, common)}` : '';
      host.innerHTML = `<div class="status"><span>${l.toPlay.replace('{s}', l.sides[pos.side])}</span><b>${esc(evalTxt)}</b></div>
        <div class="evalbar"><i style="width:${pct}%"></i></div><div id="aBoard"></div>${shareRow()}${nav}${rec}
        <div class="navb"><button id="aBack" ${g.moves.length ? '' : 'disabled'}>↶ ${l.back}</button><button id="aReset" ${g.moves.length ? '' : 'disabled'}>⟲ ${l.reset}</button><button id="aFlip">⇅ ${l.flip}</button><button id="aEdit">✎ ${l.edit}</button></div>
        ${g.sans.length && !(A.rec && following()) ? `<div class="muted" style="margin:4px 0">${esc(g.sans.join(' '))}</div>` : ''}
        ${off ? `<div class="card">${l.onlineNo}</div>` : ''}${A.busy ? `<div class="card muted">${l.thinking}</div>` : ''}${A.fail ? `<div class="card muted">${l.engineFail}</div>` : ''}
        ${A.lines && A.lines.length ? `<div class="card"><h3 style="margin-top:0">${l.lines}</h3>${A.lines.map((ln, i) => `<button class="eline" data-l="${i}"><b>${esc(PosCoach.fmtEval(PosCoach.whiteView(ln.score, pos.side, mate)))}</b><span>${esc(PosCoach.sanLine(fen, ln.pv, 8))}</span></button>`).join('')}</div>` : ''}
        ${sections.length ? `<div class="card"><h3 style="margin-top:0">🎓 ${l.coach}</h3>${sections.map((s) => `<div class="csec"><b>${esc(s.h)}</b>${s.items.map((x) => `<p>${esc(x)}</p>`).join('')}</div>`).join('')}</div>` : ''}
        ${!off && g.legal().length && !g.over() ? `<p><button class="primary" id="aPlay" style="width:100%">♟ ${l.play}</button></p>` : ''}`;
      mountBoard($('#aBoard', host)); paint();
      api.scroller().scrollTop = y;
      // the model only gets the verdict, best move, tactics and warnings (no move list), so it has less to muddle
      const on = (id, fn) => { const b = $(id, host); if (b) b.onclick = fn; };
      const goTo = (k) => { halt(); seek(k); };
      on('#aAuto', toggleAuto);
      on('[data-g="first"]', () => goTo(0));
      on('[data-g="prev"]', () => { halt(); g.undo(); A.sel = -1; analyze(); });
      on('[data-g="next"]', () => goTo(common + 1));
      on('[data-g="last"]', () => goTo(A.rec.moves.length));
      host.querySelectorAll('.moves .mv').forEach((n) => n.onclick = () => goTo(+n.dataset.i));
      Extras.showCur(host);
      on('#aToGame', () => { halt(); while (!following()) g.undo(); A.sel = -1; analyze(); });
      on('#aReview', leaveGame);
      $('#aBack', host).onclick = () => { halt(); g.undo(); A.sel = -1; analyze(); };
      $('#aReset', host).onclick = () => { halt(); A.game = new Game(A.base); A.sel = -1; analyze(); };
      $('#aFlip', host).onclick = () => { A.flip = !A.flip; paint(); };
      $('#aEdit', host).onclick = edit;
      wireShare(() => A.game.pos.fen());
      host.querySelectorAll('[data-l]').forEach((b) => b.onclick = () => {
        const u = A.lines[+b.dataset.l].pv[0], m = g.legal().find((x) => uci(x) === u);
        if (m) { api.scroller().scrollTop = 0; playMove(m); }
      });
      const play = $('#aPlay', host); if (play) play.onclick = () => { halt(); renderGo(); playSheet(A.game.pos.fen(), A.game.pos.side); };
    }
    function playSheet(fen, side) {
      const l = L(), o = { human: side, level: prefs.level };
      sheet(`<h2>♟ ${l.play}</h2><p class="muted">${l.practice}</p><h3>${l.youPlay}</h3><div class="row seg" id="pc"><button data-v="0">♔ ${l.sides[0]}</button><button data-v="1">♚ ${l.sides[1]}</button></div>
        <h3>${l.level}</h3><div class="row seg" id="pl">${[1, 2, 3, 4, 5].map((n) => `<button data-v="${n}">${n}</button>`).join('')}</div>
        <div class="row" style="margin-top:12px"><button id="no">${l.cancel}</button><button class="primary" id="yes">${l.startBtn}</button></div>`, (el) => {
        const mark = () => { el.querySelectorAll('#pc button').forEach((b) => b.classList.toggle('on', +b.dataset.v === o.human)); el.querySelectorAll('#pl button').forEach((b) => b.classList.toggle('on', +b.dataset.v === o.level)); };
        el.querySelectorAll('#pc button').forEach((b) => b.onclick = () => { o.human = +b.dataset.v; mark(); });
        el.querySelectorAll('#pl button').forEach((b) => b.onclick = () => { o.level = +b.dataset.v; mark(); });
        mark();
        $('#no', el).onclick = closeSheet;
        $('#yes', el).onclick = () => { closeSheet(); stop(); api.play(fen, o.human, o.level); };
      });
    }
    const following = () => A.game.moves.length <= A.rec.moves.length && A.game.moves.every((m, i) => m === A.rec.moves[i]);
    // a camera photo: mark the corners, straighten, read what can be read
    function fromPhoto(src) {
      const l = L();
      Camera.pickCorners(host, src, { note: l.corners, cancel: l.cancel, read: l.readPhoto }, async (flat) => {
        toast(l.reading);
        let r = null;
        try { r = await Picture.readFlat(flat); } catch (e) { /* nothing readable: show the photo to copy from */ }
        A.photo = r && r.exact ? '' : flat.toDataURL('image/jpeg', 0.85, 0);
        if (r) { loadFen(r.fen); A.flip = r.flipped; A.note = r.exact ? l.photoExact : l.photoCheck; }
        else { A.b.fill(0); A.flip = false; A.note = l.photoCopy; }
        A.sel = -1; A.mode = 'edit'; renderEdit(); api.scroller().scrollTop = 0;
      }, renderEdit);
    }

    function openGame(rec) {
      stop(); A.photo = ''; A.note = ''; A.rec = rec; A.base = rec.startFen; A.game = new Game(rec.startFen);
      for (const m of rec.moves.slice(0, rec.idx)) A.game.play(m);
      A.mode = 'go'; A.sel = -1; A.flip = rec.flip; A.lines = null; A.fail = false;
    }
    function leaveGame() { stop(); if (A.rec.fromPlay) api.backToPlay(); else api.backToGame(); }
    function stop() { halt(); A.tok++; A.busy = false; worker.kill(); }
    function edit() { stop(); if (A.rec) { loadFen(A.game.pos.fen()); A.rec = null; } A.mode = 'edit'; A.sel = -1; api.scroller().scrollTop = 0; renderEdit(); }

    return {
      label: () => L().tab,
      openGame,
      loadPosition(fen, flip, note) { stop(); A.photo = ''; A.rec = null; A.mode = 'edit'; loadFen(fen); A.flip = !!flip; A.sel = -1; A.brush = 0; A.note = note; },
      show() {
        draw();
        if (A.mode === 'go' && !A.lines && !A.busy) analyze();
      },
      hide() { stop(); A.note = ''; A.photo = ''; },
      redraw() { if (!host.hidden) this.show(); },
      /* Android back: from the analysis go back to the editor */
      back() { if (A.mode !== 'go') return false; if (A.rec) leaveGame(); else edit(); return true; }
    };
  }
  root.Analyze = { init };
})(self);
