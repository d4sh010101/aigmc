// A local stand-in for the club part of the worker, for trying the pages and the app on this computer: node club-local.mjs [port]
import { createServer } from 'node:http';
import { handle, sweep } from './club.js';
import { pageFor } from './clubpages.js';
const stores = new Map();
const mem = () => { const m = new Map(); return { get: async (k) => m.get(k), put: async (k, v) => { m.set(k, v); }, del: async (k) => { m.delete(k); }, list: async (p) => new Map([...m].filter(([k]) => k.startsWith(p))) }; };
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type' };
createServer(async (req, res) => {
  const url = new URL(req.url, 'http://' + req.headers.host);
  const page = pageFor(url.pathname, req.headers.host);
  if (page) { res.writeHead(200, page.headers); return res.end(page.body); }
  const c = /^\/club\/([A-Z2-9]{12})$/.exec(url.pathname);
  if (!c) { res.writeHead(404); return res.end('no'); }
  if (req.method === 'OPTIONS') { res.writeHead(204, CORS); return res.end(); }
  let text = ''; for await (const ch of req) text += ch;
  let m; try { m = JSON.parse(text); } catch (e) { res.writeHead(400, CORS); return res.end('{"e":"bad"}'); }
  if (!stores.has(c[1])) stores.set(c[1], mem());
  const r = await handle(stores.get(c[1]), c[1], m, Date.now());
  res.writeHead(r.status, { 'Content-Type': 'application/json', ...CORS }); res.end(JSON.stringify(r.body));
}).listen(+process.argv[2] || 8787, '0.0.0.0', () => console.log('club test server on', process.argv[2] || 8787));
