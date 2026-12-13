'use strict';
/* Puzzles tab. The puzzles are from the Lichess puzzle database (CC0), see puzzles-data.js. app.js passes in its helpers. */
(function (root) {
  const { Game, mFrom, mTo, mPromo, uci, WHITE } = Chess;

  const T = {
    en: {
      tab: 'Puzzles', title: 'Puzzles', rating: 'Puzzle rating', solved: 'Solved', streak: 'In a row',
      white: 'White to move', black: 'Black to move', find: 'Find the best move.', good: 'Right. Keep going.', wrong: 'Not that one. Try again.',
      done: 'Solved!', doneHelped: 'Solved, with help.', shown: 'This was the solution.', next: 'Next puzzle', hint: 'Hint', solve: 'Show solution',
      level: 'Puzzle {r}', credit: 'Puzzles from the free Lichess puzzle database (CC0).',
      daily: 'Daily puzzle', dailyDone: 'Daily puzzle ✓', run: '3-minute run', back: 'Puzzles', score: 'Solved', misses: 'Misses', time: 'Time', over: 'Run over: {n} solved.', best: 'Your best: {n}', again: 'Run again', newBest: 'New best!', practice: 'These do not change your puzzle rating.',
      themes: { all: 'All', mateIn1: 'Mate in 1', mateIn2: 'Mate in 2', mateIn3: 'Mate in 3', fork: 'Fork', pin: 'Pin', skewer: 'Skewer', discoveredAttack: 'Discovered attack', hangingPiece: 'Hanging piece', sacrifice: 'Sacrifice', backRankMate: 'Back-rank mate', endgame: 'Endgame' }
    },
    es: {
      tab: 'Ejercicios', title: 'Ejercicios', rating: 'Puntuación', solved: 'Resueltos', streak: 'Seguidos',
      white: 'Juegan las blancas', black: 'Juegan las negras', find: 'Encuentra la mejor jugada.', good: 'Bien. Sigue.', wrong: 'Esa no. Inténtalo de nuevo.',
      done: '¡Resuelto!', doneHelped: 'Resuelto, con ayuda.', shown: 'Esta era la solución.', next: 'Siguiente ejercicio', hint: 'Pista', solve: 'Ver solución',
      level: 'Ejercicio {r}', credit: 'Ejercicios de la base de datos libre de Lichess (CC0).',
      daily: 'Ejercicio del día', dailyDone: 'Ejercicio del día ✓', run: 'Contrarreloj (3 min)', back: 'Ejercicios', score: 'Resueltos', misses: 'Fallos', time: 'Tiempo', over: 'Fin: {n} resueltos.', best: 'Tu mejor marca: {n}', again: 'Otra vez', newBest: '¡Nueva marca!', practice: 'No cambian tu puntuación de ejercicios.',
      themes: { all: 'Todos', mateIn1: 'Mate en 1', mateIn2: 'Mate en 2', mateIn3: 'Mate en 3', fork: 'Tenedor', pin: 'Clavada', skewer: 'Enfilada', discoveredAttack: 'Ataque a la descubierta', hangingPiece: 'Pieza sin defensa', sacrifice: 'Sacrificio', backRankMate: 'Mate del pasillo', endgame: 'Final' }
    }
  };

  function init(api) {
    const { $, esc, host, makeBoard, prefs, LS, sheet, closeSheet, pieceText, scroller, extra, openExtra, wireExtra } = api;
    const L = () => T[prefs.lang] || T.en;
    const st = Object.assign({ rating: 1200, tried: 0, solved: 0, streak: 0, theme: 'all', done: [], cur: null }, LS.get('gmc2.puz', {}));
    const save = () => LS.set('gmc2.puz', st);
    let P = null, board = null, visible = false, timer = 0;
    // mode: '' the rated puzzles, 'daily' one a day, 'run' as many as you can in three minutes
    let mode = '', run = null, tickT = 0;
    const RUN_MS = 180000, MISSES = 3;
    const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
    // the same puzzle for everyone on the same date, at a middling level
    function dailyPuzzle() {
      const pool = (root.PUZZLES || []).filter((p) => p[3] >= 900 && p[3] <= 1700);
      let h = 2166136261; for (const c of today()) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
      return pool[h % pool.length];
    }
    // puzzles get harder as the run goes on
    function runPuzzle() {
      const all = root.PUZZLES || [], aim = 600 + run.solved * 70;
      let near = [], reach = 60;
      while (near.length < 10 && reach <= 3200) { near = all.filter((p) => Math.abs(p[3] - aim) <= reach && !run.seen.has(p[0])); reach *= 2; }
      const p = near[Math.floor(Math.random() * near.length)];
      run.seen.add(p[0]); return p;
    }
    const clockText = (ms) => `${Math.floor(Math.ceil(ms / 1000) / 60)}:${String(Math.ceil(ms / 1000) % 60).padStart(2, '0')}`;
    function tickRun() {
      clearInterval(tickT);
      let last = Date.now();
      tickT = setInterval(() => {
        const now = Date.now(), dt = now - last; last = now;
        if (!run || run.over || !visible) return;
        if (dt > 0 && dt < 2000 && !document.hidden) run.left -= dt;          // time away from the screen is not counted
        if (run.left <= 0) { run.left = 0; endRun(); return; }
        const el = $('#pzClock', host); if (el) el.textContent = clockText(run.left);
      }, 250);
    }
    function startRun() { mode = 'run'; run = { left: RUN_MS, solved: 0, misses: 0, seen: new Set(), over: false, record: false }; tickRun(); load(runPuzzle()); scroller().scrollTop = 0; }
    function endRun() {
      clearInterval(tickT); clearTimeout(timer); run.over = true; closeSheet();
      if (run.solved > (st.best || 0)) { st.best = run.solved; run.record = true; save(); }
      Extras.play('end'); draw();
    }
    function startDaily() { mode = 'daily'; load(dailyPuzzle()); scroller().scrollTop = 0; }
    function leaveMode() { clearInterval(tickT); clearTimeout(timer); mode = ''; run = null; resume(); }
    function resume() { const all = root.PUZZLES || [], c = st.cur && all.find((p) => p[0] === st.cur.id); load(c || pick()); }

    function pick() {
      const all = root.PUZZLES || [], seen = new Set(st.done);
      let pool = all.filter((p) => !seen.has(p[0]) && (st.theme === 'all' || p[4].split(' ').includes(st.theme)));
      if (!pool.length) pool = all.filter((p) => st.theme === 'all' || p[4].split(' ').includes(st.theme));
      // the closest ratings to the player's own, then one of them at random
      let near = [], reach = 100;
      while (near.length < 20 && reach <= 3200) { near = pool.filter((p) => Math.abs(p[3] - st.rating) <= reach); reach *= 2; }
      const from = near.length ? near : pool;
      return from[Math.floor(Math.random() * from.length)];
    }

    function load(p) {
      clearTimeout(timer);
      const g = new Game(p[1]), sol = p[2].split(' ');
      P = { id: p[0], rating: p[3], sol, at: 0, g, me: g.turn ^ 1, sel: -1, targets: [], last: null, hint: null, counted: st.cur && st.cur.id === p[0] ? st.cur.counted : false, helped: false, over: false, msg: 'find', wait: true };
      if (!mode) { st.cur = { id: p[0], counted: P.counted }; save(); }
      draw();
      timer = setTimeout(() => { step(); P.wait = false; paint(); }, 500);      // the opponent's move that sets the problem
    }

    const moveOf = (u) => P.g.legal().find((m) => uci(m) === u);
    function play(m) {
      P.g.result = '*';
      const san = P.g.play(m);
      P.last = [mFrom(m), mTo(m)]; P.sel = -1; P.targets = []; P.hint = null;
      Extras.forSan(san);
    }
    function step() { const m = moveOf(P.sol[P.at]); if (m) play(m); P.at++; }

    // the rating changes once per puzzle: a clean solve gains, a wrong move or any help loses
    function count(won) {
      if (P.counted || mode) return;              // the daily puzzle and the run are not rated
      P.counted = true; st.cur = { id: P.id, counted: true };
      const E = 1 / (1 + Math.pow(10, (P.rating - st.rating) / 400)), K = st.tried < 20 ? 48 : 24;
      st.rating = Math.max(400, Math.round(st.rating + K * ((won ? 1 : 0) - E)));
      st.tried++; if (won) { st.solved++; st.streak++; } else st.streak = 0;
      save();
    }
    function finish(how) {
      P.over = true; P.msg = how; P.hint = null;
      if (mode === 'run') {
        run.solved++; Extras.play('good'); draw();
        timer = setTimeout(() => { load(runPuzzle()); }, 500);
        return;
      }
      if (mode === 'daily') {
        if (how !== 'shown') { st.daily = today(); save(); setTimeout(() => Extras.play('good'), 200); }
        draw(); return;
      }
      if (how === 'done') count(true);
      st.done.push(P.id); if (st.done.length > 1500) st.done.splice(0, st.done.length - 1500);
      st.cur = null; save();
      if (how !== 'shown') setTimeout(() => Extras.play('good'), 200);
      draw();
    }

    function tryMove(m) {
      const want = P.sol[P.at];
      let right = uci(m) === want;
      if (!right) {                                       // any move that mates is as good as the listed one
        const g = new Game(P.g.pos.fen()); const x = g.legal().find((y) => uci(y) === uci(m));
        if (x) { g.play(x); right = g.reason === 'checkmate'; }
      }
      if (!right) {
        count(false); P.sel = -1; P.targets = []; P.msg = 'wrong'; Extras.play('bad');
        if (mode === 'run') {                          // one try per puzzle: a miss moves on
          run.misses++; P.over = true; draw();
          if (run.misses >= MISSES) { endRun(); return; }
          timer = setTimeout(() => { load(runPuzzle()); }, 700); return;
        }
        draw(); return;
      }
      play(m); P.at++;
      if (P.at >= P.sol.length || P.g.reason === 'checkmate') { finish(P.helped || P.counted ? 'doneHelped' : 'done'); return; }
      P.msg = 'good'; P.wait = true; draw();
      timer = setTimeout(() => { step(); P.wait = false; draw(); }, 450);
    }

    function onTap(sq) {
      if (!P || P.over || P.wait || (run && run.over)) return;
      const cands = P.targets.filter((m) => mTo(m) === sq);
      if (P.sel >= 0 && cands.length) {
        if (cands.length > 1 && mPromo(cands[0])) {
          sheet(`<div class="row promo">${cands.slice().sort((a, b) => mPromo(b) - mPromo(a)).map((m, i) => `<button data-i="${i}" data-u="${uci(m)}" style="font-size:2.4rem">${pieceText(prefs.pieces | 0, mPromo(m) | (P.me << 3))}</button>`).join('')}</div>`, (el) => {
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

    function hint() { if (!P || P.over || P.wait) return; const m = moveOf(P.sol[P.at]); if (!m) return; P.helped = true; count(false); P.hint = [mFrom(m), -1]; draw(); }
    function solve() {
      if (!P || P.over || P.wait) return;
      P.helped = true; count(false); P.wait = true;
      const go = () => { step(); paint(); if (P.at >= P.sol.length) finish('shown'); else timer = setTimeout(go, 650); };
      go();
    }

    function paint() {
      if (!board || !P) return;
      const pos = P.g.pos;
      board.render({ b: pos.b, last: P.last, check: pos.inCheck() ? pos.king[pos.side] : -1, flipped: P.me !== WHITE, sel: P.sel, hint: P.hint, targets: prefs.legal ? new Set(P.targets.map(mTo)) : null });
    }

    function draw() {
      if (!visible) return;
      const t = L();
      if (run && run.over) {
        host.innerHTML = `<div class="row" style="align-items:center;margin-bottom:8px"><button id="pzLeave" style="flex:0 0 auto">‹ ${t.back}</button><b style="text-align:right">${t.run}</b></div>
          <div class="card"><b style="font-size:1.3rem">${t.over.replace('{n}', run.solved)}</b><p class="muted">${run.record ? t.newBest : t.best.replace('{n}', st.best || 0)}</p></div>
          <button class="primary" id="pzAgain" style="width:100%">${t.again}</button>`;
        $('#pzLeave', host).onclick = leaveMode; $('#pzAgain', host).onclick = startRun;
        return;
      }
      const head = mode
        ? `<div class="row" style="align-items:center;margin-bottom:8px"><button id="pzLeave" style="flex:0 0 auto">‹ ${t.back}</button><b style="text-align:right">${mode === 'run' ? t.run : t.daily}</b></div>`
          + (mode === 'run' ? `<div class="card"><div class="stats"><div><b id="pzClock">${clockText(run.left)}</b><span>${t.time}</span></div><div><b>${run.solved}</b><span>${t.score}</span></div><div><b>${run.misses}/${MISSES}</b><span>${t.misses}</span></div></div></div>` : `<p class="muted">${t.practice}</p>`)
        : `${extra()}<div class="row" style="margin-bottom:10px"><button id="pzDaily">📅 ${st.daily === today() ? t.dailyDone : t.daily}</button><button id="pzRun">⏱ ${t.run}</button></div><div class="card"><div class="stats"><div><b>${st.rating}</b><span>${t.rating}</span></div><div><b>${st.solved}/${st.tried}</b><span>${t.solved}</span></div><div><b>${st.streak}</b><span>${t.streak}</span></div></div></div>
        <select id="pzTheme" style="margin-bottom:8px">${Object.keys(t.themes).map((k) => `<option value="${k}"${st.theme === k ? ' selected' : ''}>${esc(t.themes[k])}</option>`).join('')}</select>`;
      host.innerHTML = `${head}
        <div class="status" style="margin:0 0 8px"><span><b>${P.me === WHITE ? t.white : t.black}</b> · ${t.level.replace('{r}', P.rating)}</span></div>
        <div id="pzBoard"></div>
        <div class="card" style="margin-top:8px"><b class="${P.msg === 'wrong' ? 'neg' : P.msg === 'find' ? '' : 'pos'}">${t[P.msg]}</b></div>
        ${mode === 'run' ? '' : P.over ? (mode ? '' : `<button class="primary" id="pzNext" style="width:100%">${t.next} ›</button>`) : `<div class="row"><button id="pzHint">💡 ${t.hint}</button><button id="pzSolve">${t.solve}</button></div>`}
        <p class="muted" style="font-size:.76rem">${t.credit}</p>`;
      board = makeBoard($('#pzBoard', host), onTap);
      const on = (id, fn) => { const n = $(id, host); if (n) n.onclick = fn; };
      on('#gmOpen', openExtra); if (!mode && wireExtra) wireExtra(host); on('#pzDaily', startDaily); on('#pzRun', startRun); on('#pzLeave', leaveMode);
      paint();
      const sel = $('#pzTheme', host); if (sel) sel.onchange = (e) => { st.theme = e.target.value; st.cur = null; save(); load(pick()); scroller().scrollTop = 0; };
      const n = $('#pzNext', host); if (n) n.onclick = () => { load(pick()); scroller().scrollTop = 0; };
      const h = $('#pzHint', host); if (h) h.onclick = hint;
      const s = $('#pzSolve', host); if (s) s.onclick = solve;
    }

    return {
      show() {
        visible = true;
        if (!P) resume(); else draw();
      },
      hide() { visible = false; },
      /* Android back: leave the daily puzzle or the run first */
      back() { if (!mode) return false; leaveMode(); return true; },
      redraw() { if (visible && P) draw(); },
      label() { return L().tab; }
    };
  }

  root.Puzzles = { init };
})(typeof self !== 'undefined' ? self : this);
