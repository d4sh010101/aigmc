import { createRequire } from 'node:module';
import { handle, sweep } from './club.js';
const C = createRequire(import.meta.url)('../offline_pwa/clubcrypto.js');
const QR = createRequire(import.meta.url)('../offline_pwa/qr.js');
let fails = 0; const t = (name, cond) => { console.log((cond ? 'ok   ' : 'FAIL ') + name); if (!cond) fails++; };
const mem = () => { const m = new Map(); return { get: async (k) => m.get(k), put: async (k, v) => { m.set(k, v); }, del: async (k) => { m.delete(k); },
  list: async (p) => new Map([...m].filter(([k]) => k.startsWith(p))) }; };
const store = mem(); let now = Date.UTC(2026, 11, 15, 12);
const call = async (id, m) => (await handle(store, id, m, now)).body;
const adminCall = async (id, key, op, extra, more) => { const ts = now; return call(id, { op, ts, sig: C.b64u(await C.sign(key.priv, C.authText(op, id, ts, extra))), ...more }); };

// the club
const clubId = C.randomId(12), sk = await C.genKey('sign'), ek = await C.genKey('enc');
t('club registers', (await call(clubId, { op: 'reg', s: sk.pub })).fresh === true);
t('same key registers again', (await call(clubId, { op: 'reg', s: sk.pub })).ok === true);
t('another key is refused', (await call(clubId, { op: 'reg', s: (await C.genKey('sign')).pub })).e === 'exists');
const link = C.packClub({ name: 'Club Alfil', signPub: sk.pub, encPub: ek.pub });
t('club link round trip', C.unpackClub(link).signPub === sk.pub && C.unpackClub(link).name === 'Club Alfil');

// the player asks to join
const ps = await C.genKey('sign'), pe = await C.genKey('enc'), mb = C.hex(C.randomBytes(16));
const reqBox = await C.sealJson(ek.pub, { n: 'Ana Rojas Ñandú', f: '1234567', sp: ps.pub, ep: pe.pub, a: true });
t('request accepted', (await call(clubId, { op: 'req', mb, box: reqBox })).ok === true);
t('inbox needs the key', (await call(clubId, { op: 'inbox', ts: now, sig: C.b64u(new Uint8Array(64)) })).e === 'auth');
const impostor = await C.genKey('sign');
t('inbox refuses another key', (await adminCall(clubId, impostor, 'inbox')).e === 'auth');
t('inbox refuses an old signature', (await call(clubId, { op: 'inbox', ts: now - 3600000, sig: C.b64u(await C.sign(sk.priv, C.authText('inbox', clubId, now - 3600000))) })).e === 'auth');
const inbox = await adminCall(clubId, sk, 'inbox');
t('club sees one request', inbox.requests.length === 1);
const asked = await C.openJson(ek.priv, inbox.requests[0].box);
t('club opens it', asked.n === 'Ana Rojas Ñandú' && asked.sp === ps.pub);
t('server cannot be read: other key cannot open', (await C.openJson((await C.genKey('enc')).priv, inbox.requests[0].box)) === null);

// the club approves
const serial = new DataView(C.randomBytes(4).buffer).getUint32(0);
const fields = { clubId, serial, number: 17, issued: C.dayNo(now), expires: C.dayNo(now) + 365, seen: true, fide: 1234567, sigPub: asked.sp, name: asked.n };
const signedCard = await C.issueCard(sk.priv, fields);
const cardBox = await C.sealJson(asked.ep, { club: 'Club Alfil', card: C.b64u(signedCard) });
t('card posted', (await adminCall(clubId, sk, 'card', mb, { mb, box: cardBox })).ok === true);
t('request removed after card', (await adminCall(clubId, sk, 'inbox')).requests.length === 0);
const got = await call(clubId, { op: 'get', mb });
const mine = await C.openJson(pe.priv, got.box);
t('player opens the card', mine && mine.club === 'Club Alfil');
await call(clubId, { op: 'ack', mb });
t('card gone after ack', (await call(clubId, { op: 'get', mb })).box === null);

