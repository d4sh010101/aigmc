// Checks a running relay: node test.js ws://127.0.0.1:8787   (or the wss:// address of the deployed one)
const WebSocket = require('ws');
const BASE = process.argv[2] || 'ws://127.0.0.1:8787';
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const code = () => Array.from({ length: 6 }, () => ALPHA[Math.random() * ALPHA.length | 0]).join('');
const id = () => Array.from({ length: 16 }, () => (Math.random() * 16 | 0).toString(16)).join('');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0;
const check = (name, ok, got) => { if (!ok) failed++; console.log(ok ? 'PASS' : 'FAIL', name, ok ? '' : JSON.stringify(got)); };

function client(room) {
  const ws = new WebSocket(BASE + '/ws/' + room), queue = [], waiting = [];
  ws.on('message', (d) => { const m = JSON.parse(d); const w = waiting.shift(); if (w) w(m); else queue.push(m); });
  ws.on('error', () => {});
  return {
    ws,
    open: () => new Promise((r, j) => { ws.on('open', r); ws.on('error', j); }),
    send: (o) => ws.send(typeof o === 'string' ? o : JSON.stringify(o)),
    next: (ms = 8000) => (queue.length ? Promise.resolve(queue.shift()) : new Promise((r) => { waiting.push(r); setTimeout(() => { const i = waiting.indexOf(r); if (i >= 0) { waiting.splice(i, 1); r(null); } }, ms); })),
    queued: () => queue.length
  };
}
async function join(room, pid, create) { const c = client(room); await c.open(); c.send({ t: 'join', room, id: pid, create }); c.first = await c.next(); return c; }

(async () => {
  const room = code(), a = id(), b = id();
  check('unknown room is refused', (await join(code(), id(), false)).first?.e === 'noroom');
  const A = await join(room, a, true);
  check('host creates', A.first?.t === 'joined' && A.first.slot === 0 && !A.first.peer, A.first);
  A.send({ t: 'ping' }); const pong = await A.next(); check('ping answered', pong?.t === 'pong', pong);
  check('code already taken', (await join(room, id(), true)).first?.e === 'exists');
  const B = await join(room, b, false);
  check('friend joins', B.first?.t === 'joined' && B.first.slot === 1 && B.first.peer, B.first);
  const p = await A.next(); check('host told friend is there', p?.t === 'peer' && p.on, p);
  check('third player refused', (await join(room, id(), false)).first?.e === 'full');

  console.log('... idle 25 s so the room can hibernate');
  await sleep(25000);
  A.send({ t: 'mv', n: 1, u: 'e2e4' }); const mv = await B.next(); check('move forwarded after idle', mv?.u === 'e2e4', mv);
  B.send({ t: 'mv', n: 2, u: 'e7e5' }); const mv2 = await A.next(); check('reply forwarded', mv2?.u === 'e7e5', mv2);

  B.ws.close(); const off = await A.next(); check('host told friend left', off?.t === 'peer' && !off.on, off);
  check('seat is held for the one who left', (await join(room, id(), false)).first?.e === 'full');
  const B2 = await join(room, b, false);
  check('friend comes back to the same seat', B2.first?.slot === 1 && B2.first.peer, B2.first);
  const on = await A.next(); check('host told friend is back', on?.t === 'peer' && on.on, on);

  const B3 = await join(room, b, false);                        // reconnects while the old socket is still up
  check('second connection takes the seat over', B3.first?.slot === 1, B3.first);
  const n = await A.next(); check('host sees friend still there', n?.t === 'peer' && n.on, n);
  const stray = await A.next(1500); check('no false "left" from the replaced socket', stray === null, stray);
  A.send({ t: 'mv', n: 3, u: 'g1f3' }); const mv3 = await B3.next(); check('moves go to the new connection', mv3?.u === 'g1f3', mv3);

  A.ws.close(); B3.ws.close(); await sleep(1500);
  const A2 = await join(room, a, false); check('both can resume after both dropped', A2.first?.slot === 0 && !A2.first.peer, A2.first);
  for (let i = 0; i < 30; i++) A2.send({ t: 'x' });
  const rate = await A2.next(); check('flooding is cut off', rate?.e === 'rate', rate);
  const big = await join(code(), id(), true); big.send('x'.repeat(13000)); const bad = await big.next(); check('oversized message refused', bad?.e === 'bad', bad);

  console.log(failed ? failed + ' FAILED' : 'all passed');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.log('error', e.message); process.exit(1); });
