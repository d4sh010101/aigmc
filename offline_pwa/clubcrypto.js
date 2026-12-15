/* Club cards: keys, sealing, the card format and how a scan is checked.
   Used by the app, the club desk page and the scanner page, so all three agree. Only what browsers already have
   (WebCrypto: ECDSA and ECDH on P-256, HKDF, AES-GCM, PBKDF2).

   A card is signed by its club. The QR code holds the card, the club's signature and a short proof that the phone holding
   the card's private key made the code in the last minute or so, so a saved picture soon stops working. */
(function (root) {
  'use strict';
  const cr = root.crypto || (typeof require !== 'undefined' ? require('node:crypto').webcrypto : null);
  const S = cr.subtle, enc = new TextEncoder(), dec = new TextDecoder();
  const EPOCH = Date.UTC(2020, 0, 1), DAY = 86400000, PERIOD_MS = 30000;
  const SIG = { name: 'ECDSA', hash: 'SHA-256' };

  /* ---------- bytes ---------- */
  const b64u = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const unb64u = (s) => { s = String(s).replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
  const cat = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
  const u32 = (n) => new Uint8Array([(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]);
  const rd32 = (u, i) => ((u[i] << 24) | (u[i + 1] << 16) | (u[i + 2] << 8) | u[i + 3]) >>> 0;
  const rd16 = (u, i) => (u[i] << 8) | u[i + 1];
  const randomBytes = (n) => cr.getRandomValues(new Uint8Array(n));
  const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const randomId = (n) => Array.from(randomBytes(n), (b) => ALPHA[b % 32]).join('');
  const hex = (u) => Array.from(u, (b) => b.toString(16).padStart(2, '0')).join('');

  /* ---------- keys ---------- */
  async function genKey(kind) {                       // 'sign' or 'enc'
    const k = await S.generateKey({ name: kind === 'sign' ? 'ECDSA' : 'ECDH', namedCurve: 'P-256' }, true, kind === 'sign' ? ['sign', 'verify'] : ['deriveBits']);
    return { priv: await S.exportKey('jwk', k.privateKey), pub: b64u(new Uint8Array(await S.exportKey('raw', k.publicKey))) };
  }
  const importPub = (pub, algo, usage) => S.importKey('raw', unb64u(pub), { name: algo, namedCurve: 'P-256' }, false, usage);
  async function sign(privJwk, bytes) {
    const k = await S.importKey('jwk', privJwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
    return new Uint8Array(await S.sign(SIG, k, bytes));
  }
  async function verify(pub, bytes, sig) {
    try { return await S.verify(SIG, await importPub(pub, 'ECDSA', ['verify']), sig, bytes); } catch (e) { return false; }
  }

  /* ---------- sealed boxes: only the holder of the private key can open them ---------- */
  const INFO = enc.encode('gmc-club-v1');
  async function boxKey(priv, pubKey, usage) {
    const bits = await S.deriveBits({ name: 'ECDH', public: pubKey }, priv, 256);
    const base = await S.importKey('raw', bits, 'HKDF', false, ['deriveKey']);
    return S.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(0), info: INFO }, base, { name: 'AES-GCM', length: 256 }, false, usage);
  }
  async function seal(pub, bytes) {
    const eph = await S.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
    const key = await boxKey(eph.privateKey, await importPub(pub, 'ECDH', []), ['encrypt']);
    const iv = randomBytes(12), ct = new Uint8Array(await S.encrypt({ name: 'AES-GCM', iv }, key, bytes));
    return cat(new Uint8Array(await S.exportKey('raw', eph.publicKey)), iv, ct);
  }
  async function open(privJwk, sealed) {
    try {
      const priv = await S.importKey('jwk', privJwk, { name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveBits']);
      const key = await boxKey(priv, await importPub(b64u(sealed.subarray(0, 65)), 'ECDH', []), ['decrypt']);
      return new Uint8Array(await S.decrypt({ name: 'AES-GCM', iv: sealed.subarray(65, 77) }, key, sealed.subarray(77)));
    } catch (e) { return null; }
  }
  const sealJson = async (pub, obj) => b64u(await seal(pub, enc.encode(JSON.stringify(obj))));
  async function openJson(privJwk, box) { const u = await open(privJwk, unb64u(box)); if (!u) return null; try { return JSON.parse(dec.decode(u)); } catch (e) { return null; } }

  /* ---------- a passphrase-protected backup of the club's keys and member list ---------- */
  async function passKey(pass, salt, usage) {
    const base = await S.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveKey']);
    return S.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 250000 }, base, { name: 'AES-GCM', length: 256 }, false, usage);
  }
  async function lock(obj, pass) {
    const salt = randomBytes(16), iv = randomBytes(12), key = await passKey(pass, salt, ['encrypt']);
    const ct = new Uint8Array(await S.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(obj))));
    return JSON.stringify({ gmclub: 1, salt: b64u(salt), iv: b64u(iv), ct: b64u(ct) });
  }
  async function unlock(text, pass) {
    try {
      const f = JSON.parse(text), key = await passKey(pass, unb64u(f.salt), ['decrypt']);
      return JSON.parse(dec.decode(new Uint8Array(await S.decrypt({ name: 'AES-GCM', iv: unb64u(f.iv) }, key, unb64u(f.ct)))));
    } catch (e) { return null; }
  }

  /* ---------- the card ---------- */
  const dayNo = (ms) => Math.floor(((ms === undefined ? Date.now() : ms) - EPOCH) / DAY);
  const dayDate = (n) => new Date(EPOCH + n * DAY);
  /* layout: ver(1) club(12) serial(4) number(2) issued(2) expires(2) flags(1) fide(4) signKey(65) nameLen(1) name */
  const HEAD = 94;
  function encodeCard(c) {
    const name = enc.encode(String(c.name || '').slice(0, 40)).subarray(0, 40);
    return cat(new Uint8Array([1]), enc.encode(c.clubId), u32(c.serial), new Uint8Array([c.number >> 8, c.number & 255, c.issued >> 8, c.issued & 255, c.expires >> 8, c.expires & 255, c.seen ? 1 : 0]),
      u32(c.fide || 0), unb64u(c.sigPub), new Uint8Array([name.length]), name);
  }
  function decodeCard(u) {
    if (!u || u.length < HEAD || u[0] !== 1) return null;
    const nl = u[HEAD - 1]; if (u.length < HEAD + nl) return null;
    return { clubId: dec.decode(u.subarray(1, 13)), serial: rd32(u, 13), number: rd16(u, 17), issued: rd16(u, 19), expires: rd16(u, 21), seen: !!(u[23] & 1),
      fide: rd32(u, 24), sigPub: b64u(u.subarray(28, 93)), name: dec.decode(u.subarray(HEAD, HEAD + nl)), length: HEAD + nl };
  }
  /* the club signs the card; what the club hands over is card + signature */
  async function issueCard(clubSignPriv, fields) {
    const bytes = encodeCard(fields);
    return cat(bytes, await sign(clubSignPriv, bytes));
  }

  /* ---------- an entry pass: the club says this member paid to enter an event ----------
     layout: ver(1)=2 club(12) cardSerial(4) from(2) until(2) titleLen(1) title; the club's signature follows. Tied to the card by its serial. */
  function encodePass(p) {
    const title = enc.encode(String(p.title || '').slice(0, 30)).subarray(0, 30);
    return cat(new Uint8Array([2]), enc.encode(p.clubId), u32(p.serial), new Uint8Array([p.from >> 8, p.from & 255, p.until >> 8, p.until & 255, title.length]), title);
  }
  function decodePass(u) {
    if (!u || u.length < 22 || u[0] !== 2) return null;
    const nl = u[21]; if (u.length < 22 + nl) return null;
    return { clubId: dec.decode(u.subarray(1, 13)), serial: rd32(u, 13), from: rd16(u, 17), until: rd16(u, 19), title: dec.decode(u.subarray(22, 22 + nl)), length: 22 + nl };
  }
  async function issuePass(clubSignPriv, fields) { const bytes = encodePass(fields); return cat(bytes, await sign(clubSignPriv, bytes)); }

  /* ---------- the code on screen: renews every 30 seconds ---------- */
  const period = (ms) => Math.floor((ms === undefined ? Date.now() : ms) / PERIOD_MS);
  const proofText = (signedCard, p) => cat(enc.encode('gmc-proof'), signedCard, u32(p));
  async function makeCode(signedCard, playerSignPriv, ms, signedPass) {
    const p = period(ms);
    return b64u(cat(signedCard, u32(p), await sign(playerSignPriv, proofText(signedCard, p)), signedPass || new Uint8Array(0)));
  }

  /* what a scanner decides. trusted: { clubId: { signPub, name } }, cancelled: array of serials, or null when unknown */
  async function check(code, trusted, cancelled, ms) {
    ms = ms === undefined ? Date.now() : ms;
    let u; try { u = unb64u(code); } catch (e) { return { ok: false, why: 'damaged' }; }
    const card = decodeCard(u);
    if (!card || u.length < card.length + 64 + 4 + 64) return { ok: false, why: 'damaged' };
    const rest = u.subarray(card.length + 64 + 4 + 64), pass = rest.length ? decodePass(rest) : null;
    if (rest.length && (!pass || rest.length !== pass.length + 64)) return { ok: false, why: 'damaged' };
    const signed = u.subarray(0, card.length + 64), club = trusted && trusted[card.clubId];
    if (!club) return { ok: false, why: 'unknown', card };
    if (!(await verify(club.signPub, u.subarray(0, card.length), u.subarray(card.length, card.length + 64)))) return { ok: false, why: 'forged', card };
    const p = rd32(u, card.length + 64);
    if (!(await verify(card.sigPub, proofText(signed, p), u.subarray(card.length + 68, card.length + 68 + 64)))) return { ok: false, why: 'forged', card };
    if (Math.abs(period(ms) - p) > 2) return { ok: false, why: 'old', card, club };
    const today = dayNo(ms);
    if (card.expires < today) return { ok: false, why: 'expired', card, club };
    if (card.issued > today + 1) return { ok: false, why: 'early', card, club };
    if (cancelled && cancelled.includes(card.serial)) return { ok: false, why: 'cancelled', card, club };
    let entry = null;
    if (pass) {   // a pass only counts when the club signed it, it names this card, and today is inside its dates
      const good = pass.clubId === card.clubId && pass.serial === card.serial && await verify(club.signPub, rest.subarray(0, pass.length), rest.subarray(pass.length));
      entry = { title: pass.title, from: pass.from, until: pass.until, valid: good && pass.from <= today && today <= pass.until, why: !good ? 'forged' : today < pass.from ? 'early' : today > pass.until ? 'old' : '' };
    }
    return { ok: true, card, club, listKnown: !!cancelled, entry };
  }

  /* ---------- club details that travel in links ---------- */
  const packClub = (c) => b64u(enc.encode(JSON.stringify({ v: 1, n: c.name, s: c.signPub, e: c.encPub })));
  function unpackClub(text) {
    try { const o = JSON.parse(dec.decode(unb64u(text))); return o && o.v === 1 && o.s && o.e ? { name: String(o.n || '').slice(0, 60), signPub: o.s, encPub: o.e } : null; } catch (e) { return null; }
  }
  /* the signed text an admin sends with a request to the server */
  const authText = (op, id, ts, extra) => enc.encode(`${op}|${id}|${ts}|${extra || ''}`);

  const api = { b64u, unb64u, cat, randomId, randomBytes, hex, genKey, sign, verify, seal, open, sealJson, openJson, lock, unlock, dayNo, dayDate,
    encodeCard, decodeCard, issueCard, encodePass, decodePass, issuePass, makeCode, check, period, packClub, unpackClub, authText, enc, dec };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ClubCrypto = api;
})(typeof self !== 'undefined' ? self : globalThis);