// at the door
const trusted = { [clubId]: { signPub: sk.pub, name: 'Club Alfil' } };
const signed = C.unb64u(mine.card);
const code = await C.makeCode(signed, ps.priv, now);
const url = 'https://grandmaster-relay.gmchess-play.workers.dev/c#' + code;
const qr = QR.make(url);
t(`code fits a QR (${url.length} chars, version ${qr.version})`, qr.version <= 16);
let r = await C.check(code, trusted, [], now + 20000);
t('valid member', r.ok && r.card.name === 'Ana Rojas Ñandú' && r.card.number === 17 && r.card.fide === 1234567 && r.card.seen);
t('unknown club', (await C.check(code, {}, [], now)).why === 'unknown');
t('code goes stale', (await C.check(code, trusted, [], now + 120000)).why === 'old');
t('picture from the future', (await C.check(code, trusted, [], now - 120000)).why === 'old');
t('card expires', (await C.check(await C.makeCode(signed, ps.priv, now + 400 * 86400000), trusted, [], now + 400 * 86400000)).why === 'expired');
const other = await C.genKey('sign');
t('someone else\'s phone cannot make the code', (await C.check(await C.makeCode(signed, other.priv, now), trusted, [], now)).why === 'forged');
const forged = await C.issueCard(other.priv, fields);
t('card signed by another key is forged', (await C.check(await C.makeCode(forged, ps.priv, now), trusted, [], now)).why === 'forged');
const bytes = C.unb64u(code); bytes[20] ^= 1;
t('changed card is forged', (await C.check(C.b64u(bytes), trusted, [], now)).why === 'forged');
t('damaged code', (await C.check('abc', trusted, [], now)).why === 'damaged');

// cancelling
const list = C.b64u(C.enc.encode(JSON.stringify({ id: clubId, ids: [serial], t: now })));
const bad = await call(clubId, { op: 'revoke', list, sig: C.b64u(await C.sign(impostor.priv, C.unb64u(list))) });
t('cancel list needs the club key', bad.e === 'auth');
const good = await call(clubId, { op: 'revoke', list, sig: C.b64u(await C.sign(sk.priv, C.unb64u(list))) });
t('cancel list stored', good.ok === true);
const rv = await call(clubId, { op: 'revoked' });
t('scanner can fetch and verify it', await C.verify(sk.pub, C.unb64u(rv.list), C.unb64u(rv.sig)));
const ids = JSON.parse(C.dec.decode(C.unb64u(rv.list))).ids;
t('cancelled card is refused', (await C.check(code, trusted, ids, now)).why === 'cancelled');
const older = C.b64u(C.enc.encode(JSON.stringify({ id: clubId, ids: [], t: now - 1000 })));
t('an older list cannot roll back', (await call(clubId, { op: 'revoke', list: older, sig: C.b64u(await C.sign(sk.priv, C.unb64u(older))) })).e === 'stale');

// backup
const box = await C.lock({ sk, ek, members: [1, 2, 3] }, 'correct horse');
t('backup opens with the passphrase', (await C.unlock(box, 'correct horse')).members.length === 3);
t('backup refuses a wrong passphrase', (await C.unlock(box, 'wrong')) === null);

