/* The web pages of the club card: the club desk (/club), the card check (/c and /s/ID/KEY) and the join page (/k/ID/KEY).
   They hold no secrets and nothing is stored here; the club's keys stay in the browser of whoever runs the club. */
import { DESK, SCAN } from './pages.js';
const APP_ID = 'com.cyberorigen.grandmasterchess';
const CSP = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; img-src data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
export const HEADERS = { 'Content-Type': 'text/html; charset=utf-8', 'Referrer-Policy': 'no-referrer', 'Cache-Control': 'no-store', 'Content-Security-Policy': CSP, 'X-Content-Type-Options': 'nosniff' };

function joinPage(id, key, host) {
  const intent = `intent://${host}/k/${id}/${key}#Intent;scheme=https;package=${APP_ID};end`;
  return `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>AI Grandmaster Chess</title>
<style>body{font-family:system-ui,sans-serif;background:#0b1120;color:#e8eef9;text-align:center;padding:32px 20px}a.b{display:inline-block;background:#10b981;color:#062b20;font-weight:700;padding:14px 22px;border-radius:12px;text-decoration:none;margin:6px}h2{margin:.2em 0}.m{color:#93a0ba;font-size:14px}</style>
<h1>AI Grandmaster Chess</h1><p>You are invited to join a chess club's member card. &middot; Te invitan a unirte al carné de un club de ajedrez.</p><h2 id="n"></h2>
<p><a class="b" href="${intent}">Open the app &middot; Abrir la app</a></p>
<p><a class="b" style="background:#e8eef9" href="https://play.google.com/store/apps/details?id=${APP_ID}">Google Play</a></p>
<p class="m">In the app: Settings &rarr; Club cards &rarr; Join a club, and paste this page's address.<br>En la app: Ajustes &rarr; Carnés de club &rarr; Unirse a un club, y pega la direcci&oacute;n de esta p&aacute;gina.</p>
<script>try{const k=location.pathname.split('/')[3].replace(/-/g,'+').replace(/_/g,'/'),o=JSON.parse(decodeURIComponent(escape(atob(k+'='.repeat((4-k.length%4)%4)))));document.getElementById('n').textContent=String(o.n||'').slice(0,60)}catch(e){}</script>`;
}

/* returns { body, headers } for a page address, or null */
export function pageFor(pathname, host) {
  if (pathname === '/club') return { body: DESK, headers: HEADERS };
  if (pathname === '/c' || /^\/s\/[A-Z2-9]{12}\/[A-Za-z0-9_-]{1,2000}$/.test(pathname)) return { body: SCAN, headers: HEADERS };
  const k = /^\/k\/([A-Z2-9]{12})\/([A-Za-z0-9_-]{1,2000})$/.exec(pathname);
  if (k) return { body: joinPage(k[1], k[2], host), headers: HEADERS };
  return null;
}
