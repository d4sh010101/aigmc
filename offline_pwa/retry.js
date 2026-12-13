/* "Retry your mistakes": after a game is analysed, each mistake is set up again and you look for a better move.
   app.js chooses the positions; this page runs them. */
(function (root) {
  const { Game, mFrom, mTo, mPromo, uci, WHITE } = root.Chess;
  const T = {
    en: { title: 'Your mistakes', of: '{i} of {n}', find: '{c} to move. You played {san}. Find something better.', white: 'White', black: 'Black', good: 'Yes! {san} is the best move.', also: 'Good: {san} is nearly as good as {best}.', again: 'Not good enough. Try again.', thinking: 'Checking…', shown: 'The best move was {san}.', show: 'Show the answer', next: 'Next', done: 'Done. You solved {s} of {n}.', back: 'Game review' },
    es: { title: 'Tus errores', of: '{i} de {n}', find: 'Juegan las {c}. Jugaste {san}. Busca algo mejor.', white: 'blancas', black: 'negras', good: '¡Sí! {san} es la mejor jugada.', also: 'Bien: {san} es casi tan buena como {best}.', again: 'No es suficiente. Inténtalo otra vez.', thinking: 'Comprobando…', shown: 'La mejor jugada era {san}.', show: 'Ver la respuesta', next: 'Siguiente', done: 'Listo. Resolviste {s} de {n}.', back: 'Repaso' }
  };
  const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k]);

  function init(api) {
    const { $, esc, host, makeBoard, prefs, sheet, closeSheet, pieceText, scroller, evaluate, leave } = api;
    let list = [], startFen = '', moves = [], P = null, board = null, visible = false, token = 0, solved = 0;
    const t = () => T[prefs.lang] || T.en;

    /* items: { ply, best (move), score (engine score of that position, side to move) } */
    function start(game, items) { startFen = game.startFen; moves = game.moves; list = items; solved = 0; load(0); }
    function load(k) {
      token++;
      if (k >= list.length) { P = { k, done: true }; return; }
      const it = list[k], g = new Game(startFen);
      for (let i = 0; i < it.ply; i++) { g.result = '*'; g.play(moves[i]); }
      g.result = '*';
      const legal = g.legal(), sanOf = (m) => g.sanBase(m, legal);
      P = { k, it, g, me: g.turn, played: sanOf(moves[it.ply]), best: sanOf(it.best), sel: -1, targets: [], msg: 'find', over: false, busy: false, shownMove: null, v: {} };
    }
    async function tryMove(m) {
      const it = P.it;
      if (m === it.best) { win('good', m); return; }
      const tok = token; P.busy = true; P.msg = 'thinking'; P.sel = -1; P.targets = []; draw();
      let ok = false;
      try {
        const line = moves.slice(0, it.ply).concat(m);
        ok = -(await evaluate(startFen, line)) >= it.score - 40;     // within 40 hundredths of a pawn of the best
      } catch (e) { /* no answer from the engine: count it as a miss */ }
      if (tok !== token) return;
      P.busy = false;
      if (ok) { win('also', m); return; }
      P.msg = 'again'; Extras.play('bad'); draw();
    }
    function finishOne(msg, m) {
      const legal = P.g.legal();
      P.v = { san: P.g.sanBase(m, legal), best: P.best };
      P.msg = msg; P.over = true; P.sel = -1; P.targets = []; P.shownMove = m; P.g.result = '*'; P.g.play(m); draw();
    }
    function win(msg, m) { solved++; finishOne(msg, m); Extras.play('good'); }
    function onTap(sq) {
      if (!P || P.done || P.over || P.busy) return;
      const cands = P.targets.filter((m) => mTo(m) === sq);
      if (P.sel >= 0 && cands.length) {
        if (cands.length > 1 && mPromo(cands[0])) {
          sheet(`<div class="row">${cands.slice().sort((a, b) => mPromo(b) - mPromo(a)).map((m) => `<button data-u="${uci(m)}" style="font-size:2.4rem">${pieceText(prefs.pieces | 0, mPromo(m) | (P.me << 3))}</button>`).join('')}</div>`, (el) => {
            el.querySelectorAll('[data-u]').forEach((b) => b.onclick = () => { closeSheet(); tryMove(cands.find((m) => uci(m) === b.dataset.u)); });
          });
          return;
        }
        tryMove(cands[0]); return;
      }
      const p = P.g.pos.b[sq];
      if (p && (p >> 3) === P.me) { P.sel = sq; P.targets = P.g.legal().filter((m) => mFrom(m) === sq); }
      else { P.sel = -1; P.targets = []; }
      paint();
    }
    function paint() {
      if (!board || !P || P.done) return;
      const pos = P.g.pos;
      board.render({ b: pos.b, last: P.shownMove != null ? [mFrom(P.shownMove), mTo(P.shownMove)] : null, check: pos.inCheck() ? pos.king[pos.side] : -1, flipped: P.me !== WHITE, sel: P.sel, targets: prefs.legal ? new Set(P.targets.map(mTo)) : null });
    }
    function draw() {
      if (!visible || !P) return;
      const x = t();
      const head = `<div class="row" style="align-items:center;margin-bottom:8px"><button id="rtBack" style="flex:0 0 auto">‹ ${x.back}</button><b style="text-align:right">${x.title}${P.done ? '' : ' · ' + fill(x.of, { i: P.k + 1, n: list.length })}</b></div>`;
      if (P.done) {
        host.innerHTML = head + `<div class="card"><b>${fill(x.done, { s: solved, n: list.length })}</b></div>`;
        $('#rtBack', host).onclick = leave;
        return;
      }
      const msg = fill(x[P.msg], P.msg === 'find' ? { c: P.me === WHITE ? x.white : x.black, san: esc(P.played) } : { san: esc(P.v.san || ''), best: esc(P.v.best || '') });
      host.innerHTML = head + `<div id="rtBoard"></div><div class="card"><b class="${P.msg === 'again' ? 'neg' : P.over && P.msg !== 'shown' ? 'pos' : ''}">${msg}</b></div>
        ${P.over ? `<button class="primary" id="rtNext" style="width:100%">${x.next} ›</button>` : `<button id="rtShow" style="width:100%"${P.busy ? ' disabled' : ''}>${x.show}</button>`}`;
      board = makeBoard($('#rtBoard', host), onTap);
      paint();
      $('#rtBack', host).onclick = leave;
      const n = $('#rtNext', host); if (n) n.onclick = () => { load(P.k + 1); draw(); scroller().scrollTop = 0; };
      const s = $('#rtShow', host); if (s) s.onclick = () => finishOne('shown', P.it.best);
    }
    return { start, show() { visible = true; draw(); }, hide() { visible = false; token++; if (P && P.busy) { P.busy = false; P.msg = 'find'; } }, redraw: draw };
  }
  root.Retry = { init };
})(typeof self !== 'undefined' ? self : this);