// limits and cleaning
t('request needs the club to exist', (await handle(mem(), C.randomId(12), { op: 'req', mb, box: reqBox }, now)).body.e === 'noclub');
const feeDoc = (id, t, items) => C.b64u(C.enc.encode(JSON.stringify({ id, items, t })));
const fl = feeDoc(clubId, 1000, [{ k: 'a1', title: 'Year', amt: '20 EUR', link: 'https://pay.example/x' }]);
t('no offers at first', (await call(clubId, { op: 'offers' })).list === null);
t('offers from an impostor refused', (await call(clubId, { op: 'setoffers', list: fl, sig: C.b64u(await C.sign(impostor.priv, C.unb64u(fl))) })).e === 'auth');
t('club publishes offers', (await call(clubId, { op: 'setoffers', list: fl, sig: C.b64u(await C.sign(sk.priv, C.unb64u(fl))) })).ok === true);
const gotO = await call(clubId, { op: 'offers' });
t('offers read back and verify', gotO.list === fl && await C.verify(sk.pub, C.unb64u(gotO.list), C.unb64u(gotO.sig)));
const fo = feeDoc(clubId, 500, []);
t('older offers cannot roll back', (await call(clubId, { op: 'setoffers', list: fo, sig: C.b64u(await C.sign(sk.priv, C.unb64u(fo))) })).e === 'stale');
const fw = feeDoc('ZZZZZZZZZZZZ', 2000, []);
t('offers for another club refused', (await call(clubId, { op: 'setoffers', list: fw, sig: C.b64u(await C.sign(sk.priv, C.unb64u(fw))) })).e === 'stale');
{
  const g = await C.genKey('sign'), clubK = await C.genKey('sign'), now0 = Date.now(), today = C.dayNo(now0);
  const f = { clubId: 'ABCDEFGHJKLM', serial: 77, number: 3, issued: today, expires: today + 300, seen: true, fide: 0, sigPub: g.pub, name: 'Test Player' };
  const sc = await C.issueCard(clubK.priv, f), trusted = { ABCDEFGHJKLM: { signPub: clubK.pub, name: 'Club' } };
  const pass = await C.issuePass(clubK.priv, { clubId: 'ABCDEFGHJKLM', serial: 77, from: today, until: today + 1, title: 'Open Blitz' });
  const withPass = await C.check(await C.makeCode(sc, g.priv, now0, pass), trusted, [], now0);
  t('pass shown with a valid card', withPass.ok && withPass.entry && withPass.entry.valid && withPass.entry.title === 'Open Blitz');
  const noPass = await C.check(await C.makeCode(sc, g.priv, now0), trusted, [], now0);
  t('no pass is fine', noPass.ok && noPass.entry === null);
  const other = await C.issuePass(clubK.priv, { clubId: 'ABCDEFGHJKLM', serial: 78, from: today, until: today + 1, title: 'Open Blitz' });
  { const r = await C.check(await C.makeCode(sc, g.priv, now0, other), trusted, [], now0); t('pass for another card is not valid', r.entry && !r.entry.valid); }
  const fake = await C.issuePass((await C.genKey('sign')).priv, { clubId: 'ABCDEFGHJKLM', serial: 77, from: today, until: today + 1, title: 'Open Blitz' });
  t('pass signed by someone else is not valid', !(await C.check(await C.makeCode(sc, g.priv, now0, fake), trusted, [], now0)).entry.valid);
  const later = await C.issuePass(clubK.priv, { clubId: 'ABCDEFGHJKLM', serial: 77, from: today + 5, until: today + 6, title: 'Later' });
  t('pass for another day is early', (await C.check(await C.makeCode(sc, g.priv, now0, later), trusted, [], now0)).entry.why === 'early');
  const bad = await C.makeCode(sc, g.priv, now0, pass.subarray(0, 30));
  t('a cut-off pass is damaged', (await C.check(bad, trusted, [], now0)).why === 'damaged');
  const cx = await C.check(await C.makeCode(sc, g.priv, now0, pass), trusted, [77], now0);
  t('a cancelled card fails even with a pass', !cx.ok && cx.why === 'cancelled');
}
t('bad club name refused', (await call('abc', { op: 'reg', s: sk.pub })).e === 'bad');
now += 31 * 24 * 3600 * 1000; await call(clubId, { op: 'req', mb: C.hex(C.randomBytes(16)), box: reqBox });
await sweep(store, now + 40 * 24 * 3600 * 1000);
t('old requests are swept', (await store.list('req:')).size === 0);
console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
