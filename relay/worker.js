// Cloudflare Worker + Durable Object relay. Same protocol as relay-node.js.
// One Durable Object per room code. It keeps at most two WebSockets and forwards messages between them.
//
// The object uses the WebSocket Hibernation API: between moves it sleeps and costs no running time, while the
// phones stay connected. So nothing may live only in memory: each socket carries its own state as an
// "attachment", and the room's two seats are in storage (a random player id and when they dropped; never moves,
// names or pictures). The seats are deleted HOLD_MS after both players have left.
import { handle as clubHandle, sweep as clubSweep, CLUB } from './club.js';
import { pageFor } from './clubpages.js';
const CODE = /^[A-Z2-9]{6}$/, ID = /^[0-9a-f]{16}$/, MAX_BYTES = 12288, HOLD_MS = 10 * 60 * 1000;
const PING = '{"t":"ping"}', PONG = '{"t":"pong"}';

/* Invite links. /j/CODE (live game) and /d/CODE (daily game) show a page with a button that opens the app;
   nothing is stored. Android opens the app directly once it has checked assetlinks.json. */
const APP_ID = 'com.cyberorigen.grandmasterchess';
const APP_CERTS = ['83:A8:72:F5:9F:E7:0C:15:84:7B:02:5B:FF:BF:09:A7:16:F9:57:A4:95:45:37:30:8E:C1:0A:3E:31:92:E5:8C'];   // add Google Play's app signing certificate after the first upload
function invitePage(kind, code) {
  const daily = kind === 'd', host = daily ? 'daily' : 'join';
  const how = daily ? 'Daily games &rarr; Join with a code' : 'New game &rarr; Play a friend';
  const como = daily ? 'Partidas diarias &rarr; Unirse con un c&oacute;digo' : 'Nueva partida &rarr; Jugar con un amigo';
  return new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>AI Grandmaster Chess</title>
<style>body{font-family:system-ui,sans-serif;background:#0b1120;color:#e8eef9;text-align:center;padding:32px 20px}a.b{display:inline-block;background:#10b981;color:#062b20;font-weight:700;padding:14px 22px;border-radius:12px;text-decoration:none}b.c{display:block;font-size:2.4rem;letter-spacing:.2em;margin:18px 0}p{color:#93a1bd}</style>
<h1>AI Grandmaster Chess</h1><p>You are invited to a game. &middot; Te invitan a una partida.</p><b class="c">${code}</b>
<p><a class="b" href="intent://${host}/${code}#Intent;scheme=grandmasterchess;package=${APP_ID};end">Open the app &middot; Abrir la app</a></p>
<p>Or in the app: ${how}, and type the code.<br>O en la app: ${como}, y escribe el c&oacute;digo.</p>`,
  { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Referrer-Policy': 'no-referrer', 'Cache-Control': 'no-store' } });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const inv = /^\/([jd])\/([A-Z2-9]{6})$/.exec(url.pathname);
    if (inv) return invitePage(inv[1], inv[2]);
    if (url.pathname === '/.well-known/assetlinks.json') {
      return new Response(JSON.stringify([{ relation: ['delegate_permission/common.handle_all_urls'],
        target: { namespace: 'android_app', package_name: APP_ID, sha256_cert_fingerprints: APP_CERTS } }]), { headers: { 'Content-Type': 'application/json' } });
    }
    const page = pageFor(url.pathname, url.host);
    if (page) return new Response(page.body, { headers: page.headers });
    const club = /^\/club\/([A-Z2-9]{12})$/.exec(url.pathname);
    if (club) {
      if (request.method === 'OPTIONS') return new Response(null, { headers: CORS });
      if (request.method !== 'POST') return reply({ e: 'bad' }, 405);
      return env.CLUB.get(env.CLUB.idFromName(club[1])).fetch(request);
    }
    const d = /^\/daily\/([A-Z2-9]{6})$/.exec(url.pathname);
    if (d) {
      if (request.method === 'OPTIONS') return new Response(null, { headers: CORS });
      if (request.method !== 'POST') return reply({ e: 'bad' }, 405);
      return env.DAILY.get(env.DAILY.idFromName(d[1])).fetch(request);
    }
    const m = /^\/ws\/([A-Z2-9]{6})$/.exec(url.pathname);
    if (!m) return new Response('Grandmaster Chess relay', { status: 200 });
    if (request.headers.get('Upgrade') !== 'websocket') return new Response('Expected WebSocket', { status: 426 });
    const stub = env.ROOMS.get(env.ROOMS.idFromName(m[1]));
    return stub.fetch(request);
  }
};

export class Room {
  constructor(state) {
    this.state = state;
    // keep-alive pings are answered without waking the object
    state.setWebSocketAutoResponse(new WebSocketRequestResponsePair(PING, PONG));
  }
  send(ws, o) { try { ws.send(JSON.stringify(o)); } catch (e) { /* ignore */ } }
  close(ws) { try { ws.close(1000); } catch (e) { /* ignore */ } }
  refuse(ws, e) { this.send(ws, { t: 'err', e }); this.close(ws); }
  /* the live socket in a seat, if any */
  socketIn(slot, except) {
    return this.state.getWebSockets().find((w) => {
      if (w === except || w.readyState !== 1) return false;
      const a = w.deserializeAttachment();
      return a && a.slot === slot;
    });
  }

  async fetch(request) {
    const code = new URL(request.url).pathname.split('/').pop();
    const pair = new WebSocketPair(); const [client, server] = Object.values(pair);
    this.state.acceptWebSocket(server);
    server.serializeAttachment({ code, slot: -1, sec: 0, count: 0 });
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, message) {
    const a = ws.deserializeAttachment();
    if (!a || a.gone) return;
    const data = typeof message === 'string' ? message : '';
    if (data.length > MAX_BYTES) return this.refuse(ws, 'bad');
    const sec = Math.floor(Date.now() / 1000);                 // at most 20 messages a second
    a.count = a.sec === sec ? a.count + 1 : 1; a.sec = sec;
    ws.serializeAttachment(a);
    if (a.count > 20) return this.refuse(ws, 'rate');
    let m; try { m = JSON.parse(data); } catch (e) { return this.refuse(ws, 'bad'); }
    if (a.slot < 0) return this.join(ws, a, m);
    if (m.t === 'ping') return this.send(ws, { t: 'pong' });
    const peer = this.socketIn(1 - a.slot);
    if (peer) { try { peer.send(data); } catch (e) { /* ignore */ } }
  }

  async join(ws, a, m) {
    if (!m || m.t !== 'join' || m.room !== a.code || !ID.test(m.id || '')) return this.refuse(ws, 'bad');
    const seats = (await this.state.storage.get('seats')) || null;
    if (!seats && !m.create) return this.refuse(ws, 'noroom');
    const slots = seats || [null, null];
    const known = slots.some((s) => s && s.id === m.id);
    if (seats && m.create && !known) return this.refuse(ws, 'exists');
    let i = slots.findIndex((s) => s && s.id === m.id);
    if (i < 0) i = slots.findIndex((s, n) => !s || (!this.socketIn(n) && Date.now() - s.offlineAt > HOLD_MS));
    if (i < 0) return this.refuse(ws, 'full');
    const old = this.socketIn(i, ws);                           // the same player reconnecting before the old socket died
    if (old) { old.serializeAttachment({ ...old.deserializeAttachment(), gone: true }); this.close(old); }
    slots[i] = { id: m.id, offlineAt: 0 };
    a.slot = i; ws.serializeAttachment(a);
    await this.state.storage.put('seats', slots);
    await this.state.storage.deleteAlarm();
    const peer = this.socketIn(1 - i);
    this.send(ws, { t: 'joined', slot: i, peer: !!peer });
    if (peer) this.send(peer, { t: 'peer', on: true });
  }

  async webSocketClose(ws) { this.close(ws); await this.gone(ws); }
  async webSocketError(ws) { await this.gone(ws); }

  async gone(ws) {
    const a = ws.deserializeAttachment();
    if (!a || a.gone || a.slot < 0) return;
    ws.serializeAttachment({ ...a, gone: true });
    if (this.socketIn(a.slot, ws)) return;                      // already replaced by a newer connection
    const seats = await this.state.storage.get('seats');
    if (seats && seats[a.slot]) { seats[a.slot].offlineAt = Date.now(); await this.state.storage.put('seats', seats); }
    const peer = this.socketIn(1 - a.slot, ws);
    if (peer) this.send(peer, { t: 'peer', on: false });
    else await this.state.storage.setAlarm(Date.now() + HOLD_MS);
  }

  /* HOLD_MS after the last player left: forget the room */
  async alarm() {
    if (!this.socketIn(0) && !this.socketIn(1)) await this.state.storage.deleteAll();
  }
}

/* ---------- Daily games: days per move, players need not be connected at the same time ----------
   One Durable Object per game code, plain HTTP requests (no open connection). Unlike live games the relay has to
   keep the game: moves, names, pictures and the random ids, until KEEP_MS after it ends. */
const DAY = 86400000, JOIN_MS = 14 * DAY, KEEP_MS = 30 * DAY, MAX_PLY = 800;
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type' };
const reply = (o, status) => new Response(JSON.stringify(o), { status: status || 200, headers: { 'Content-Type': 'application/json', ...CORS } });
const UCI = /^[a-h][1-8][a-h][1-8][qrbn]?$/, AV = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const who = (m) => ({
  id: m.id,
  name: String(m.name || '').replace(/[\u0000-\u001f\u007f<>]/g, '').slice(0, 20),
  av: typeof m.av === 'string' && m.av.length <= 9000 && AV.test(m.av) ? m.av : '',
  pid: ID.test(m.pid || '') ? m.pid : ''
});

export class Daily {
  constructor(state) { this.state = state; }
  save(g) { return this.state.storage.put('g', g); }
  async finish(g, result, reason) {
    g.result = result; g.reason = reason; g.deadline = 0; g.drawBy = null;
    await this.save(g); await this.state.storage.setAlarm(Date.now() + KEEP_MS);
  }
  /* the player to move ran out of days */
  async checkTime(g) {
    if (g.deadline && !g.result && Date.now() > g.deadline) await this.finish(g, g.moves.length % 2 ? '1-0' : '0-1', 'time');
  }
  view(g, slot) {
    const opp = g.players[slot ^ 1];
    return { ok: true, g: { days: g.days, color: slot, started: !!opp, moves: g.moves, result: g.result, reason: g.reason,
      deadline: g.deadline, drawBy: g.drawBy, now: Date.now(), opp: opp ? { name: opp.name, av: opp.av, pid: opp.pid } : null } };
  }
  async fetch(request) {
    const text = await request.text();
    if (text.length > MAX_BYTES) return reply({ e: 'bad' }, 400);
    let m; try { m = JSON.parse(text); } catch (e) { return reply({ e: 'bad' }, 400); }
    if (!m || !ID.test(m.id || '')) return reply({ e: 'bad' }, 400);
    let g = await this.state.storage.get('g');
    if (m.op === 'create') {
      const slot = m.color === 1 ? 1 : 0;
      if (g) return g.players[slot] && g.players[slot].id === m.id ? reply(this.view(g, slot)) : reply({ e: 'exists' });
      g = { days: [1, 3, 7].includes(m.days) ? m.days : 3, players: [null, null], moves: [], result: '', reason: '', deadline: 0, drawBy: null };
      g.players[slot] = who(m);
      await this.save(g); await this.state.storage.setAlarm(Date.now() + JOIN_MS);
      return reply(this.view(g, slot));
    }
    if (!g) return reply({ e: 'noroom' });
    let slot = g.players.findIndex((p) => p && p.id === m.id);
    if (m.op === 'join' && slot < 0) {
      slot = g.players.findIndex((p) => !p);
      if (slot < 0 || g.result) return reply({ e: 'full' });
      g.players[slot] = who(m); g.deadline = Date.now() + g.days * DAY;
      await this.save(g); await this.state.storage.setAlarm(g.deadline);
    }
    if (slot < 0) return reply({ e: 'noroom' });
    await this.checkTime(g);
    const started = !!(g.players[0] && g.players[1]);

    if (m.op === 'move') {
      if (!started || g.result) return reply(this.view(g, slot));
      if (m.n === g.moves.length - 1 && g.moves[m.n] === m.u) return reply(this.view(g, slot));   // a retry
      if (m.n !== g.moves.length || (m.n % 2) !== slot || !UCI.test(m.u || '') || g.moves.length >= MAX_PLY) return reply({ e: 'turn', ...this.view(g, slot) });
      g.moves.push(m.u); g.drawBy = null;
      if (['1-0', '0-1', '1/2-1/2'].includes(m.over)) await this.finish(g, m.over, 'board');
      else { g.deadline = Date.now() + g.days * DAY; await this.save(g); await this.state.storage.setAlarm(g.deadline); }
    } else if (m.op === 'resign') {
      if (!started) { await this.state.storage.deleteAlarm(); await this.state.storage.deleteAll(); return reply({ ok: true, gone: true }); }
      if (!g.result) await this.finish(g, slot === 0 ? '0-1' : '1-0', 'resign');
    } else if (m.op === 'draw') {                      // offer, or accept the other player's offer
      if (started && !g.result) {
        if (g.drawBy === (slot ^ 1)) await this.finish(g, '1/2-1/2', 'agreement');
        else { g.drawBy = slot; await this.save(g); }
      }
    } else if (m.op === 'nodraw') {
      if (g.drawBy === (slot ^ 1)) { g.drawBy = null; await this.save(g); }
    } else if (m.op !== 'get' && m.op !== 'join') return reply({ e: 'bad' }, 400);
    return reply(this.view(g, slot));
  }
  async alarm() {
    const g = await this.state.storage.get('g');
    if (!g) return;
    if (!g.result && g.deadline) {                     // move deadline reached
      await this.checkTime(g);
      if (!g.result) await this.state.storage.setAlarm(g.deadline);
      return;
    }
    await this.state.storage.deleteAll();              // never joined, or long finished
  }
}

/* ---------- Club cards: one object per club passes sealed requests and cards (see club.js) ---------- */
export class Club {
  constructor(state) { this.state = state; }
  async fetch(request) {
    const text = await request.text();
    if (text.length > 30000) return reply({ e: 'bad' }, 400);
    let m; try { m = JSON.parse(text); } catch (e) { return reply({ e: 'bad' }, 400); }
    const st = this.state.storage, now = Date.now();
    const store = { get: (k) => st.get(k), put: (k, v) => st.put(k, v), del: (k) => st.delete(k), list: (p) => st.list({ prefix: p }) };
    const id = new URL(request.url).pathname.split('/').pop();
    const r = await clubHandle(store, id, m, now);
    if (r.body && r.body.ok && !(await st.getAlarm())) await st.setAlarm(now + DAY);
    return reply(r.body, r.status);
  }
  async alarm() {
    const st = this.state.storage;
    const store = { get: (k) => st.get(k), put: (k, v) => st.put(k, v), del: (k) => st.delete(k), list: (p) => st.list({ prefix: p }) };
    if (await clubSweep(store, Date.now())) await st.deleteAll(); else await st.setAlarm(Date.now() + DAY);
  }
}
