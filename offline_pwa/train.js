/* Lessons, endgame drills and the opening trainer, opened from the Puzzles tab. The content is in train-data.js. */
(function (root) {
  const { Game, START_FEN, mFrom, mTo, mPromo, uci, WHITE } = root.Chess;
  const T = {
    en: { lessons: 'Lessons', endgames: 'Endgames', openings: 'Openings', back: 'Puzzles', done: '✓ Done', lessonNote: 'Short steps on the board, from the rook to the fork.', endNote: 'Play each ending against the computer at full strength. These games are not rated or kept in History.', openNote: 'Learn a line, then play your side of it from memory. An opening is done when you have practised all its lines.',
      step: 'Step {i} of {n}', right: 'Right!', wrong: 'Not that. Try again.', otherPiece: 'You may promote to that piece, but this step asks for another one. Try again.', next: 'Next', finish: 'Lesson finished.', nextLesson: 'Next lesson', again: 'Start again', start: 'Play it', goalWin: 'Goal: checkmate.', goalDraw: 'Goal: draw the game.', cancel: 'Cancel',
      demo: 'Show me how', fromHere: 'Try from here', lv1: 'Beginner', lv2: 'Intermediate', lv3: 'Advanced', demoStart: 'Press ▶ or › to watch.', keep: 'Keep playing', keepNote: 'Play on against the computer from here. Not rated and not kept in History.', strength: 'Strength', tick: '▶', pause: '❚❚',
      learn: 'Learn', practise: 'Practise', white: 'White', black: 'Black', you: 'You practise {c}.', yourMove: 'Your move.', main: 'The main move is {san}.', complete: 'Line complete!', show: 'Show the move', allLines: '🔀 All lines' },
    es: { lessons: 'Lecciones', endgames: 'Finales', openings: 'Aperturas', back: 'Ejercicios', done: '✓ Hecho', lessonNote: 'Pasos cortos en el tablero, de la torre al tenedor.', endNote: 'Juega cada final contra la computadora a máxima fuerza. Estas partidas no puntúan ni quedan en el Historial.', openNote: 'Aprende una línea y luego juega tu lado de memoria. Una apertura queda hecha cuando practicas todas sus líneas.',
      step: 'Paso {i} de {n}', right: '¡Correcto!', wrong: 'Esa no. Inténtalo otra vez.', otherPiece: 'Puedes coronar esa pieza, pero este paso pide otra. Inténtalo otra vez.', next: 'Siguiente', finish: 'Lección terminada.', nextLesson: 'Siguiente lección', again: 'Empezar de nuevo', start: 'Jugar', goalWin: 'Meta: dar jaque mate.', goalDraw: 'Meta: hacer tablas.', cancel: 'Cancelar',
      demo: 'Ver cómo se hace', fromHere: 'Probar desde aquí', lv1: 'Principiante', lv2: 'Intermedio', lv3: 'Avanzado', demoStart: 'Toca ▶ o › para verlo.', keep: 'Seguir jugando', keepNote: 'Sigue contra la computadora desde aquí. No puntúa ni queda en el Historial.', strength: 'Fuerza', tick: '▶', pause: '❚❚',
      learn: 'Aprender', practise: 'Practicar', white: 'blancas', black: 'negras', you: 'Practicas con las {c}.', yourMove: 'Tu turno.', main: 'La jugada principal es {san}.', complete: '¡Línea completa!', show: 'Ver la jugada', allLines: '🔀 Todas las líneas' }
  };
  const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k]);

  function init(api) {
    const { $, esc, host, makeBoard, prefs, LS, sheet, closeSheet, choosePromotion, scroller, leave, playDrill, playLine, levels, autoMs } = api;
    const D = root.TRAIN;
    const done = Object.assign({ lessons: {}, drills: {}, openings: {} }, LS.get('gmc2.train', {}));
    const save = () => LS.set('gmc2.train', done);
    // a tick earned when an opening had one line counts for its main line
    done.lines = done.lines || {};
    for (const id in done.openings) done.lines[id + ':main'] = true;
    const lineDone = (o, i) => !!done.lines[o.id + ':' + o.lines[i].id];
    const linesDone = (o) => o.lines.filter((_, i) => lineDone(o, i)).length;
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
    function lineMoves(line) {
      const g = new Game(START_FEN), list = [];
      for (const w of line.moves.split(' ')) {
        const legal = g.legal(), m = legal.find((x) => g.sanBase(x, legal).replace(/[+#]/g, '') === w.replace(/[+#]/g, ''));
        g.result = '*'; list.push({ m, san: g.play(m) });
      }
      return list;
    }
    // one of these lines, preferring the ones not practised yet
    function pick(o, among) {
      const left = among.filter((i) => !lineDone(o, i)), from = left.length ? left : among;
      return from[Math.floor(Math.random() * from.length)];
    }
    function openOpening(o, practise, line, all) {
      clearTimeout(timer);
      line = all ? pick(o, o.lines.map((_, i) => i)) : line || 0;
      P = { type: 'open', o, practise, line, all: !!all, list: lineMoves(o.lines[line]), at: 0, g: new Game(START_FEN), me: o.side === 'b' ? 1 : 0, sel: -1, targets: [], last: null, hint: null, over: false, wait: false, msg: '', tries: 0 };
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
      if (P.at >= P.list.length) { P.over = true; P.wait = false; done.lines[P.o.id + ':' + P.o.lines[P.line].id] = true; save(); Extras.play('good'); draw(); return; }
      if (P.g.turn === P.me) { P.wait = false; return; }
      P.wait = true;
      timer = setTimeout(() => { if (!visible) return; play(P.list[P.at].m); P.at++; P.wait = false; draw(); reply(); }, 600);
    }
    function tryOpening(m) {
      // with all lines, a move from another line that fits the game so far is just as good
      if (P.all && m !== P.list[P.at].m) {
        const played = P.list.slice(0, P.at).map((v) => v.san).concat(P.g.sanBase(m, P.g.legal())).join(' ').replace(/[+#]/g, '');
        const fits = P.o.lines.map((_, i) => i).filter((i) => (P.o.lines[i].moves.replace(/[+#]/g, '') + ' ').startsWith(played + ' '));
        if (fits.length) { P.line = pick(P.o, fits); P.list = lineMoves(P.o.lines[P.line]); }
      }
      const want = P.list[P.at];
      if (m !== want.m) {
        P.tries++; P.msg = 'wrong'; P.sel = -1; P.targets = []; Extras.play('bad');
        if (P.tries > 1) { P.msg = 'main'; P.hint = [mFrom(want.m), mTo(want.m)]; }
        draw(); return;
      }
      play(m); P.at++; P.tries = 0; P.msg = ''; draw(); reply();
    }

    /* ----- show me how (endgames) ----- */
    function openDemo(d) {
      clearTimeout(timer);
      const g = new Game(d.fen), me = g.turn, list = d.line.split(' ').map((u) => { const m = g.legal().find((x) => uci(x) === u); g.result = '*'; return { m, san: g.play(m) }; });
      P = { type: 'demo', d, list, me, at: 0, g: new Game(d.fen), auto: false, sel: -1, targets: [], last: null, hint: null };
      draw(); scroller().scrollTop = 0;
    }
    function seek(k, sound) {
      const at = Math.max(0, Math.min(P.list.length, k));
      P.g = new Game(P.d.fen); P.last = null;
      for (let i = 0; i < at; i++) { const m = P.list[i].m; P.g.result = '*'; P.g.play(m); P.last = [mFrom(m), mTo(m)]; }
      if (sound && at > P.at) Extras.forSan(P.list[at - 1].san);
      P.at = at; draw();
    }
    function tick() {
      if (!P || P.type !== 'demo' || !P.auto || !visible) return;
      seek(P.at + 1, true);
      if (P.at >= P.list.length) { P.auto = false; draw(); } else timer = setTimeout(tick, autoMs());
    }
    function auto() {
      clearTimeout(timer);
      P.auto = !P.auto;
      if (P.auto && P.at >= P.list.length) seek(0);
      draw();
      if (P.auto) timer = setTimeout(tick, 300);
    }
    function drawDemo() {
      const x = t(), d = P.d, notes = d.notes;
      // the latest note stays on screen until the next one
      const k = Math.max(-1, ...Object.keys(notes).map(Number).filter((n) => n <= P.at));
      const end = P.at >= P.list.length;
      host.innerHTML = head(x.endgames, esc(loc(d.title)))
        + `<div class="card" id="trNote"><p style="margin:0;line-height:1.45">${esc(k < 0 ? x.demoStart : notes[k][prefs.lang === 'es' ? 1 : 0])}</p></div><div id="trBoard"></div>
        <div class="navb five"><button data-k="0">|‹</button><button data-k="-1">‹</button><button id="trAuto">${P.auto ? x.pause : x.tick}</button><button data-k="1">›</button><button data-k="2">›|</button></div>
        <div class="row"><button class="primary" id="trHere"${end ? ' disabled' : ''}>${x.fromHere}</button></div>
        ${Extras.moveList(P.list.map((v) => v.san), P.at)}`;
      board = makeBoard($('#trBoard', host), () => {}); paint();
      $('#trBack', host).onclick = back;
      $('#trAuto', host).onclick = auto;
      const stop = () => { clearTimeout(timer); P.auto = false; };
      host.querySelectorAll('[data-k]').forEach((b) => b.onclick = () => { stop(); const n = +b.dataset.k; seek(n === 0 ? 0 : n === 2 ? P.list.length : P.at + n, n === 1); });
      host.querySelectorAll('.moves .mv').forEach((n) => n.onclick = () => { stop(); seek(+n.dataset.i); });
      // from the first position it is the normal drill; from later on it does not count as done
      $('#trHere', host).onclick = () => { stop(); playDrill(P.d, P.at ? P.g.pos.fen() : ''); };
      Extras.showCur(host);
    }

    /* ----- keep playing after an opening line ----- */
    function keepPlaying() {
      const x = t(), o = P.o, moves = P.list.map((v) => v.m);
      sheet(`<h2>${x.keep}</h2><p class="muted">${x.keepNote}</p><h3>${x.strength}</h3><div class="row" style="flex-wrap:wrap">${levels().map((n, i) => `<button data-lv="${i + 1}" style="flex:1 0 40%">${esc(n)}</button>`).join('')}</div><div class="row"><button id="no">${x.cancel}</button></div>`, (el) => {
        $('#no', el).onclick = closeSheet;
        el.querySelectorAll('[data-lv]').forEach((b) => b.onclick = () => { closeSheet(); playLine(o, moves, +b.dataset.lv); });
      });
    }

    /* ----- drawing ----- */
    const head = (title, right) => `<div class="row" style="align-items:center;margin-bottom:8px"><button id="trBack" style="flex:0 0 auto">‹ ${title}</button><b style="text-align:right">${right}</b></div>`;
    function drawList() {
      const x = t(), items = kind === 'lessons' ? D.LESSONS : kind === 'endgames' ? D.ENDGAMES : D.OPENINGS;
      const got = done[kind === 'endgames' ? 'drills' : kind];
      host.innerHTML = head(x.back, x[kind]) + `<p class="muted">${x[kind === 'lessons' ? 'lessonNote' : kind === 'endgames' ? 'endNote' : 'openNote']}</p>`
        + items.slice().sort((a, b) => (a.level || 0) - (b.level || 0)).map((it, i, all) => (it.level && (!i || all[i - 1].level !== it.level) ? `<h3 class="trlv">${x['lv' + it.level]}</h3>` : '') + `<button class="trrow" data-id="${it.id}"><span><b>${esc(loc(it.title))}</b>${kind === 'openings' ? `<small>${it.side === 'w' ? x.white : x.black} · 1. ${esc(it.moves.split(' ').slice(0, 2).join(' '))}</small>` : ''}</span><span class="pos">${kind === 'openings' ? (linesDone(it) === it.lines.length ? x.done : linesDone(it) ? linesDone(it) + '/' + it.lines.length + ' ›' : '›') : got[it.id] ? x.done : '›'}</span></button>`).join('');
      $('#trBack', host).onclick = leave;
      host.querySelectorAll('[data-id]').forEach((b) => b.onclick = () => {
        const it = items.find((v) => v.id === b.dataset.id);
        if (kind === 'lessons') openLesson(it, 0); else if (kind === 'openings') openOpening(it, false, Math.max(0, it.lines.findIndex((_, i) => !lineDone(it, i)))); else confirmDrill(it);
      });
    }
    function confirmDrill(d) {
      const x = t();
      sheet(`<h2>${esc(loc(d.title))}</h2><p><b>${d.goal === 'win' ? x.goalWin : x.goalDraw}</b></p><p class="muted">${esc(loc(d.hint))}</p><div class="row"><button id="no">${x.cancel}</button><button id="how">${x.demo}</button><button class="primary" id="yes">${x.start}</button></div>`, (el) => {
        $('#no', el).onclick = closeSheet;
        $('#how', el).onclick = () => { closeSheet(); openDemo(d); };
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
      const x = t(), o = P.o, want = P.list[P.at], line = o.lines[P.line];
      const msg = P.over ? x.complete : P.msg === 'wrong' ? x.wrong : P.msg === 'main' ? fill(x.main, { san: want.san }) : x.yourMove;
      // why the last move was played; in practice also the move before it, so your own reason is not lost to the reply
      const why = [];
      for (let i = Math.max(0, P.at - (P.practise ? 2 : 1)); i < P.at; i++) why.push(`<p style="margin:${why.length ? '8px' : '0'} 0 0;line-height:1.45"><b>${(i >> 1) + 1}${i % 2 ? '…' : '.'} ${esc(P.list[i].san)}</b> ${esc(loc(line.why[i]))}</p>`);
      const about = `<p style="margin:0;line-height:1.45">${esc(loc(o.idea))}</p><p class="muted" style="margin:6px 0 0">${fill(x.you, { c: o.side === 'w' ? x.white : x.black })}</p>`;
      host.innerHTML = head(x.openings, esc(loc(o.title)))
        + `<div class="row trlines">${o.lines.map((l, i) => `<button data-line="${i}" class="${!P.all && i === P.line ? 'on' : ''}">${lineDone(o, i) ? '✓ ' : ''}${esc(loc(l.title))}</button>`).join('')}${P.practise ? `<button id="trAll" class="${P.all ? 'on' : ''}">${x.allLines}</button>` : ''}</div>
        <div class="row seg" style="margin-bottom:6px"><button id="trLearn" class="${P.practise ? '' : 'on'}">${x.learn}</button><button id="trPractise" class="${P.practise ? 'on' : ''}">${x.practise}</button></div>
        <div id="trBoard"></div>
        ${P.practise ? `<div class="card" id="trWhy"><b class="${P.msg === 'wrong' ? 'neg' : P.over ? 'pos' : ''}">${msg}</b>${why.length ? `<div style="margin-top:8px">${why.join('')}</div>` : ''}</div>
          <div class="row"><button id="trAgain">${x.again}</button>${P.over ? '' : `<button id="trShow">${x.show}</button>`}</div>`
          : `<div class="navb"><button data-k="0">|‹</button><button data-k="-1">‹</button><button data-k="1">›</button><button data-k="2">›|</button></div>
          <div class="card" id="trWhy">${why.length ? why.join('') : about}</div>`}
        ${P.at >= P.list.length ? `<div class="row"><button class="primary" id="trKeep">${x.keep}</button></div>` : ''}
        ${Extras.moveList((P.practise ? P.list.slice(0, P.at) : P.list).map((v) => v.san), P.at)}`;
      const bar = $('.trlines', host), on = $('.trlines .on', host);
      if (on) bar.scrollLeft = on.offsetLeft - bar.offsetLeft - 40;
      board = makeBoard($('#trBoard', host), onTap); paint();
      $('#trBack', host).onclick = back;
      const kp = $('#trKeep', host); if (kp) kp.onclick = keepPlaying;
      host.querySelectorAll('[data-line]').forEach((b) => b.onclick = () => {
        const i = +b.dataset.line;
        openOpening(o, P.practise, i);
        if (!P.practise) goTo(o.lines[i].share);                 // start where this line leaves the main one
      });
      const al = $('#trAll', host); if (al) al.onclick = () => openOpening(o, true, 0, true);
      $('#trLearn', host).onclick = () => openOpening(o, false, P.line);
      $('#trPractise', host).onclick = () => openOpening(o, true, P.line);
      const a = $('#trAgain', host); if (a) a.onclick = () => openOpening(o, true, P.line, P.all);
      const sh = $('#trShow', host); if (sh) sh.onclick = () => { if (P.wait || !want) return; P.msg = 'main'; P.hint = [mFrom(want.m), mTo(want.m)]; draw(); };
      host.querySelectorAll('[data-k]').forEach((b) => b.onclick = () => { const k = +b.dataset.k; goTo(k === 0 ? 0 : k === 2 ? P.list.length : P.at + k); });
      host.querySelectorAll('.moves .mv').forEach((n) => n.onclick = () => { if (!P.practise) goTo(+n.dataset.i); });
      Extras.showCur(host);
    }
    function draw() {
      if (!visible) return;
      if (!P) drawList(); else if (P.type === 'lesson') drawLesson(); else if (P.type === 'demo') drawDemo(); else drawOpening();
    }
    // from a lesson or an opening to its list; false when already on the list
    function back() {
      if (!P) return false;
      clearTimeout(timer); P = null; draw(); scroller().scrollTop = 0; return true;
    }

    return {
      open(k) { kind = k; P = null; clearTimeout(timer); },
      show() { visible = true; draw(); if (P && P.type === 'open' && P.practise && !P.over) reply(); },
      hide() { visible = false; clearTimeout(timer); if (P && P.type === 'demo') P.auto = false; },
      redraw: draw, back,
      entry() { const x = t(); return `<div class="row" style="margin-bottom:10px">${['lessons', 'endgames', 'openings'].map((k) => `<button data-train="${k}">${{ lessons: '🎓', endgames: '♔', openings: '📖' }[k]} ${x[k]}</button>`).join('')}</div>`; },
      drillDone(id) { done.drills[id] = true; save(); }
    };
  }
  root.Train = { init };
})(typeof self !== 'undefined' ? self : this);
