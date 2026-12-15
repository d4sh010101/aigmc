/* Club cards inside the app: join a club, keep its card, show the code the organizer scans.
   The card, and the keys that make its code, stay on this phone. Only the sealed join request and the sealed card pass through the relay,
   which cannot read them. */
(function (root) {
  'use strict';
  const C = root.ClubCrypto;
  const T = {
    en: {
      title: 'Club cards', note: 'A chess club can give you a member card. Your club sends you a link to join.', join: 'Join a club', none: 'No cards yet.', waiting: 'Waiting for the club to approve', ready: 'Ready',
      expired: 'Expired', open: 'Open', linkLabel: 'Link from your club', linkHint: 'Paste the link here', name: 'Your name', fide: 'FIDE ID (optional)', adult: 'I am 18 or older, or a parent or guardian allows this',
      send: 'Send request', cancel: 'Cancel', sentOk: 'Request sent. The card arrives here once the club approves it.', badLink: 'That link is not a club link.', failed: 'Could not reach the server. Try again.', needName: 'Enter your name.',
      needAdult: 'Tick the box to continue.', club: 'Club', member: 'Member', validUntil: 'Valid until', seen: 'Identity seen in person by the club', renews: 'The code renews every 30 seconds. Show it to the organizer.', remove: 'Remove this card',
      confirmRemove: 'Remove this card from this phone? The club can issue it again.', cardBtn: 'Club card', privacy: 'Your name and FIDE ID go to the club, sealed so only the club can read them. The relay cannot.', close: 'Close', needNet: 'Needs an internet connection once, to send the request.',
      back: 'Back', refresh: 'Check for cards', feeHead: 'Club fee', feePick: 'Choose a fee', pay: 'Pay the club', payNote: 'The club is paid by its own payment provider or in person. This app never handles money. Put this reference in the payment note:', refLabel: 'Your reference', paidAfter: 'The club approves your card after it sees your payment.', needFee: 'Choose a fee to continue.', cont: 'Continue joining', tourn: 'Tournaments', noEv: 'No upcoming tournaments.', enter: 'Enter', entryTitle: 'Enter a tournament', sendEntry: 'Send entry request', entrySent: 'Entry request sent. The pass arrives here once the club confirms your payment.', waitingPass: 'Waiting for the club to confirm', hasPass: 'Entry pass ✓', passFor: 'Entry pass', entryNote: 'Your entry request is sealed so only the club can read it.', backBtn: 'Back' },
    es: {
      title: 'Carnés de club', note: 'Un club de ajedrez puede darte un carné de socio. Tu club te envía un enlace para unirte.', join: 'Unirse a un club', none: 'Aún no hay carnés.', waiting: 'Esperando que el club lo apruebe', ready: 'Listo',
      expired: 'Vencido', open: 'Abrir', linkLabel: 'Enlace de tu club', linkHint: 'Pega el enlace aquí', name: 'Tu nombre', fide: 'ID FIDE (opcional)', adult: 'Soy mayor de 18 años, o un padre, madre o tutor lo permite',
      send: 'Enviar solicitud', cancel: 'Cancelar', sentOk: 'Solicitud enviada. El carné llega aquí cuando el club lo apruebe.', badLink: 'Ese enlace no es de un club.', failed: 'No se pudo conectar con el servidor. Inténtalo otra vez.', needName: 'Escribe tu nombre.',
      needAdult: 'Marca la casilla para continuar.', club: 'Club', member: 'Socio', validUntil: 'Válido hasta', seen: 'Identidad vista en persona por el club', renews: 'El código se renueva cada 30 segundos. Muéstraselo al organizador.', remove: 'Quitar este carné',
      confirmRemove: '¿Quitar este carné de este teléfono? El club puede emitirlo de nuevo.', cardBtn: 'Carné de club', privacy: 'Tu nombre y tu ID FIDE van al club, sellados para que solo el club los lea. El servidor no puede.', close: 'Cerrar', needNet: 'Necesita conexión a internet una vez, para enviar la solicitud.',
      back: 'Atrás', refresh: 'Buscar carnés', feeHead: 'Cuota del club', feePick: 'Elige una cuota', pay: 'Pagar al club', payNote: 'El club cobra con su propio proveedor de pagos o en persona. Esta app nunca maneja dinero. Pon esta referencia en la nota del pago:', refLabel: 'Tu referencia', paidAfter: 'El club aprueba tu carné cuando ve tu pago.', needFee: 'Elige una cuota para continuar.', cont: 'Continuar la unión', tourn: 'Torneos', noEv: 'No hay torneos próximos.', enter: 'Inscribirme', entryTitle: 'Inscribirse en un torneo', sendEntry: 'Enviar inscripción', entrySent: 'Inscripción enviada. El pase llega aquí cuando el club confirme tu pago.', waitingPass: 'Esperando que el club confirme', hasPass: 'Pase de entrada ✓', passFor: 'Pase de entrada', entryNote: 'Tu inscripción va sellada para que solo el club la lea.', backBtn: 'Atrás' }
  };

  function init(api) {
    const { $, esc, prefs, sheet, closeSheet, toast, LS } = api;
    const L = () => T[prefs.lang] || T.en;
    const KEY = 'gmc2.club';
    const data = () => LS.get(KEY, { cards: [] });
    const store = (d) => LS.set(KEY, d);
    const base = () => api.base();
    const post = async (id, body) => {
      const r = await fetch(`${base()}/club/${id}`, { method: 'POST', body: JSON.stringify(body) });
      return r.json();
    };
    const fmt = (n) => C.dayDate(n).toISOString().slice(0, 10);
    let timer = 0;

    const state = (e) => (!e.signed ? 'waiting' : e.card.expires < C.dayNo() ? 'expired' : 'ready');
    const label = (e) => ({ waiting: L().waiting, ready: L().ready, expired: L().expired }[state(e)]);
    const readyCards = () => data().cards.filter((e) => e.signed);

    /* ---------- fetch the cards the clubs have approved ---------- */
    let busy = false;
    async function refresh() {
      if (busy) return false; busy = true;
      let changed = false;
      try {
        const d = data();
        for (const e of d.cards.filter((x) => !x.signed)) {
          let r; try { r = await post(e.clubId, { op: 'get', mb: e.mb }); } catch (err) { continue; }
          if (!r || !r.box) continue;
          const got = await C.openJson(e.enc.priv, r.box); if (!got || typeof got.card !== 'string') continue;
          const bytes = C.unb64u(got.card), card = C.decodeCard(bytes);
          // only a card made for this key, for this club, signed by this club's key
          if (!card || card.clubId !== e.clubId || card.sigPub !== e.sign.pub || bytes.length !== card.length + 64) continue;
          if (!(await C.verify(e.clubSignPub, bytes.subarray(0, card.length), bytes.subarray(card.length)))) continue;
          e.signed = got.card; e.card = { number: card.number, serial: card.serial, expires: card.expires, issued: card.issued, seen: card.seen, fide: card.fide, name: card.name };
          changed = true; try { await post(e.clubId, { op: 'ack', mb: e.mb }); } catch (err) { /* it is dropped after 30 days anyway */ }
        }
        for (const e of d.cards.filter((x) => x.signed && x.entries)) {
          for (const n of e.entries.filter((x) => x.mb && !x.pass)) {
            let r; try { r = await post(e.clubId, { op: 'get', mb: n.mb }); } catch (err) { continue; }
            if (!r || !r.box) continue;
            const got = await C.openJson(e.enc.priv, r.box); if (!got || typeof got.pass !== 'string') continue;
            const bytes = C.unb64u(got.pass), p = C.decodePass(bytes);
            if (!p || p.clubId !== e.clubId || p.serial !== e.card.serial || bytes.length !== p.length + 64) continue;
            if (!(await C.verify(e.clubSignPub, bytes.subarray(0, p.length), bytes.subarray(p.length)))) continue;
            n.pass = got.pass; n.title = p.title; n.from = p.from; n.until = p.until;
            changed = true; try { await post(e.clubId, { op: 'ack', mb: n.mb }); } catch (err) { /* dropped after 30 days anyway */ }
          }
        }
        if (changed) store(d);
      } finally { busy = false; }
      if (changed) { api.changed(); }
      return changed;
    }

    /* the club's signed list of fees and tournaments; nothing is shown unless the club's key signed it */
    async function offers(id, signPub) {
      try {
        const r = await post(id, { op: 'offers' });
        if (r && r.list && r.sig) {
          const bytes = C.unb64u(r.list);
          if (await C.verify(signPub, bytes, C.unb64u(r.sig))) {
            const o = JSON.parse(new TextDecoder().decode(bytes));
            if (o.id === id && Array.isArray(o.items)) return o.items.filter((x) => x && typeof x.k === 'string' && typeof x.title === 'string' && typeof x.amt === 'string' && typeof x.link === 'string').slice(0, 10);
          }
        }
      } catch (e) { /* none shown */ }
      return [];
    }
    const dayOf = (s) => C.dayNo(Date.parse(String(s) + 'T12:00:00Z'));

    /* ---------- join ---------- */
    const parseLink = (text) => {
      const m = /([A-Z2-9]{12})\/([A-Za-z0-9_-]{20,2000})/.exec(String(text || '').trim());
      if (!m) return null;
      const c = C.unpackClub(m[2]);
      return c ? { id: m[1], ...c } : null;
    };
    const draft = () => { const d = LS.get('gmc2.clubdraft', null); return d && Date.now() - d.t < 2 * 86400000 && parseLink(d.link) ? d : null; };
    function joinSheet(link, d) {
      const l = L(), pre = link ? parseLink(link) : null;
      sheet(`<h2>${l.join}</h2>
        ${pre ? `<div class="card"><b>${esc(pre.name)}</b></div>` : `<label style="display:block;margin-top:8px">${l.linkLabel}</label><input id="cLink" style="width:100%;padding:10px;border-radius:10px;border:1px solid var(--border);background:var(--card2);color:inherit;font-size:1rem" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="${l.linkHint}">`}
        <div id="cFee"></div>
        <label style="display:block;margin-top:8px">${l.name}</label><input id="cName" style="width:100%;padding:10px;border-radius:10px;border:1px solid var(--border);background:var(--card2);color:inherit;font-size:1rem" maxlength="40" autocomplete="off" value="${esc((d && d.name) || api.me().name || '')}">
        <label style="display:block;margin-top:8px">${l.fide}</label><input id="cFide" style="width:100%;padding:10px;border-radius:10px;border:1px solid var(--border);background:var(--card2);color:inherit;font-size:1rem" inputmode="numeric" maxlength="9" autocomplete="off" value="${esc((d && d.fide) || '')}">
        <label class="toggle" style="margin-top:8px"><span>${l.adult}</span><input type="checkbox" id="cAdult"></label>
        <p class="muted" style="font-size:.82rem">${l.privacy}</p><p class="muted" id="cErr" style="color:#ef4444"></p>
        <div class="row" style="margin-top:8px"><button id="cNo">${l.cancel}</button><button class="primary" id="cGo">${l.send}</button></div>`, (el) => {
        $('#cNo', el).onclick = () => { LS.set('gmc2.clubdraft', null); closeSheet(); };
        let fees = [], pick = '';
        const ref = (d && d.ref) || C.hex(C.randomBytes(3)).toUpperCase();
        const saveDraft = () => LS.set('gmc2.clubdraft', { link: pre ? link : ($('#cLink', el) || {}).value || '', name: $('#cName', el).value, fide: $('#cFide', el).value, pick, ref, t: Date.now() });
        const showFees = () => {
          const f = $('#cFee', el); if (!fees.length) { f.innerHTML = ''; return; }
          if (!pick && fees.length === 1) pick = fees[0].k;
          f.innerHTML = `<div class="card"><b>${l.feeHead}</b>${fees.map((x) => `<label class="toggle"><span>${esc(x.title)} · ${esc(x.amt)}</span><input type="radio" name="cF" value="${esc(x.k)}" ${x.k === pick ? 'checked' : ''}></label>`).join('')}
            <div id="cFd"></div></div>`;
          const detail = () => {
            const x = fees.find((y) => y.k === pick), d = $('#cFd', el); if (!x) { d.innerHTML = ''; return; }
            const url = /^https:\/\/[^\s"<>]+$/i.test(x.link);
            d.innerHTML = `<p class="muted" style="font-size:.85rem">${l.payNote}</p><p>${l.refLabel}: <b>${ref}</b></p>${url ? `<p><a href="${esc(x.link)}" target="_blank" rel="noopener noreferrer"><button type="button">${l.pay}</button></a></p>` : `<p>${esc(x.link)}</p>`}<p class="muted" style="font-size:.85rem">${l.paidAfter}</p>`;
            const a = $('#cFd a', el); if (a) a.addEventListener('click', saveDraft);
          };
          f.querySelectorAll('input[name=cF]').forEach((r) => r.onchange = () => { pick = r.value; detail(); });
          detail();
        };
        const loadFees = async (club) => {
          fees = (await offers(club.id, club.signPub)).filter((x) => !x.ev); pick = '';
          if (d && fees.some((x) => x.k === d.pick)) pick = d.pick;
          showFees();
        };
        if (pre) loadFees(pre);
        else $('#cLink', el).oninput = (ev) => { const c2 = parseLink(ev.target.value); if (c2) loadFees(c2); else { fees = []; showFees(); } };
        $('#cGo', el).onclick = async () => {
          const err = (m) => { $('#cErr', el).textContent = m; };
          const club = pre || parseLink($('#cLink', el).value);
          if (!club) return err(l.badLink);
          const name = $('#cName', el).value.trim().slice(0, 40), fide = $('#cFide', el).value.replace(/\D/g, '').slice(0, 9);
          if (!name) return err(l.needName);
          if (!$('#cAdult', el).checked) return err(l.needAdult);
          if (fees.length && !pick) return err(l.needFee);
          $('#cGo', el).disabled = true;
          try {
            const e = { clubId: club.id, club: club.name, clubSignPub: club.signPub, clubEncPub: club.encPub, mb: C.hex(C.randomBytes(16)), name, fide: fide || '', sign: await C.genKey('sign'), enc: await C.genKey('enc'), t: Date.now() };
            const box = await C.sealJson(club.encPub, { n: name, f: fide, sp: e.sign.pub, ep: e.enc.pub, a: true, ...(pick ? { p: { k: pick, r: ref } } : {}) });
            const r = await post(club.id, { op: 'req', mb: e.mb, box });
            if (!r.ok) throw new Error(r.e || 'x');
            const d = data(); d.cards = d.cards.filter((x) => x.signed || x.clubId !== club.id).concat([e]); store(d);   // a newer request replaces one still waiting
            LS.set('gmc2.clubdraft', null); closeSheet(); toast(l.sentOk); api.changed();
          } catch (x) { $('#cGo', el).disabled = false; err(l.failed); }
        };
      });
    }

    /* ---------- the card on screen ---------- */
    function cardSheet(i) {
      const l = L(), e = data().cards[i]; if (!e || !e.signed) return;
      const expired = e.card.expires < C.dayNo();
      sheet(`<h2>${esc(e.club)}</h2><div class="card" style="text-align:center">
        <canvas id="cQr" style="width:min(100%,320px);height:auto;image-rendering:pixelated;background:#fff;border-radius:8px"></canvas>
        <div style="height:4px;background:#27324a;border-radius:2px;margin:8px auto;max-width:320px"><i id="cBar" style="display:block;height:4px;background:#10b981;border-radius:2px"></i></div>
        <p class="muted" style="margin:4px 0 0">${l.renews}</p></div>
        <div class="card"><b style="font-size:1.1rem">${esc(e.card.name)}</b><div>${l.member} ${e.card.number}${e.card.fide ? ` · FIDE ${e.card.fide}` : ''}</div>
        <div ${expired ? 'style="color:#ef4444"' : ''}>${l.validUntil} ${fmt(e.card.expires)}${expired ? ` · ${l.expired}` : ''}</div>${e.card.seen ? `<div class="muted">✓ ${l.seen}</div>` : ''}</div>
        <div class="card"><h3 style="margin-top:0">${l.tourn}</h3><div id="cEv" class="muted">…</div></div>
        <div class="row"><button id="cRm">${l.remove}</button><button class="primary" id="cX">${l.close}</button></div>`, (el) => {
        let last = -1;
        const passNow = () => { const t = C.dayNo(), x = (data().cards[i].entries || []).find((n) => n.pass && n.from <= t && t <= n.until); return x ? C.unb64u(x.pass) : undefined; };
        const renderEv = () => offers(e.clubId, e.clubSignPub).then((items) => {
          const box = $('#cEv', el); if (!box) return;
          const t = C.dayNo(), evs = items.filter((x) => x.ev && x.until && dayOf(x.until) >= t), ents = data().cards[i].entries || [];
          if (!evs.length || !e.clubEncPub) { box.textContent = l.noEv; return; }
          box.className = ''; box.innerHTML = evs.map((x, n) => { const en = ents.find((y) => y.k === x.k);
            return `<div class="row" style="align-items:center;margin:6px 0"><div style="flex:1"><b>${esc(x.title)}</b><div class="muted">${esc(x.from)}${x.until !== x.from ? ' → ' + esc(x.until) : ''} · ${esc(x.amt)}</div></div>${en && en.pass ? `<span>${l.hasPass}</span>` : en && en.mb ? `<span class="muted">${l.waitingPass}</span>` : `<button data-ev="${n}">${l.enter}</button>`}</div>`; }).join('');
          box.querySelectorAll('[data-ev]').forEach((b) => b.onclick = () => { stop(); entrySheet(i, evs[+b.dataset.ev]); });
        });
        renderEv(); refresh().then((got) => { if (got) { last = -1; renderEv(); } });
        const stop = () => { clearInterval(timer); timer = 0; if (api.keepAwake) api.keepAwake(false); };
        const tick = async () => {
          const now = Date.now(), p = C.period(now);
          $('#cBar', el).style.width = `${100 - ((now % 30000) / 300)}%`;
          if (p === last) return; last = p;
          try { QR.draw($('#cQr', el), `${base()}/c#${await C.makeCode(C.unb64u(e.signed), e.sign.priv, now, passNow())}`, 616); } catch (x) { /* shown again on the next tick */ }
        };
        stop(); if (api.keepAwake) api.keepAwake(true);
        tick(); timer = setInterval(tick, 500);
        $('#cX', el).onclick = () => { stop(); closeSheet(); };
        $('#cRm', el).onclick = () => { if (confirm(l.confirmRemove)) { stop(); const d = data(); d.cards.splice(i, 1); store(d); closeSheet(); api.changed(); } };
        el.closest('#modal') && (el.closest('#modal').onclick = null);
      });
    }
    /* ---------- enter a tournament: pay the club on its own terms, then ask for an entry pass ---------- */
    function entrySheet(i, ev) {
      const l = L(), e = data().cards[i]; if (!e) return;
      const en = (e.entries || []).find((x) => x.k === ev.k), ref = en ? en.ref : C.hex(C.randomBytes(3)).toUpperCase();
      const keep = () => { const d = data(), c = d.cards[i]; c.entries = c.entries || []; if (!c.entries.find((x) => x.k === ev.k)) c.entries.push({ k: ev.k, ref, t: Date.now() }); store(d); };
      const url = /^https:\/\/[^\s"<>]+$/i.test(ev.link);
      sheet(`<h2>${l.entryTitle}</h2><div class="card"><b>${esc(ev.title)}</b><div class="muted">${esc(ev.from)}${ev.until !== ev.from ? ' → ' + esc(ev.until) : ''} · ${esc(ev.amt)}</div>
        <p class="muted" style="font-size:.85rem">${l.payNote}</p><p>${l.refLabel}: <b>${ref}</b></p>${url ? `<p><a href="${esc(ev.link)}" target="_blank" rel="noopener noreferrer"><button type="button" id="eP">${l.pay}</button></a></p>` : `<p>${esc(ev.link)}</p>`}</div>
        <p class="muted" style="font-size:.82rem">${l.entryNote}</p><p class="muted" id="eErr" style="color:#ef4444"></p>
        <div class="row"><button id="eB">${l.backBtn}</button><button class="primary" id="eGo">${l.sendEntry}</button></div>`, (el) => {
        const p = $('#eP', el); if (p) p.addEventListener('click', keep);
        $('#eB', el).onclick = () => cardSheet(i);
        $('#eGo', el).onclick = async () => {
          $('#eGo', el).disabled = true;
          try {
            keep(); const mb = C.hex(C.randomBytes(16));
            const sg = C.b64u(await C.sign(e.sign.priv, C.enc.encode(`entry|${mb}|${ev.k}`)));
            const box = await C.sealJson(e.clubEncPub, { n: e.card.name, sp: e.sign.pub, ep: e.enc.pub, cs: e.card.serial, ev: { k: ev.k, r: ref }, sg });
            const r = await post(e.clubId, { op: 'req', mb, box }); if (!r.ok) throw new Error(r.e || 'x');
            const d = data(), c = d.cards[i], n = c.entries.find((x) => x.k === ev.k); n.mb = mb; store(d);
            toast(l.entrySent); cardSheet(i);
          } catch (x) { $('#eGo', el).disabled = false; $('#eErr', el).textContent = l.failed; }
        };
      });
    }
    function listSheet() {
      const l = L(), d = data();
      sheet(`<h2>${l.title}</h2>${d.cards.map((e, i) => `<p><button data-i="${i}" style="width:100%;text-align:left"><b>${esc(e.club)}</b><br><span class="muted">${esc(e.card ? e.card.name : e.name)} · ${label(e)}</span></button></p>`).join('') || `<p class="muted">${l.none}</p>`}
        <div class="row"><button id="cJ">${l.join}</button><button class="primary" id="cX">${l.close}</button></div>`, (el) => {
        el.querySelectorAll('[data-i]').forEach((b) => b.onclick = () => { if (data().cards[+b.dataset.i].signed) cardSheet(+b.dataset.i); });
        $('#cJ', el).onclick = () => joinSheet(); $('#cX', el).onclick = closeSheet;
      });
    }

    /* ---------- where it shows ---------- */
    function settingsCard() {
      const l = L(), d = data();
      const dr = draft();
      return `<div class="card"><h3 style="margin-top:0">🪪 ${l.title}</h3><p class="muted" style="margin:0 0 8px">${l.note}</p>${dr ? `<p><button id="clubCont" class="primary" style="width:100%">${l.cont}</button></p>` : ''}
        ${d.cards.map((e, i) => `<p style="margin:4px 0"><button data-club="${i}" style="width:100%;text-align:left"><b>${esc(e.club)}</b><br><span class="muted">${esc(e.card ? e.card.name : e.name)} · ${label(e)}</span></button></p>`).join('')}
        <div class="row" style="margin-top:8px"><button id="clubJoin">${l.join}</button>${d.cards.some((e) => !e.signed) ? `<button id="clubRef">${l.refresh}</button>` : ''}</div></div>`;
    }
    function wire(el, redraw) {
      el.querySelectorAll('[data-club]').forEach((b) => b.onclick = () => { if (data().cards[+b.dataset.club].signed) cardSheet(+b.dataset.club); else toast(L().waiting); });
      const j = $('#clubJoin', el); if (j) j.onclick = () => joinSheet();
      const k = $('#clubCont', el); if (k) k.onclick = () => { const d = draft(); if (d) joinSheet(d.link, d); };
      const r = $('#clubRef', el); if (r) r.onclick = async () => { await refresh(); redraw(); };
    }
    const button = () => {
      const b = $('#cardBtn'); if (!b) return;
      const n = readyCards().length; b.hidden = !n; b.setAttribute('aria-label', L().cardBtn);
      b.onclick = () => { const cards = data().cards, ready = cards.map((e, i) => (e.signed ? i : -1)).filter((i) => i >= 0); if (ready.length === 1) cardSheet(ready[0]); else listSheet(); };
    };
    return { refresh, joinSheet, join: (link) => joinSheet(link), settingsCard, wire, button, count: () => data().cards.length, parseLink };
  }
  root.ClubCards = { init };
})(self);
