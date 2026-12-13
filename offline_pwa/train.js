/* Lessons, endgame drills and the opening trainer, opened from the Puzzles tab. The content is in train-data.js. */
(function (root) {
  const { Game, START_FEN, mFrom, mTo, mPromo, uci, WHITE } = root.Chess;
  const T = {
    en: { lessons: 'Lessons', endgames: 'Endgames', openings: 'Openings', back: 'Puzzles', done: '✓ Done', lessonNote: 'Short steps on the board, from the rook to the fork.', endNote: 'Play each ending against the computer at full strength. These games are not rated or kept in History.', openNote: 'Learn a line, then play your side of it from memory.',
      step: 'Step {i} of {n}', right: 'Right!', wrong: 'Not that. Try again.', otherPiece: 'You may promote to that piece, but this step asks for another one. Try again.', next: 'Next', finish: 'Lesson finished.', nextLesson: 'Next lesson', again: 'Start again', start: 'Play it', goalWin: 'Goal: checkmate.', goalDraw: 'Goal: draw the game.', cancel: 'Cancel',
      learn: 'Learn', practise: 'Practise', white: 'White', black: 'Black', you: 'You practise {c}.', yourMove: 'Your move.', main: 'The main move is {san}.', complete: 'Line complete!', show: 'Show the move' },
    es: { lessons: 'Lecciones', endgames: 'Finales', openings: 'Aperturas', back: 'Ejercicios', done: '✓ Hecho', lessonNote: 'Pasos cortos en el tablero, de la torre al tenedor.', endNote: 'Juega cada final contra la computadora a máxima fuerza. Estas partidas no puntúan ni quedan en el Historial.', openNote: 'Aprende una línea y luego juega tu lado de memoria.',
      step: 'Paso {i} de {n}', right: '¡Correcto!', wrong: 'Esa no. Inténtalo otra vez.', otherPiece: 'Puedes coronar esa pieza, pero este paso pide otra. Inténtalo otra vez.', next: 'Siguiente', finish: 'Lección terminada.', nextLesson: 'Siguiente lección', again: 'Empezar de nuevo', start: 'Jugar', goalWin: 'Meta: dar jaque mate.', goalDraw: 'Meta: hacer tablas.', cancel: 'Cancelar',
      learn: 'Aprender', practise: 'Practicar', white: 'blancas', black: 'negras', you: 'Practicas con las {c}.', yourMove: 'Tu turno.', main: 'La jugada principal es {san}.', complete: '¡Línea completa!', show: 'Ver la jugada' }
  };
  const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k]);

  function init(api) {
    const { $, esc, host, makeBoard, prefs, LS, sheet, closeSheet, choosePromotion, scroller, leave, playDrill } = api;
    const D = root.TRAIN;
    const done = Object.assign({ lessons: {}, drills: {}, openings: {} }, LS.get('gmc2.train', {}));
    const save = () => LS.set('gmc2.train', done);
    let kind = 'lessons', P = null, board = null, visible = false, timer = 0;
    const t = () => T[prefs.lang] || T.en;
    const loc = (o) => o[prefs.lang] || o.en;

    /* ----- moving on the board (lessons and openings) ----- */
    function onTap(sq) {
      if (!P || P.over || P.wait || P.g.turn !== P.me || (P.type === 'open' && !P.practise)) return;
      const cands = P.targets.filter((m) => mTo(m) === sq);
      if (P.sel >= 0 && cands.length) {
        const go = P.type === 'lesson' ? tryLesson : tryOpening;
        const at = P;
        if (cands.length > 1 && mPromo(cands[0])) choosePromotion(cands, P.me, (m) => { if (P === at && !P.over) go(m); }); else go(cands[0]);
        return;
      }
      const p = P.g.pos.b[sq];
      if (p && (p >> 3) === P.me) { P.sel = sq; P.targets = P.g.legal().filter((m) => mFrom(m) === sq); }
      else { P.sel = -1; P.targets = []; }
      paint();
    }
    function play(m) {
      P.g.result = '*';
      const san = P.g.play(m);
      P.last = [mFrom(m), mTo(m)]; P.sel = -1; P.targets = []; P.hint = null;
      Extras.forSan(san);
    }
    function paint() {
      if (!board || !P) return;
      const pos = P.g.pos;
      board.render({ b: pos.b, last: P.last, check: pos.inCheck() ? pos.king[pos.side] : -1, flipped: P.me !== WHITE, sel: P.sel, hint: P.hint, targets: prefs.legal ? new Set(P.targets.map(mTo)) : null });
    }

    /* ----- lessons ----- */
    function openLesson(l, i) {
      clearTimeout(timer);
      const step = l.steps[i], g = new Game(step.fen);
      P = { type: 'lesson', l, i, step, g, me: g.turn, sel: -1, targets: [], last: null, hint: null, over: false, wait: false, msg: '' };
      draw(); scroller().scrollTop = 0;
    }
    function tryLesson(m) {
      let ok;
      if (P.step.want === 'mate') { const g = new Game(P.step.fen); g.play(m); ok = g.reason === 'checkmate'; } else ok = P.step.want.includes(uci(m));
      if (!ok) {                                        // right pawn and square, other piece: say so
        P.msg = mPromo(m) && P.step.want !== 'mate' && P.step.want.some((u) => u.slice(0, 4) === uci(m).slice(0, 4)) ? 'otherPiece' : 'wrong'; P.sel = -1; P.targets = []; Extras.play('bad'); draw(); return; }
      play(m); P.over = true; P.msg = 'right';
      if (P.i === P.l.steps.length - 1) { done.lessons[P.l.id] = true; save(); setTimeout(() => Extras.play('good'), 200); }
      draw();
    }

    /* ----- openings ----- */
    function lineMoves(o) {
      const g = new Game(START_FEN), list = [];
      for (const w of o.moves.split(' ')) {
        const legal = g.legal(), m = legal.find((x) => g.sanBase(x, legal).replace(/[+#]/g, '') === w);
        g.result = '*'; list.push({ m, san: g.play(m) });
      }
      return list;
    }
    function openOpening(o, practise) {
      clearTimeout(timer);
      P = { type: 'open', o, practise, list: lineMoves(o), at: 0, g: new Game(START_FEN), me: o.side === 'b' ? 1 : 0, sel: -1, targets: [], last: null, hint: null, over: false, wait: false, msg: '', tries: 0 };
      draw(); scroller().scrollTop = 0;
      if (practise) reply();
    }
    function goTo(k) {
      P.g = new Game(START_FEN); P.last = null; P.at = Math.max(0, Math.min(P.list.length, k));
      for (let i = 0; i < P.at; i++) { const m = P.list[i].m; P.g.result = '*'; P.g.play(m); P.last = [mFrom(m), mTo(m)]; }
      draw();
    }
    // the other side's moves play by themselves
    function reply() {
      if (!P || P.type !== 'open' || !P.practise) return;
      if (P.at >= P.list.length) { P.over = true; P.wait = false; done.openings[P.o.id] = true; save(); Extras.play('good'); draw(); return; }
      if (P.g.turn === P.me) { P.wait = false; return; }
      P.wait = true;
      timer = setTimeout(() => { if (!visible) return; play(P.list[P.at].m); P.at++; P.wait = false; draw(); reply(); }, 600);
    }
    function tryOpening(m) {
      const want = P.list[P.at];
      if (m !== want.m) {
        P.tries++; P.msg = 'wrong'; P.sel = -1; P.targets = []; Extras.play('bad');
        if (P.tries > 1) { P.msg = 'main'; P.hint = [mFrom(want.m), mTo(want.m)]; }
        draw(); return;
      }
      play(m); P.at++; P.tries = 0; P.msg = ''; draw(); reply();
    }

    /* ----- drawing ----- */
    const head = (title, right) => `<div class="row" style="align-items:center;margin-bottom:8px"><button id="trBack" style="flex:0 0 auto">‹ ${title}</button><b style="text-align:right">${right}</b></div>`;
    function drawList() {
      const x = t(), items = kind === 'lessons' ? D.LESSONS : kind === 'endgames' ? D.ENDGAMES : D.OPENINGS;
      const got = done[kind === 'endgames' ? 'drills' : kind];
      host.innerHTML = head(x.back, x[kind]) + `<p class="muted">${x[kind === 'lessons' ? 'lessonNote' : kind === 'endgames' ? 'endNote' : 'openNote']}</p>`
        + items.map((it) => `<button class="trrow" data-id="${it.id}"><span><b>${esc(loc(it.title))}</b>${kind === 'openings' ? `<small>${it.side === 'w' ? x.white : x.black} · 1. ${esc(it.moves.split(' ').slice(0, 2).join(' '))}</small>` : ''}</span><span class="pos">${got[it.id] ? x.done : '›'}</span></button>`).join('');
      $('#trBack', host).onclick = leave;
      host.querySelectorAll('[data-id]').forEach((b) => b.onclick = () => {
        const it = items.find((v) => v.id === b.dataset.id);
        if (kind === 'lessons') openLesson(it, 0); else if (kind === 'openings') openOpening(it, false); else confirmDrill(it);
      });
    }
    function confirmDrill(d) {
      const x = t();
      sheet(`<h2>${esc(loc(d.title))}</h2><p><b>${d.goal === 'win' ? x.goalWin : x.goalDraw}</b></p><p class="muted">${esc(loc(d.hint))}</p><div class="row"><button id="no">${x.cancel}</button><button class="primary" id="yes">${x.start}</button></div>`, (el) => {
        $('#no', el).onclick = closeSheet;
        $('#yes', el).onclick = () => { closeSheet(); playDrill(d); };
      });
    }
    function drawLesson() {
      const x = t(), l = P.l, last = P.i === l.steps.length - 1, at = D.LESSONS.indexOf(l);
      const after = D.LESSONS[at + 1];
      host.innerHTML = head(x.lessons, `${esc(loc(l.title))} · ${fill(x.step, { i: P.i + 1, n: l.steps.length })}`)
        + `<div class="card"><p style="margin:0;line-height:1.45">${esc(loc(P.step.text))}</p></div><div id="trBoard"></div>
        ${P.msg ? `<div class="card"><b class="${P.msg === 'right' ? 'pos' : 'neg'}">${x[P.msg]}${P.over && last ? ' ' + x.finish : ''}</b></div>` : ''}
        ${P.over ? (last ? (after ? `<button class="primary" id="trNext" style="width:100%">${x.nextLesson}: ${esc(loc(after.title))} ›</button>` : '') : `<button class="primary" id="trNext" style="width:100%">${x.next} ›</button>`) : ''}`;
      board = makeBoard($('#trBoard', host), onTap); paint();
      $('#trBack', host).onclick = back;
      const n = $('#trNext', host); if (n) n.onclick = () => (last ? openLesson(after, 0) : openLesson(l, P.i + 1));
    }
    function drawOpening() {
      const x = t(), o = P.o, want = P.list[P.at];
      const msg = P.over ? x.complete : P.msg === 'wrong' ? x.wrong : P.msg === 'main' ? fill(x.main, { san: want.san }) : x.yourMove;
      host.innerHTML = head(x.openings, esc(loc(o.title)))
        + `<div class="card"><p style="margin:0;line-height:1.45">${esc(loc(o.idea))}</p><p class="muted" style="margin:6px 0 0">${fill(x.you, { c: o.side === 'w' ? x.white : x.black })}</p></div>
        <div class="row seg" style="margin-bottom:6px"><button id="trLearn" class="${P.practise ? '' : 'on'}">${x.learn}</button><button id="trPractise" class="${P.practise ? 'on' : ''}">${x.practise}</button></div>
        <div id="trBoard"></div>
        ${P.practise ? `<div class="card"><b class="${P.msg === 'wrong' ? 'neg' : P.over ? 'pos' : ''}">${msg}</b></div>
          <div class="row"><button id="trAgain">${x.again}</button>${P.over ? '' : `<button id="trShow">${x.show}</button>`}</div>`
          : '<div class="navb"><button data-k="0">|‹</button><button data-k="-1">‹</button><button data-k="1">›</button><button data-k="2">›|</button></div>'}
        ${Extras.moveList((P.practise ? P.list.slice(0, P.at) : P.list).map((v) => v.san), P.at)}`;
      board = makeBoard($('#trBoard', host), onTap); paint();
      $('#trBack', host).onclick = back;
      $('#trLearn', host).onclick = () => openOpening(o, false);
      $('#trPractise', host).onclick = () => openOpening(o, true);
      const a = $('#trAgain', host); if (a) a.onclick = () => openOpening(o, true);
      const sh = $('#trShow', host); if (sh) sh.onclick = () => { if (P.wait || !want) return; P.msg = 'main'; P.hint = [mFrom(want.m), mTo(want.m)]; draw(); };
      host.querySelectorAll('[data-k]').forEach((b) => b.onclick = () => { const k = +b.dataset.k; goTo(k === 0 ? 0 : k === 2 ? P.list.length : P.at + k); });
      host.querySelectorAll('.moves .mv').forEach((n) => n.onclick = () => { if (!P.practise) goTo(+n.dataset.i); });
      Extras.showCur(host);
    }
    function draw() {
      if (!visible) return;
      if (!P) drawList(); else if (P.type === 'lesson') drawLesson(); else drawOpening();
    }
    // from a lesson or an opening to its list; false when already on the list
    function back() {
      if (!P) return false;
      clearTimeout(timer); P = null; draw(); scroller().scrollTop = 0; return true;
    }

    return {
      open(k) { kind = k; P = null; clearTimeout(timer); },
      show() { visible = true; draw(); if (P && P.type === 'open' && P.practise && !P.over) reply(); },
      hide() { visible = false; clearTimeout(timer); },
      redraw: draw, back,
      entry() { const x = t(); return `<div class="row" style="margin-bottom:10px">${['lessons', 'endgames', 'openings'].map((k) => `<button data-train="${k}">${{ lessons: '🎓', endgames: '♔', openings: '📖' }[k]} ${x[k]}</button>`).join('')}</div>`; },
      drillDone(id) { done.drills[id] = true; save(); }
    };
  }
  root.Train = { init };
})(typeof self !== 'undefined' ? self : this);
