/* Backup and restore: everything the app keeps (all gmc2.* entries) in one file, so it can move to another phone. */
(function (root) {
  const APP = 'ai-grandmaster-chess', MAX = 5 * 1024 * 1024;
  const SKIP = new Set(['gmc2.relay']);                     // a developer's server override, not the player's data
  const keys = (store) => Array.from({ length: store.length }, (_, i) => store.key(i)).filter((k) => k && k.startsWith('gmc2.') && !SKIP.has(k));

  function pack(store) {
    const data = {};
    for (const k of keys(store).sort()) data[k] = store.getItem(k);
    return JSON.stringify({ app: APP, format: 1, saved: new Date().toISOString(), data });
  }
  /* the entries of a backup file, or null if it is not one of ours or is damaged */
  function read(text) {
    if (!text || text.length > MAX) return null;
    let j; try { j = JSON.parse(text); } catch (e) { return null; }
    if (!j || j.app !== APP || j.format !== 1 || !j.data || typeof j.data !== 'object') return null;
    const list = Object.entries(j.data);
    for (const [k, v] of list) {
      if (!/^gmc2\.[a-z]+$/.test(k) || SKIP.has(k) || typeof v !== 'string') return null;
      try { JSON.parse(v); } catch (e) { return null; }
    }
    return list.length ? { saved: String(j.saved || ''), list } : null;
  }
  function apply(store, list) {
    for (const k of keys(store)) store.removeItem(k);
    for (const [k, v] of list) store.setItem(k, v);
  }
  const api = { pack, read, apply };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Backup = api;
})(typeof self !== 'undefined' ? self : this);
