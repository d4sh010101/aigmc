/* Statistics over the games in History: rating over time, results by colour, opponent and opening, accuracy.
   The page works from what app.js hands it: one row per finished game, oldest first. */
(function (root) {
  const T = {
    en: { title: 'Statistics', note: 'From the games in your History (up to 100).', none: 'Play a few games and your statistics appear here.', rating: 'Rating over time', ratingNone: 'Only rated games against the computer draw this line.',
      colour: 'By colour', white: 'As White', black: 'As Black', opp: 'By opponent', open: 'By opening', acc: 'Average accuracy', accNone: 'Analyse some games in History to see your accuracy.',
      accN: 'Analysed games: {n}', games: 'Games', w: 'W', d: 'D', l: 'L', score: 'Score' },
    es: { title: 'Estadísticas', note: 'De las partidas de tu Historial (hasta 100).', none: 'Juega algunas partidas y aquí verás tus estadísticas.', rating: 'Puntuación en el tiempo', ratingNone: 'Solo las partidas puntuadas contra la computadora dibujan esta línea.',
      colour: 'Por color', white: 'Con blancas', black: 'Con negras', opp: 'Por rival', open: 'Por apertura', acc: 'Precisión media', accNone: 'Analiza partidas en el Historial para ver tu precisión.',
      accN: 'Partidas analizadas: {n}', games: 'Partidas', w: 'G', d: 'T', l: 'P', score: 'Puntos' }
  };

  /* rows: { sc: 'W'|'D'|'L', colour: 0|1, opp, opening, rating (after, or null), acc (or null) } */
  function compute(rows) {
    const tally = () => ({ n: 0, w: 0, d: 0, l: 0 });
    const add = (t, sc) => { t.n++; if (sc === 'W') t.w++; else if (sc === 'D') t.d++; else t.l++; };
    const colour = [tally(), tally()], opp = new Map(), open = new Map(), rating = [], acc = [];
    for (const r of rows) {
      add(colour[r.colour], r.sc);
      for (const [map, key] of [[opp, r.opp], [open, r.opening]]) {
        if (!key) continue;
        if (!map.has(key)) map.set(key, tally());
        add(map.get(key), r.sc);
      }
      if (r.rating != null) rating.push(r.rating);
      if (r.acc != null) acc.push(r.acc);
    }
    const top = (map, k) => [...map].sort((a, b) => b[1].n - a[1].n || a[0].localeCompare(b[0])).slice(0, k);
    return { n: rows.length, colour, opp: top(opp, 8), open: top(open, 8), rating, acc: acc.length ? acc.reduce((a, b) => a + b, 0) / acc.length : null, accN: acc.length };
  }
  const score = (t) => (t.n ? Math.round((t.w + t.d / 2) / t.n * 100) : 0);

  function graph(points) {
    const W = 300, H = 110, lo = Math.min(...points) - 20, hi = Math.max(...points) + 20;
    const xy = points.map((v, i) => `${(i / Math.max(1, points.length - 1) * W).toFixed(1)},${(H - (v - lo) / (hi - lo) * H).toFixed(1)}`);
    return `<svg class="graph" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><polyline fill="none" stroke="#10b981" stroke-width="2" vector-effect="non-scaling-stroke" points="${xy.join(' ')}"/></svg>
      <div class="muted" style="display:flex;justify-content:space-between"><span>${points[0]}</span><span>▲ ${Math.max(...points)} · ▼ ${Math.min(...points)}</span><b>${points[points.length - 1]}</b></div>`;
  }

  function html(rows, lang, esc, back) {
    const t = T[lang] || T.en, s = compute(rows);
    const head = `<div class="row" style="align-items:center;margin-bottom:8px"><button id="stBack" style="flex:0 0 auto">‹ ${back}</button><b style="text-align:right">${t.title}</b></div>`;
    if (!s.n) return head + `<p class="muted">${t.none}</p>`;
    const table = (title, list) => (list.length ? `<div class="card"><div class="muted" style="margin-bottom:6px">${title}</div><table class="stt"><tr class="muted"><td></td><td>${t.games}</td><td>${t.w}</td><td>${t.d}</td><td>${t.l}</td><td>${t.score}</td></tr>${list.map(([k, x]) => `<tr><td>${esc(k)}</td><td>${x.n}</td><td>${x.w}</td><td>${x.d}</td><td>${x.l}</td><td>${score(x)}%</td></tr>`).join('')}</table></div>` : '');
    return head + `<p class="muted">${t.note}</p>
      <div class="card"><div class="muted" style="margin-bottom:6px">${t.rating}</div>${s.rating.length > 1 ? graph(s.rating) : `<p class="muted">${t.ratingNone}</p>`}</div>
      <div class="card"><div class="muted">${t.acc}</div>${s.acc == null ? `<p class="muted">${t.accNone}</p>` : `<b style="font-size:1.6rem">${s.acc.toFixed(0)}%</b><div class="muted">${t.accN.replace('{n}', s.accN)}</div>`}</div>
      ${table(t.colour, [[t.white, s.colour[0]], [t.black, s.colour[1]]].filter(([, x]) => x.n))}${table(t.opp, s.opp)}${table(t.open, s.open)}`;
  }

  const api = { compute, score, html, title: (lang) => (T[lang] || T.en).title };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Stats = api;
})(typeof self !== 'undefined' ? self : this);
