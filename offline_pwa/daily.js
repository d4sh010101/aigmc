'use strict';
/* Daily games: a move every 1, 3 or 7 days with a friend. The relay keeps the game, so the two players never have to
   be connected at the same time. Alerts are off unless the player switches them on; in the Android app a background
   check (about every 30 minutes) then shows a notification. app.js passes in its helpers. */
(function (root) {
  const { Game, mFrom, mTo, mPromo, uci, WHITE, BLACK } = Chess;

  const T = {
    en: {
      title: 'Daily games', intro: 'One move every day or few days. You do not need to be online at the same time.', card: 'Daily games', cardYour: 'your turn in {n}', cardNone: 'play a friend, a move every 1–7 days',
      newGame: 'New daily game', join: 'Join with a code', joinBtn: 'Join', per: 'Time for each move', days1: '1 day', days: '{n} days', colour: 'You play', white: 'White', black: 'Black', random: 'Random', create: 'Create game', cancel: 'Cancel', close: 'Close',
      alert: 'Alerts for this game', alertHint: 'Your turn, friend joined, draw offer, under 6 hours to move, game over. Checked about every 30 minutes; Android can delay it.', alertOn: 'Alerts on', alertOff: 'Alerts off',
      alertNoApp: 'Alerts work in the Android app only.', alertDenied: 'Notifications are blocked. Allow them for this app in Android settings.',
      empty: 'No daily games yet.', waiting: 'Waiting for your friend to join', shareHint: 'Send this code to your friend. They choose Daily games → Join with a code. The code works for 14 days.', share: 'Share', shareText: 'Play daily chess with me in AI Grandmaster Chess: Daily games → Join with a code → {code}',
      yourTurn: 'Your turn', theirTurn: '{name} to move', left: '{t} left', d: 'd', h: 'h', m: 'min', friend: 'Friend', send: 'Send move', undo: 'Undo', resign: 'Resign', resignQ: 'Resign this game?', cancelQ: 'Cancel this game?', draw: 'Offer draw', drawSent: 'Draw offered', drawIn: '{name} offers a draw.', accept: 'Accept', decline: 'Decline',
      won: 'You won', lost: 'You lost', drawn: 'Draw', by_board: 'on the board', by_resign: 'by resignation', by_time: 'on time', by_agreement: 'by agreement',
      remove: 'Remove from list', removeNote: 'The finished game stays in History.', back: 'Daily games', home: 'Play', promo: 'Promote to',
      e_noroom: 'No game with that code.', e_full: 'That game already has two players.', e_bad: 'That code is not valid.', e_net: 'Could not reach the game server. Check your internet connection.', e_gone: 'This game is no longer on the server.', blocked: 'You blocked this player.',
      nudgeOpt: 'Remind me to nudge {name}', nudgeHint: 'After your move, a button to tell them through any app. For all your Daily games with this player.', nudge: 'Nudge {name}', nudgeAsk: 'Your move is already in. Tell {name} it is their turn?', nudgeText: 'Your turn in our chess game. I played {move}: {what}.', pieces: { K: 'king', Q: 'queen', R: 'rook', B: 'bishop', N: 'knight', P: 'pawn' }, moved: '{piece} from {from} to {to}', took: '{piece} from {from} takes on {to}', promoted: ', now a {piece}', castleShort: 'I castled on the king side', castleLong: 'I castled on the queen side', inCheck: '. Check!',
      notifyTitle: 'Your turn', notifyEndTitle: 'Game over', notifyDrawTitle: 'Draw offer', notifyDraw: '{name} offers a draw.', notifyJoinTitle: 'Your move', notifyJoin: '{name} joined. It is your turn.', notifyLateTitle: 'Time is running out', notifyLate: 'Less than 6 hours to move against {name}.', by_mate: 'by checkmate', notifyTurn: '{name} has moved. It is your turn.', notifyEnd: 'Your daily game with {name} has ended.'
    },
    es: {
      title: 'Partidas diarias', intro: 'Una jugada cada día o cada pocos días. No hace falta estar conectados a la vez.', card: 'Partidas diarias', cardYour: 'te toca en {n}', cardNone: 'juega con un amigo, una jugada cada 1–7 días',
      newGame: 'Nueva partida diaria', join: 'Unirse con un código', joinBtn: 'Unirse', per: 'Tiempo por jugada', days1: '1 día', days: '{n} días', colour: 'Juegas con', white: 'Blancas', black: 'Negras', random: 'Al azar', create: 'Crear partida', cancel: 'Cancelar', close: 'Cerrar',
      alert: 'Avisos de esta partida', alertHint: 'Tu turno, se une tu amigo, oferta de tablas, menos de 6 horas para mover y fin. Se revisa cada 30 minutos aproximadamente; Android puede retrasarlo.', alertOn: 'Avisos activados', alertOff: 'Avisos desactivados',
      alertNoApp: 'Los avisos solo funcionan en la app de Android.', alertDenied: 'Las notificaciones están bloqueadas. Permítelas para esta app en los ajustes de Android.',
      empty: 'Aún no hay partidas diarias.', waiting: 'Esperando a que se una tu amigo', shareHint: 'Envía este código a tu amigo. Tiene que elegir Partidas diarias → Unirse con un código. El código vale 14 días.', share: 'Compartir', shareText: 'Juega conmigo al ajedrez diario en AI Grandmaster Chess: Partidas diarias → Unirse con un código → {code}',
      yourTurn: 'Te toca', theirTurn: 'Juega {name}', left: 'quedan {t}', d: 'd', h: 'h', m: 'min', friend: 'Amigo', send: 'Enviar jugada', undo: 'Deshacer', resign: 'Abandonar', resignQ: '¿Abandonar esta partida?', cancelQ: '¿Cancelar esta partida?', draw: 'Ofrecer tablas', drawSent: 'Tablas ofrecidas', drawIn: '{name} ofrece tablas.', accept: 'Aceptar', decline: 'Rechazar',
      won: 'Has ganado', lost: 'Has perdido', drawn: 'Tablas', by_board: 'en el tablero', by_resign: 'por abandono', by_time: 'por tiempo', by_agreement: 'de mutuo acuerdo',
      remove: 'Quitar de la lista', removeNote: 'La partida terminada sigue en el Historial.', back: 'Partidas diarias', home: 'Jugar', promo: 'Coronar en',
      e_noroom: 'No hay ninguna partida con ese código.', e_full: 'Esa partida ya tiene dos jugadores.', e_bad: 'Ese código no es válido.', e_net: 'No se pudo conectar con el servidor. Revisa tu conexión a internet.', e_gone: 'Esta partida ya no está en el servidor.', blocked: 'Has bloqueado a este jugador.',
      nudgeOpt: 'Recordarme avisar a {name}', nudgeHint: 'Después de tu jugada, un botón para avisarle por cualquier app. Vale para todas tus partidas diarias con esta persona.', nudge: 'Avisar a {name}', nudgeAsk: 'Tu jugada ya está enviada. ¿Le dices a {name} que le toca?', nudgeText: 'Te toca en nuestra partida de ajedrez. He jugado {move}: {what}.', pieces: { K: 'rey', Q: 'dama', R: 'torre', B: 'alfil', N: 'caballo', P: 'peón' }, moved: '{piece} de {from} a {to}', took: '{piece} de {from} captura en {to}', promoted: ', ahora es {piece}', castleShort: 'enroque corto', castleLong: 'enroque largo', inCheck: '. ¡Jaque!',
      notifyTitle: 'Te toca', notifyEndTitle: 'Partida terminada', notifyDrawTitle: 'Oferta de tablas', notifyDraw: '{name} ofrece tablas.', notifyJoinTitle: 'Te toca', notifyJoin: '{name} se unió. Te toca.', notifyLateTitle: 'Se acaba el tiempo', notifyLate: 'Te quedan menos de 6 horas para mover contra {name}.', by_mate: 'por jaque mate', notifyTurn: '{name} ha jugado. Te toca.', notifyEnd: 'Tu partida diaria con {name} ha terminado.'
    }
  };

  const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const rnd = (n) => { const x = new Uint8Array(n); crypto.getRandomValues(x); return x; };
  const newCode = () => Array.from(rnd(6), (x) => ALPHA[x % ALPHA.length]).join('');
  const newId = () => Array.from(rnd(8), (x) => x.toString(16).padStart(2, '0')).join('');

  function init(api) {
    const { $, esc, host, LS, makeBoard, pieceText, prefs, sheet, choosePromotion, closeSheet, toast, shareText, cleanName } = api;
    const L = () => T[prefs.lang] || T.en;
    const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k]);
    let games = LS.get('gmc2.daily', []);
    let openCode = null, visible = false, sel = -1, pending = null, sending = false;
    const save = () => { LS.set('gmc2.daily', games); api.changed(); syncAlerts(); };
    const find = (code) => games.find((x) => x.code === code);
    const native = () => (window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform() ? window.Capacitor.Plugins.Daily : null);

    /* the board is replayed from the server's move list; an illegal move stops the replay */
    function replay(moves) {
      const g = new Game();
      for (const u of moves) { const m = g.legal().find((x) => uci(x) === u); if (!m) break; g.play(m); }
      return g;
    }
    function outcome(d, game) {                                   // { result, reason } or null
      if (game.over()) return { result: game.result, reason: 'board' };
      return d.g && d.g.result ? { result: d.g.result, reason: d.g.reason } : null;
    }
    const myTurn = (d) => !!(d.g && d.g.started && !d.result && !d.lost && d.g.moves.length % 2 === d.color);
    const oppName = (d) => (d.g && d.g.opp ? cleanName(d.g.opp.name) || L().friend : L().friend);
    const offered = (d) => !!(d.g && !d.result && !d.lost && d.g.drawBy === (d.color ^ 1));
    const msLeft = (d) => Math.max(0, d.g.deadline - Date.now() - (d.g.skew || 0));
    const late = (d) => myTurn(d) && !!d.g.deadline && msLeft(d) <= 6 * 3600000;       // the Android check uses the same six hours

    /* ---------- server ---------- */
    async function call(d, body) {
      const r = await fetch(api.url() + '/daily/' + d.code, { method: 'POST', body: JSON.stringify(Object.assign({ id: d.id }, body)) });
      return r.json();
    }
    function profile() { const me = api.me(); return { name: me.name, av: me.avs, pid: me.pid }; }
    /* take in what the server says about a game */
    function apply(d, g) {
      g.skew = g.now - Date.now();
      d.g = g;
      if (g.opp && api.isBlocked(g.opp.pid)) { block(d); return; }
      const game = replay(g.moves), end = outcome(d, game);
      if (end && !d.result) {
        d.result = end.result; d.reason = end.reason;
        if (game.moves.length) api.archive({ human: d.color, result: end.result, reason: end.reason, days: g.days, moves: game.moves.slice(), sans: game.sans.slice(), oppN: oppName(d) });
      }
    }
    async function refresh(d) {
      if (d.result || d.lost) return;
      try {
        const r = await call(d, { op: 'get' });
        if (r.g) apply(d, r.g); else if (r.e === 'noroom') d.lost = true;
      } catch (e) { d.offline = true; return; }
      d.offline = false;
    }
    let refreshing = false;
    async function refreshAll() {
      if (refreshing || !games.length) return;
      refreshing = true;
      const before = JSON.stringify(games.map((d) => [d.g && d.g.moves.length, d.result, d.g && d.g.started, d.g && d.g.drawBy, d.lost]));
      await Promise.all(games.map(refresh));
      refreshing = false;
      if (before !== JSON.stringify(games.map((d) => [d.g && d.g.moves.length, d.result, d.g && d.g.started, d.g && d.g.drawBy, d.lost]))) { pending = null; sel = -1; save(); draw(); } else save();
    }
    async function act(d, body) {
      try {
        const r = await call(d, body);
        if (r.gone) { games = games.filter((x) => x !== d); openCode = null; }
        else if (r.g) apply(d, r.g);
        else if (r.e === 'noroom') d.lost = true;
        save(); draw(); return true;
      } catch (e) { toast(L().e_net); return false; }
    }

    /* ---------- alerts ---------- */
    async function wantAlerts(on) {                              // returns what the switch should now show
      if (!on) return false;
      const p = native();
      if (!p) { toast(L().alertNoApp); return false; }
      try { const r = await p.ask(); if (r && r.granted) return true; } catch (e) { /* fall through */ }
      toast(L().alertDenied); return false;
    }
    function syncAlerts() {
      const p = native(); if (!p) return;
      const l = L();
      p.sync({
        url: api.url(), title: l.notifyTitle, turn: l.notifyTurn, end: l.notifyEnd, endTitle: l.notifyEndTitle,
        drawTitle: l.notifyDrawTitle, draw: l.notifyDraw, joinTitle: l.notifyJoinTitle, join: l.notifyJoin, lateTitle: l.notifyLateTitle, late: l.notifyLate,
        games: games.filter((d) => d.alert && !d.result && !d.lost).map((d) => ({ code: d.code, id: d.id, color: d.color, seen: d.g ? d.g.moves.length : 0, joined: !!(d.g && d.g.started), drawSeen: offered(d), name: d.g && d.g.opp ? oppName(d) : L().friend }))
      }).catch(() => {});
    }
    const alertRow = (checked) => `<label class="alertrow"><input type="checkbox" id="dalert" ${checked ? 'checked' : ''}><span><b>🔔 ${L().alert}</b><small>${L().alertHint}</small></span></label>`;
    function wireAlert(el, o) {
      const box = el.querySelector('#dalert');
      box.onchange = async () => { o.alert = await wantAlerts(box.checked); box.checked = o.alert; };
    }

    /* ---------- create / join ---------- */
    function newSheet() {
      const l = L(), o = { color: 'r', days: 3, alert: false };
      sheet(`<h2>📅 ${l.newGame}</h2><p class="muted">${l.intro}</p>
        <h3>${l.per}</h3><div class="row seg" id="dd">${[1, 3, 7].map((n) => `<button data-v="${n}">${n === 1 ? l.days1 : fill(l.days, { n })}</button>`).join('')}</div>
        <h3>${l.colour}</h3><div class="row seg" id="dc"><button data-v="w">♔ ${l.white}</button><button data-v="r">🎲 ${l.random}</button><button data-v="b">♚ ${l.black}</button></div>
        ${alertRow(false)}
        <div class="row" style="margin-top:12px"><button id="no">${l.cancel}</button><button class="primary" id="yes">${l.create}</button></div>`, (el) => {
        const mark = () => { el.querySelectorAll('#dd button').forEach((b) => b.classList.toggle('on', +b.dataset.v === o.days)); el.querySelectorAll('#dc button').forEach((b) => b.classList.toggle('on', b.dataset.v === o.color)); };
        el.querySelectorAll('#dd button').forEach((b) => b.onclick = () => { o.days = +b.dataset.v; mark(); });
        el.querySelectorAll('#dc button').forEach((b) => b.onclick = () => { o.color = b.dataset.v; mark(); });
        wireAlert(el, o); mark();
        $('#no', el).onclick = closeSheet;
        $('#yes', el).onclick = async () => {
          const color = o.color === 'r' ? (Math.random() < 0.5 ? WHITE : BLACK) : (o.color === 'w' ? WHITE : BLACK);
          const d = { code: newCode(), id: newId(), color, alert: o.alert, added: Date.now() };
          try {
            const r = await call(d, Object.assign({ op: 'create', color, days: o.days }, profile()));
            if (!r.g) { toast(l.e_net); return; }
            apply(d, r.g);
          } catch (e) { toast(l.e_net); return; }
          games.unshift(d); closeSheet(); openCode = d.code; save(); draw();
        };
      });
    }
    function joinSheet(code) {
      const l = L(), o = { alert: false };
      sheet(`<h2>📅 ${l.join}</h2><p class="meline" style="justify-content:center;font-size:1.8rem;font-weight:800;letter-spacing:.2em">${esc(code)}</p>${alertRow(false)}
        <div class="row" style="margin-top:12px"><button id="no">${l.cancel}</button><button class="primary" id="yes">${l.joinBtn}</button></div>`, (el) => {
        wireAlert(el, o);
        $('#no', el).onclick = closeSheet;
        $('#yes', el).onclick = async () => {
          const d = { code, id: newId(), alert: o.alert, added: Date.now() };
          let r;
          try { r = await call(d, Object.assign({ op: 'join' }, profile())); } catch (e) { toast(l.e_net); return; }
          closeSheet();
          if (!r.g) { toast(l['e_' + r.e] || l.e_net); return; }
          if (r.g.opp && api.isBlocked(r.g.opp.pid)) { toast(l.blocked); call(d, { op: 'resign' }).catch(() => {}); return; }
          d.color = r.g.color; games.unshift(d); apply(d, r.g); openCode = d.code; save(); draw();
        };
      });
    }
    function block(d) {
      if (d.g && d.g.started && !d.result) call(d, { op: 'resign' }).catch(() => {});
      games = games.filter((x) => x !== d); if (openCode === d.code) openCode = null;
    }

    /* ---------- screens ---------- */
    function timeLeft(d) {
      if (!d.g || !d.g.deadline || d.result) return '';
      const l = L(), ms = msLeft(d);
      const days = Math.floor(ms / 86400000), h = Math.floor(ms % 86400000 / 3600000), m = Math.ceil(ms % 3600000 / 60000);
      return fill(l.left, { t: days ? `${days} ${l.d} ${h} ${l.h}` : h ? `${h} ${l.h}` : `${m} ${l.m}` });
    }
    function endText(d) {
      const l = L(), r = d.result;
      const head = r === '1/2-1/2' ? l.drawn : ((r === '1-0') === (d.color === WHITE) ? l.won : l.lost);
      const why = d.reason === 'board' && r !== '1/2-1/2' ? 'mate' : d.reason;   // a decisive result on the board is mate
      return `${head} ${l['by_' + why] || ''}`;
    }
    function status(d) {
      const l = L();
      if (d.lost) return l.e_gone;
      if (d.result) return endText(d);
      if (!d.g || !d.g.started) return l.waiting;
      if (offered(d)) return fill(l.drawIn, { name: oppName(d) });
      return myTurn(d) ? l.yourTurn : fill(l.theirTurn, { name: oppName(d) });
    }
    function draw() {
      if (!visible) return;
      const d = openCode && find(openCode);
      if (d) drawGame(d); else { openCode = null; drawList(); }
    }
    function drawList() {
      const l = L();
      const order = (d) => (d.result || d.lost ? 2 : myTurn(d) ? 0 : 1);
      host.innerHTML = `<div class="row" style="align-items:center;margin-bottom:8px"><button id="dHome" style="flex:0 0 auto">‹ ${l.home}</button><b style="text-align:right">📅 ${l.title}</b></div>
        <p class="muted" style="margin:0 0 8px">${l.intro}</p>
        <button class="primary" id="dNew" style="width:100%">${l.newGame}</button>
        <h3>${l.join}</h3><div class="row"><input id="dCode" class="code" maxlength="6" autocapitalize="characters" autocomplete="off"><button id="dJoin" style="flex:0 0 auto">${l.joinBtn}</button></div>
        <div style="margin-top:12px">${games.length ? [...games].sort((a, b) => order(a) - order(b) || b.added - a.added).map((d) => `<div class="card dgame${myTurn(d) ? ' mine' : ''}" data-code="${d.code}">
          <div><div class="g1">${d.g && d.g.started ? esc(oppName(d)) : d.code} ${d.color === WHITE ? '♔' : '♚'}</div><div class="g2">${esc(status(d))}${timeLeft(d) ? ` · <span class="${late(d) ? 'neg' : ''}">${esc(timeLeft(d))}</span>` : ''}</div></div>
          <span title="${d.alert ? l.alertOn : l.alertOff}">${d.alert ? '🔔' : '🔕'}</span></div>`).join('') : `<p class="muted">${l.empty}</p>`}</div>`;
      $('#dHome', host).onclick = () => api.showTab('play');
      $('#dNew', host).onclick = newSheet;
      $('#dJoin', host).onclick = () => {
        const code = ($('#dCode', host).value || '').toUpperCase().replace(/[^A-Z2-9]/g, '');
        if (code.length !== 6) { toast(l.e_bad); return; }
        const have = find(code);
        if (have) { openCode = code; draw(); } else joinSheet(code);
      };
      host.querySelectorAll('.dgame').forEach((n) => n.onclick = () => { openCode = n.dataset.code; sel = -1; pending = null; api.scroller().scrollTop = 0; draw(); refreshAll(); });
    }
    /* the nudge is switched per friend, not per game, and only remembered on this phone */
    const nudgeKey = (d) => (d.g && d.g.opp && /^[0-9a-f]{16}$/.test(d.g.opp.pid || '') ? d.g.opp.pid : 'game:' + d.code);
    const nudging = (d) => (LS.get('gmc2.nudge', []) || []).includes(nudgeKey(d));
    function setNudge(d, on) {
      const list = (LS.get('gmc2.nudge', []) || []).filter((k) => k !== nudgeKey(d));
      LS.set('gmc2.nudge', on ? list.concat(nudgeKey(d)) : list);
    }
    /* the last move for the nudge: "2. Nf3" and the same in plain words */
    function nudgeMessage(game, moves) {
      const l = L(), i = moves.length - 1, san = game.sans[i], u = moves[i];
      let what;
      if (san.startsWith('O-O-O')) what = l.castleLong;
      else if (san.startsWith('O-O')) what = l.castleShort;
      else {
        what = fill(san.includes('x') ? l.took : l.moved, { piece: l.pieces['KQRBN'.includes(san[0]) ? san[0] : 'P'], from: u.slice(0, 2), to: u.slice(2, 4) });
        if (u[4]) what += fill(l.promoted, { piece: l.pieces[u[4].toUpperCase()] });
      }
      if (san.endsWith('+')) what += l.inCheck;
      return fill(l.nudgeText, { move: `${Math.floor(i / 2) + 1}${i % 2 ? '...' : '.'} ${san}`, what }).replace(/!\.$/, '!');
    }
    function drawGame(d) {
      const l = L(), g = d.g || { moves: [], started: false }, game = replay(g.moves), turn = myTurn(d), name = oppName(d);
      if (pending && !turn) pending = null;
      if (pending) game.play(pending);
      const waiting = !g.started && !d.lost;
      const lastMove = game.moves[game.moves.length - 1];
      const av = g.opp && !prefs.hideAv && api.AV_RE.test(g.opp.av || '') ? g.opp.av : '';
      host.innerHTML = `<div class="row" style="align-items:center;margin-bottom:8px"><button id="dBack" style="flex:0 0 auto">‹ ${l.back}</button><div style="text-align:right" class="muted">${d.code}</div></div>
        <div class="card dhead"${g.opp ? ' id="dWho"' : ''}>${g.opp ? api.avatar(name, av) : ''}<div><b>${g.opp ? esc(name) + ' ⋯' : l.waiting}</b>${waiting ? '' : `<div class="g2">${esc(status(d))}${timeLeft(d) ? ` · <span class="${late(d) ? 'neg' : ''}">${esc(timeLeft(d))}</span>` : ''}</div>`}</div></div>
        ${waiting ? `<div class="card" style="text-align:center"><div style="font-size:2rem;font-weight:800;letter-spacing:.25em">${d.code}</div><p class="muted">${l.shareHint}</p><button id="dShare" class="primary">${l.share}</button></div>` : ''}
        <div id="dBoard"></div>
        ${pending ? `<div class="row" style="margin-top:8px"><button id="dUndo">${l.undo}</button><button class="primary" id="dSend">${l.send}: ${esc(game.sans[game.sans.length - 1])}</button></div>` : ''}
        ${!d.result && !d.lost && g.started && !turn && lastMove && g.opp && nudging(d) ? `<div class="card"><p style="margin:0 0 8px">${esc(fill(l.nudgeAsk, { name }))}</p><button id="dNudge" class="primary" style="width:100%">${esc(fill(l.nudge, { name }))}</button></div>` : ''}
        ${!d.result && g.drawBy === (d.color ^ 1) ? `<div class="card"><p style="margin:0 0 8px">${esc(fill(l.drawIn, { name }))}</p><div class="row"><button id="dNo">${l.decline}</button><button class="primary" id="dYes">${l.accept}</button></div></div>` : ''}
        ${game.sans.length ? `<div class="muted" style="margin:6px 0">${esc(game.sans.map((s, i) => (i % 2 ? s : `${i / 2 + 1}. ${s}`)).join(' '))}</div>` : ''}
        ${!d.result && !d.lost ? `<div class="card">${alertRow(d.alert)}${g.opp ? `<label class="alertrow"><input type="checkbox" id="dnudge" ${nudging(d) ? 'checked' : ''}><span><b>${esc(fill(l.nudgeOpt, { name }))}</b><small>${l.nudgeHint}</small></span></label>` : ''}</div>` : ''}
        ${!d.result && !d.lost ? `<div class="row">${g.started ? `<button id="dDraw" ${g.drawBy === d.color ? 'disabled' : ''}>${g.drawBy === d.color ? l.drawSent : l.draw}</button>` : ''}<button class="danger" id="dResign">${g.started ? l.resign : l.cancel}</button></div>`
          : `<p class="muted">${l.removeNote}</p><button id="dRemove" style="width:100%">${l.remove}</button>`}`;
      const board = makeBoard($('#dBoard', host), (sq) => tap(d, sq));
      const pos = game.pos, targets = new Set(turn && !pending && sel >= 0 ? game.legal().filter((m) => mFrom(m) === sel).map(mTo) : []);
      board.render({ b: pos.b, flipped: d.color === BLACK, sel, targets, last: lastMove ? [mFrom(lastMove), mTo(lastMove)] : null, check: pos.inCheck() ? pos.king[pos.side] : -1 });
      const on = (id, fn) => { const b = $(id, host); if (b) b.onclick = fn; };
      on('#dBack', () => { openCode = null; pending = null; sel = -1; draw(); });
      on('#dShare', () => shareText(fill(l.shareText, { code: d.code }) + '\n' + api.invite('d', d.code), l.title));
      on('#dUndo', () => { pending = null; draw(); });
      on('#dNudge', () => shareText(nudgeMessage(game, g.moves), l.title));
      const nb = $('#dnudge', host);
      if (nb) nb.onchange = () => { setNudge(d, nb.checked); draw(); };
      on('#dSend', () => send(d));
      on('#dYes', () => act(d, { op: 'draw' }));
      on('#dNo', () => act(d, { op: 'nodraw' }));
      on('#dDraw', () => act(d, { op: 'draw' }));
      on('#dResign', () => sheet(`<p>${g.started ? l.resignQ : l.cancelQ}</p><div class="row"><button id="no">${l.close}</button><button class="danger" id="yes">${g.started ? l.resign : l.cancel}</button></div>`, (el) => {
        $('#no', el).onclick = closeSheet; $('#yes', el).onclick = () => { closeSheet(); pending = null; act(d, { op: 'resign' }); };
      }));
      on('#dRemove', () => { games = games.filter((x) => x !== d); openCode = null; save(); draw(); });
      on('#dWho', () => api.playerSheet(name, g.opp.pid, av, () => { block(d); save(); draw(); }));
      const box = $('#dalert', host);
      if (box) box.onchange = async () => { d.alert = await wantAlerts(box.checked); box.checked = d.alert; save(); };
    }
    function tap(d, sq) {
      if (!myTurn(d) || pending || sending) return;
      const game = replay(d.g.moves), p = game.pos.b[sq];
      if (sel >= 0) {
        const moves = game.find(sel, sq);
        const choose = (m) => { pending = m; sel = -1; draw(); };
        if (moves.length === 1) { choose(moves[0]); return; }
        if (moves.length > 1) {
          choosePromotion(moves, game.pos.side, choose);
          return;
        }
      }
      sel = p && (p >> 3) === game.pos.side && sel !== sq ? sq : -1;
      draw();
    }
    async function send(d) {
      if (!pending || sending) return;
      sending = true;
      const game = replay(d.g.moves), n = game.moves.length, move = pending;
      game.play(move);
      if (await act(d, { op: 'move', n, u: uci(move), over: game.over() ? game.result : undefined })) { pending = null; draw(); }
      sending = false;
    }

    function open(code) { openCode = code || null; sel = -1; pending = null; api.showTab('daily'); }
    /* a tapped notification opens its game */
    async function checkOpened() {
      const p = native(); if (!p) return;
      try {
        const r = await p.consumeOpen();
        if (r && r.puzzle) api.openPuzzle();
        else if (r && r.code && find(r.code)) { open(r.code); refreshAll(); }
      } catch (e) { /* ignore */ }
    }
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { checkOpened(); refreshAll(); } });
    setInterval(() => { if (visible && !document.hidden) refreshAll(); }, 20000);

    return {
      open,
      join(code) { api.showTab('daily'); if (find(code)) open(code); else joinSheet(code); },
      start() { syncAlerts(); checkOpened(); refreshAll(); },
      show() { visible = true; draw(); refreshAll(); },
      hide() { visible = false; sel = -1; pending = null; },
      redraw() { draw(); syncAlerts(); },
      back() { if (!openCode) return false; openCode = null; pending = null; sel = -1; draw(); return true; },
      summary() {
        const l = L(), mine = games.filter(myTurn).length;
        return `📅 ${l.card} · ${mine ? fill(l.cardYour, { n: mine }) : l.cardNone}`;
      },
      yourTurns: () => games.filter((d) => myTurn(d) || offered(d)).length,       // the number on the Play tab
      checkOpened,
      active: () => games.filter((d) => d.g && d.g.started && !d.result && !d.lost).map((d) => replay(d.g.moves)),
      myCodes: () => games.map((d) => d.code)
    };
  }
  root.Daily = { init };
})(self);
