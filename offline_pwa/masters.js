'use strict';
/* Learn from famous games: step through a game, or play the winner's side and guess each move.
   The games are in masters-data.js. app.js passes in its helpers. */
(function (root) {
  const { Game, mFrom, mTo, mPromo, uci, START_FEN, WHITE, BLACK } = Chess;

  const T = {
    en: {
      title: 'Famous games', open: 'Learn from famous games', sub: 'Play the winner’s side and guess each move.', back: 'Puzzles', list: 'All games',
      guess: 'Guess the moves', watch: 'Just watch', as: 'You play {c}, from move {n}.', white: 'White', black: 'Black', best: 'Your best: {p}%',
      your: 'Your move. What was played?', theirs: '…', again: 'Not the move played. Try once more.', right: 'Yes, {m} was played.',
      second: 'Found it: {m}.', strong: 'Your move {a} looks about as good to the engine. The move played was {m}.', shown: 'The move played was {m}.',
      show: 'Show the move', score: 'Score', move: 'Move {n}', over: 'End of the game', done: 'You scored {p}%', points: '{a} of {b} points', restart: 'Start again',
      start: 'Press › to begin.', turn: 'Your move.',
      add: 'Open a game from a file', resources: 'See User Guide for game resources', addNote: 'Choose a PGN file, or paste the game below. Save it to keep it in your list (up to {n}, on this phone only), or play it without saving.', file: 'Choose a file', nameIt: 'Name (optional)', ana: 'Analyze', addBtn: 'Save', once: 'Play without saving', keep: 'Save', notSaved: 'Not saved (gone when you close the app)', saved: 'Saved', cancel: 'Cancel',
      yours: 'Your games', added: '{n} added', bad: '{n} could not be read', none: 'No game could be read.', big: 'That file is too big.', full: 'You already have {n} games. Delete one first.',
      del: 'Delete', delAsk: 'Delete this game?', guessW: 'Guess White', guessB: 'Guess Black', from: 'Guessing from move {n}.', thinking: 'Checking your move…', result: 'Result {r}'
    },
    es: {
      title: 'Partidas famosas', open: 'Aprende con partidas famosas', sub: 'Juega con el bando ganador y adivina cada jugada.', back: 'Ejercicios', list: 'Todas las partidas',
      guess: 'Adivinar las jugadas', watch: 'Solo mirar', as: 'Juegas con las {c}, desde la jugada {n}.', white: 'blancas', black: 'negras', best: 'Tu mejor: {p}%',
      your: 'Te toca. ¿Qué se jugó?', theirs: '…', again: 'No fue esa. Inténtalo una vez más.', right: 'Sí, se jugó {m}.',
      second: 'La encontraste: {m}.', strong: 'Tu jugada {a} le parece casi igual de buena al motor. Se jugó {m}.', shown: 'Se jugó {m}.',
      show: 'Ver la jugada', score: 'Puntos', move: 'Jugada {n}', over: 'Fin de la partida', done: 'Has sacado {p}%', points: '{a} de {b} puntos', restart: 'Empezar de nuevo',
      start: 'Pulsa › para empezar.', turn: 'Te toca.',
      add: 'Abrir una partida desde un archivo', resources: 'Ver en la Guía de usuario dónde conseguir partidas', addNote: 'Elige un archivo PGN o pega la partida abajo. Guárdala para tenerla en tu lista (hasta {n}, solo en este teléfono) o juégala sin guardar.', file: 'Elegir archivo', nameIt: 'Nombre (opcional)', ana: 'Analizar', addBtn: 'Guardar', once: 'Jugar sin guardar', keep: 'Guardar', notSaved: 'Sin guardar (desaparecen al cerrar la app)', saved: 'Guardada', cancel: 'Cancelar',
      yours: 'Tus partidas', added: '{n} añadidas', bad: '{n} no se pudieron leer', none: 'No se pudo leer ninguna partida.', big: 'Ese archivo es demasiado grande.', full: 'Ya tienes {n} partidas. Borra una primero.',
      del: 'Borrar', delAsk: '¿Borrar esta partida?', guessW: 'Adivinar blancas', guessB: 'Adivinar negras', from: 'Adivinas desde la jugada {n}.', thinking: 'Comprobando tu jugada…', result: 'Resultado {r}'
    }
  };

  const OWN_MAX = 20;

  function init(api) {
    const { $, esc, host, makeBoard, prefs, LS, sheet, choosePromotion, closeSheet, pieceText, scroller, evaluate, leave, resources, toast } = api;
    let own = LS.get('gmc2.gmown', []), temp = [];          // temp: opened without saving, forgotten when the app closes
    const at = { temp: '', own: '' };                         // the game each picker is showing
    const L = () => T[prefs.lang] || T.en;
    const fill = (s, v) => s.replace(/\{(\w)\}/g, (_, k) => v[k]);
    const loc = (o) => o[prefs.lang] || o.en;
    const best = LS.get('gmc2.gm', {});
    let P = null, board = null, visible = false, timer = 0, token = 0;

    /* every move of a game, worked out once: the move, how it is written and the colour that made it */
    function unroll(g) {
      const game = new Game(START_FEN), list = [];
      if (g.own) {                              // a game from a file is kept as moves already checked
        for (const m of g.moves) { game.result = '*'; list.push({ m, san: game.play(m) }); }
        return list;
      }
      for (const w of g.moves.split(/\s+/)) {
        if (!w || /^\d+\.$/.test(w) || /^(1-0|0-1|1\/2-1\/2)$/.test(w)) continue;
        const legal = game.legal(), want = w.replace(/[+#]/g, '');
        const m = legal.find((x) => game.sanBase(x, legal).replace(/[+#]/g, '') === want);
        game.result = '*';
        list.push({ m, san: game.play(m) });
      }
      return list;
    }
    const keyOf = (i) => `${Math.floor(i / 2) + 1}${i % 2 ? 'b' : 'w'}`;
    const label = (i) => `${Math.floor(i / 2) + 1}${i % 2 ? '…' : '.'} ${P.moves[i].san}`;
    const me = () => (P.side === 'w' ? 0 : 1);
    const myTurn = () => P.guess && P.at < P.moves.length && P.at % 2 === me() && Math.floor(P.at / 2) + 1 >= P.g.from;

    function open(g, guess, side) {
      clearTimeout(timer); token++;
      P = { g, guess, side: side || g.side || 'w', moves: unroll(g), at: 0, pos: new Game(START_FEN), last: null, sel: -1, targets: [], tries: 0, points: 0, max: 0, msg: guess ? '' : 'start', vars: {}, busy: false };
      draw(); scroller().scrollTop = 0;
      if (guess) schedule(600);
    }
    function forward() {
      const mv = P.moves[P.at]; P.pos.result = '*'; P.pos.play(mv.m);
      P.last = [mFrom(mv.m), mTo(mv.m)]; P.at++; P.sel = -1; P.targets = []; P.tries = 0;
      Extras.forSan(mv.san);
    }
    function back() { if (!P.at) return; P.pos.undo(); P.at--; const m = P.at ? P.moves[P.at - 1].m : 0; P.last = m ? [mFrom(m), mTo(m)] : null; }
    /* in guessing mode the other side, and the opening moves, play themselves */
    const gap = () => (prefs.autoSec || 1) * 1000;
    // watch mode played automatically, one move every `gap`
    function autoStop() { if (P && P.auto) { P.auto = false; clearTimeout(timer); } }
    function autoTick() {
      clearTimeout(timer);
      if (!P || !P.auto || !visible) return;
      timer = setTimeout(() => {
        if (P.at < P.moves.length) forward();
        if (P.at >= P.moves.length) P.auto = false;
        P.msg = ''; draw(); autoTick();
      }, gap());
    }
    function schedule(ms) {
      clearTimeout(timer);
      if (!P || !P.guess || !visible) return;
      if (P.at >= P.moves.length) { finish(); return; }
      if (myTurn()) { if (P.msg === '') { P.msg = 'your'; draw(); } return; }
      timer = setTimeout(() => {
        forward();
        if (myTurn()) { if (!P.msg || P.msg === 'theirs') P.msg = 'your'; }
        draw(); schedule(gap());
      }, ms);
    }
    function finish() {
      if (P.over) return;
      P.over = true;
      const pct = P.max ? Math.round(P.points / P.max * 100) : 0;
      if (pct > (best[P.g.id] || 0)) { best[P.g.id] = pct; if (!temp.includes(P.g)) LS.set('gmc2.gm', best); }
      draw();
    }
    /* the player's move is settled: score it, put the move really played on the board, carry on */
    function settle(points, msg, vars) {
      P.points += points; P.max += 3; P.msg = msg; P.vars = vars || {}; P.busy = false;
      forward(); draw(); schedule(gap());
    }

    async function tryMove(m) {
      const want = P.moves[P.at], first = !P.tries;
      if (m === want.m) { settle(first ? 3 : 1, first ? 'right' : 'second', { m: want.san }); return; }
      const g = new Game(P.pos.pos.fen()), legal = g.legal(), x = legal.find((y) => uci(y) === uci(m));
      const san = x ? g.play(x) : '';
      if (first) {                              // is it a good move all the same? Ask the engine about both
        P.busy = true; P.msg = 'thinking'; P.sel = -1; P.targets = []; draw();
        const tok = token, line = P.moves.slice(0, P.at).map((v) => v.m);
        let ok = false;
        try {
          const played = await evaluate(line.concat(want.m)), guessed = await evaluate(line.concat(m));
          ok = -guessed >= -played - 30;        // both scores are from the other side's view
        } catch (e) { /* no engine answer: treat it as a miss */ }
        if (tok !== token || !P.busy) return;
        P.busy = false;
        if (ok) { settle(2, 'strong', { a: san, m: want.san }); return; }
        P.tries = 1; P.msg = 'again'; P.vars = {}; Extras.play('bad'); draw(); return;
      }
      Extras.play('bad'); settle(0, 'shown', { m: want.san });
    }

    function onTap(sq) {
      if (!P || P.over || P.busy || !myTurn()) return;
      const cands = P.targets.filter((m) => mTo(m) === sq);
      if (P.sel >= 0 && cands.length) {
        const at = P;
        if (cands.length > 1 && mPromo(cands[0])) choosePromotion(cands, me(), (m) => { if (P === at && !P.over && !P.busy) tryMove(m); });
        else tryMove(cands[0]);
        return;
      }
      const p = P.pos.pos.b[sq];
      if (p && (p >> 3) === me()) { P.sel = sq; P.targets = P.pos.legal().filter((m) => mFrom(m) === sq); }
      else { P.sel = -1; P.targets = []; }
      paint();
    }

    function paint() {
      if (!board || !P) return;
      const pos = P.pos.pos;
      board.render({ b: pos.b, last: P.last, check: pos.inCheck() ? pos.king[pos.side] : -1, flipped: P.side === 'b', sel: P.sel, targets: prefs.legal ? new Set(P.targets.map(mTo)) : null });
    }

    const endOf = (g) => (g.own ? g.result : g.moves.split(' ').pop());
    function addGames(text, keep, title) {
      const t = L(), room = keep ? OWN_MAX - own.length : OWN_MAX;
      if (room < 1) { toast(fill(t.full, { n: OWN_MAX })); return false; }
      const r = Extras.parsePgn(text, room);
      const good = r.games.filter((x) => x.startFen === START_FEN), bad = r.bad + r.games.length - good.length;
      if (!good.length) { toast(t.none); return false; }
      let id = Date.now();
      const made = good.map((x, i) => ({ id: 'own' + id++, own: true, name: title ? (good.length > 1 ? `${title} ${i + 1}` : title) : '', white: x.white, black: x.black, result: x.result, event: x.event, year: x.year, moves: x.moves,
        side: x.result === '1-0' ? 'w' : x.result === '0-1' ? 'b' : '', from: x.moves.length > 12 ? 5 : 1 }));
      if (keep) { own = made.concat(own); LS.set('gmc2.gmown', own); } else temp = made.concat(temp);
      at[keep ? 'own' : 'temp'] = made[0].id;
      toast(fill(t.added, { n: made.length }) + (bad ? ' · ' + fill(t.bad, { n: bad }) : ''));
      return true;
    }
    function keepGame(id) {
      const g = temp.find((x) => x.id === id);
      if (!g) return;
      if (own.length >= OWN_MAX) { toast(fill(L().full, { n: OWN_MAX })); return; }
      temp = temp.filter((x) => x !== g); own.unshift(g); at.own = g.id; LS.set('gmc2.gmown', own); LS.set('gmc2.gm', best); toast(L().saved); draw();
    }
    function addSheet() {
      const t = L();
      sheet(`<h2>📥 ${t.add}</h2><p class="muted">${fill(t.addNote, { n: OWN_MAX })}</p>
        <textarea id="gmPgn" rows="7" style="width:100%;box-sizing:border-box;padding:10px;border-radius:10px;border:1px solid var(--border);background:var(--card2);color:inherit;font:.8rem ui-monospace,Menlo,monospace" placeholder="1. e4 e5 2. Nf3 …" spellcheck="false"></textarea>
        <p style="margin:8px 0"><button id="gmFile" style="width:100%">${t.file}</button></p><input type="file" id="gmPick" hidden>
        <label class="muted" for="gmName">${t.nameIt}</label><input id="gmName" maxlength="40" autocomplete="off" style="width:100%;box-sizing:border-box;margin:4px 0 10px;padding:10px;border-radius:10px;border:1px solid var(--border);background:var(--card2);color:inherit;font-size:1rem">
        <div class="row"><button id="gmOnce">▶ ${t.once}</button><button class="primary" id="yes">💾 ${t.addBtn}</button></div>
        <p style="margin:8px 0 0"><button id="no" style="width:100%">${t.cancel}</button></p>`, (el) => {
        $('#no', el).onclick = closeSheet;
        $('#gmFile', el).onclick = () => $('#gmPick', el).click();
        $('#gmPick', el).onchange = (ev) => {
          const f = ev.target.files && ev.target.files[0]; if (!f) return;
          if (f.size > 500000) { toast(t.big); return; }
          f.text().then((x) => { $('#gmPgn', el).value = x; }, () => toast(t.none));
        };
        const add = (keep) => () => { if (addGames($('#gmPgn', el).value, keep, $('#gmName', el).value.trim())) { closeSheet(); draw(); showAdded(keep); } };
        $('#gmOnce', el).onclick = add(false);
        $('#yes', el).onclick = add(true);
      });
    }
    function showAdded(keep) { const h = host.querySelector(keep ? '#gmYours' : '#gmTemp'); if (h) h.scrollIntoView({ block: 'start' }); }
    // opens the game on the review screen; a finished analysis is kept with the game
    function analyseGame(id) {
      const g = temp.concat(own, root.MASTERS).find((x) => x.id === id);
      if (!g) return;
      const line = unroll(g);                   // a built-in game is kept as text; its result is the winner's side
      api.analyse({ id: g.id, white: g.white === '?' ? L().white : g.white, black: g.black === '?' ? L().black : g.black, result: g.result || (g.side === 'b' ? '0-1' : '1-0'),
        startFen: START_FEN, moves: line.map((x) => x.m), sans: line.map((x) => x.san), human: g.side === 'b' ? 1 : 0, review: g.review || null,
        onReview: (review) => { g.review = review; if (own.includes(g)) LS.set('gmc2.gmown', own); } });
    }
    function removeSheet(id) {
      const t = L();
      sheet(`<h2>${t.del}</h2><p class="muted">${t.delAsk}</p><div class="row"><button id="no">${t.cancel}</button><button class="danger" id="yes">${t.del}</button></div>`, (el) => {
        $('#no', el).onclick = closeSheet;
        $('#yes', el).onclick = () => { own = own.filter((g) => g.id !== id); temp = temp.filter((g) => g.id !== id); delete best[id]; LS.set('gmc2.gmown', own); LS.set('gmc2.gm', best); closeSheet(); draw(); };
      });
    }
    // a file without player names says '?': show the colour instead
    const players = (g) => `${g.white === '?' ? L().white : g.white} – ${g.black === '?' ? L().black : g.black}`;
    const names = (g) => g.name || players(g);
    function ownCard(g, t) {
      const colour = g.side === 'b' ? t.black : t.white, from = g.side ? fill(t.as, { c: colour, n: g.from }) : fill(t.from, { n: g.from });
      const btn = (side, text, primary) => `<button${primary ? ' class="primary"' : ''} data-guess="${g.id}" data-side="${side}">${text}</button>`;
      return `<div class="card gmcard"><b>${esc(names(g))}</b>
        ${g.name && (g.white !== '?' || g.black !== '?') ? `<div class="muted">${esc(players(g))}</div>` : ''}
        <div class="muted">${esc([g.event, g.year, g.result === '*' ? '' : g.result].filter(Boolean).join(' · '))}</div>
        <div class="muted">${from}${best[g.id] != null ? ` · <span class="pos">${fill(t.best, { p: best[g.id] })}</span>` : ''}</div>
        <div class="row" style="margin-top:8px"><button data-watch="${g.id}">${t.watch}</button>${g.side ? btn(g.side, t.guess, true) : btn('w', t.guessW) + btn('b', t.guessB)}</div>
        <p style="margin:8px 0 0;text-align:right"><button data-ana="${g.id}">🔍 ${t.ana}</button> ${temp.includes(g) ? `<button data-keep="${g.id}">💾 ${t.keep}</button> ` : ''}<button data-del="${g.id}">🗑 ${t.del}</button></p></div>`;
    }

    /* one game at a time, scrolled up and down; the arrows do the same */
    const wheel = (key, list, t) => `<div class="gmwheel" data-wheel="${key}">${list.length > 1 ? '<button type="button" class="gmarrow" data-dir="-1" aria-label="▲">▲</button>' : ''}
      <div class="gmscroll">${list.map((g) => ownCard(g, t)).join('')}</div>${list.length > 1 ? `<button type="button" class="gmarrow" data-dir="1" aria-label="▼">▼</button><div class="gmpos muted"></div>` : ''}</div>`;
    function wireWheel(key, list) {
      const box = host.querySelector(`[data-wheel="${key}"]`);
      if (!box) return;
      const scroll = box.querySelector('.gmscroll'), pos = box.querySelector('.gmpos'), step = () => scroll.children[0].offsetHeight;
      const index = () => Math.max(0, Math.min(list.length - 1, Math.round(scroll.scrollTop / step())));
      const mark = () => {
        const i = index(); at[key] = list[i].id;
        if (pos) pos.textContent = `${i + 1} / ${list.length}`;
        box.querySelectorAll('.gmarrow').forEach((b) => { b.disabled = +b.dataset.dir < 0 ? i === 0 : i === list.length - 1; });
      };
      scroll.scrollTop = Math.max(0, list.findIndex((g) => g.id === at[key])) * step();
      scroll.onscroll = mark; mark();
      box.querySelectorAll('.gmarrow').forEach((b) => b.onclick = () => scroll.scrollTo({ top: (index() + +b.dataset.dir) * step(), behavior: 'smooth' }));
    }

    function drawList() {
      const t = L();
      host.innerHTML = `<div class="row" style="align-items:center;margin-bottom:8px"><button id="gmBack" style="flex:0 0 auto">‹ ${t.back}</button><b style="text-align:right">${t.title}</b></div>
        <p class="muted">${t.sub}</p><p style="margin:0 0 10px"><a href="#" id="gmRes" class="gmres">📖 ${t.resources} ›</a></p>` + root.MASTERS.map((g) => `<div class="card gmcard">
          <b>${esc(loc(g.title))}</b><div class="muted">${esc(g.white)} – ${esc(g.black)} · ${esc(loc(g.place))} ${g.year}</div>
          <p>${esc(loc(g.intro))}</p>
          <div class="muted">${fill(t.as, { c: g.side === 'w' ? t.white : t.black, n: g.from })}${best[g.id] != null ? ` · <span class="pos">${fill(t.best, { p: best[g.id] })}</span>` : ''}</div>
          <div class="row" style="margin-top:8px"><button data-watch="${g.id}">${t.watch}</button><button class="primary" data-guess="${g.id}">${t.guess}</button></div>
          <p style="margin:8px 0 0"><button data-ana="${g.id}" style="width:100%">🔍 ${t.ana}</button></p></div>`).join('')
        + `<p style="margin:0 0 10px"><button id="gmAdd" style="width:100%">📥 ${t.add}</button></p>`
        + (temp.length ? `<h3 id="gmTemp">${t.notSaved}</h3>` + wheel('temp', temp, t) : '')
        + (own.length ? `<h3 id="gmYours">${t.yours}</h3>` + wheel('own', own, t) : '');
      $('#gmBack', host).onclick = leave;
      $('#gmAdd', host).onclick = addSheet;
      $('#gmRes', host).onclick = (e) => { e.preventDefault(); resources(); };
      wireWheel('temp', temp); wireWheel('own', own);
      host.querySelectorAll('[data-del]').forEach((b) => b.onclick = () => removeSheet(b.dataset.del));
      host.querySelectorAll('[data-ana]').forEach((b) => b.onclick = () => analyseGame(b.dataset.ana));
      host.querySelectorAll('[data-keep]').forEach((b) => b.onclick = () => keepGame(b.dataset.keep));
      const by = (id) => root.MASTERS.concat(temp, own).find((g) => g.id === id);
      host.querySelectorAll('[data-watch]').forEach((b) => b.onclick = () => open(by(b.dataset.watch), false));
      host.querySelectorAll('[data-guess]').forEach((b) => b.onclick = () => open(by(b.dataset.guess), true, b.dataset.side));
    }

    function draw() {
      if (!visible) return;
      if (!P) { drawList(); return; }
      const t = L(), g = P.g, notesOf = g.notes || {}, title = g.own ? names(g) : loc(g.title), pct = P.max ? Math.round(P.points / P.max * 100) : 0;
      const notes = [P.at - 2, P.at - 1].filter((i) => i >= 0 && notesOf[keyOf(i)]).map((i) => `<p><b>${esc(label(i))}</b> ${esc(loc(notesOf[keyOf(i)]))}</p>`).join('');
      const say = P.over && P.guess ? `${fill(t.done, { p: pct })} · ${fill(t.points, { a: P.points, b: P.max })}`
        : P.msg ? fill(t[P.msg], P.vars) : (P.guess ? t.theirs : '');
      const tone = P.msg === 'again' || P.msg === 'shown' ? 'neg' : P.msg === 'right' || P.msg === 'second' || P.msg === 'strong' ? 'pos' : '';
      host.innerHTML = `<div class="row" style="align-items:center;margin-bottom:8px"><button id="gmList" style="flex:0 0 auto">‹ ${t.list}</button><b style="text-align:right">${esc(title)}</b></div>
        <div class="status" style="margin:0"><span>${P.at ? esc(label(P.at - 1)) : esc(g.own ? names(g) : g.white + ' – ' + g.black)}</span>${P.guess ? `<span class="muted" style="margin-left:auto">${t.score} ${P.points}/${P.max}</span>` : ''}</div>
        <div id="gmBoard"></div>
        ${P.guess ? '' : `<div class="navb five"><button id="gmFirst">|‹</button><button id="gmPrev">‹</button><button id="gmPlay" class="primary" aria-label="play">${P.auto ? '❚❚' : '▶'}</button><button id="gmNext">›</button><button id="gmLast">›|</button></div>`}
        ${Extras.moveList((P.guess ? P.moves.slice(0, P.at) : P.moves).map((m) => m.san), P.at)}
        ${say ? `<div class="card" style="margin-top:8px"><b class="${tone}">${esc(say)}</b>${!P.over && myTurn() && !['your', 'again', 'thinking'].includes(P.msg) ? `<div>${t.turn}</div>` : ''}</div>` : ''}
        ${notes ? `<div class="card gmnote">${notes}</div>` : ''}
        ${P.at >= P.moves.length ? `<p class="muted">${t.over} · ${fill(t.result, { r: endOf(g) })}</p>` : ''}
        ${P.guess ? `<div class="row" style="margin-top:8px"><button id="gmAgain">${t.restart}</button>${!P.over && myTurn() ? `<button id="gmShow"${P.busy ? ' disabled' : ''}>${t.show}</button>` : ''}</div>` : ''}`;
      board = makeBoard($('#gmBoard', host), P.guess ? onTap : null);
      paint();
      $('#gmList', host).onclick = () => { closeGame(); scroller().scrollTop = 0; };
      const on = (id, fn) => { const n = $(id, host); if (n) n.onclick = fn; };
      on('#gmAgain', () => open(g, true, P.side));
      on('#gmShow', () => { if (!P.busy && myTurn()) settle(0, 'shown', { m: P.moves[P.at].san }); });
      const step = (fn) => () => { autoStop(); fn(); P.msg = P.at ? '' : 'start'; draw(); };
      on('#gmPlay', () => {
        if (P.auto) { autoStop(); draw(); return; }
        if (P.at >= P.moves.length) while (P.at) back();          // at the end: from the start again
        P.auto = true; P.msg = ''; draw(); autoTick();
      });
      on('#gmFirst', step(() => { while (P.at) back(); }));
      on('#gmPrev', step(back));
      on('#gmNext', step(() => { if (P.at < P.moves.length) forward(); }));
      on('#gmLast', step(() => { while (P.at < P.moves.length) forward(); }));
      if (!P.guess) host.querySelectorAll('.moves .mv').forEach((n) => n.onclick = step(() => { const k = +n.dataset.i; while (P.at > k) back(); while (P.at < k) forward(); }));
      Extras.showCur(host);
    }
    function closeGame() { clearTimeout(timer); token++; P = null; board = null; draw(); }

    return {
      show() { visible = true; if (P && P.busy) { P.busy = false; P.msg = 'your'; } draw(); if (P) schedule(800); },
      hide() { autoStop(); visible = false; clearTimeout(timer); token++; },
      redraw() { if (visible) draw(); },
      title: () => L().title,
      back() { if (!P) return false; closeGame(); return true; },
      entry() { return `<button id="gmOpen" style="width:100%;margin-bottom:10px">🏛 ${L().open}</button>`; }
    };
  }

  root.Masters = { init };
})(typeof self !== 'undefined' ? self : this);
