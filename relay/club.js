/* Club cards: the part of the relay that passes encrypted join requests and cards between a club and its members.
   It cannot read them (they are sealed to keys it never sees). It keeps, per club: the club's public signing key, requests
   waiting for the club, cards waiting for a member, and the club's signed list of cancelled card numbers (no names).
   Everything is dropped after KEEP_MS. The same code runs in the Cloudflare object and in the local test server. */
export const CLUB = /^[A-Z2-9]{12}$/, MB = /^[0-9a-f]{32}$/;
export const KEEP_MS = 30 * 24 * 3600 * 1000, SKEW_MS = 10 * 60 * 1000, MAX_PENDING = 300, MAX_BOX = 3000, MAX_LIST = 20000;

const b64u = (u8) => { let s = ''; for (const b of u8) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64u = (s) => { s = String(s).replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
const text = new TextEncoder();
const isB64 = (s, max) => typeof s === 'string' && s.length > 0 && s.length <= max && /^[A-Za-z0-9_-]+$/.test(s);

async function verify(pub, bytes, sig) {
  try {
    const k = await crypto.subtle.importKey('raw', unb64u(pub), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
    return await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, k, unb64u(sig), bytes);
  } catch (e) { return false; }
}

/* store: { get(k), put(k, v), del(k), list(prefix) -> Map } ; returns { status, body } */
export async function handle(store, id, m, now) {
  const ok = (o) => ({ status: 200, body: { ok: true, ...o } }), no = (e, status) => ({ status: status || 200, body: { e } });
  if (!CLUB.test(id) || !m || typeof m.op !== 'string') return no('bad', 400);
  const meta = await store.get('meta');
  if (m.op === 'reg') {
    if (!isB64(m.s, 120)) return no('bad', 400);
    if (meta) return meta.s === m.s ? ok({}) : no('exists');
    await store.put('meta', { s: m.s, t: now });
    return ok({ fresh: true });
  }
  if (!meta) return no('noclub');
  const touch = () => store.put('meta', { ...meta, t: now });

  // anyone with a member's random mailbox name may fetch what waits there (it is sealed to that member)
  if (m.op === 'get') {
    if (!MB.test(m.mb || '')) return no('bad', 400);
    const c = await store.get('card:' + m.mb);
    return ok({ box: c ? c.box : null });
  }
  if (m.op === 'ack') { if (MB.test(m.mb || '')) await store.del('card:' + m.mb); return ok({}); }
  if (m.op === 'revoked') { const r = await store.get('rev'); return ok(r ? { list: r.list, sig: r.sig } : { list: null }); }
  if (m.op === 'req') {                                  // a join request for the club, sealed to the club
    if (!MB.test(m.mb || '') || !isB64(m.box, MAX_BOX)) return no('bad', 400);
    const have = await store.list('req:');
    if (have.size >= MAX_PENDING && !have.has('req:' + m.mb)) return no('full');
    await store.put('req:' + m.mb, { box: m.box, t: now });
    return ok({});
  }

  if (m.op === 'offers') { const o = await store.get('offers'); return ok(o ? { list: o.list, sig: o.sig } : { list: null }); }
  if (m.op === 'setoffers') {                            // the club's signed list of fees (membership, events); a newer list replaces an older one
    if (!isB64(m.list, MAX_LIST) || !isB64(m.sig, 120) || !(await verify(meta.s, unb64u(m.list), m.sig))) return no('auth', 401);
    let l; try { l = JSON.parse(new TextDecoder().decode(unb64u(m.list))); } catch (e) { return no('bad', 400); }
    const old = await store.get('offers');
    if (!l || l.id !== id || !Array.isArray(l.items) || !Number.isFinite(l.t) || (old && l.t < old.at)) return no('stale');
    await store.put('offers', { list: m.list, sig: m.sig, at: l.t, t: now }); await touch();
    return ok({});
  }
  if (m.op === 'revoke') {                               // the club's signed list of cancelled cards (a newer list replaces an older one)
    if (!isB64(m.list, MAX_LIST) || !isB64(m.sig, 120) || !(await verify(meta.s, unb64u(m.list), m.sig))) return no('auth', 401);
    let l; try { l = JSON.parse(new TextDecoder().decode(unb64u(m.list))); } catch (e) { return no('bad', 400); }
    const old = await store.get('rev');
    if (!l || l.id !== id || !Array.isArray(l.ids) || !Number.isFinite(l.t) || (old && l.t < old.at)) return no('stale');
    await store.put('rev', { list: m.list, sig: m.sig, at: l.t, t: now }); await touch();
    return ok({});
  }

  // from here on, the club must prove it holds its signing key
  const ts = Number(m.ts);
  if (!Number.isFinite(ts) || Math.abs(now - ts) > SKEW_MS || !isB64(m.sig, 120)) return no('auth', 401);
  const authed = async (extra) => verify(meta.s, text.encode(`${m.op}|${id}|${ts}|${extra || ''}`), m.sig);
  if (m.op === 'inbox') {
    if (!(await authed())) return no('auth', 401);
    await touch();
    const out = []; for (const [k, v] of await store.list('req:')) out.push({ mb: k.slice(4), box: v.box, t: v.t });
    return ok({ requests: out });
  }
  if (m.op === 'drop') {                                 // the club has dealt with a request
    if (!MB.test(m.mb || '') || !(await authed(m.mb))) return no('auth', 401);
    await store.del('req:' + m.mb); return ok({});
  }
  if (m.op === 'card') {                                 // a finished card for a member
    if (!MB.test(m.mb || '') || !isB64(m.box, MAX_BOX) || !(await authed(m.mb))) return no('auth', 401);
    await store.put('card:' + m.mb, { box: m.box, t: now }); await store.del('req:' + m.mb); await touch();
    return ok({});
  }
  return no('bad', 400);
}

/* drop what is older than KEEP_MS; true when nothing is left worth keeping */
export async function sweep(store, now) {
  for (const prefix of ['req:', 'card:']) for (const [k, v] of await store.list(prefix)) if (now - v.t > KEEP_MS) await store.del(k);
  const meta = await store.get('meta');
  return !meta || now - meta.t > 400 * 24 * 3600 * 1000;
}
