/* A camera photo of a board: the player marks the four corners, the photo is straightened, and the flat picture is
   read. Flat boards (a screen, a printout, a book diagram) can be read; a real board with standing pieces cannot,
   so then the straightened photo is only shown as something to copy from. Uses picture.js. */
(function (root) {
  const S = 100, SIZE = 8 * S, EXTRA = 80;                       // straightened board, plus room for the code strip

  // the 3x3 matrix that takes (u,v) on the straight board to (x,y) on the photo
  function homography(from, to) {
    const A = [];
    for (let i = 0; i < 4; i++) {
      const [u, v] = from[i], [x, y] = to[i];
      A.push([u, v, 1, 0, 0, 0, -u * x, -v * x, x], [0, 0, 0, u, v, 1, -u * y, -v * y, y]);
    }
    for (let c = 0; c < 8; c++) {
      let p = c;
      for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
      [A[c], A[p]] = [A[p], A[c]];
      for (let r = 0; r < 8; r++) {
        if (r === c) continue;
        const k = A[r][c] / A[c][c];
        for (let j = c; j < 9; j++) A[r][j] -= k * A[c][j];
      }
    }
    return A.map((row, i) => row[8] / row[i]).concat(1);
  }

  // corners: top-left, top-right, bottom-right, bottom-left, in photo pixels
  function straighten(photo, corners) {
    const w = photo.width, h = photo.height, src = photo.getContext('2d').getImageData(0, 0, w, h).data;
    const H = homography([[0, 0], [SIZE, 0], [SIZE, SIZE], [0, SIZE]], corners);
    const out = document.createElement('canvas'); out.width = SIZE; out.height = SIZE + EXTRA;
    const g = out.getContext('2d', { willReadFrequently: true }), img = g.createImageData(out.width, out.height), d = img.data;
    for (let v = 0; v < out.height; v++) for (let u = 0; u < SIZE; u++) {
      const z = H[6] * (u + 0.5) + H[7] * (v + 0.5) + 1;
      const x = Math.max(0, Math.min(w - 2, (H[0] * (u + 0.5) + H[1] * (v + 0.5) + H[2]) / z - 0.5));
      const y = Math.max(0, Math.min(h - 2, (H[3] * (u + 0.5) + H[4] * (v + 0.5) + H[5]) / z - 0.5));
      const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0, a = (y0 * w + x0) * 4, b = a + w * 4, o = (v * SIZE + u) * 4;
      for (let c = 0; c < 3; c++) d[o + c] = (src[a + c] * (1 - fx) + src[a + 4 + c] * fx) * (1 - fy) + (src[b + c] * (1 - fx) + src[b + 4 + c] * fx) * fy;
      d[o + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    return out;
  }

  /* The photo with four dots to drag onto the corners of the board. done(flatCanvas) or cancel(). */
  async function pickCorners(host, src, words, done, cancel) {
    const img = await new Promise((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = bad; i.src = src; });
    const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    const photo = document.createElement('canvas'); photo.width = Math.round(img.naturalWidth * k); photo.height = Math.round(img.naturalHeight * k);
    photo.getContext('2d', { willReadFrequently: true }).drawImage(img, 0, 0, photo.width, photo.height);
    const m = Math.min(photo.width, photo.height) * 0.8, cx = photo.width / 2, cy = photo.height / 2;
    const pts = root.Picture.guess(photo) || [[cx - m / 2, cy - m / 2], [cx + m / 2, cy - m / 2], [cx + m / 2, cy + m / 2], [cx - m / 2, cy + m / 2]];
    host.innerHTML = `<p style="margin:0 0 8px">${words.note}</p><div class="corners"><canvas></canvas><svg><polygon fill="rgba(16,185,129,.15)" stroke="#10b981" stroke-width="2"/></svg>${[0, 1, 2, 3].map((i) => `<i data-i="${i}"></i>`).join('')}</div>
      <div class="row" style="margin-top:10px"><button id="cNo">${words.cancel}</button><button class="primary" id="cYes">${words.read}</button></div>`;
    const box = host.querySelector('.corners'), view = box.querySelector('canvas'), dots = [...box.querySelectorAll('i')], line = box.querySelector('polygon');
    view.width = photo.width; view.height = photo.height; view.getContext('2d').drawImage(photo, 0, 0);
    const scale = () => view.clientWidth / photo.width;
    const place = () => {
      const s = scale();
      dots.forEach((el, i) => { el.style.left = pts[i][0] * s + 'px'; el.style.top = pts[i][1] * s + 'px'; });
      line.setAttribute('points', pts.map((p) => p[0] * s + ',' + p[1] * s).join(' '));
    };
    dots.forEach((el, i) => el.addEventListener('pointerdown', (e) => {
      e.preventDefault(); el.setPointerCapture(e.pointerId);
      const start = { x: e.clientX, y: e.clientY, p: pts[i].slice() };       // move by the drag, so the finger need not cover the corner
      el.onpointermove = (ev) => {
        const s = scale();
        pts[i] = [Math.max(0, Math.min(photo.width, start.p[0] + (ev.clientX - start.x) / s)), Math.max(0, Math.min(photo.height, start.p[1] + (ev.clientY - start.y) / s))];
        place();
      };
      el.onpointerup = el.onpointercancel = () => { el.onpointermove = null; };
    }));
    place(); requestAnimationFrame(place);
    host.querySelector('#cNo').onclick = cancel;
    host.querySelector('#cYes').onclick = () => done(straighten(photo, pts));
  }

  root.Camera = { pickCorners, straighten, homography };
})(self);
