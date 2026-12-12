'use strict';
// Reference / test relay. Same protocol as worker.js. Usage: node relay-node.js [port]
const { WebSocketServer } = require('ws');
const PORT = +process.argv[2] || 8787, HOLD_MS = 10 * 60 * 1000, MAX_BYTES = 12288;
const rooms = new Map();   // code -> { slots: [{id, ws, offlineAt}|null, ...], touched }
const CODE = /^[A-Z2-9]{6}$/, ID = /^[0-9a-f]{16}$/;
const send = (ws, o) => { try { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); } catch (e) { /* ignore */ } };

const wss = new WebSocketServer({ port: PORT });
wss.on('connection', (ws) => {
  let room = null, slot = -1, joined = false, stamp = Date.now(), count = 0;
  const rate = setInterval(() => { count = 0; }, 1000);
  ws.on('message', (data) => {
    if (data.length > MAX_BYTES) { send(ws, { t: 'err', e: 'bad' }); ws.close(); return; }
    if (++count > 20) { send(ws, { t: 'err', e: 'rate' }); ws.close(); return; }
    let m; try { m = JSON.parse(String(data)); } catch (e) { send(ws, { t: 'err', e: 'bad' }); ws.close(); return; }
    if (!joined) {
      if (m.t !== 'join' || !CODE.test(m.room || '') || !ID.test(m.id || '')) { send(ws, { t: 'err', e: 'bad' }); ws.close(); return; }
      let r = rooms.get(m.room);
      if (!r) {
        if (!m.create) { send(ws, { t: 'err', e: 'noroom' }); ws.close(); return; }
        r = { slots: [null, null], touched: Date.now() }; rooms.set(m.room, r);
      } else if (m.create && !r.slots.some((s) => s && s.id === m.id)) { send(ws, { t: 'err', e: 'exists' }); ws.close(); return; }
      let i = r.slots.findIndex((s) => s && s.id === m.id);
      if (i < 0) i = r.slots.findIndex((s) => !s);
      if (i < 0) { send(ws, { t: 'err', e: 'full' }); ws.close(); return; }
      if (r.slots[i] && r.slots[i].ws && r.slots[i].ws !== ws) { try { r.slots[i].ws.close(); } catch (e) { /* ignore */ } }
      r.slots[i] = { id: m.id, ws, offlineAt: 0 };
      room = m.room; slot = i; joined = true; r.touched = Date.now();
      const peer = r.slots[1 - i];
      send(ws, { t: 'joined', slot: i, peer: !!(peer && peer.ws && peer.ws.readyState === 1) });
      if (peer) send(peer.ws, { t: 'peer', on: true });
      return;
    }
    const r = rooms.get(room); if (!r) return; r.touched = Date.now();
    if (m.t === 'ping') { send(ws, { t: 'pong' }); return; }
    const peer = r.slots[1 - slot];
    if (peer && peer.ws && peer.ws.readyState === 1) peer.ws.send(String(data));
  });
  ws.on('close', () => {
    clearInterval(rate);
    const r = rooms.get(room); if (!r || slot < 0 || !r.slots[slot] || r.slots[slot].ws !== ws) return;
    r.slots[slot].ws = null; r.slots[slot].offlineAt = Date.now();
    const peer = r.slots[1 - slot]; if (peer) send(peer.ws, { t: 'peer', on: false });
  });
  ws.on('error', () => {});
});
setInterval(() => {   // forget rooms where both players have been gone for 10 minutes, or untouched for an hour
  const now = Date.now();
  for (const [code, r] of rooms) {
    const gone = r.slots.every((s) => !s || (!s.ws && now - s.offlineAt > HOLD_MS));
    if (gone || now - r.touched > 3600 * 1000) rooms.delete(code);
  }
}, 30000).unref();
console.log('relay listening on ' + PORT);
