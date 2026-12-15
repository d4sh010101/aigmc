'use strict';
(function () {
  const { Game, Position, mFrom, mTo, mPromo, mFlag, sqName, WHITE, BLACK, FL_CK, FL_CQ, FL_EP } = Chess;
  const { t } = I18N;
  const LV = Engine.LEVELS;
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const GL = ['', '♟︎', '♞︎', '♝︎', '♜︎', '♛︎', '♚︎'];
  // style 0 Geometric, 1 Pixel, 2 Playful, 3 Linear (drawings in pieces.js)
  function pieceText(style, p) { return window.PIECES.svg(style | 0, p & 7, !(p >> 3)); }
  /* the one "which piece?" chooser, used by every board in the app: queen, rook, bishop or knight */
  function choosePromotion(cands, side, then) {
    sheet(`<h2>${t('promoTitle')}</h2><div class="row promo">${[5, 4, 3, 2].map((p) => `<button data-p="${p}"><span class="pc ${side ? 'b' : 'w'}">${pieceText(prefs.pieces | 0, p | (side << 3))}</span><small>${esc(t('piece')[p])}</small></button>`).join('')}</div>`,
      (el) => el.querySelectorAll('[data-p]').forEach((b) => b.onclick = () => { closeSheet(); then(cands.find((m) => mPromo(m) === +b.dataset.p)); }));
  }
  const PV = [0, 1, 3, 3, 5, 9, 0];

  /* ---------- storage ---------- */
  const LS = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { if (this.frozen) return; try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage full */ } },
    del(k) { if (this.frozen) return; try { localStorage.removeItem(k); } catch (e) { /* ignore */ } }
  };
  const prefs = Object.assign({ lang: (navigator.language || 'en').toLowerCase().startsWith('es') ? 'es' : 'en', theme: 0, pieces: 0, coach: 1,
    legal: true, premove: true, autoSec: 1, vibrate: true, sound: true, personas: true, level: 3, tc: '600+0', color: 'w' }, LS.get('gmc2.prefs', {}));
  const prof = Object.assign({ rating: 1200, games: 0, w: 0, d: 0, l: 0 }, LS.get('gmc2.profile', {}));
  let archive = LS.get('gmc2.archive', []);
  const savePrefs = () => LS.set('gmc2.prefs', prefs);
  const saveProf = () => LS.set('gmc2.profile', prof);
  const saveArchive = () => LS.set('gmc2.archive', archive);

  /* ---------- player profile: a name and a small picture, kept on this phone ---------- */
  const NAME_RE = /^[A-Za-z0-9_.-]{3,20}$/, AV_RE = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]{20,9000}$/;
  const me = Object.assign({ name: '', av: '', avs: '', pid: '' }, LS.get('gmc2.me', {}));
  if (!/^[0-9a-f]{16}$/.test(me.pid)) { me.pid = Array.from(crypto.getRandomValues(new Uint8Array(8)), (x) => x.toString(16).padStart(2, '0')).join(''); LS.set('gmc2.me', me); }
  const REPORT_EMAIL = 'aigmc@proton.me';
  let blocked = LS.get('gmc2.blocked', []);
  const saveBlocked = () => LS.set('gmc2.blocked', blocked);
  const isBlocked = (pid) => !!pid && blocked.some((b) => b.pid === pid);
  if (!NAME_RE.test(me.name)) { me.name = 'Player' + (1000 + Math.floor(Math.random() * 9000)); LS.set('gmc2.me', me); }
  const saveMe = () => LS.set('gmc2.me', me);
  const cleanName = (s) => String(s || '').replace(/[^A-Za-z0-9_.-]/g, '').slice(0, 20);
  const hue = (s) => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
  function avatarEl(name, src, big) {
    const d = document.createElement('div'); d.className = 'av' + (big ? ' big' : '');
    if (src && AV_RE.test(src)) d.style.backgroundImage = `url("${src}")`;
    else { d.textContent = (name || '?').trim().charAt(0).toUpperCase(); d.style.background = `hsl(${hue(name || '?')} 45% 38%)`; }
    return d;
  }
  const avatarHTML = (name, src, big) => avatarEl(name, src, big).outerHTML;
  function squareJpeg(img, px, q) {
    const c = document.createElement('canvas'); c.width = c.height = px; const x = c.getContext('2d');
    const s = Math.min(img.width, img.height); x.fillStyle = '#fff'; x.fillRect(0, 0, px, px);
    x.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, px, px);
    return c.toDataURL('image/jpeg', q);
  }
  function pickPhoto(done) {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
    inp.onchange = () => {
      const f = inp.files && inp.files[0]; if (!f) return;
      const url = URL.createObjectURL(f), img = new Image();
      img.onload = () => {
        me.av = squareJpeg(img, 128, 0.85);
        let q = 0.7; me.avs = squareJpeg(img, 64, q);
        while (me.avs.length > 8000 && q > 0.3) { q -= 0.1; me.avs = squareJpeg(img, 64, q); }
        URL.revokeObjectURL(url); saveMe(); done();
      };
      img.onerror = () => { URL.revokeObjectURL(url); toast(t('photoErr')); };
      img.src = url;
    };
    inp.click();
  }
  I18N.setLang(prefs.lang);

  /* ---------- workers ----------
     Levels 1-2 use the app's own weak engine (worker.js). Levels 3-5, hints and the game review use Stockfish
     (stockfish/, GPLv3, lite single-thread WASM build). If Stockfish cannot start, the own engine does the job. */
  const RELAY_URL = LS.get('gmc2.relay', null) || 'wss://grandmaster-relay.gmchess-play.workers.dev';
  const SOURCE_URL = 'https://github.com/d4sh010101/aigmc';
  const SF_LEVEL = { 3: { elo: 1500, depth: 8, movetime: 500 }, 4: { elo: 2000, depth: 12, movetime: 900 }, 5: { elo: 0, depth: 18, movetime: 2200 } };
  const MATE_CP = Engine.MATE;
  function mkWorker() {
    let w, nid = 1; const pending = new Map();
    const attach = () => {
      w = new Worker('worker.js');
      w.onmessage = (e) => {
        const d = e.data, p = pending.get(d.id);
        if (!p) return;
        if (d.type === 'progress') { if (p.onProgress) p.onProgress(d); return; }
        pending.delete(d.id);
        if (d.type === 'error') p.reject(new Error(d.message)); else p.resolve(d);
      };
      w.onerror = () => { for (const p of pending.values()) p.reject(new Error('worker')); pending.clear(); };
    };
    attach();
    const own = (msg, onProgress) => new Promise((resolve, reject) => { const id = nid++; pending.set(id, { resolve, reject, onProgress }); w.postMessage(Object.assign({ id }, msg)); });

    /* --- Stockfish over UCI --- */
    let sf = null, sfReady = null, sfLine = null, sfStop = null;
    function sfStart() {
      if (sfReady) return sfReady;
      sfReady = new Promise((resolve, reject) => {
        let state = 0, timer = null;
        const fail = (m) => { clearTimeout(timer); if (sf) { try { sf.terminate(); } catch (e) {} } sf = null; sfReady = null; sfFailedOnce = true; reject(new Error(m)); };
        try { sf = new Worker('stockfish/stockfish-19-lite-single.js'); } catch (e) { fail('stockfish start'); return; }
        timer = setTimeout(() => fail('stockfish start timeout'), 20000);
        sf.onerror = () => fail('stockfish error');
        sf.onmessage = (ev) => {
          const line = typeof ev.data === 'string' ? ev.data : '';
          if (state === 0 && line.indexOf('uciok') >= 0) { state = 1; sf.postMessage('setoption name Threads value 1'); sf.postMessage('setoption name Hash value 16'); sf.postMessage('isready'); }
          else if (state === 1 && line.indexOf('readyok') >= 0) { state = 2; clearTimeout(timer); resolve(); }
          else if (state === 2 && sfLine) sfLine(line);
        };
        sf.postMessage('uci');
      });
      return sfReady;
    }
    // one search: { uci, score (cp, side to move; mate = +-(MATE-plies)), depth }
    function sfSearch(startFen, ucis, opt) {
      return sfStart().then(() => new Promise((resolve, reject) => {
        const c960 = new Chess.Position(startFen).c960;
        let score = 0, depth = 0, timer = null; const found = [];
        sfStop = (m) => { sfLine = null; clearTimeout(timer); reject(new Error(m)); };
        sfLine = (line) => {
          if (line.indexOf('info ') === 0 && line.indexOf(' pv ') > 0) {
            const dd = /\bdepth (\d+)/.exec(line), c = /\bscore cp (-?\d+)/.exec(line), mt = /\bscore mate (-?\d+)/.exec(line);
            if (dd) depth = +dd[1];
            if (c) score = +c[1]; else if (mt) { const n = +mt[1]; score = n > 0 ? MATE_CP - 2 * n : -MATE_CP + 2 * -n; }
            if ((c || mt) && opt.multipv) {
              const mp = /\bmultipv (\d+)/.exec(line), k = mp ? +mp[1] - 1 : 0;
              found[k] = { score, pv: line.slice(line.indexOf(' pv ') + 4).trim().split(/\s+/) };
              if (k) score = found[0] ? found[0].score : score;
            }
          } else if (line.indexOf('bestmove') === 0) {
            sfLine = null; sfStop = null; clearTimeout(timer);
            const b = /bestmove (\S+)/.exec(line);
            resolve({ uci: b && b[1] !== '(none)' ? b[1] : null, score, depth, lines: found.filter(Boolean) });
          }
        };
        timer = setTimeout(() => { sfLine = null; sfStop = null; kill(true); reject(new Error('stockfish search timeout')); }, (opt.movetime || 1000) + 8000);
        sf.postMessage('ucinewgame');
        if (opt.elo) { sf.postMessage('setoption name UCI_LimitStrength value true'); sf.postMessage('setoption name UCI_Elo value ' + opt.elo); }
        else sf.postMessage('setoption name UCI_LimitStrength value false');
        sf.postMessage('setoption name MultiPV value ' + (opt.multipv || 1));
        sf.postMessage('setoption name UCI_Chess960 value ' + c960);
        sf.postMessage('position fen ' + startFen + (ucis.length ? ' moves ' + ucis.join(' ') : ''));
        sf.postMessage('go' + (opt.depth ? ' depth ' + opt.depth : '') + ' movetime ' + (opt.movetime || 1000));
      }));
    }
    async function strong(startFen, moves, opt) {
      const pos = new Chess.Position(startFen);
      for (const m of moves) pos.make(m);
      const legal = pos.legalMoves();
      if (!legal.length) return { move: 0, score: pos.inCheck() ? -MATE_CP : 0, depth: 0 };
      const r = await sfSearch(startFen, moves.map((m) => Chess.uci(m)), opt);
      const mv = r.uci ? legal.find((m) => Chess.uci(m) === r.uci) || 0 : 0;
      if (!mv) throw new Error('stockfish move');
      return { move: mv, score: r.score, depth: r.depth, pv: r.lines && r.lines[0] ? r.lines[0].pv.slice(0, 6) : undefined };
    }
    async function viaStockfish(msg, onProgress) {
      if (msg.cmd === 'move') {
        const lv = SF_LEVEL[msg.level] || SF_LEVEL[5], t = Date.now();
        const r = await strong(msg.startFen, msg.moves, { elo: lv.elo, depth: lv.depth, movetime: Math.max(150, Math.min(lv.movetime, msg.maxMs || lv.movetime)) });
        return { type: 'move', move: r.move, score: r.score, depth: r.depth, ms: Date.now() - t };
      }
      if (msg.cmd === 'analyze') {
        const r = await strong(msg.startFen, msg.moves, { depth: 14, movetime: msg.timeMs || 700 });
        return { type: 'analysis', move: r.move, score: r.score, depth: r.depth };
      }
      if (msg.cmd === 'lines') {
        const r = await sfSearch(msg.startFen, [], { depth: 20, movetime: msg.timeMs || 1500, multipv: msg.n || 1 });
        return { type: 'lines', lines: r.lines, depth: r.depth };
      }
      const out = [];                                                   // review: every position of the game
      for (let i = 0; i <= msg.moves.length; i++) {
        const r = await strong(msg.startFen, msg.moves.slice(0, i), { depth: msg.deep ? 22 : 16, movetime: msg.timeMs || 400, multipv: 1 });
        out.push({ move: r.move, score: r.score, pv: r.pv });
        if (onProgress) onProgress({ i, n: msg.moves.length + 1 });
      }
      return { type: 'review', result: out };
    }
    function kill(keepOwn) {
      if (sfStop) sfStop('cancelled');
      if (sf) { try { sf.terminate(); } catch (e) {} } sf = null; sfReady = null; sfLine = null;
      if (keepOwn) return;
      w.terminate(); for (const p of pending.values()) p.reject(new Error('cancelled')); pending.clear(); attach();
    }
    return {
      req(msg, onProgress) {
        const ownMsg = msg.cmd === 'lines' ? { cmd: 'analyze', startFen: msg.startFen, moves: [], depth: 4, timeMs: msg.timeMs } : msg;
        const ownRun = () => own(ownMsg, onProgress).then((r) => (msg.cmd === 'lines' ? { type: 'lines', lines: r.move ? [{ score: r.score, pv: [Chess.uci(r.move)] }] : [] } : r));
        const useSf = !sfDisabled && (msg.cmd === 'analyze' || msg.cmd === 'review' || msg.cmd === 'lines' || (msg.cmd === 'move' && msg.level >= 3 && !msg.style));
        if (!useSf) return ownRun();
        return viaStockfish(msg, onProgress).catch((e) => {
          if (e.message === 'cancelled') throw e;
          if (/start/.test(e.message)) sfDisabled = true;               // could not start at all: own engine from now on
          return ownRun();
        });
      },
      kill() { kill(false); },
      warm() { return sfDisabled ? Promise.resolve(false) : sfStart().then(() => true, () => false); }
    };
  }
  let sfDisabled = false, sfFailedOnce = false;
  const engineW = mkWorker(), coachW = mkWorker(), reviewW = mkWorker(), anaW = mkWorker();

  /* ---------- helpers ---------- */
  const snap = (pos, last) => ({ b: pos.b.slice(), last: last || null, check: pos.inCheck() ? pos.king[pos.side] : -1, side: pos.side });
  function posAt(startFen, moves, k) { const p = new Position(startFen); p._startSide = p.side; for (let i = 0; i < k; i++) p.make(moves[i]); return p; }
  function sanOn(pos, m) { const g = new Game(pos.fen()); return g.sanBase(m, g.legal()); }
  function describe(pos, m) {
    const b = pos.b, f = mFrom(m), to = mTo(m), fl = mFlag(m), pr = mPromo(m), pt = b[f] & 7;
    if (fl === FL_CK || fl === FL_CQ) return { k: 'd_castle' };
    const q = new Position(pos.fen()); q.make(m);
    const chk = q.inCheck(), has = q.legalMoves().length > 0;
    if (chk && !has) return { k: 'd_mate' };
    if (pr) return { k: 'd_promote', p: pr };
    const cap = (b[to] & 7) || (fl === FL_EP ? 1 : 0);
    if (cap) return { k: 'd_capture', p: cap };
    if (chk) return { k: 'd_check' };
    if ((pt === 2 || pt === 3) && (f >> 4) === (pos.side ? 7 : 0)) return { k: 'd_develop', p: pt };
    if (pt === 1 && (to === 0x33 || to === 0x34 || to === 0x43 || to === 0x44)) return { k: 'd_centre' };
    return { k: 'd_improve' };
  }
  const descText = (d) => t(d.k, d.p ? { pa: t('pieceA')[d.p] } : null);
  function hasMating(pos, color) {
    let minors = 0;
    for (let sq = 0; sq < 128; sq++) {
      if (sq & 0x88) { sq += 7; continue; }
      const p = pos.b[sq]; if (!p || (p >> 3) !== color) continue;
      const ty = p & 7;
      if (ty === 1 || ty === 4 || ty === 5) return true;
      if (ty === 2 || ty === 3) minors++;
    }
    return minors >= 2;
  }
  const winPct = (cp) => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * Math.max(-1000, Math.min(1000, cp)))) - 1);
  const fmtClock = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
  function toast(msg) { const d = document.createElement('div'); d.className = 'toast'; d.textContent = msg; document.body.appendChild(d); setTimeout(() => d.remove(), 1800); }
  const buzz = (p) => { if (prefs.vibrate && navigator.vibrate) { try { navigator.vibrate(p); } catch (e) { /* ignore */ } } };
  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); } catch (e) {
      const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (e2) { /* ignore */ } ta.remove();
    }
    toast(t('copied'));
  }
  async function shareText(text, title) {
    const cap = window.Capacitor;
    if (cap && cap.isNativePlatform && cap.isNativePlatform() && cap.Plugins.Daily) { try { await cap.Plugins.Daily.share({ title, text }); return; } catch (e) { /* copy instead */ } }
    if (navigator.share) { try { await navigator.share({ title, text }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
    copyText(text);
  }

  /* ---------- sharing files and pictures, and taking in what others share ---------- */
  const nativeShare = () => { const c = window.Capacitor; return c && c.isNativePlatform && c.isNativePlatform() && c.Plugins.Daily; };
  const inviteLink = (kind, code) => RELAY_URL.replace(/^ws/, 'http') + '/' + kind + '/' + code;
  function download(name, href) { const a = document.createElement('a'); a.href = href; a.download = name; a.click(); }
  async function shareAsFile(name, text) {
    const p = nativeShare();
    if (p) { try { await p.shareFile({ name, mime: 'text/plain', text, title: t('app') }); } catch (e) { toast(t('shareFailed')); } return; }
    download(name, 'data:application/x-chess-pgn;charset=utf-8,' + encodeURIComponent(text));
  }
  async function sharePicture(fen, flipped) {
    const css = getComputedStyle(document.body), colour = (n) => css.getPropertyValue(n).trim();
    try {
      const url = await Picture.draw({ fen, flipped, style: prefs.pieces | 0, light: colour('--light'), dark: colour('--dark'), title: t('app'),
        caption: t('colourMoves', { c: colourName(fen.split(' ')[1] === 'b' ? BLACK : WHITE) }) });
      const p = nativeShare();
      if (p) await p.shareFile({ name: 'chess-position.png', mime: 'image/png', base64: url.split(',')[1], title: t('app') });
      else download('chess-position.png', url);
    } catch (e) { toast(t('shareFailed')); }
  }
  async function fromPicture(src) {
    toast(t('picReading'));
    let r = null;
    try { r = await Picture.read(src); } catch (e) { /* not a readable picture */ }
    if (!r || PosCoach.validate(r.fen) && r.exact) { toast(t('picNone')); return; }
    closeSheet();
    analysis.loadPosition(r.fen, r.flipped, r.exact ? t('picExact') : t('picCheck'));
    showTab('analyze'); $('#views').scrollTop = 0;
  }
  /* text another app sent us: an invite, a position (FEN) or one or more games (PGN) */
  function takeText(text) {
    const s = String(text).trim(), link = /\/([jd])\/([A-Z2-9]{6})(?![A-Z0-9])/.exec(s);
    if (link) { takeInvite((link[1] === 'd' ? 'daily:' : 'live:') + link[2]); return; }
    if (/^([pnbrqkPNBRQK1-8]+\/){7}[pnbrqkPNBRQK1-8]+(\s+[wb](\s.*)?)?$/.test(s)) {
      if (PosCoach.validate(s.split(/\s+/).length > 1 ? s : s + ' w - - 0 1')) { toast(t('shareNothing')); return; }
      analysis.loadPosition(s.split(/\s+/).length > 1 ? s : s + ' w - - 0 1', false, ''); closeSheet(); showTab('analyze'); return;
    }
    const r = Extras.parsePgn(s, IMPORT_MAX);
    if (!r.games.length) { toast(t('shareNothing')); return; }
    showTab('history'); importSheet(); $('#pgnText').value = s;
  }
  function takeInvite(invite) {
    const [kind, code] = String(invite).split(':');
    if (kind === 'club') { closeSheet(); showTab('settings'); club.join(code); return; }
    if (!/^[A-Z2-9]{6}$/.test(code || '')) return;
    closeSheet();
    if (kind === 'daily') { daily.join(code); return; }
    if (S.online && S.game && !S.game.over()) { toast(t('inviteBusy')); return; }
    showTab('play'); friendSheet(); $('#fcode').value = code;
  }
  async function checkShared() {
    const p = nativeShare(); if (!p || !p.consumeShared) return;
    let r; try { r = await p.consumeShared(); } catch (e) { toast(t('shareNothing')); return; }
    if (r.kind === 'invite') takeInvite(r.code);
    else if (r.kind === 'text') takeText(r.text);
    else if (r.kind === 'image') fromPicture(r.data);
    else if (r.kind === 'big') toast(t('fileBig'));
  }

  /* Drag and drop on top of tap-to-move. A drag is just "tap the piece, then tap where you let go", so every
     board (play, puzzles, daily, analyze) follows its own rules. Some screens rebuild their board after a tap,
     so the board is looked up again by id instead of keeping the old element. */
  let lastDrag = 0;
  function wireDrag(host, onTap, pick, sqOf) {
    const live = () => (host.isConnected || !host.id ? host : document.getElementById(host.id));
    host.addEventListener('pointerdown', (e) => {
      const c = e.target.closest('.sq');
      if (!c || !c.classList.contains('has') || !e.isPrimary || e.button > 0) return;
      const i = +c.dataset.i, from = sqOf(i), x0 = e.clientX, y0 = e.clientY;
      if (e.target.releasePointerCapture && e.target.hasPointerCapture && e.target.hasPointerCapture(e.pointerId)) e.target.releasePointerCapture(e.pointerId);
      let ghost = null, src = null, dead = false;
      const cell = () => { const h = live(); return h && h.children[i]; };
      const choose = () => {
        if (pick) return pick(from);
        const now = cell(); if (!now || now.classList.contains('tgt')) return false;      // dragging a capturable piece is not a move
        if (!now.classList.contains('sel')) onTap(from);
        const after = cell(); return !!(after && after.classList.contains('sel'));
      };
      const move = (ev) => {
        if (ev.pointerId !== e.pointerId || dead) return;
        if (!ghost) {
          if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 8) return;
          if (!choose() || !cell()) { dead = true; return; }
          src = cell(); const h = live(), size = src.getBoundingClientRect().width, pc = src.querySelector('.pc');
          ghost = document.createElement('div'); ghost.className = 'dragghost';
          ghost.style.width = ghost.style.height = size + 'px'; ghost.style.fontSize = h.style.fontSize;
          ghost.appendChild(pc.cloneNode(true)); document.body.appendChild(ghost); src.classList.add('lift');
        }
        const s = parseFloat(ghost.style.width);
        ghost.style.transform = `translate(${ev.clientX - s / 2}px, ${ev.clientY - s * 0.75}px)`;
        ev.preventDefault();
      };
      const up = (ev) => {
        if (ev.pointerId !== e.pointerId) return;
        window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
        if (!ghost) return;
        ghost.remove(); src.classList.remove('lift'); lastDrag = Date.now();
        if (ev.type !== 'pointerup') return;
        const at = document.elementFromPoint(ev.clientX, ev.clientY), to = at && at.closest('.sq');
        if (to && to.parentElement === live() && +to.dataset.i !== i) onTap(sqOf(+to.dataset.i));
      };
      window.addEventListener('pointermove', move, { passive: false }); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    });
  }

  /* ---------- board component ---------- */
  function makeBoard(host, onTap, pick) {
    host.classList.add('board'); host.innerHTML = '';
    const cells = []; let flipped = false;
    for (let i = 0; i < 64; i++) {
      const d = document.createElement('div'); d.className = 'sq'; d.dataset.i = i;
      const pc = document.createElement('span'); pc.className = 'pc';
      const f = document.createElement('i'); f.className = 'cf'; const r = document.createElement('i'); r.className = 'cr';
      d.append(pc, f, r); host.appendChild(d); cells.push({ d, pc, f, r });
    }
    const sqOf = (i) => { const row = i >> 3, col = i & 7; return (flipped ? row : 7 - row) * 16 + (flipped ? 7 - col : col); };
    host.addEventListener('click', (e) => { const c = e.target.closest('.sq'); if (c && onTap && Date.now() - lastDrag > 120) onTap(sqOf(+c.dataset.i)); });
    if (onTap) wireDrag(host, onTap, pick, sqOf);
    // pieces are sized from the board, also when the phone or tablet is turned
    if (window.ResizeObserver) new ResizeObserver(() => { if (host.clientWidth) host.style.fontSize = (host.clientWidth / 8 * 0.8) + 'px'; }).observe(host);
    return {
      render(v) {
        flipped = !!v.flipped;
        if (host.clientWidth) host.style.fontSize = (host.clientWidth / 8 * 0.8) + 'px';
        for (let i = 0; i < 64; i++) {
          const sq = sqOf(i), c = cells[i], file = sq & 7, rank = sq >> 4, p = v.b[sq];
          let cls = 'sq ' + (((file + rank) & 1) ? 'light' : 'dark');
          if (v.last && (v.last[0] === sq || v.last[1] === sq)) cls += ' last';
          if (v.sel === sq) cls += ' sel';
          if (v.hint && (v.hint[0] === sq || v.hint[1] === sq)) cls += ' hint';
          if (v.check === sq) cls += ' check';
          if (v.pre && (v.pre[0] === sq || v.pre[1] === sq)) cls += ' pre';
          if (v.targets && v.targets.has(sq)) cls += p ? ' tgt cap' : ' tgt';
          if (p && onTap) cls += ' has';
          c.d.className = cls;
          c.pc.innerHTML = p ? pieceText(prefs.pieces | 0, p) : '';
          c.pc.className = 'pc ' + ((p >> 3) ? 'b' : 'w');
          c.r.textContent = (i & 7) === 0 ? rank + 1 : '';
          c.f.textContent = i >= 56 ? 'abcdefgh'[file] : '';
        }
      }
    };
  }

  /* ---------- game state ---------- */
  const S = { game: null, human: 0, level: 3, tc: '600+0', clock: null, snaps: [], view: -1, sel: -1, selMoves: [], flipExtra: false,
    thinking: false, token: 0, two: false, turnBoard: false, foe: '', foeSay: '', hintUsed: false, takebacks: 0, rated: true, hint: null, bestHere: null, coachMsg: null, tab: 'play', away: false };
  const board = makeBoard($('#board'), onTap);

  function newGame(opts) {
    if (!(opts && opts.online)) leaveOnline();
    S.token++; engineW.kill(); coachW.kill();
    S.game = new Game(opts && opts.startFen);
    S.human = opts.human; S.level = opts.level; S.tc = opts.tc; S.two = !!opts.two; S.turnBoard = !!opts.turnBoard; S.drill = opts.drill || '';
    const [base, inc] = opts.tc.split('+').map(Number);
    S.clock = { w: base * 1000, b: base * 1000, inc, timed: base > 0, running: false, last: Date.now() };
    S.snaps = [snap(S.game.pos, null)]; S.view = -1; S.sel = -1; S.selMoves = []; S.pre = null; S.flipExtra = false;
    for (const m of opts.moves || []) { S.game.play(m); S.snaps.push(snap(S.game.pos, [mFrom(m), mTo(m)])); }   // moves already made
    S.thinking = false; S.hintUsed = false; S.takebacks = 0; S.hint = null; S.bestHere = null; S.coachMsg = null;
    S.foe = opts.online || opts.two || opts.startFen || !prefs.personas ? '' : (opts.foe !== undefined ? opts.foe : prefs.foe) || ''; S.foeSay = '';
    if (!Characters.byId(S.foe)) S.foe = '';
    say('hello', true);
    saveCur(); renderAll();
    if (S.online || S.two) return;
    if (S.game.turn !== S.human) engineTurn(); else prefetchCoach();
  }
  function saveCur() {
    if (!S.game || S.game.over()) { LS.del('gmc2.cur'); return; }
    LS.set('gmc2.cur', { drill: S.drill || undefined, startFen: S.game.startFen, moves: S.game.moves, human: S.human, level: S.level, tc: S.tc, foe: S.foe, clock: S.clock, two: S.two, turnBoard: S.turnBoard,
      hintUsed: S.hintUsed, takebacks: S.takebacks,
      online: S.online ? { room: S.online.room, id: S.online.id, slot: S.online.slot, host: S.online.host, myColor: S.online.myColor, tc: S.online.tc, peerName: S.online.peerName, peerAv: S.online.peerAv, peerPid: S.online.peerPid } : undefined });
  }
  function restore(cur) {
    S.game = new Game(cur.startFen); S.human = cur.human; S.level = cur.level; S.drill = cur.drill || ''; S.tc = cur.tc; S.two = !!cur.two; S.turnBoard = !!cur.turnBoard;
    S.snaps = [snap(S.game.pos, null)];
    for (const m of cur.moves) { S.game.play(m); S.snaps.push(snap(S.game.pos, [mFrom(m), mTo(m)])); }
    S.clock = Object.assign({}, cur.clock, { last: Date.now() });
    S.hintUsed = cur.hintUsed; S.takebacks = cur.takebacks; S.foe = cur.foe || ''; S.foeSay = '';
    S.view = -1; S.sel = -1; S.pre = null; S.flipExtra = false; S.hint = null; S.bestHere = null; S.coachMsg = null; S.thinking = false;
  }
  const colourName = (c) => t(c === WHITE ? 'white' : 'black');
  const oppName = (e) => (e.two ? t('twoShort') : e.imported ? `${e.white} – ${e.black}` : e.online ? (e.oppN || t('friend')) : cpuName(e.foe, e.level));
  const activeFoe = () => (prefs.personas && !S.online && S.foe) || '';   // Settings can turn personalities off
  const loc = (o) => o[prefs.lang] || o.en;
  const cpuName = (foe, level) => { const c = Characters.byId(foe); return c ? `${loc(c.name)} (${c.rating})` : `${t('computer')} · ${t('levels')[level - 1]}`; };
  const cpuRating = (e) => { const c = Characters.byId(e.foe); return c ? c.rating : (LV[e.level - 1] || LV[0]).rating; };
  const foeCard = (c) => `<div class="foecard"><div class="foehead"><i>${c.face}</i><div><b>${esc(loc(c.name))}</b><span>${t('ratingAbout', { n: c.rating })}</span></div></div><p>${esc(loc(c.about))}</p>
    <div class="foecols"><div><h4 class="pos">${t('strengths')}</h4><ul>${loc(c.strengths).map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div><div><h4 class="neg">${t('weaknesses')}</h4><ul>${loc(c.weaknesses).map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div></div>
    <dl>${[['opening', 'phOpening'], ['mid', 'phMid'], ['end', 'phEnd']].map(([k, l]) => `<dt>${t(l)}</dt><dd>${esc(loc(c.prefs[k]))}</dd>`).join('')}</dl></div>`;
  /* what the opponent character says; most events only now and then, the important ones always */
  function say(event, always) {
    if (!activeFoe() || (!always && Math.random() < 0.3)) return;
    const l = Characters.line(activeFoe(), prefs.lang, event);
    if (l) S.foeSay = l;
  }
  function sayMove(pos, m, byHuman, san, mate) {
    if (mate) return;                                          // the end-of-game line says it
    const castle = mFlag(m) === FL_CK || mFlag(m) === FL_CQ;
    const taken = castle ? 0 : mFlag(m) === FL_EP ? 1 : pos.b[mTo(m)] & 7, check = san.includes('+');
    if (byHuman) {
      S.foeSay = '';
      if (taken === 5) say('youQueen', true); else if (mPromo(m)) say('youPromote', true); else if (check) say('youCheck'); else if (castle) say('youCastle', true); else if (taken && Math.random() < 0.6) say('youTake');
    } else if (taken === 5) say('iQueen', true); else if (check) say('iCheck'); else if (taken && Math.random() < 0.7) say('iTake'); else if (!S.foeSay && Math.random() < 0.25) say('think');
  }
  const outcome = (e) => (e.imported || e.two || e.result === '*' ? 'U' : e.result === '1/2-1/2' ? 'D' : ((e.result === '1-0') === (e.human === 0) ? 'W' : 'L'));
  const outcomeText = (sc) => t(sc === 'U' ? 'unfinished' : sc === 'W' ? 'won' : sc === 'L' ? 'lost' : 'drawn');
  // two players on one phone: the side to move is "the player"; the board turns only if they asked for that
  const player = () => (S.two ? S.game.turn : S.human);
  const flipped = () => (S.two ? S.turnBoard && S.game.turn === BLACK : S.human === BLACK) !== S.flipExtra;
  const resultFor = () => (S.game.result === '1/2-1/2' ? t('drawn') : t('colourWins', { c: colourName(S.game.result === '1-0' ? WHITE : BLACK) }));

  /* ---------- the rating card is always worked out from the games in History ----------
     Every finished game against the computer from the normal starting position is rated (hints and take-backs included).
     Friend games have no opponent rating and set-up practice games could be rigged, so they only count as W/D/L.
     prof.base carries the games that have dropped off the 100-game list. */
  const HISTORY_MAX = 100;
  const emptyTally = () => ({ rating: 1200, n: 0, games: 0, w: 0, d: 0, l: 0 });
  function tallyGame(tot, e) {
    if (e.two) { e.rated = false; e.rBefore = e.rAfter = tot.rating; return; }   // nobody's win or loss
    const sc = outcome(e);
    tot.games++; if (sc === 'W') tot.w++; else if (sc === 'L') tot.l++; else if (sc === 'D') tot.d++;
    e.rated = !e.online && e.startFen === Chess.START_FEN && sc !== 'U' && (!!LV[e.level - 1] || !!Characters.byId(e.foe));
    e.rBefore = tot.rating;
    if (e.rated) {
      const E = 1 / (1 + Math.pow(10, (cpuRating(e) - tot.rating) / 400)), K = tot.n < 30 ? 40 : 20;
      tot.rating += Math.round(K * ((sc === 'W' ? 1 : sc === 'D' ? 0.5 : 0) - E)); tot.n++;
    }
    e.rAfter = tot.rating;
  }
  function recalc() {
    const base = Object.assign(emptyTally(), prof.base);
    while (archive.length > HISTORY_MAX) {                  // imported games go first, so they never push out your own
      let i = archive.length - 1; while (i >= 0 && !archive[i].imported) i--;
      if (i >= 0) archive.splice(i, 1); else tallyGame(base, archive.pop());
    }
    const tot = Object.assign({}, base);
    for (let i = archive.length - 1; i >= 0; i--) if (!archive[i].imported) tallyGame(tot, archive[i]);      // oldest first
    Object.assign(prof, tot, { base }); saveProf(); saveArchive();
  }

  /* ---------- input ---------- */
  function onTap(sq) {
    const G = S.game;
    if (S.tab !== 'play' || S.view >= 0 || G.over()) return;
    if (!S.two && (S.thinking || G.turn !== S.human)) { premoveTap(sq); return; }
    if (S.thinking || G.turn !== player()) return;
    if (S.sel >= 0) {
      const cands = S.selMoves.filter((m) => mTo(m) === sq);
      if (cands.length) {
        if (cands.length > 1 && cands[0] && mPromo(cands[0])) { promoSheet(cands); return; }
        doMove(cands[0], true); return;
      }
    }
    const p = G.pos.b[sq];
    if (p && (p >> 3) === player()) { S.sel = sq; S.selMoves = G.legal().filter((m) => mFrom(m) === sq); S.hint = null; }
    else { S.sel = -1; S.selMoves = []; }
    renderBoardPlay();
  }
  /* A premove is chosen while the other side is thinking and played the moment their move arrives, if it is
     still legal then. One at a time; a pawn reaching the last row becomes a queen. */
  function premoveTap(sq) {
    const G = S.game;
    if (!prefs.premove || (S.online && !S.online.started)) return;
    const own = (x) => { const p = G.pos.b[x]; return !!p && (p >> 3) === S.human; };
    // could the piece on a ever go to b on an empty board? then a tap on an own piece means "recapture there"
    const reaches = (a, b) => {
      const type = G.pos.b[a] & 7, dr = (b >> 4) - (a >> 4), df = (b & 7) - (a & 7), r = Math.abs(dr), f = Math.abs(df);
      if (type === 6 && G.pos.c960 && (G.pos.b[b] & 7) === 4) return dr === 0;
      return type === 1 ? f === 1 && dr === (S.human === WHITE ? 1 : -1) : type === 2 ? r * f === 2 : type === 3 ? r === f : type === 4 ? !r || !f : type === 5 ? r === f || !r || !f : r <= 1 && f <= 1;
    };
    if (S.sel >= 0 && sq !== S.sel && (!own(sq) || reaches(S.sel, sq))) { S.pre = [S.sel, sq]; S.sel = -1; }
    else if (S.sel !== sq && own(sq)) { S.sel = sq; S.pre = null; }
    else { S.sel = -1; S.pre = null; }
    S.selMoves = [];
    renderBoardPlay();
  }
  // after the other side's move: keep a picked-up piece picked up, or play the waiting premove
  function afterReply(picked) {
    const G = S.game, pre = S.pre, token = S.token;
    S.pre = null;
    if (G.turn !== S.human) return;
    if (pre) {
      const found = G.legal().filter((x) => mFrom(x) === pre[0] && mTo(x) === pre[1]);
      const m = found.find((x) => mPromo(x) === 5) || found[0];
      if (m) setTimeout(() => { if (S.game === G && S.token === token && !G.over() && G.turn === S.human && S.view < 0) doMove(m, true); }, 120);
      else renderBoardPlay();
    } else if (picked >= 0 && G.pos.b[picked] && (G.pos.b[picked] >> 3) === S.human) {
      S.sel = picked; S.selMoves = G.legal().filter((x) => mFrom(x) === picked); renderBoardPlay();
    }
  }
  function promoSheet(cands) {
    const G = S.game;                                  // a flag or a resignation can end the game while choosing
    choosePromotion(cands, G.turn, (m) => { if (S.game === G && !G.over()) doMove(m, true); });
  }

  /* ---------- move flow ---------- */
  function tick() {
    const G = S.game, c = S.clock;
    if (!G || !c) return;
    const now = Date.now();
    if (!c.timed || !c.running || G.over() || (S.away && !S.online)) { c.last = now; return; }
    const dt = now - c.last; c.last = now;
    // A normal tick is ~250 ms. A big gap means the phone suspended the app (screen off, switched app,
    // WebView paused) without telling us: that time is not the player's thinking time, so don't charge it.
    if (dt > 2500 || dt < 0) return;
    const side = G.turn === WHITE ? 'w' : 'b';
    c[side] -= dt;
    if (c[side] > 0 && c[side] <= 20000 && (S.two || G.turn === S.human) && !c['warned' + side]) {
      c['warned' + side] = true; Extras.play('low'); buzz([120, 80, 120]);
    }
    if (c[side] <= 0) {
      c[side] = 0;
      const loser = G.turn, other = loser ^ 1;
      if (S.online && loser !== S.human) {                 // the opponent's clock ran out: give their own report a moment to arrive
        if (!c.oppZero) c.oppZero = now;
        if (now - c.oppZero < 6000) return;
        onlineSend({ t: 'claim' });
      } else if (S.online) onlineSend({ t: 'flag' });
      if (hasMating(G.pos, other)) G.end(loser === WHITE ? '0-1' : '1-0', 'time'); else G.end('1/2-1/2', 'timeDraw');
      finish();
    }
  }
  function doMove(m, byHuman) {
    const G = S.game;
    tick();
    const prevBest = S.bestHere && S.bestHere.ply === G.moves.length ? S.bestHere : null;
    const plyBefore = G.moves.length;
    const before = S.foe ? new Game(G.startFen) : null;
    if (before) for (const x of G.moves) before.play(x);
    const san = G.play(m);
    if (!san) return;
    S.snaps.push(snap(G.pos, [mFrom(m), mTo(m)]));
    const picked = !byHuman && S.view < 0 ? S.sel : -1;
    if (byHuman) S.pre = null;
    S.sel = -1; S.selMoves = []; S.hint = null; S.view = -1; S.bestHere = null;
    if (byHuman || (S.coachMsg && S.coachMsg.kind === 'hint')) S.coachMsg = null;
    if (before) sayMove(before.pos, m, byHuman, san, san.includes('#'));
    const mover = G.turn ^ 1, c = S.clock;
    if (c.timed) {
      if (G.moves.length > 2) c[mover ? 'b' : 'w'] += c.inc * 1000;
      if (G.moves.length >= 2) { c.running = true; c.last = Date.now(); }
    }
    buzz(san.includes('+') || san.includes('#') ? [20, 40, 20] : 12);
    Extras.forSan(san);
    if (S.online && byHuman) onlineSend({ t: 'mv', n: G.moves.length, u: Chess.uci(m), c: Math.round(c[mover ? 'b' : 'w']) });
    saveCur();
    if (G.over()) { finish(); return; }
    renderAll();
    if (!byHuman && !S.two) afterReply(picked);
    if (S.online || S.two) return;
    if (G.turn !== S.human) engineTurn(); else prefetchCoach();
    if (byHuman && prefs.coach === 2 && prevBest) coachAfterMove(prevBest, m, plyBefore);
  }
  async function engineTurn() {
    const G = S.game;
    if (S.two || G.over() || G.turn === S.human) return;
    const tok = S.token; S.thinking = true; renderStatus();
    const t0 = Date.now(), lv = LV[S.level - 1];
    let maxMs = lv.timeMs;
    const foe = Characters.byId(S.foe);
    if (foe) maxMs = 2500;
    if (S.clock.timed) maxMs = Math.max(150, Math.min(maxMs, S.clock[G.turn === WHITE ? 'w' : 'b'] / 30));
    try {
      const r = await engineW.req({ cmd: 'move', startFen: G.startFen, moves: G.moves.slice(), level: S.level, maxMs, style: foe ? foe.play : undefined });
      const wait = 380 - (Date.now() - t0); if (wait > 0) await sleep(wait);
      if (tok !== S.token || G.over()) return;
      S.thinking = false;
      if (r.move) doMove(r.move, false); else renderAll();
    } catch (e) {
      if (tok !== S.token) return;
      S.thinking = false; renderAll();
      if (e.message !== 'cancelled') toast(t('engineError'));
    }
  }
  function undo() {
    const G = S.game;
    if (S.online || !G.moves.length || G.over()) return;
    S.token++; engineW.kill(); coachW.kill(); S.thinking = false;
    let n = !S.two && G.turn === S.human ? 2 : 1;
    n = Math.min(n, G.moves.length);
    for (let i = 0; i < n; i++) { G.undo(); S.snaps.pop(); }
    S.takebacks++; S.foeSay = ''; say('undo', true); S.pre = null; S.sel = -1; S.selMoves = []; S.view = -1; S.hint = null; S.bestHere = null; S.coachMsg = null;
    saveCur(); renderAll();
    if (S.two) return;
    if (G.turn !== S.human) engineTurn(); else prefetchCoach();
  }
  function offerDraw() {
    const G = S.game;
    if (G.over()) return;
    if (S.online) {
      sheet(`<h2>${t('draw')}</h2><p class="muted">${t('offerDrawFriend')}</p><div class="row"><button id="no">${t('no')}</button><button class="primary" id="yes">${t('yes')}</button></div>`, (el) => {
        $('#no', el).onclick = closeSheet;
        $('#yes', el).onclick = () => { closeSheet(); onlineSend({ t: 'draw' }); toast(t('drawSent')); };
      });
      return;
    }
    if (S.two) {
      sheet(`<h2>${t('draw')}</h2><p class="muted">${t('twoDraw')}</p><div class="row"><button id="no">${t('no')}</button><button class="primary" id="yes">${t('yes')}</button></div>`, (el) => {
        $('#no', el).onclick = closeSheet;
        $('#yes', el).onclick = () => { closeSheet(); G.end('1/2-1/2', 'agreed'); finish(); };
      });
      return;
    }
    sheet(`<h2>${t('draw')}</h2><p class="muted">${t('offerDraw')}</p><div class="row"><button id="no">${t('no')}</button><button class="primary" id="yes">${t('yes')}</button></div>`, (el) => {
      $('#no', el).onclick = closeSheet;
      $('#yes', el).onclick = async () => {
        closeSheet();
        S.token++; engineW.kill(); S.thinking = false;
        try {
          const r = await coachW.req({ cmd: 'analyze', startFen: G.startFen, moves: G.moves.slice(), depth: 4, timeMs: 600 });
          const engScore = G.turn === S.human ? -r.score : r.score;
          if (engScore <= 40 && G.moves.length >= 20 || engScore <= -150) {
            toast(t('drawAccepted')); G.end('1/2-1/2', 'agreed'); finish();
          } else { toast(t('drawDeclined')); renderAll(); if (G.turn !== S.human) engineTurn(); }
        } catch (e) { renderAll(); if (G.turn !== S.human) engineTurn(); }
      };
    });
  }
  function resign() {
    const side = player();
    sheet(`<h2>${t('resign')}</h2><p class="muted">${S.two ? t('twoResign', { c: colourName(side) }) : t('resignConfirm')}</p><div class="row"><button id="no">${t('no')}</button><button class="danger" id="yes">${t('yes')}</button></div>`, (el) => {
      $('#no', el).onclick = closeSheet;
      $('#yes', el).onclick = () => { closeSheet(); if (S.online) onlineSend({ t: 'resign' }); S.game.end(side === WHITE ? '0-1' : '1-0', 'resigned'); finish(); };
    });
  }

  /* ---------- finishing, rating, archive ---------- */
  function finish() {
    const G = S.game;
    S.token++; engineW.kill(); coachW.kill(); S.thinking = false; S.clock.running = false; S.sel = -1; S.selMoves = []; S.pre = null;
    LS.del('gmc2.cur');
    const score = G.result === '1/2-1/2' ? 0.5 : ((G.result === '1-0') === (S.human === WHITE) ? 1 : 0);
    let entry = null, delta = 0, note = '';
    const drill = S.drill && TRAIN.ENDGAMES.find((d) => d.id === S.drill);
    if (S.drill && !drill) note = t('notKept');               // playing on, or practice from the middle: not kept
    else if (drill) {                                               // endgame practice is not a game in History
      const met = drill.goal === 'win' ? score === 1 : score >= 0.5;
      if (met) train.drillDone(drill.id);
      note = t(met ? 'drillMet' : 'drillNot');
    } else if (G.moves.length >= (S.online ? 1 : 4)) {
      entry = { id: Date.now(), date: new Date().toISOString(), human: S.human, level: S.level, tc: S.tc, foe: S.foe || undefined, result: G.result, reason: G.reason, two: S.two || undefined,
        startFen: G.startFen, moves: G.moves.slice(), sans: G.sans.slice(), online: !!S.online, oppN: S.online ? S.online.peerName : undefined, me: me.name, review: null };
      archive.unshift(entry); recalc();
      delta = entry.rAfter - entry.rBefore;
      if (!entry.rated) note = S.two ? t('twoNotRated') : t('unrated');
    } else note = S.two ? t('twoNotRated') : t('tooShort');
    buzz([40, 60, 40]); setTimeout(() => Extras.play('end'), 250);
    say(score === 1 ? 'iLose' : score === 0 ? 'iWin' : 'draw', true);
    renderAll();
    const title = S.two ? resultFor() : score === 1 ? t('won') : score === 0 ? t('lost') : t('drawn');
    const why = t('reason.' + G.reason);
    sheet(`<h2>${title}</h2><p class="muted">${esc(why)}</p>
      ${activeFoe() && S.foeSay ? `<div class="foesay" style="margin-bottom:10px"><i>${Characters.byId(activeFoe()).face}</i><span>${esc(S.foeSay)}</span></div>` : ''}
      ${entry && entry.rated ? `<div class="card"><div class="muted">${t('ratingChange')}</div><b style="font-size:1.6rem" class="${delta >= 0 ? 'pos' : 'neg'}">${delta >= 0 ? '+' : ''}${delta}</b> <span class="muted">→ ${prof.rating}</span></div>` : `<p class="muted">${esc(note)}</p>`}
      <div class="row">${entry ? `<button id="rv">${t('rev')}</button>` : ''}${S.online ? `<button class="primary" id="rm">${t('rematch')}</button>` : `<button class="primary" id="ng">${t('newGame')}</button>`}</div>
      <p style="margin:10px 0 0"><button id="cl" style="width:100%">${t('close')}</button></p>`, (el) => {
      if (entry) $('#rv', el).onclick = () => { closeSheet(); openReview(entry); };
      if (S.online) $('#rm', el).onclick = () => { closeSheet(); requestRematch(); };
      else $('#ng', el).onclick = () => { closeSheet(); newGameSheet(); };
      $('#cl', el).onclick = closeSheet;
    });
  }
  const pgnFor = (e) => {
    const g = new Game(e.startFen); for (const m of e.moves) g.play(m);
    g.result = e.result;
    if (e.two) return g.pgn({ White: t('white'), Black: t('black'), Date: e.date.slice(0, 10).replace(/-/g, '.') });
    if (e.imported) return g.pgn({ White: e.white, Black: e.black, Date: e.date.slice(0, 10).replace(/-/g, '.') });
    const lv = LV[e.level - 1] || LV[0], me = e.me || 'Player', cpu = e.online ? (e.oppN || 'Online friend') : Characters.byId(e.foe) ? Characters.byId(e.foe).name.en : `AI Grandmaster Chess level ${e.level}`;
    const [base, inc] = /^d/.test(e.tc) ? [0, 0] : e.tc.split('+').map(Number);
    return g.pgn({ White: e.human === 0 ? me : cpu, Black: e.human === 0 ? cpu : me, Date: e.date.slice(0, 10).replace(/-/g, '.'),
      WhiteElo: e.online ? '?' : (e.human === 0 ? e.rBefore : cpuRating(e)), BlackElo: e.online ? '?' : (e.human === 0 ? cpuRating(e) : e.rBefore),
      TimeControl: base ? (inc ? `${base}+${inc}` : String(base)) : '-', Termination: e.reason === 'time' ? 'Time forfeit' : 'Normal' });
  };

  /* ---------- coach ---------- */
  async function prefetchCoach() {
    const G = S.game;
    if (G.over() || G.turn !== S.human) return;
    const ply = G.moves.length, tok = S.token;
    try {
      const r = await coachW.req({ cmd: 'analyze', startFen: G.startFen, moves: G.moves.slice(), depth: 4, timeMs: 700 });
      if (tok !== S.token || G.moves.length !== ply) return;
      S.bestHere = { ply, move: r.move, score: r.score };
      if (S.hintPending) { S.hintPending = false; showHint(); }
    } catch (e) { /* cancelled */ }
  }
  function showHint() {
    const G = S.game, b = S.bestHere;
    if (!b || !b.move || b.ply !== G.moves.length) return;
    const san = sanOn(G.pos, b.move);
    S.hint = { squares: [mFrom(b.move), mTo(b.move)] };
    S.coachMsg = { kind: 'hint', cls: '', title: t('hintLabel'), text: `${san} — ${descText(describe(G.pos, b.move))}.` };
    renderAll();
  }
  function hintClick() {
    const G = S.game;
    if (G.over() || G.turn !== S.human || S.view >= 0) return;
    S.hintUsed = true; say('hint', true); saveCur();
    if (S.bestHere && S.bestHere.ply === G.moves.length) showHint();
    else { S.hintPending = true; S.coachMsg = { kind: 'hint', cls: '', title: t('hintLabel'), text: t('coachWorking') }; renderAll(); prefetchCoach(); }
  }
  async function coachAfterMove(prevBest, played, plyBefore) {
    const G = S.game, tok = S.token;
    const startFen = G.startFen, moves = G.moves.slice(0, plyBefore + 1);
    try {
      const r = await coachW.req({ cmd: 'analyze', startFen, moves, depth: 4, timeMs: 700 });
      if (tok !== S.token) return;
      const after = -r.score, loss = Math.max(0, Math.min(1000, prevBest.score) - Math.min(1000, after));
      const before = posAt(startFen, moves, plyBefore);
      const playedSan = G.sans[plyBefore] || '';
      if (played === prevBest.move || loss < 40) { S.coachMsg = { cls: 'ok', title: t('coachTitle'), text: t('greatMove') }; }
      else if (loss >= 70) {
        const after_ = posAt(startFen, moves, plyBefore + 1);
        const reply = r.move ? { san: sanOn(after_, r.move), d: describe(after_, r.move) } : null;
        const best = { san: sanOn(before, prevBest.move), d: describe(before, prevBest.move) };
        S.coachMsg = { cls: 'bad', title: t('coachTitle'), text: mistakeText(playedSan, loss, reply, best) };
        if (loss >= 300) say('blunder', true);
      }
      if (S.tab === 'play') { renderCoach(); renderFoe(); }
    } catch (e) { /* cancelled */ }
  }
  const classify = (loss, isBest) => isBest ? 'best' : loss >= 300 ? 'blunder' : loss >= 150 ? 'mistake' : loss >= 70 ? 'inacc' : 'good';
  function mistakeText(san, loss, reply, best) {
    const cls = classify(loss, false);
    const parts = [`${san} — ${t('cls.' + cls)}: ${t('itLoses', { p: loss >= 900 ? '9+' : (loss / 100).toFixed(1) })}.`];
    if (reply) {
      let tail = t('thatBetter');
      if (reply.d.k === 'd_capture') tail = t('thatWins', { piece: t('piece')[reply.d.p] });
      else if (reply.d.k === 'd_mate') tail = t('thatMates'); else if (reply.d.k === 'd_check') tail = t('thatChecks');
      parts.push(t('allows', { san: reply.san }) + tail + '.');
    }
    parts.push(t('bestWas', { san: best.san }) + ' ' + t('itDoes', { d: descText(best.d) }));
    return parts.join(' ');
  }

  /* ---------- rendering: play ---------- */
  function capturedInfo(b) {
    const init = [0, 8, 2, 2, 2, 1], cnt = [new Array(7).fill(0), new Array(7).fill(0)];
    for (let sq = 0; sq < 128; sq++) { if (sq & 0x88) { sq += 7; continue; } const p = b[sq]; if (p) cnt[p >> 3][p & 7]++; }
    const by = [[], []]; let mat = [0, 0];
    for (let c = 0; c < 2; c++) {
      for (let ty = 5; ty >= 1; ty--) { const miss = Math.max(0, init[ty] - cnt[c][ty]); for (let i = 0; i < miss; i++) by[c ^ 1].push(GL[ty]); }
      for (let ty = 1; ty <= 5; ty++) mat[c] += cnt[c][ty] * PV[ty];
    }
    return { by, diff: mat[0] - mat[1] };
  }
  function renderBars() {
    const G = S.game, idx = S.view < 0 ? S.snaps.length - 1 : S.view, sn = S.snaps[idx], ci = capturedInfo(sn.b), fl = flipped();
    const topSide = fl ? WHITE : BLACK, botSide = topSide ^ 1;
    for (const [id, side] of [['#barTop', topSide], ['#barBot', botSide]]) {
      const el = $(id), human = !S.two && side === S.human;
      const O = S.online, pn = O && O.peerName;
      const name = S.two ? colourName(side) : human ? me.name : (O ? (pn || t('friend')) : cpuName(S.foe, S.level));
      const avSrc = human ? me.av : (O && !prefs.hideAv ? O.peerAv : '');
      const who = $('.who', el); who.onclick = !human && O ? playerSheet : null; who.style.cursor = !human && O ? 'pointer' : '';
      const slot = $('.av', el); const nav = S.two ? avatarEl(side === WHITE ? '♔' : '♚', '') : human || O ? avatarEl(name, avSrc) : avatarEl(S.foe ? Characters.byId(S.foe).face : '♞', ''); slot.replaceWith(nav);
      const adv = side === WHITE ? ci.diff : -ci.diff;
      $('.nm', el).textContent = `${side === WHITE ? '♔ ' : '♚ '}${name}`;
      // from a set-up position nothing tells what was captured, so only the material count is shown
      $('.sub', el).textContent = (G.startFen === Chess.START_FEN || G.pos.c960 ? ci.by[side].join('') : '') + (adv > 0 ? `  +${adv}` : '');
      el.classList.toggle('active', !G.over() && G.turn === side);
      const clk = $('.clock', el);
      clk.dataset.side = side;
    }
    updateClocks();
  }
  function updateClocks() {
    for (const el of [$('#barTop'), $('#barBot')]) {
      const clk = $('.clock', el), side = +clk.dataset.side, ms = S.clock[side === WHITE ? 'w' : 'b'];
      clk.textContent = S.clock.timed ? fmtClock(ms) : '∞';
      clk.classList.toggle('low', S.clock.timed && ms < 20000);
    }
  }
  function renderBoardPlay() {
    // face to face: the player at the top of the phone reads their own pieces and bar the right way up
    const f2f = S.two && !S.turnBoard, top = flipped() ? 'w' : 'b';
    $('#board').classList.toggle('f2f-w', f2f && top === 'w'); $('#board').classList.toggle('f2f-b', f2f && top === 'b');
    $('#barTop').classList.toggle('upside', f2f);
    const idx = S.view < 0 ? S.snaps.length - 1 : S.view, sn = S.snaps[idx], live = S.view < 0;
    board.render({ b: sn.b, last: sn.last, check: sn.check, flipped: flipped(), sel: live ? S.sel : -1,
      targets: live && prefs.legal && S.sel >= 0 ? new Set(S.selMoves.map(mTo)) : null, hint: live && S.hint ? S.hint.squares : null, pre: live ? S.pre : null });
  }
  function renderStatus() {
    const G = S.game; let txt;
    if (G.over()) {
      const sc = G.result === '1/2-1/2' ? 0.5 : ((G.result === '1-0') === (S.human === WHITE) ? 1 : 0);
      txt = `${S.two ? resultFor() : sc === 1 ? t('won') : sc === 0 ? t('lost') : t('drawn')} — ${t('reason.' + G.reason)}`;
    } else if (S.view >= 0) txt = t('viewing');
    else if (S.two) txt = (G.pos.inCheck() ? t('check') + ' ' : '') + t('colourMoves', { c: colourName(G.turn) });
    else if (S.thinking) txt = t('thinking');
    else if (S.online && !S.online.connected) txt = t('reconnecting');
    else if (S.online && S.online.started && !S.online.peerOn) txt = t('oppAway');
    else txt = (G.pos.inCheck() ? t('check') + ' ' : '') + (G.turn === S.human ? t('yourTurn') : (S.online ? t('oppTurn') : t('thinking')));
    $('#statusText').textContent = txt;
    const bl = $('#bLive'); bl.hidden = S.view < 0; bl.textContent = t('backToLive');
    $('#bUndo').disabled = !!S.online || !G.moves.length || G.over();
    $('#bHint').disabled = !!S.online || S.two || G.over() || G.turn !== S.human || S.view >= 0 || S.thinking;
    $('#bDraw').disabled = G.over() || G.moves.length < 2; $('#bResign').disabled = G.over();
  }
  function renderCoach() {
    const el = $('#coachBox'), m = S.coachMsg;
    if (!m) { el.hidden = true; return; }
    el.hidden = false; el.className = 'coach ' + (m.cls || ''); el.innerHTML = `<b>${esc(m.title)}</b>${esc(m.text)}`;
  }
  function renderFoe() {
    const el = $('#foeSay'), c = activeFoe() ? Characters.byId(activeFoe()) : null;
    el.hidden = !(c && S.foeSay);
    if (!el.hidden) el.innerHTML = `<i>${c.face}</i><span>${esc(S.foeSay)}</span>`;
  }
  function renderMoves() {
    const G = S.game, el = $('#moveList');
    if (!G.sans.length) { el.innerHTML = `<span class="muted">${t('noMoves')}</span>`; return; }
    const first = G.pos._startSide === BLACK ? 1 : 0; let h = '';
    G.sans.forEach((s, i) => {
      const ply = i + first;
      if (ply % 2 === 0 || i === 0) h += `<span class="no">${Math.floor(ply / 2) + 1}${ply % 2 ? '…' : '.'}</span>`;
      const cur = (S.view < 0 ? G.sans.length : S.view) === i + 1;
      h += `<span class="mv${cur ? ' cur' : ''}" data-i="${i + 1}">${esc(s)}</span>`;
    });
    const rep = new Game(G.startFen), seen = [];
    for (const m of G.moves.slice(0, 36)) { rep.play(m); seen.push(rep.pos.fen()); }
    const opening = Openings.find(seen);
    el.innerHTML = (opening ? `<div class="opening">${esc(opening)}</div>` : '') + h;
    el.querySelectorAll('.mv').forEach((n) => n.onclick = () => { const k = +n.dataset.i; S.view = k === G.sans.length ? -1 : k; renderAll(); });
    const cur = el.querySelector('.cur');
    if (S.view < 0 || !cur) el.scrollTop = el.scrollHeight;      // scroll only the list, never the page
    else if (cur.offsetTop < el.scrollTop || cur.offsetTop + cur.offsetHeight > el.scrollTop + el.clientHeight) el.scrollTop = Math.max(0, cur.offsetTop - 24);
  }
  function renderAll() {
    if (!S.game) return;
    $('#ratingChip').textContent = `${t('rating')} ${prof.rating}`;
    renderBars(); renderBoardPlay(); renderStatus(); renderFoe(); renderCoach(); renderMoves();
  }

  /* ---------- sheets ---------- */
  function sheet(html, wire) { $('#sheet').innerHTML = html; $('#modal').hidden = false; if (wire) wire($('#sheet')); }
  function closeSheet() { $('#modal').hidden = true; }
  $('#modal').addEventListener('click', (e) => { if (e.target.id === 'modal') closeSheet(); });
  /* ---------- time-control picker (grouped, like Chess.com) ---------- */
  const TC_GROUPS = [['bullet', [['60+0', '1 min'], ['60+1', '1 | 1'], ['120+1', '2 | 1']]], ['blitz', [['180+0', '3 min'], ['180+2', '3 | 2'], ['300+0', '5 min']]],
    ['rapid', [['600+0', '10 min'], ['600+5', '10 | 5'], ['900+10', '15 | 10']]], ['classical', [['1800+0', '30 min'], ['1800+20', '30 | 20']]], ['none', [['0+0', null]]]];
  const tcLabel = (k) => { if (/^d\d$/.test(k)) return t('tcDaily', { n: +k.slice(1) }); for (const [g, items] of TC_GROUPS) for (const [kk, l] of items) if (kk === k) return g === 'none' ? t('noClock') : `${l} (${t('tcg.' + g)})`; return k; };
  const tcPicker = (id) => `<div class="tcard" id="${id}"><button type="button" class="tchead" aria-expanded="false"><span class="tcval"></span><span class="tcarrow">▾</span></button><div class="tcbody" hidden>${TC_GROUPS.map(([g, items]) => `<div class="tcg">${esc(t('tcg.' + g))}</div><div class="tcrow">${items.map(([k, l]) => `<button type="button" data-v="${k}">${esc(l || t('noClock'))}</button>`).join('')}</div>`).join('')}</div></div>`;
  function wireTc(el, id, o) {
    const root = el.querySelector('#' + id), head = root.querySelector('.tchead'), body = root.querySelector('.tcbody');
    if (!TC_GROUPS.some(([, items]) => items.some(([k]) => k === o.tc))) o.tc = '600+0';
    const mark = () => { root.querySelectorAll('.tcbody button').forEach((b) => b.classList.toggle('on', b.dataset.v === o.tc)); root.querySelector('.tcval').textContent = '⏱ ' + tcLabel(o.tc); };
    const toggle = (open) => { body.hidden = !open; head.setAttribute('aria-expanded', String(open)); root.classList.toggle('open', open); };
    head.onclick = () => toggle(body.hidden);
    root.querySelectorAll('.tcbody button').forEach((b) => b.onclick = () => { o.tc = b.dataset.v; mark(); toggle(false); });
    mark();
  }
  /* ---------- play a friend (online, through the relay server) ----------
     Two phones join a room by a 6-letter code. The relay only forwards messages; the game runs on both phones.
     Messages: cfg (colours + time), mv (a move + the mover's clock), sync (full move list after a reconnect),
     draw / drawYes / drawNo, resign, flag (I ran out of time), claim (your time ran out here), rem (rematch). */
  const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const rnd = (n) => { const x = new Uint8Array(n); crypto.getRandomValues(x); return x; };
  const newCode = () => Array.from(rnd(6), (x) => ALPHA[x % ALPHA.length]).join('');
  const newId = () => Array.from(rnd(8), (x) => x.toString(16).padStart(2, '0')).join('');
  function onlineSend(o) { const O = S.online; if (O && O.ws && O.ws.readyState === 1) { try { O.ws.send(JSON.stringify(o)); } catch (e) { /* ignore */ } } }
  function leaveOnline(silent) {
    const O = S.online; if (!O) return;
    if (!silent && O.started && S.game && !S.game.over()) onlineSend({ t: 'resign' });
    if (O.started && S.game && !S.game.over() && S.game.moves.length) keepUnfinished(O, silent ? '*' : iLose());
    O.closed = true; clearInterval(O.ping); clearTimeout(O.retry);
    if (O.ws) { try { O.ws.close(); } catch (e) { /* ignore */ } }
    S.online = null;
  }
  function keepUnfinished(O, result) {
    const G = S.game;
    archive.unshift({ id: Date.now(), date: new Date().toISOString(), human: S.human, level: S.level, tc: S.tc, result, reason: 'left',
      startFen: G.startFen, moves: G.moves.slice(), sans: G.sans.slice(), online: true, oppN: O.peerName, me: me.name, review: null });
    recalc();
  }
  function onlineFail(kind) {
    const lost = S.online && S.online.started && S.game && !S.game.over();
    toast(t('olErr_' + kind)); leaveOnline(true); closeSheet();
    // the friend's game cannot go on alone: it is in History, start afresh
    if (lost) { LS.del('gmc2.cur'); newGame({ human: S.human, level: S.level || 3, tc: S.tc || '600+0' }); } else if (S.game) renderAll();
  }
  function connectOnline(create) {
    const O = S.online; if (!O || O.closed) return;
    let ws;
    try { ws = new WebSocket(RELAY_URL + '/ws/' + O.room); } catch (e) { onlineFail('conn'); return; }
    O.ws = ws; O.connected = false;
    ws.onopen = () => ws.send(JSON.stringify({ t: 'join', room: O.room, id: O.id, create: !!create }));
    ws.onmessage = (ev) => { let m; try { m = JSON.parse(ev.data); } catch (e) { return; } onlineMsg(m); };
    ws.onclose = () => {
      if (O.closed || O.ws !== ws) return;
      O.connected = false; O.peerOn = false; clearInterval(O.ping);
      if (!O.everConnected) { onlineFail('conn'); return; }
      updateWait(); if (S.game) renderStatus();
      O.tries = (O.tries || 0) + 1;
      if (O.tries > 40) { onlineFail('gone'); return; }
      clearTimeout(O.retry); O.retry = setTimeout(() => connectOnline(false), Math.min(15000, 1000 * O.tries));
    };
    ws.onerror = () => {};
  }
  function updateWait() {
    const O = S.online, el = $('#olStatus'); if (!O || !el) return;
    el.textContent = !O.connected ? t('connecting') : (O.host ? t('waitingFriend') : t('waitingHost'));
  }
  function hostStart() {
    const O = S.online; if (!O || !O.host) return;
    onlineSend({ t: 'cfg', hc: O.myColor, tc: O.tc });
    if (!O.started) { startOnlineGame(); Extras.play('join'); buzz([60, 80, 60]); }      // the friend has arrived
  }
  function startOnlineGame() {
    const O = S.online; if (!O) return;
    closeSheet(); O.started = true; O.remMine = O.remTheirs = false; O.theirDraw = false;
    showTab('play'); newGame({ human: O.myColor, level: S.level || 3, tc: O.tc, online: true });
  }
  function dropOnline() { leaveOnline(true); LS.del('gmc2.cur'); if (S.game) newGame({ human: S.human, level: S.level || 3, tc: S.tc || '600+0' }); }
  function blockPlayer(pid, name) { if (pid && !isBlocked(pid)) { blocked.push({ pid, name }); saveBlocked(); } }
  function reportMail(name, pid) {
    const body = `${t('reportBody')}\n\nPlayer: ${name}\nPlayer ID: ${pid}\nDate: ${new Date().toISOString().slice(0, 10)}\n\n${t('reportWhy')}\n`;
    window.location.href = `mailto:${REPORT_EMAIL}?subject=${encodeURIComponent('Report a player')}&body=${encodeURIComponent(body)}`;
  }
  function playerSheet() {
    const O = S.online; if (!O) return;
    const name = O.peerName || t('friend'), pid = O.peerPid || '';
    sheet(`<h2>${esc(name)}</h2><div class="meline">${avatarHTML(name, prefs.hideAv ? '' : O.peerAv, true)}<p class="muted" style="margin:0">${t('playerNote')}</p></div>
      <div class="row" style="margin-top:10px"><button id="pb">${t('blockPlayer')}</button><button class="danger" id="pr">${t('reportPlayer')}</button></div>
      <p style="margin:10px 0 0"><button id="pc" style="width:100%">${t('close')}</button></p>`, (el) => {
      $('#pc', el).onclick = closeSheet;
      $('#pb', el).onclick = () => { blockPlayer(pid, name); closeSheet(); toast(t('blockedDone')); dropOnline(); };
      $('#pr', el).onclick = () => { blockPlayer(pid, name); closeSheet(); dropOnline(); reportMail(name, pid); };
    });
  }
  function sendProfile() { onlineSend({ t: 'prof', n: me.name, a: me.avs, p: me.pid }); }
  function sendSync() {
    const G = S.game, c = S.clock; if (!G || !c) return;
    onlineSend({ t: 'sync', moves: G.moves.map((m) => Chess.uci(m)), w: Math.round(c.w), b: Math.round(c.b) });
  }
  function applyRemote(u) {
    const G = S.game, mv = G.legal().find((x) => Chess.uci(x) === u);
    if (!mv) return false;
    doMove(mv, false); return true;
  }
  function endOnline(result, reason) { const G = S.game; if (!G || G.over()) return; G.end(result, reason); finish(); }
  const iWin = () => (S.human === WHITE ? '1-0' : '0-1'), iLose = () => (S.human === WHITE ? '0-1' : '1-0');
  function onlineMsg(m) {
    const O = S.online; if (!O) return;
    const G = S.game;
    switch (m.t) {
      case 'joined':
        O.connected = true; O.everConnected = true; O.tries = 0; O.slot = m.slot; O.peerOn = !!m.peer;
        clearInterval(O.ping); O.ping = setInterval(() => onlineSend({ t: 'ping' }), 25000);
        if (O.host && m.peer) hostStart();
        if (m.peer) sendProfile();
        if (O.started) sendSync();
        updateWait(); if (G) renderStatus();
        break;
      case 'peer':
        if (O.started && G && !G.over() && !!m.on !== !!O.peerOn) { Extras.play(m.on ? 'join' : 'gone'); buzz(m.on ? [60, 80, 60] : [250]); }
        O.peerOn = !!m.on;
        if (m.on) sendProfile();
        if (m.on) { if (O.host) onlineSend({ t: 'cfg', hc: O.myColor, tc: O.tc }); if (O.started) sendSync(); else if (O.host) hostStart(); }
        if (G) renderStatus();
        break;
      case 'err':
        if (m.e === 'exists' && O.host && !O.started) { O.room = newCode(); connectOnline(true); const c = $('#olCode'); if (c) c.textContent = O.room; }
        else onlineFail(['noroom', 'full'].includes(m.e) ? m.e : 'bad');
        break;
      case 'prof':
        O.peerName = cleanName(m.n) || t('friend'); O.peerAv = AV_RE.test(m.a || '') ? m.a : ''; O.peerPid = /^[0-9a-f]{16}$/.test(m.p || '') ? m.p : '';
        if (isBlocked(O.peerPid)) { leaveOnline(true); closeSheet(); toast(t('blockedLeft')); dropOnline(); break; }
        if (S.game) { renderBars(); saveCur(); }
        break;
      case 'cfg':
        if (!O.host && !O.started) { O.myColor = (m.hc | 0) ^ 1; O.tc = String(m.tc); startOnlineGame(); }
        break;
      case 'mv': {
        if (!G || G.over() || !O.started || G.turn === S.human) break;
        if (m.n !== G.moves.length + 1) { sendSync(); break; }
        if (!applyRemote(String(m.u))) { sendSync(); break; }
        if (S.clock.timed && typeof m.c === 'number') { S.clock[(S.game.turn ^ 1) === WHITE ? 'w' : 'b'] = m.c; S.clock.oppZero = 0; renderAll(); }
        break;
      }
      case 'sync':
        if (!G || G.over() || !O.started || !Array.isArray(m.moves) || m.moves.length <= G.moves.length) break;
        if (!G.moves.every((x, i) => Chess.uci(x) === m.moves[i])) break;
        for (let i = G.moves.length; i < m.moves.length && !S.game.over(); i++) if (!applyRemote(String(m.moves[i]))) break;
        if (S.clock.timed && typeof m.w === 'number') { S.clock.w = m.w; S.clock.b = m.b; }
        renderAll();
        break;
      case 'resign': endOnline(iWin(), 'resigned'); break;
      case 'flag': endOnline(iWin(), 'time'); break;
      case 'claim': endOnline(iLose(), 'time'); break;
      case 'drawYes': endOnline('1/2-1/2', 'agreed'); break;
      case 'drawNo': toast(t('drawDeclinedFriend')); break;
      case 'draw':
        if (!G || G.over()) break;
        Extras.play('ask'); buzz([60, 80, 60]);
        sheet(`<h2>${t('draw')}</h2><p class="muted">${t('drawAsk')}</p><div class="row"><button id="no">${t('decline')}</button><button class="primary" id="yes">${t('accept')}</button></div>`, (el) => {
          $('#no', el).onclick = () => { closeSheet(); onlineSend({ t: 'drawNo' }); };
          $('#yes', el).onclick = () => { closeSheet(); onlineSend({ t: 'drawYes' }); endOnline('1/2-1/2', 'agreed'); };
        });
        break;
      case 'rem':
        O.remTheirs = true;
        if (O.remMine) { doRematch(); break; }
        Extras.play('ask'); buzz([60, 80, 60]);
        sheet(`<h2>${t('rematch')}</h2><p class="muted">${t('rematchAsk')}</p><div class="row"><button id="no">${t('decline')}</button><button class="primary" id="yes">${t('accept')}</button></div>`, (el) => {
          $('#no', el).onclick = () => { closeSheet(); O.remTheirs = false; };
          $('#yes', el).onclick = () => { closeSheet(); O.remMine = true; onlineSend({ t: 'rem' }); doRematch(); };
        });
        break;
      default: break;
    }
  }
  function requestRematch() {
    const O = S.online; if (!O) return;
    O.remMine = true; onlineSend({ t: 'rem' });
    if (O.remTheirs) doRematch(); else toast(t('rematchSent'));
  }
  function doRematch() { const O = S.online; if (!O) return; O.myColor ^= 1; O.started = false; startOnlineGame(); }

  function friendSheet() {
    const o = { color: 'r', tc: prefs.tc };
    sheet(`<h2>👥 ${t('friendBtn')}</h2><p class="muted">${t('friendNote')}</p>
      <div class="meline">${avatarHTML(me.name, me.av)}<div style="flex:1"><div class="muted" style="font-size:.78rem">${t('playingAs')}</div><b>${esc(me.name)}</b></div><button id="fedit">${t('editProfile')}</button></div>
      <h3>${t('createGame')}</h3>
      <div class="row seg" id="fcol"><button data-v="w">♔ ${t('white')}</button><button data-v="r">🎲 ${t('random')}</button><button data-v="b">♚ ${t('black')}</button></div>
      <h3>${t('timeControl')}</h3>${tcPicker('ftcp')}
      <div class="row" style="margin-top:10px"><button class="primary" id="fcreate" style="width:100%">${t('createGame')}</button></div>
      <p style="margin:10px 0 0"><button id="fdaily" style="width:100%">${esc(daily.summary())}</button></p>
      <h3>${t('joinGame')}</h3>
      <div class="row"><input id="fcode" maxlength="6" autocapitalize="characters" autocomplete="off" placeholder="${t('codePlaceholder')}" style="flex:1;font-size:1.3rem;letter-spacing:.2em;text-transform:uppercase;text-align:center;padding:10px;border-radius:10px;border:1px solid var(--border);background:var(--card);color:inherit"><button id="fjoin">${t('join')}</button></div>
      <p style="margin:12px 0 0"><button id="fcl" style="width:100%">${t('cancel')}</button></p>`, (el) => {
      const mark = () => el.querySelectorAll('#fcol button').forEach((b) => b.classList.toggle('on', b.dataset.v === o.color));
      el.querySelectorAll('#fcol button').forEach((b) => b.onclick = () => { o.color = b.dataset.v; mark(); });
      wireTc(el, 'ftcp', o); mark();
      $('#fcl', el).onclick = closeSheet;
      $('#fedit', el).onclick = () => { closeSheet(); showTab('settings'); };
      $('#fdaily', el).onclick = () => { closeSheet(); daily.open(); };
      $('#fcreate', el).onclick = () => {
        const myColor = o.color === 'r' ? (Math.random() < 0.5 ? WHITE : BLACK) : (o.color === 'w' ? WHITE : BLACK);
        leaveOnline();
        S.online = { room: newCode(), id: newId(), host: true, myColor, tc: o.tc, started: false, connected: false, peerOn: false };
        waitSheet(); connectOnline(true);
      };
      $('#fjoin', el).onclick = () => {
        const code = ($('#fcode', el).value || '').toUpperCase().replace(/[^A-Z2-9]/g, '');
        if (code.length !== 6) { toast(t('olErr_bad')); return; }
        leaveOnline();
        S.online = { room: code, id: newId(), host: false, myColor: 0, tc: '600+0', started: false, connected: false, peerOn: false };
        waitSheet(); connectOnline(false);
      };
    });
  }
  function waitSheet() {
    const O = S.online;
    sheet(`<h2>👥 ${t('friendBtn')}</h2>
      ${O.host ? `<p class="muted">${t('shareCodeHint')}</p>` : ''}
      <div style="text-align:center;font-size:2.2rem;font-weight:800;letter-spacing:.25em;margin:14px 0" id="olCode">${O.room}</div>
      <p class="muted" style="text-align:center" id="olStatus"></p>
      <div class="row">${O.host ? `<button id="olShare">${t('share')}</button>` : ''}<button class="danger" id="olCancel">${t('cancel')}</button></div>`, (el) => {
      if (O.host) $('#olShare', el).onclick = () => shareText(t('shareCodeText', { code: S.online ? S.online.room : O.room }) + '\n' + inviteLink('j', S.online ? S.online.room : O.room), t('app'));
      $('#olCancel', el).onclick = () => { leaveOnline(true); closeSheet(); };
    });
    updateWait();
  }

  function newGameSheet() {
    const o = { color: prefs.color, level: prefs.level, tc: prefs.tc, foe: prefs.personas && Characters.byId(prefs.foe) ? prefs.foe : '' };
    const inProg = S.game && !S.game.over() && S.game.moves.length >= 4;
    sheet(`<h2>${t('newGame')}</h2>
      <p style="margin:0 0 6px"><button id="gfriend" style="width:100%">👥 ${t('friendBtn')}</button></p>
      <p style="margin:0 0 6px"><button id="gtwo" style="width:100%">🤝 ${t('twoBtn')}</button></p>
      <label class="toggle"><span>${t('c960')}</span><input type="checkbox" id="g960"></label><p class="muted" id="g960note" hidden style="margin:4px 0 0">${t('c960Note')}</p>
      <h3>${t('yourColor')}</h3><div class="row seg" id="gcol">
        <button data-v="w">♔ ${t('white')}</button><button data-v="r">🎲 ${t('random')}</button><button data-v="b">♚ ${t('black')}</button></div>
      <div id="gfoeBox"${prefs.personas ? '' : ' hidden'}><h3>${t('opponent')}</h3><div class="foes" id="gfoe">${[{ id: '', face: '♞', name: { en: t('computer'), es: t('computer') } }, ...Characters.list].map((c) => `<button type="button" data-v="${c.id}"><i>${c.face}</i><small>${esc(loc(c.name))}</small></button>`).join('')}</div></div>
      <div id="gfoeCard"></div>
      <div id="glvlBox"><h3>${t('level')}</h3><div class="lvl" id="glvl">${LV.map((l, i) => `<button data-v="${l.id}">${i + 1}<small>${esc(t('levels')[i])}</small><small>${t('approx', { n: l.rating })}</small></button>`).join('')}</div>
      </div>
      <h3>${t('timeControl')}</h3>${tcPicker('gtcp')}
      <button type="button" id="gdaily" style="width:100%;margin-top:8px">${esc(daily.summary())}</button>
      <p class="muted">${t('clocksNote')}</p>
      ${inProg ? `<p class="muted" style="color:var(--warn)">⚠ ${t('resignConfirm')}</p>` : ''}
      <div class="row" style="margin-top:12px"><button id="gc">${t('cancel')}</button><button class="primary" id="gs">${t('start')}</button></div>`, (el) => {
      const mark = () => {
        el.querySelectorAll('#gcol button').forEach((b) => b.classList.toggle('on', b.dataset.v === o.color));
        el.querySelectorAll('#glvl button').forEach((b) => b.classList.toggle('on', +b.dataset.v === o.level));
        el.querySelectorAll('#gfoe button').forEach((b) => b.classList.toggle('on', b.dataset.v === o.foe));
        const c = o.c960 ? null : Characters.byId(o.foe); $('#gfoeCard', el).innerHTML = c ? foeCard(c) : ''; $('#glvlBox', el).hidden = !!c;
        $('#gfoeBox', el).hidden = o.c960 || !prefs.personas; $('#g960note', el).hidden = !o.c960;
      };
      el.querySelectorAll('#gcol button').forEach((b) => b.onclick = () => { o.color = b.dataset.v; mark(); });
      el.querySelectorAll('#glvl button').forEach((b) => b.onclick = () => { o.level = +b.dataset.v; mark(); });
      el.querySelectorAll('#gfoe button').forEach((b) => b.onclick = () => { o.foe = b.dataset.v; mark(); });
      wireTc(el, 'gtcp', o); mark();
      $('#g960', el).onchange = (e) => { o.c960 = e.target.checked; mark(); };
      $('#gdaily', el).onclick = () => { closeSheet(); daily.open(); };
      $('#gc', el).onclick = closeSheet;
      $('#gfriend', el).onclick = friendSheet;
      $('#gtwo', el).onclick = twoSheet;
      $('#gs', el).onclick = () => {
        Object.assign(prefs, { color: o.color, level: o.level, tc: o.tc }); if (prefs.personas) prefs.foe = o.foe; savePrefs(); closeSheet();
        const human = o.color === 'r' ? (Math.random() < 0.5 ? WHITE : BLACK) : (o.color === 'w' ? WHITE : BLACK);
        showTab('play'); newGame({ human, level: o.level, tc: o.tc, startFen: o.c960 ? Chess.start960() : undefined });
      };
    });
  }
  function twoSheet() {
    const o = { tc: prefs.tc, turn: !!prefs.turnBoard };
    const inProg = S.game && !S.game.over() && S.game.moves.length >= 4;
    sheet(`<h2>🤝 ${t('twoBtn')}</h2><p class="muted">${t('twoNote')}</p>
      <h3>${t('twoBoard')}</h3><div class="row seg" id="wturn"><button data-v="0">${t('twoStill')}</button><button data-v="1">${t('twoTurns')}</button></div>
      <p class="muted" id="whint" style="margin:6px 0 0"></p>
      <h3>${t('timeControl')}</h3>${tcPicker('wtcp')}
      <label class="toggle"><span>${t('c960')}</span><input type="checkbox" id="w960"></label>
      ${inProg ? `<p class="muted" style="color:var(--warn)">⚠ ${t('resignConfirm')}</p>` : ''}
      <div class="row" style="margin-top:12px"><button id="no">${t('cancel')}</button><button class="primary" id="yes">${t('start')}</button></div>`, (el) => {
      const mark = () => {
        el.querySelectorAll('#wturn button').forEach((b) => b.classList.toggle('on', (b.dataset.v === '1') === o.turn));
        $('#whint', el).textContent = t(o.turn ? 'twoTurnsHint' : 'twoStillHint');
      };
      el.querySelectorAll('#wturn button').forEach((b) => b.onclick = () => { o.turn = b.dataset.v === '1'; mark(); });
      wireTc(el, 'wtcp', o); mark();
      $('#w960', el).onchange = (e) => { o.c960 = e.target.checked; };
      $('#no', el).onclick = closeSheet;
      $('#yes', el).onclick = () => {
        Object.assign(prefs, { tc: o.tc, turnBoard: o.turn }); savePrefs(); closeSheet();
        showTab('play'); newGame({ two: true, turnBoard: o.turn, human: WHITE, level: prefs.level, tc: o.tc, startFen: o.c960 ? Chess.start960() : undefined });
      };
    });
  }
  function installSheet() {
    sheet(`<h2>📱 ${t('installTitle')}</h2><ol class="steps">${t('installSteps').map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
      <div class="row">${deferredPrompt ? `<button class="primary" id="inow">${t('installNow')}</button>` : ''}<button id="icl">${t('close')}</button></div>`, (el) => {
      $('#icl', el).onclick = closeSheet;
      const n = $('#inow', el); if (n) n.onclick = async () => { closeSheet(); deferredPrompt.prompt(); deferredPrompt = null; $('#installBtn').hidden = true; };
    });
  }

  /* ---------- history ---------- */
  function renderHistory() {
    const el = $('#vHistory');
    const rows = archive.map((e) => {
      const sc = outcome(e);
      const dRat = e.rated ? e.rAfter - e.rBefore : null;
      const d = new Date(e.date);
      if (e.imported || e.two) return `<div class="card game" data-id="${e.id}"><div class="badge U">${e.two ? '👥' : 'PGN'}</div>
        <div><div class="g1">${esc(oppName(e))}</div><div class="g2">${e.two ? t('tagTwo') : '📥 ' + t('tagImported')} · ${d.toLocaleDateString()}</div>
        <div class="g2">${Math.ceil(e.moves.length / 2)} ${t(e.moves.length <= 2 ? 'move1' : 'moves')} · ${esc(e.result)}</div></div>
        <div class="rt"><div class="g2">${t('review')} ›</div></div></div>`;
      return `<div class="card game" data-id="${e.id}"><div class="badge ${sc}">${sc === 'W' ? t('wins') : sc === 'L' ? t('losses') : sc === 'D' ? t('draws') : '–'}</div>
        <div><div class="g1">${t('vs')} ${esc(oppName(e))} ${e.human === 0 ? '♔' : '♚'}</div>
        <div class="g2">${e.online ? '🌐 ' + t('tagOnline') : '🤖'} · ${d.toLocaleDateString()} ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
        <div class="g2">${Math.ceil(e.moves.length / 2)} ${t(e.moves.length <= 2 ? 'move1' : 'moves')} · ${esc(tcLabel(e.tc))}${sc === 'U' ? ' · ' + t('unfinished') : e.rated ? '' : ' · ' + t('notRated')}</div></div>
        <div class="rt">${dRat == null ? '—' : `<span class="${dRat >= 0 ? 'pos' : 'neg'}">${dRat >= 0 ? '+' : ''}${dRat}</span>`}<div class="g2">${t('review')} ›</div></div></div>`;
    }).join('');
    el.innerHTML = `<div class="card"><div class="muted">${t('rating')}</div><div style="font-size:2rem;font-weight:800">${prof.rating}</div>
      <div class="stats"><div><b>${prof.w}</b><span>${t('wins')}</span></div><div><b>${prof.d}</b><span>${t('draws')}</span></div><div><b>${prof.l}</b><span>${t('losses')}</span></div><div><b>${prof.games}</b><span>${t('record')}</span></div></div></div>
      <div class="row" style="margin:0 0 10px"><button id="stats">📈 ${Stats.title(prefs.lang)}</button><button id="impPgn">📥 ${t('importPgn')}</button></div>
      ${archive.length ? rows : `<p class="muted">${t('historyEmpty')}</p>`}
      ${archive.length ? `<button id="expAll" style="width:100%">${t('exportAll')}</button>` : ''}`;
    el.querySelectorAll('.game').forEach((n) => n.onclick = () => openReview(archive.find((e) => String(e.id) === n.dataset.id)));
    $('#impPgn', el).onclick = importSheet;
    $('#stats', el).onclick = () => showTab('stats');
    const ex = $('#expAll', el); if (ex) ex.onclick = () => shareAsFile('chess-games.pgn', archive.map(pgnFor).join('\n'));
  }

  function renderStats() {
    const el = $('#vStats'), rows = [];
    for (let i = archive.length - 1; i >= 0; i--) {                 // oldest first
      const e = archive[i], sc = outcome(e);
      if (e.two || e.imported || sc === 'U') continue;
      const fens = [], p = new Position(e.startFen); p._startSide = p.side;
      for (let k = 0; k < e.moves.length && k < 30; k++) { p.make(e.moves[k]); fens.push(p.fen()); }
      const opening = e.startFen === Chess.START_FEN ? Openings.find(fens) : '';
      rows.push({ sc, colour: e.human, opp: e.online ? e.oppN || t('friend') : cpuName(e.foe, e.level), opening: opening ? opening.replace(/:.*$/, '') : '',
        rating: e.rated ? e.rAfter : null, acc: ownAccuracy(e) });
    }
    el.innerHTML = Stats.html(rows, prefs.lang, esc, t('tabHistory'));
    $('#stBack', el).onclick = () => showTab('history');
  }
  // the player's accuracy in an analysed game, or null
  function ownAccuracy(e) {
    if (!e.review) return null;
    const res = e.review.res, side = new Position(e.startFen).side, list = [];
    for (let i = 0; i < e.moves.length; i++) {
      if (((side + i) & 1) !== e.human || Math.abs(res[i].s) >= 600) continue;
      list.push(res[i].m === e.moves[i] ? 100 : Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * Math.max(0, winPct(res[i].s) - winPct(-res[i + 1].s))) - 3.1669)));
    }
    return list.length ? list.reduce((a, b) => a + b, 0) / list.length : null;
  }

  const IMPORT_MAX = 20;
  function importSheet() {
    sheet(`<h2>📥 ${t('importPgn')}</h2><p class="muted">${t('importNote', { n: IMPORT_MAX })}</p>
      <textarea id="pgnText" rows="7" style="width:100%;box-sizing:border-box;padding:10px;border-radius:10px;border:1px solid var(--border);background:var(--card2);color:inherit;font:.8rem ui-monospace,Menlo,monospace" placeholder="1. e4 e5 2. Nf3 …" spellcheck="false"></textarea>
      <p style="margin:8px 0"><button id="pgnFile" style="width:100%">${t('chooseFile')}</button></p><input type="file" id="pgnPick" hidden>
      <div class="row"><button id="no">${t('cancel')}</button><button class="primary" id="yes">${t('importBtn')}</button></div>`, (el) => {
      $('#no', el).onclick = closeSheet;
      $('#pgnFile', el).onclick = () => $('#pgnPick', el).click();
      $('#pgnPick', el).onchange = (ev) => {
        const f = ev.target.files && ev.target.files[0]; if (!f) return;
        if (f.size > 500000) { toast(t('fileBig')); return; }
        f.text().then((s) => { $('#pgnText', el).value = s; }, () => toast(t('importNone')));
      };
      $('#yes', el).onclick = () => {
        const r = Extras.parsePgn($('#pgnText', el).value, IMPORT_MAX);
        if (!r.games.length) { toast(t('importNone')); return; }
        let id = Date.now();
        for (const g of r.games.slice().reverse()) archive.unshift(Object.assign({ id: id++, imported: true, human: 0, level: 1, tc: '0+0', reason: '', online: false, review: null }, g));
        recalc(); closeSheet(); renderHistory();
        toast(t('imported', { n: r.games.length }) + (r.bad ? ' · ' + t('importBad', { n: r.bad }) : ''));
      };
    });
  }

  /* ---------- review / post-mortem ---------- */
  let club = null, cardAwake = false, analysis = null, daily = null, puzzles = null, masters = null, guide = null, retry = null, train = null;
  let guideFrom = 'settings';   // where the guide's back button returns to
  const R = { entry: null, snaps: [], idx: 0, rows: null, info: null, board: null, accW: 0, accB: 0 };
  /* the reviewed game played automatically, at the speed set in Settings */
  let autoT = 0;
  function stopAuto() { clearTimeout(autoT); R.auto = false; }
  function autoStep() {
    clearTimeout(autoT);
    const e = R.entry;
    if (!R.auto || S.tab !== 'review' || !e) return;
    autoT = setTimeout(() => {
      if (!R.auto || S.tab !== 'review' || R.entry !== e) return;
      R.idx = Math.min(e.moves.length, R.idx + 1);
      if (R.idx >= e.moves.length) R.auto = false;
      renderReview(); autoStep();
    }, prefs.autoSec * 1000);
  }
  function openReview(entry) {
    stopAuto(); R.entry = entry; R.rows = null; R.idx = entry.moves.length;
    R.snaps = []; const p = new Position(entry.startFen); p._startSide = p.side; R.snaps.push(snap(p, null));
    for (const m of entry.moves) { p.make(m); R.snaps.push(snap(p, [mFrom(m), mTo(m)])); }
    if (entry.review) computeRows();
    showTab('review'); renderReview();
  }
  function computeRows() {
    const e = R.entry, res = e.review.res, n = e.moves.length;
    const g = new Game(e.startFen), info = [], rows = [];
    for (let i = 0; i <= n; i++) {
      const best = res[i] && res[i].m ? res[i].m : 0;
      info.push(best ? { san: g.sanBase(best, g.legal()), d: describe(g.pos, best), m: best } : null);
      if (i < n) g.play(e.moves[i]);
    }
    const startSide = new Position(e.startFen).side;
    const sums = [[], []];
    const walk = new Game(e.startFen), phases = [];
    for (let i = 0; i < n; i++) {
      phases.push(Extras.phaseOf(walk.pos.b, i)); walk.play(e.moves[i]);
      const mover = (startSide + i) & 1;
      const bestS = res[i].s, afterS = -res[i + 1].s;
      const loss = Math.max(0, Math.min(1000, bestS) - Math.min(1000, afterS));
      const isBest = res[i].m === e.moves[i];
      const w0 = winPct(bestS), w1 = winPct(afterS);
      const acc = Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * Math.max(0, w0 - w1)) - 3.1669));
      if (Math.abs(bestS) < 600) sums[mover].push(isBest ? 100 : acc);   // only count moves played while the game was still open
      const open = Math.abs(bestS) < 600;
      rows.push({ cls: classify(loss, isBest || loss < 15), loss, mover, acc: open ? (isBest ? 100 : acc) : null, drop: isBest ? 0 : Math.max(0, w0 - w1) });
    }
    R.sum = Extras.summary(rows, phases);
    const avg = (a) => a.length ? a.reduce((x, y) => x + y, 0) / a.length : -1;
    R.rows = rows; R.info = info; R.accW = avg(sums[0]); R.accB = avg(sums[1]); R.startSide = startSide;
  }
  async function runReview(deep) {
    const e = R.entry, box = $('#revProg');
    if (box) box.hidden = false;
    try {
      const r = await reviewW.req({ cmd: 'review', startFen: e.startFen, moves: e.moves, depth: 4, timeMs: deep ? 1800 : 500, deep: !!deep }, (d) => {
        const bar = $('#revBar'), tx = $('#revTxt');
        if (bar) bar.style.width = Math.round((d.i + 1) / d.n * 100) + '%';
        if (tx) tx.textContent = t('analysing', { i: d.i + 1, n: d.n });
      });
      e.review = { depth: 4, deep: !!deep, res: r.result.map((x) => ({ m: x.move, s: x.score, pv: x.pv })) };
      saveArchive(); if (e.onReview) e.onReview(e.review); computeRows(); if (S.tab === 'review' && R.entry === e) renderReview();
    } catch (err) { if (box) box.hidden = true; }
  }
  const CLS_COL = { best: '#34d399', good: '#a3e635', inacc: '#facc15', mistake: '#fb923c', blunder: '#f87171' };
  // the engine's best line from the position before ply i, as readable moves
  function bestLine(e, i) {
    const pv = e.review.res[i] && e.review.res[i].pv; if (!pv || pv.length < 2) return '';
    const g = new Game(e.startFen); for (let k = 0; k < i; k++) g.play(e.moves[k]);
    const out = [];
    for (const u of pv.slice(0, 6)) { const m = g.legal().find((x) => Chess.uci(x) === u); if (!m) break; g.result = '*'; out.push(g.play(m)); }
    return out.length > 1 ? out.join(' ') : '';
  }
  function reportCard(e, first) {
    const s = R.sum, num = (i) => Math.floor((i + first) / 2) + 1 + ((i + first) % 2 ? '…' : '.');
    const names = [Openings.find(R.snaps.slice(0, 31).map((_, k) => fenAt(e, k)))];
    let h = `<div class="card">${names[0] ? `<div class="muted" style="margin-bottom:6px">📖 ${esc(names[0])}</div>` : ''}<table style="width:100%;border-collapse:collapse;font-size:.9rem"><tr class="muted"><td></td><td style="text-align:center">♔</td><td style="text-align:center">♚</td></tr>`;
    for (const c of ['best', 'good', 'inacc', 'mistake', 'blunder']) h += `<tr><td><span class="clsdot" style="background:${CLS_COL[c]}"></span>${t('cls.' + c)}</td><td style="text-align:center">${s.counts[0][c]}</td><td style="text-align:center">${s.counts[1][c]}</td></tr>`;
    t('phases').forEach((p, k) => { if (s.phase[0][k] == null && s.phase[1][k] == null) return; const v = (x) => (x == null ? '—' : x + '%'); h += `<tr><td>${esc(p)}</td><td style="text-align:center">${v(s.phase[0][k])}</td><td style="text-align:center">${v(s.phase[1][k])}</td></tr>`; });
    h += '</table></div>';
    if (s.key.length) h += `<div class="card"><div class="muted" style="margin-bottom:6px">${t('keyMoments')}</div>` + s.key.map((k) => `<button data-key="${k.i + 1}" style="width:100%;text-align:left;margin-bottom:6px"><span class="clsdot" style="background:${CLS_COL[R.rows[k.i].cls]}"></span>${num(k.i)} ${esc(e.sans[k.i])} — ${t('cls.' + R.rows[k.i].cls)}${R.info[k.i] ? ' · ' + esc(t('bestWas', { san: R.info[k.i].san })) : ''}</button>`).join('') + '</div>';
    if (!e.review.deep) h += `<div class="card"><button id="doDeep" style="width:100%">🔬 ${t('analyseDeep')}</button><div id="revProg" hidden><div class="pbar"><i id="revBar"></i></div><div class="muted" id="revTxt"></div></div></div>`;
    return h;
  }
  function fenAt(e, k) { const p = new Position(e.startFen); p._startSide = p.side; for (let i = 0; i < k && i < e.moves.length; i++) p.make(e.moves[i]); return p.fen(); }
  function renderReview() {
    const el = $('#vReview'), e = R.entry; if (!e) return;
    const n = e.moves.length, startSide = R.startSide != null ? R.startSide : new Position(e.startFen).side;
    const sc = outcome(e);
    let h = `<div class="row" style="align-items:center;margin-bottom:6px"><button id="rvBack" style="flex:0 0 auto">‹ ${e.own ? esc(masters.title()) : t('tabHistory')}</button>
      <div style="text-align:right" class="muted">${e.imported || e.two ? esc(oppName(e)) + ' · ' + esc(e.result) : t('vs') + ' ' + esc(oppName(e)) + ' · ' + outcomeText(sc)}</div></div>
      <div id="rvBoard"></div>
      <div class="navb five"><button data-n="0">|‹</button><button data-n="-1">‹</button><button id="rvPlay" class="primary" aria-label="play">${R.auto ? '❚❚' : '▶'}</button><button data-n="1">›</button><button data-n="2">›|</button></div>
      ${Extras.moveList(e.sans, R.idx, { first: startSide === 1 ? 1 : 0, cls: R.rows ? (i) => R.rows[i].cls : null })}
      <p style="margin:8px 0"><button class="primary" id="rvAna" style="width:100%">🎓 ${t('analyzeThis')}</button></p>`;
    let info = '';
    if (R.rows && R.idx > 0) {
      const i = R.idx - 1, row = R.rows[i], san = e.sans[i];
      info = `<div class="card"><b><span class="clsdot" style="background:${CLS_COL[row.cls]}"></span>${esc(san)} — ${t('cls.' + row.cls)}</b>`;
      if (row.cls === 'inacc' || row.cls === 'mistake' || row.cls === 'blunder') {
        const reply = R.info[i + 1] ? R.info[i + 1] : null, best = R.info[i];
        info += `<p class="muted" style="margin:6px 0 0">${esc(mistakeText(san, row.loss, reply, best))}</p>`;
      } else if (row.cls !== 'best' && R.info[i] && R.info[i].m !== e.moves[i]) info += `<p class="muted" style="margin:6px 0 0">${esc(t('bestWas', { san: R.info[i].san }))}</p>`;
      const line = row.cls !== 'best' ? bestLine(e, i) : '';
      if (line) info += `<p class="muted" style="margin:6px 0 0">${t('bestLine')}: ${esc(line)}</p>`;
      info += '</div>';
    }
    h += info;
    if (!R.rows) {
      h += `<div class="card"><button class="primary" id="doRev" style="width:100%">🔍 ${t('analyse')}</button>
        <p style="margin:8px 0 0"><button id="doDeep" style="width:100%">🔬 ${t('analyseDeep')}</button></p>
        <div id="revProg" hidden><div class="pbar"><i id="revBar"></i></div><div class="muted" id="revTxt"></div></div></div>`;
    } else {
      h += `<div class="card"><div class="acc"><div><span class="muted">♔ ${t('accuracy')}</span><b>${R.accW < 0 ? '—' : R.accW.toFixed(0) + '%'}</b></div><div><span class="muted">♚ ${t('accuracy')}</span><b>${R.accB < 0 ? '—' : R.accB.toFixed(0) + '%'}</b></div></div>
        <div class="muted" style="margin-top:8px">${t('evalGraph')}</div>${graphSvg()}</div>`;
      const first = startSide === 1 ? 1 : 0;
      const wrong = mistakesOf(e).length;
      if (wrong) h += `<p style="margin:0 0 10px"><button class="primary" id="rvRetry" style="width:100%">🎯 ${t('retryMine', { n: wrong })}</button></p>`;
      h += reportCard(e, first);
    }
    h += `<div class="row" style="margin-top:10px"><button id="rvCopy">${t('copyPgn')}</button><button id="rvShare">${t('share')}</button>${e.own ? '' : `<button id="rvDel" class="danger">${t('del')}</button>`}</div><div class="row" style="margin-top:6px"><button id="rvFile">📄 ${t('shareFileBtn')}</button><button id="rvPic">🖼 ${t('sharePicBtn')}</button></div>`;
    el.innerHTML = h;
    R.board = makeBoard($('#rvBoard', el), null);
    const sn = R.snaps[R.idx];
    let hintSq = null;
    if (R.rows && R.idx > 0) { const row = R.rows[R.idx - 1], bi = R.info[R.idx - 1]; if (bi && (row.cls === 'inacc' || row.cls === 'mistake' || row.cls === 'blunder')) hintSq = [mFrom(bi.m), mTo(bi.m)]; }
    R.board.render({ b: sn.b, last: sn.last, check: sn.check, flipped: e.human === 1, hint: hintSq });
    $('#rvBack', el).onclick = leaveReview;
    $('#rvAna', el).onclick = () => {
      analysis.openGame({ startFen: e.startFen, moves: e.moves, sans: e.sans, idx: R.idx, flip: e.human === 1, vs: oppName(e) });
      showTab('analyze');
    };
    $('#rvPlay', el).onclick = () => {
      if (R.auto) { stopAuto(); renderReview(); return; }
      if (R.idx >= n) R.idx = 0;                                 // at the end: from the start again
      R.auto = true; renderReview(); autoStep();
    };
    el.querySelectorAll('.navb button[data-n]').forEach((b) => b.onclick = () => {
      stopAuto(); const k = +b.dataset.n; R.idx = k === 0 ? 0 : k === 2 ? n : Math.max(0, Math.min(n, R.idx + k)); renderReview();
    });
    el.querySelectorAll('.moves .mv').forEach((m) => m.onclick = () => { stopAuto(); R.idx = +m.dataset.i; renderReview(); });
    Extras.showCur(el);
    const rt = $('#rvRetry', el); if (rt) rt.onclick = () => { stopAuto(); retry.start(e, mistakesOf(e)); showTab('retry'); };
    const dr = $('#doRev', el), dd = $('#doDeep', el);
    const go = (deep) => { if (dr) dr.hidden = true; if (dd) dd.hidden = true; runReview(deep); };
    if (dr) dr.onclick = () => go(false);
    if (dd) dd.onclick = () => go(true);
    el.querySelectorAll('[data-key]').forEach((b) => b.onclick = () => { stopAuto(); R.idx = +b.dataset.key; renderReview(); $('#views').scrollTop = 0; });
    $('#rvCopy', el).onclick = () => copyText(pgnFor(e));
    $('#rvShare', el).onclick = () => shareText(pgnFor(e), t('app'));
    $('#rvFile', el).onclick = () => shareAsFile('chess-game.pgn', pgnFor(e));
    $('#rvPic', el).onclick = () => { stopAuto(); sharePicture(fenAt(e, R.idx), e.human === 1); };
    if (!e.own) $('#rvDel', el).onclick = () => sheet(`<h2>${t('del')}</h2><p class="muted">${t('confirmDelete')}</p><div class="row"><button id="no">${t('no')}</button><button class="danger" id="yes">${t('yes')}</button></div>`, (s) => {
      $('#no', s).onclick = closeSheet;
      $('#yes', s).onclick = () => { archive = archive.filter((x) => x.id !== e.id); recalc(); closeSheet(); R.entry = null; renderAll(); showTab('history'); };
    });
  }
  // the mistakes worth another try: the player's own in a game against someone, both sides' in other games
  function mistakesOf(e) {
    if (!R.rows) return [];
    const mine = !(e.two || e.imported), out = [];
    R.rows.forEach((row, i) => {
      if ((row.cls === 'mistake' || row.cls === 'blunder') && (!mine || row.mover === e.human) && R.info[i] && R.info[i].m !== e.moves[i])
        out.push({ ply: i, best: R.info[i].m, score: e.review.res[i].s });
    });
    return out;
  }
  // a game opened from Famous games goes back there, not to History
  const leaveReview = () => showTab(R.entry && R.entry.own ? 'masters' : 'history');
  function graphSvg() {
    const e = R.entry, res = e.review.res, n = e.moves.length, W = 300, H = 90, startSide = R.startSide;
    const pts = res.map((r, i) => {
      const side = (startSide + i) & 1, cp = Math.max(-800, Math.min(800, side ? -r.s : r.s));
      return [i / Math.max(1, n) * W, H / 2 - cp / 800 * (H / 2 - 4)];
    });
    const cx = R.idx / Math.max(1, n) * W;
    return `<svg class="graph" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><line x1="0" x2="${W}" y1="${H / 2}" y2="${H / 2}" stroke="#334155" stroke-width="1"/>
      <polyline fill="none" stroke="#10b981" stroke-width="2" points="${pts.map((p) => p.join(',')).join(' ')}"/>
      <line x1="${cx}" x2="${cx}" y1="0" y2="${H}" stroke="#f59e0b" stroke-width="1.5"/></svg>`;
  }

  /* ---------- settings ---------- */
  const REMIND_TIMES = Array.from({ length: 48 }, (_, i) => `${String(i >> 1).padStart(2, '0')}:${i % 2 ? '30' : '00'}`);
  /* the daily puzzle reminder is set by the Android side; it is told the time and whether today's is done */
  const reminderPlugin = () => (window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform() ? window.Capacitor.Plugins.Daily : null);
  function syncReminder() {
    const p = reminderPlugin(); if (!p || !puzzles) return;
    p.reminder({ on: !!prefs.pzRemind, time: prefs.pzTime || '19:00', done: puzzles.solvedToday(), title: t('remindNotifyTitle'), text: t('remindNotify') }).catch(() => {});
  }
  function renderSettings() {
    const el = $('#vSettings');
    const tg = (id, label, on) => `<label class="toggle"><span>${label}</span><input type="checkbox" id="${id}" ${on ? 'checked' : ''}></label>`;
    const LC = ['#ebecd0|#779556', '#e8d3a8|#a47148', '#dbe7f3|#5b86b0', '#c9ced6|#5d6675', '#ffffff|#3b3b3b'];
    el.innerHTML = `<p style="margin:0 0 8px"><button id="sGuide" style="width:100%">📖 ${(window.GUIDE_TITLE || {})[prefs.lang] || 'User guide'}</button></p>
      <p style="margin:0 0 10px"><button id="sRules" style="width:100%">♟ ${(window.RULES_TITLE || {})[prefs.lang] || 'Chess rules'}</button></p>
      <div class="card"><h3 style="margin-top:0">${t('profileTitle')}</h3>
      <div class="meline">${avatarHTML(me.name, me.av, true)}<div style="flex:1"><input id="pName" maxlength="20" autocomplete="off" autocapitalize="none" value="${esc(me.name)}" style="width:100%;padding:10px;border-radius:10px;border:1px solid var(--border);background:var(--card2);color:inherit;font-size:1rem;font-weight:700"><div class="muted" style="font-size:.78rem;margin-top:4px">${t('nameRule')}</div></div></div>
      <div class="row" style="margin-top:8px"><button id="pPhoto">${t('choosePhoto')}</button>${me.av ? `<button id="pNoPhoto">${t('removePhoto')}</button>` : ''}</div>
      ${tg('pHide', t('hidePictures'), !!prefs.hideAv)}
      ${blocked.length ? `<h3>${t('blockedList')}</h3>${blocked.map((b, i) => `<div class="row" style="justify-content:space-between;align-items:center;margin:4px 0"><span>${esc(b.name)}</span><button data-ub="${i}">${t('unblock')}</button></div>`).join('')}` : ''}
      <p class="muted" style="margin:8px 0 0;font-size:.82rem">${t('profileNote')}</p></div>
      <div class="card"><h3 style="margin-top:0">${t('settingsLang')}</h3><div class="row seg"><button data-l="en" class="${prefs.lang === 'en' ? 'on' : ''}">English</button><button data-l="es" class="${prefs.lang === 'es' ? 'on' : ''}">Español</button></div></div>
      <div class="card"><h3 style="margin-top:0">${t('settingsTheme')}</h3><div class="themes">${t('themes').map((n, i) => { const [l, d] = LC[i].split('|'); return `<button data-th="${i}" class="${prefs.theme === i ? 'on' : ''}"><div class="sw" style="--l:${l};--d:${d}"></div>${esc(n)}</button>`; }).join('')}</div></div>
      <div class="card"><h3 style="margin-top:0">${t('settingsPieces')}</h3><div id="pCar"></div></div>
      <div class="card"><h3 style="margin-top:0">${t('settingsCoach')}</h3><div class="row seg">${[t('coachOff'), t('coachHints'), t('coachLive')].map((n, i) => `<button data-c="${i}" class="${prefs.coach === i ? 'on' : ''}">${esc(n)}</button>`).join('')}</div></div>
      <div class="card"><h3 style="margin-top:0">${t('settingsAuto')}</h3><p class="muted" style="margin:0 0 8px">${t('settingsAutoNote')}</p><div class="row seg">${[0.5, 1, 2, 3, 5, 10].map((n) => `<button data-as="${n}" class="${prefs.autoSec === n ? 'on' : ''}" style="min-width:0;padding-left:0;padding-right:0">${prefs.lang === 'es' ? String(n).replace('.', ',') : n}</button>`).join('')}</div></div>
      <div class="card"><h3 style="margin-top:0">${t('remindTitle')}</h3><p class="muted" style="margin:0 0 8px">${t('remindNote')}</p>${tg('sRemind', t('remindOn'), !!prefs.pzRemind)}
        <label class="toggle"><span>${t('remindAt')}</span><select id="sRemindAt">${REMIND_TIMES.map((v) => `<option${v === (prefs.pzTime || '19:00') ? ' selected' : ''}>${v}</option>`).join('')}</select></label></div>
      ${club.settingsCard()}
      <div class="card">${tg('sLegal', t('settingsLegal'), prefs.legal)}${tg('sPre', t('settingsPremove'), prefs.premove)}${tg('sSound', t('settingsSound'), prefs.sound)}${tg('sVib', t('settingsVibrate'), prefs.vibrate)}${tg('sFoes', t('settingsPersonas'), prefs.personas)}</div>
      <div class="card"><h3 style="margin-top:0">${t('aboutTitle')}</h3><p class="muted" style="margin-top:0">${t('about')}</p><p class="muted"><b id="engState">${t('engineChecking')}</b></p></div>
      <div class="card lic" id="licCard" role="button" tabindex="0"><h3 style="margin:0">${t('licenseTitle')}</h3></div>
      <div class="card"><h3 style="margin-top:0">${t('backupTitle')}</h3><p class="muted" style="margin:0 0 8px">${t('backupNote')}</p><div class="row"><button id="sBackup">${t('backupSave')}</button><button id="sRestore">${t('backupLoad')}</button></div><input type="file" id="sFile" hidden></div>
      <div class="card"><button class="danger" id="sReset" style="width:100%">${t('settingsReset')}</button></div>`;
    /* the License card opens with three quick taps */
    let taps = 0, lastTap = 0;
    $('#licCard', el).onclick = (ev) => {
      taps = ev.timeStamp - lastTap < 450 ? taps + 1 : 1; lastTap = ev.timeStamp;
      if (taps < 3) return;
      taps = 0;
      sheet(`<h2>${t('licenseTitle')}</h2><p class="muted">${t('aboutLicense')}</p><p class="muted"><a href="${SOURCE_URL}" target="_blank" rel="noopener" style="color:var(--accent,#34d399);word-break:break-all">${esc(SOURCE_URL)}</a></p><p class="muted">${t('licenseRights')}</p><p class="muted"><a href="https://www.gnu.org/licenses/gpl-3.0.html" target="_blank" rel="noopener" style="color:var(--accent,#34d399);word-break:break-all">${t('licenseFull')}</a></p><p style="margin:12px 0 0"><button id="licClose" style="width:100%">${t('close')}</button></p>`, (box) => { $('#licClose', box).onclick = closeSheet; });
    };
    $('#sBackup', el).onclick = saveBackup;
    $('#sRestore', el).onclick = () => $('#sFile', el).click();
    $('#sFile', el).onchange = (ev) => { const f = ev.target.files && ev.target.files[0]; ev.target.value = ''; if (f) restoreBackup(f); };
    engineW.warm().then((ok) => { const n = $('#engState'); if (n) n.textContent = ok ? t('engineSF') : t('engineOwn'); });
    $('#sGuide', el).onclick = () => { guideFrom = 'settings'; guide.pick('guide'); showTab('guide'); };
    $('#sRules', el).onclick = () => { guideFrom = 'settings'; guide.pick('rules'); showTab('guide'); };
    el.querySelectorAll('[data-l]').forEach((b) => b.onclick = () => { prefs.lang = b.dataset.l; I18N.setLang(prefs.lang); savePrefs(); applyLang(); renderSettings(); syncReminder(); });
    pieceCarousel(el.querySelector('#pCar'));
    el.querySelectorAll('[data-th]').forEach((b) => b.onclick = () => { prefs.theme = +b.dataset.th; savePrefs(); applyTheme(); renderSettings(); renderBoardPlay(); });
    el.querySelectorAll('[data-as]').forEach((b) => b.onclick = () => { prefs.autoSec = +b.dataset.as; savePrefs(); renderSettings(); });
    el.querySelectorAll('[data-c]').forEach((b) => b.onclick = () => { prefs.coach = +b.dataset.c; savePrefs(); renderSettings(); });
    $('#pName', el).onchange = (e) => { const v = e.target.value.trim(); if (NAME_RE.test(v)) { me.name = v; saveMe(); toast(t('ok')); } else { toast(t('nameRule')); e.target.value = me.name; } renderBars(); };
    $('#pPhoto', el).onclick = () => pickPhoto(() => { renderSettings(); renderBars(); });
    const np = $('#pNoPhoto', el); if (np) np.onclick = () => { me.av = me.avs = ''; saveMe(); renderSettings(); renderBars(); };
    el.querySelectorAll('[data-ub]').forEach((b) => b.onclick = () => { blocked.splice(+b.dataset.ub, 1); saveBlocked(); renderSettings(); });
    $('#pHide', el).onchange = (e) => { prefs.hideAv = e.target.checked; savePrefs(); renderBars(); };
    $('#sLegal', el).onchange = (e) => { prefs.legal = e.target.checked; savePrefs(); };
    $('#sPre', el).onchange = (e) => { prefs.premove = e.target.checked; savePrefs(); S.pre = null; };
    $('#sFoes', el).onchange = (e) => { prefs.personas = e.target.checked; S.foeSay = ''; savePrefs(); renderAll(); };
    $('#sSound', el).onchange = (e) => { prefs.sound = e.target.checked; savePrefs(); Extras.play('move'); };
    $('#sVib', el).onchange = (e) => { prefs.vibrate = e.target.checked; savePrefs(); };
    $('#sRemind', el).onchange = async (e) => {
      const box = e.target, p = reminderPlugin();
      let ok = box.checked;
      if (ok && !p) { toast(t('remindNoApp')); ok = false; }
      if (ok) { try { ok = !!(await p.ask()).granted; } catch (x) { ok = false; } if (!ok) toast(t('remindDenied')); }
      prefs.pzRemind = box.checked = ok; savePrefs(); syncReminder();
    };
    $('#sRemindAt', el).onchange = (e) => { prefs.pzTime = e.target.value; savePrefs(); syncReminder(); };
    club.wire(el, renderSettings);
    $('#sReset', el).onclick = () => sheet(`<h2>${t('settingsReset')}</h2><p class="muted">${t('resetConfirm')}</p><div class="row"><button id="no">${t('no')}</button><button class="danger" id="yes">${t('yes')}</button></div>`, (s) => {
      $('#no', s).onclick = closeSheet;
      $('#yes', s).onclick = () => { archive = []; delete prof.base; recalc(); closeSheet(); renderAll(); toast(t('ok')); };
    });
  }

  /* ---------- backup and restore ---------- */
  async function saveBackup() {
    const name = `grandmaster-chess-backup-${new Date().toISOString().slice(0, 10)}.json`, text = Backup.pack(localStorage);
    const cap = window.Capacitor;
    if (cap && cap.isNativePlatform && cap.isNativePlatform() && cap.Plugins.Daily) {
      try { if ((await cap.Plugins.Daily.saveFile({ name, text })).saved) toast(t('backupSaved')); } catch (e) { toast(t('backupFailed')); }
      return;
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  function restoreBackup(file) {
    const bad = () => toast(t('backupBad'));
    if (file.size > 5 * 1024 * 1024) { bad(); return; }
    file.text().then((text) => {
      const b = Backup.read(text);
      if (!b) { bad(); return; }
      sheet(`<h2>${t('backupLoad')}</h2><p class="muted">${t('backupConfirm', { d: esc(b.saved.slice(0, 10)) })}</p><div class="row"><button id="no">${t('cancel')}</button><button class="danger" id="yes">${t('backupDo')}</button></div>`, (el) => {
        $('#no', el).onclick = closeSheet;
        $('#yes', el).onclick = () => {
          LS.frozen = true;                          // nothing the old session still holds may overwrite the restored data
          try { Backup.apply(localStorage, b.list); } catch (e) { toast(t('backupFailed')); }
          location.reload();
        };
      });
    }, bad);
  }

  /* ---------- tabs, language, theme, install ---------- */
  /* No engine help against a person. While a game with another player is going (live, two on one phone, Daily),
     the analyzer shows no analysis for that game's positions: the last three, and anything up to two moves ahead.
     Every other position works as usual, and the finished game can be analysed. */
  const personGame = () => !!((S.online || S.two) && S.game && !S.game.over());
  const near = new Map();
  function nearby(game) {
    const key = game.startFen + ' ' + game.moves.join();
    let set = near.get(key); if (set) return set;
    set = new Set();
    const g = new Game(game.startFen), p = g.pos, add = () => set.add(p.fen().split(' ')[0]);
    game.moves.forEach((m, i) => { if (i >= game.moves.length - 2) add(); g.play(m); });
    add();
    for (const a of p.legalMoves()) { p.make(a); add(); for (const b of p.legalMoves()) { p.make(b); add(); p.unmake(); } p.unmake(); }
    if (near.size > 30) near.clear();
    near.set(key, set); return set;
  }
  function offLimits(fen) {
    const want = fen.split(' ')[0];
    if (want === Chess.START_FEN.split(' ')[0]) return false;          // the untouched board gives nothing away
    const games = daily ? daily.active() : [];
    if (personGame()) games.push(S.game);
    return games.some((g) => nearby(g).has(want));
  }

  function showTab(tab) {
    S.tab = tab;
    if (tab !== 'review') stopAuto();
    for (const [k, id] of [['play', '#vPlay'], ['history', '#vHistory'], ['review', '#vReview'], ['analyze', '#vAnalyze'], ['puzzles', '#vPuzzles'], ['masters', '#vMasters'], ['guide', '#vGuide'], ['daily', '#vDaily'], ['settings', '#vSettings'], ['stats', '#vStats'], ['retry', '#vRetry'], ['train', '#vTrain']]) $(id).hidden = k !== tab;
    document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === (tab === 'review' ? (R.entry && R.entry.own ? 'puzzles' : 'history') : tab === 'daily' ? 'play' : tab === 'stats' || (tab === 'retry' && !(R.entry && R.entry.own)) ? 'history' : tab === 'retry' || tab === 'train' ? 'puzzles' : tab === 'masters' ? 'puzzles' : tab === 'guide' ? (guideFrom === 'masters' ? 'puzzles' : 'settings') : tab)));
    if (tab === 'history') renderHistory();
    if (tab === 'settings') { renderSettings(); club.refresh().then((c) => { if (c && S.tab === 'settings') renderSettings(); }); }
    if (tab === 'play') renderAll();
    if (tab === 'analyze') analysis.show(); else analysis.hide();
    if (tab === 'daily') daily.show(); else daily.hide();
    if (tab === 'puzzles') puzzles.show(); else puzzles.hide();
    if (tab === 'masters') masters.show(); else masters.hide();
    if (tab === 'guide') guide.show(); else guide.hide();
    if (tab === 'retry') retry.show(); else retry.hide();
    if (tab === 'stats') renderStats();
    if (tab === 'train') train.show(); else train.hide();
    $('#views').scrollTop = 0;
    if (tab === 'guide') guide.jump();          // open at the section asked for
  }
  function applyLang() {
    document.documentElement.lang = prefs.lang;
    document.title = t('app'); $('#appTitle').textContent = t('app');
    const names = { play: t('tabPlay'), history: t('tabHistory'), analyze: analysis.label(), puzzles: puzzles.label(), settings: t('tabSettings') };
    document.querySelectorAll('#tabs button').forEach((b) => { $('span', b).textContent = names[b.dataset.tab]; });
    $('#bUndo span').textContent = t('undo'); $('#bHint span').textContent = t('hint'); $('#bFlip span').textContent = t('flip'); $('#bAnalyze span').textContent = analysis.label();
    $('#bDraw span').textContent = t('draw'); $('#bResign span').textContent = t('resign');
    $('#installBtn').setAttribute('aria-label', t('install'));
    if (S.game) renderAll();
    if (S.tab === 'history') renderHistory(); else if (S.tab === 'review') renderReview();
    if (daily) daily.redraw();
    puzzles.redraw();
    masters.redraw();
    guide.redraw();
    retry.redraw();
    train.redraw();
    if (S.tab === 'stats') renderStats();
  }
  let pview = -1;
  function pieceCarousel(box) {
    const N = PIECES.count, names = t('pieceStyles');
    if (pview < 0) pview = (prefs.pieces | 0) % N;
    const row = (st, w) => [6, 5, 3, 2, 4, 1].map((ty) => `<span class="pc">${pieceText(st, w ? ty : ty | 8)}</span>`).join('');
    const draw = () => {
      const on = pview === ((prefs.pieces | 0) % N);
      box.innerHTML = `<div class="pcar"><button class="nav" id="pPrev" aria-label="Previous">‹</button><div class="pslide ${on ? 'on' : ''}" id="pSlide"><h4>${esc(names[pview])} · ${pview + 1}/${N}</h4><div class="pbd"><div class="prow">${row(pview, true)}</div></div><div class="pbd dk"><div class="prow">${row(pview, false)}</div></div></div><button class="nav" id="pNext" aria-label="Next">›</button></div><div class="pdots">${Array.from({ length: N }, (_, i) => i === pview ? '●' : '○').join(' ')}</div><button id="pPick" class="${on ? '' : 'primary'}">${on ? t('pieceOn') : t('pieceUse')}</button>`;
      const go = (d) => { pview = (pview + d + N) % N; draw(); };
      box.querySelector('#pPrev').onclick = () => go(-1);
      box.querySelector('#pNext').onclick = () => go(1);
      const pick = () => { prefs.pieces = pview; savePrefs(); applyTheme(); renderBoardPlay(); draw(); };
      box.querySelector('#pPick').onclick = pick;
      const sl = box.querySelector('#pSlide'); sl.onclick = pick;
      let x0 = null;
      sl.ontouchstart = (e) => { x0 = e.touches[0].clientX; };
      sl.ontouchend = (e) => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 40) { e.preventDefault(); go(dx < 0 ? 1 : -1); } };
    };
    draw();
  }
  function applyTheme() { document.body.className = 'th' + prefs.theme + ' ps' + (prefs.pieces | 0); }
  let deferredPrompt = null;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredPrompt = e; if (!isInstalled()) $('#installBtn').hidden = false; });
  function isInstalled() { return !!window.Capacitor || window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; }

  /* ---------- wiring ---------- */
  document.querySelectorAll('#tabs button').forEach((b) => b.onclick = () => {
    if (b.dataset.tab === 'play' && S.tab === 'play') { newGameSheet(); return; }
    showTab(b.dataset.tab);
  });
  /* the board as it stands (or as it is being looked back at) goes to Analyze, where it can be shared.
     Not during a game with a friend: that would be engine help. */
  $('#bAnalyze').onclick = () => {
    const G = S.game; if (!G) return;
    if (personGame()) { toast(t('analyzeOnline')); return; }
    // the whole game goes over, so Analyze can step through it
    analysis.openGame({ startFen: G.startFen, moves: G.moves.slice(), sans: G.sans.slice(), idx: S.view < 0 ? G.moves.length : S.view, flip: flipped(), fromPlay: true,
      vs: oppName({ two: S.two, online: !!S.online, oppN: S.online ? S.online.peerName : undefined, foe: S.foe, level: S.level }) });
    showTab('analyze'); $('#views').scrollTop = 0;
  };
  $('#bUndo').onclick = undo; $('#bHint').onclick = hintClick; $('#bDraw').onclick = offerDraw; $('#bResign').onclick = resign;
  $('#bFlip').onclick = () => { S.flipExtra = !S.flipExtra; renderBars(); renderBoardPlay(); };
  $('#bLive').onclick = () => { S.view = -1; renderAll(); };
  $('#installBtn').onclick = installSheet;
  window.addEventListener('resize', () => { if (S.tab === 'play') renderBoardPlay(); else if (S.tab === 'review') renderReview(); });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { tick(); S.away = true; saveCur(); } else { S.away = false; if (S.clock) S.clock.last = Date.now(); checkShared(); }
  });
  setInterval(() => { if (S.game && !S.game.over()) { tick(); if (S.tab === 'play') updateClocks(); } }, 250);
  /* the screen stays on during a live game, and for up to ten minutes while waiting for the friend */
  let awake = false;
  setInterval(() => {
    const O = S.online; if (O && !O.since) O.since = Date.now();
    const want = cardAwake || (!!O && (O.started ? !!S.game && !S.game.over() : Date.now() - O.since < 600000));
    if (want === awake) return;
    awake = want;
    const p = reminderPlugin(); if (p) p.keepAwake({ on: want }).catch(() => {});
  }, 1000);

  if (!isInstalled()) $('#installBtn').hidden = false;
  window.__gmShared = () => { checkShared(); daily.checkOpened(); club.refresh(); };
  setTimeout(checkShared, 600);
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
  }
  /* ---------- Android back button ----------
     MainActivity.java calls window.__gmBack() on every back press. It closes the topmost thing
     (sheet, review, other tab, a replayed move) and answers 'handled'. With nothing left to close it
     shows 'press back again' and answers 'exit'; a second press within 2 s lets the app leave. */
  window.__gmBack = () => {
    if (!$('#modal').hidden) { closeSheet(); return 'handled'; }
    if (S.tab === 'review') { leaveReview(); return 'handled'; }
    if (S.tab === 'retry') { showTab('review'); return 'handled'; }
    if (S.tab === 'stats') { showTab('history'); return 'handled'; }
    if (S.tab === 'train') { if (!train.back()) showTab('puzzles'); return 'handled'; }
    if (S.tab === 'analyze' && analysis.back()) return 'handled';
    if (S.tab === 'daily' && daily.back()) return 'handled';
    if (S.tab === 'guide') { showTab(guideFrom); return 'handled'; }
    if (S.tab === 'masters') { if (!masters.back()) showTab('puzzles'); return 'handled'; }
    if (S.tab === 'puzzles' && puzzles.back()) return 'handled';
    if (S.tab !== 'play') { showTab('play'); return 'handled'; }
    if (S.view >= 0) { S.view = -1; renderAll(); return 'handled'; }
    toast(t('backAgain')); return 'exit';
  };
  const dailyBadge = () => { const n = daily.yourTurns(), b = $('#dailyBadge'); b.textContent = n; b.hidden = !n; };
  daily = Daily.init({
    choosePromotion, $, esc, host: $('#vDaily'), LS, makeBoard, pieceText, prefs, sheet, closeSheet, toast, shareText, cleanName, AV_RE, showTab, invite: inviteLink,
    scroller: () => $('#views'), url: () => RELAY_URL.replace(/^ws/, 'http'), me: () => me, isBlocked, changed: () => dailyBadge(), openPuzzle: () => { showTab('puzzles'); puzzles.openDaily(); },
    avatar: (name, av) => avatarHTML(name, av),
    playerSheet: (name, pid, av, drop) => sheet(`<h2>${esc(name)}</h2><div class="meline">${avatarHTML(name, av, true)}<p class="muted" style="margin:0">${t('playerNote')}</p></div>
      <div class="row" style="margin-top:10px"><button id="pb">${t('blockPlayer')}</button><button class="danger" id="pr">${t('reportPlayer')}</button></div>
      <p style="margin:10px 0 0"><button id="pc" style="width:100%">${t('close')}</button></p>`, (el) => {
      $('#pc', el).onclick = closeSheet;
      $('#pb', el).onclick = () => { blockPlayer(pid, name); closeSheet(); drop(); toast(t('blockedDone')); };
      $('#pr', el).onclick = () => { blockPlayer(pid, name); closeSheet(); drop(); reportMail(name, pid); };
    }),
    archive: (g) => {                                          // a finished daily game joins History
      archive.unshift({ id: Date.now(), date: new Date().toISOString(), human: g.human, level: prefs.level, tc: 'd' + g.days, result: g.result, reason: g.reason,
        startFen: Chess.START_FEN, moves: g.moves, sans: g.sans, online: true, oppN: g.oppN, me: me.name, review: null });
      recalc(); if (S.tab === 'history') renderHistory();
    }
  });
  analysis = Analyze.init({
    sharePicture, fromPicture, choosePromotion,
    shareFen: (fen) => shareText(fen, t('app')),
    photoRead: () => { const p = nativeShare(); if (p && p.clearPhotos) p.clearPhotos().catch(() => {}); },
    $, esc, host: $('#vAnalyze'), makeBoard, pieceText, prefs, sheet, closeSheet, toast, copyText, worker: anaW, mate: MATE_CP,
    scroller: () => $('#views'),
    saved: () => { const f = LS.get('gmc2.setup', null); return f && !PosCoach.validate(f) ? f : null; },
    save: (f) => LS.set('gmc2.setup', f),
    offLimits,
    gameFen: () => (S.game && S.game.moves.length && !personGame() ? S.game.pos.fen() : null),
    backToGame: () => { showTab('review'); renderReview(); },
    backToPlay: () => { showTab('play'); renderAll(); },
    play: (fen, human, level) => { showTab('play'); newGame({ human, level, tc: '0+0', startFen: fen }); }
  });
  masters = Masters.init({ choosePromotion, $, esc, host: $('#vMasters'), makeBoard, prefs, LS, sheet, closeSheet, pieceText, toast, scroller: () => $('#views'), leave: () => showTab('puzzles'),
    resources: () => { guideFrom = 'masters'; guide.pick('guide', 'pgnmentor'); showTab('guide'); },
    analyse: (game) => openReview(Object.assign({ own: true, imported: true, date: new Date().toISOString(), level: 1, tc: '0+0', reason: '', online: false }, game)),
    // score of the position after these moves, for the side then to move
    evaluate: (moves) => coachW.req({ cmd: 'analyze', startFen: Chess.START_FEN, moves, depth: 4, timeMs: 700 }).then((r) => r.score) });
  retry = Retry.init({ choosePromotion, $, esc, host: $('#vRetry'), makeBoard, prefs, sheet, closeSheet, pieceText, scroller: () => $('#views'), leave: () => showTab('review'),
    // score of the position after these moves, for the side then to move
    evaluate: (startFen, moves) => coachW.req({ cmd: 'analyze', startFen, moves, depth: 4, timeMs: 900 }).then((r) => r.score) });
  train = Train.init({ choosePromotion, $, esc, host: $('#vTrain'), makeBoard, prefs, LS, sheet, closeSheet, pieceText, scroller: () => $('#views'), leave: () => showTab('puzzles'),
    levels: () => t('levels'), autoMs: () => Math.max(1, prefs.autoSec || 2) * 1000,
    // from the start of an ending it counts when you succeed; from a later position it is practice only
    playDrill: (d, from) => overGame(() => { showTab('play'); newGame({ human: d.fen.split(' ')[1] === 'b' ? 1 : 0, level: 5, tc: '0+0', startFen: from || d.fen, drill: from ? 'from:' + d.id : d.id }); }),
    playLine: (o, moves, level) => overGame(() => { showTab('play'); newGame({ human: o.side === 'b' ? 1 : 0, level, tc: '0+0', moves, foe: '', drill: 'line:' + o.id }); }) });
  /* ask before a game in progress is thrown away */
  function overGame(go) {
    const G = S.game;
    if (!G || G.over() || !G.moves.length || S.drill) { go(); return; }
    sheet(`<h2>${t('replaceTitle')}</h2><p class="muted">${t('replaceText')}</p><div class="row"><button id="no">${t('cancel')}</button><button class="primary" id="yes">${t('replaceYes')}</button></div>`, (el) => {
      $('#no', el).onclick = closeSheet;
      $('#yes', el).onclick = () => { closeSheet(); go(); };
    });
  }
  guide = Guide.init({ $, esc, host: $('#vGuide'), prefs, scroller: () => $('#views'), leave: () => showTab(guideFrom), backLabel: () => (guideFrom === 'masters' ? masters.title() : '') });
  puzzles = Puzzles.init({ choosePromotion, $, esc, host: $('#vPuzzles'), makeBoard, prefs, LS, sheet, closeSheet, pieceText, scroller: () => $('#views'), solved: () => syncReminder(), extra: () => masters.entry() + train.entry(), openExtra: () => showTab('masters'),
    wireExtra: (el) => el.querySelectorAll('[data-train]').forEach((b) => b.onclick = () => { train.open(b.dataset.train); showTab('train'); }) });
  syncReminder();
  applyTheme();
  Extras.setEnabled(() => prefs.sound);
  recalc();
  club = ClubCards.init({ $, esc, prefs, sheet, closeSheet, toast, LS, me: () => me, base: () => RELAY_URL.replace(/^ws/, 'http'),
    changed: () => { club.button(); if (S.tab === 'settings') renderSettings(); }, keepAwake: (on) => { cardAwake = on; } });
  club.button(); setTimeout(() => club.refresh(), 3000);
  dailyBadge(); daily.start();
  const cur = LS.get('gmc2.cur', null);
  if (cur && cur.moves && cur.startFen) {
    try {
      restore(cur); applyLang(); renderAll(); toast(t('resumed'));
      if (cur.online) { S.online = Object.assign({}, cur.online, { started: true, connected: false, peerOn: false, everConnected: true }); connectOnline(false); }
      else if (S.two) renderAll(); else if (S.game.turn !== S.human) engineTurn(); else prefetchCoach();
    }
    catch (e) { LS.del('gmc2.cur'); newGame({ human: prefs.color === 'b' ? BLACK : WHITE, level: prefs.level, tc: prefs.tc }); }
  } else newGame({ human: prefs.color === 'b' ? BLACK : WHITE, level: prefs.level, tc: prefs.tc });
  applyLang();
  window.__gm = { S, R, newGame, doMove, prefs, prof, engineW, coachW, archive: () => archive };  // handy for debugging
})();
