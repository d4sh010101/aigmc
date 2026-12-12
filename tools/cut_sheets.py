"""Cuts the line-art reference sheets in art/sheets into 6x2 sprite atlases (offline_pwa/sprites/pN.webp).

Each sheet has four panels; each panel a black row over a white row (K Q B N R P) standing on a ruled line.
Masking: whatever is reachable from the outside is transparent. No morphological closing is used, so the narrow
openings (between crown points, under a knight's chin, between a rook's battlements) stay open. On a black piece the
light detail lines are often cut right through to the edge; the white piece of the same shape, drawn as an outline,
tells which of those belong inside the piece (painted light) and which are real openings (left transparent)."""
import os, sys
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
K, CELL = 6, 128                                   # K = working upscale, for a smooth edge
PANELS = [(22, 22, 660, 366), (685, 22, 1323, 366), (22, 390, 660, 734), (685, 390, 1323, 734)]
SHEETS = [('styles-01-04', 27), ('styles-05-08', 31), ('styles-09-12', 35), ('styles-13-16', 39)]
INK = 70                                           # colour distance from the panel background that counts as drawn
SEAL = {(33, 1, 3): (6, 0.55)}     # (radius, only right of this fraction of the piece: the mane, never the chin)
# black crowns with real openings (arches, the cleft under an orb): paper areas at least this big, in source pixels,
# stay transparent instead of being painted light like the small ornaments. The second number is how far down the
# piece to look (0 = tip, 1 = foot), so the ornaments and lines near the base are left alone
OPEN = {(40, 0): (60, 0.70), (41, 0): (60, 0.78), (42, 0): (60, 0.70)}
INSET = {(31, 1): 0.8, (31, 0): 0.8}                 # (atlas, column): detail lines run very close to the edge


def rules(dist):
    """(top, bottom) rows of the two lines the pieces stand on."""
    wide = np.where((dist > 40).mean(axis=1) > 0.85)[0]
    groups = np.split(wide, np.where(np.diff(wide) > 1)[0] + 1)
    assert len(groups) == 2, ('rules', [g.tolist() for g in groups])
    return [(g[0], g[-1]) for g in groups]


def columns(ink):
    """x ranges of the six pieces standing in a row."""
    used = np.where(ink.any(axis=0))[0]
    runs = [[g[0], g[-1] + 1] for g in np.split(used, np.where(np.diff(used) > 1)[0] + 1)]
    while len(runs) > 6:                            # join parts of one piece across the narrowest gap
        i = min(range(len(runs) - 1), key=lambda i: runs[i + 1][0] - runs[i][1])
        runs[i:i + 2] = [[runs[i][0], runs[i + 1][1]]]
    assert len(runs) == 6, ('columns', runs)
    return runs


def inside(white, black, inset=2.4):
    """The white piece's silhouette, fitted onto the black piece and shrunk so it stays clear of the edge."""
    def box(m):
        ys, xs = np.where(m)
        return ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    a, b, c, d = box(white)
    e, f, g, h = box(black)
    fitted = np.array(Image.fromarray(white[a:b, c:d].astype(np.uint8) * 255).resize((h - g, f - e), Image.NEAREST)) > 127
    out = np.zeros_like(black)
    out[e:f, g:h] = fitted
    return ndi.distance_transform_edt(out) > inset * K


def paint(m, px, bg):
    ink_colour = np.median(px[(np.linalg.norm(px - bg, axis=2) > 150) & m], axis=0)
    light = np.clip(1 - (np.linalg.norm(px - bg, axis=2) - 8) / 30, 0, 1)[..., None]   # paper -> white
    rgb = px * (1 - light) + np.array([250, 250, 250]) * light
    rgb[m & (ndi.distance_transform_edt(m) <= 1.6 * K)] = ink_colour                  # no pale fringe at the edge
    rgb[~m] = ink_colour
    alpha = ndi.gaussian_filter(m.astype(np.float32), K * 0.3)
    out = Image.fromarray(np.dstack([rgb, alpha * 255]).astype(np.uint8), 'RGBA')
    ys, xs = np.where(alpha > 0.02)
    return out.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))


def cut(sheet, first):
    im = Image.open(os.path.join(ROOT, 'art', 'sheets', sheet + '.jpg')).convert('RGB')
    for n, (x0, y0, x1, y1) in enumerate(PANELS):
        panel = np.array(im.crop((x0 + 8, y0 + 74, x1 - 8, y1 - 4))).astype(np.float32)   # below the titles
        bg = np.median(panel.reshape(-1, 3), axis=0)
        lines = rules(np.linalg.norm(panel - bg, axis=2))
        pieces, raw = {}, {}
        for row, (top, bottom) in enumerate(lines):                  # row 0 = black, 1 = white
            y_from = 0 if row == 0 else lines[0][1] + 4
            band = im.crop((x0 + 8, y0 + 74 + y_from, x1 - 8, y0 + 74 + bottom + 4))
            big = np.array(band.resize((band.width * K, band.height * K), Image.LANCZOS)).astype(np.float32)
            dist = np.linalg.norm(big - bg, axis=2)
            ink = dist > INK
            rule_top, rule_bottom = (top - y_from) * K, (bottom - y_from + 1) * K
            above = rule_top - K                                        # just above the line: the foot of each base
            cols = columns(ink[:above - K])
            for c, (a, b) in enumerate(cols):
                pad = 3 * K
                a2, b2 = max(a - pad, 0), min(b + pad, ink.shape[1])
                m = ink[:rule_bottom, a2:b2].copy()
                px = big[:rule_bottom, a2:b2]
                # the line closes the foot of a piece, but only between the outer edges of its base
                drawn = np.where(m[:rule_top - K].any(axis=1))[0]
                low = drawn.max()
                if low >= rule_top - 3 * K:                              # the piece stands on the line
                    foot = np.where(m[max(low - 3 * K, 0):low + 1].any(axis=0))[0]
                    m[rule_top - K:] = False
                    m[low:rule_bottom - K // 2, foot[0]:foot[-1] + 1] = True
                else:
                    m[rule_top - K:] = False
                seal = SEAL.get((first + n, row, c))
                if seal:
                    r = seal[0] * K; yy, xx = np.ogrid[-r:r + 1, -r:r + 1]
                    closed = ndi.binary_closing(np.pad(m, r), xx * xx + yy * yy <= r * r)[r:-r, r:-r]
                    used = np.where(m.any(axis=0))[0]
                    cut_x = int(used.min() + seal[1] * (used.max() - used.min()))
                    m = np.concatenate([m[:, :cut_x], closed[:, cut_x:]], axis=1)
                m = ndi.binary_fill_holes(m)
                lab, num = ndi.label(m)                                  # drop specks
                sizes = ndi.sum(m, lab, range(1, num + 1))
                m = np.isin(lab, 1 + np.where(sizes > 20 * K * K)[0])
                m = ndi.gaussian_filter(m.astype(np.float32), K * 0.45) > 0.5   # smooth the stair steps
                raw[(row, c)] = (m, px)
        for (row, c), (m, px) in sorted(raw.items(), reverse=True):
            if row == 0:                                     # detail lines inside a black piece
                m = m | (inside(raw[(1, c)][0], m, INSET.get((first + n, c), 2.4)) & ~m)
                if (first + n, c) in OPEN:
                    big_open, depth = OPEN[(first + n, c)]
                    ys = np.where(m.any(axis=1))[0]
                    paper = m & (np.linalg.norm(px - bg, axis=2) < 40)
                    paper[int(ys[0] + depth * (ys[-1] - ys[0])):] = False
                    lab, num = ndi.label(paper)
                    sizes = ndi.sum(paper, lab, range(1, num + 1)) / (K * K)
                    big = np.isin(lab, 1 + np.where(sizes >= big_open)[0])
                    print('    p%d see-through openings:' % (first + n), sorted(int(v) for v in sizes[sizes >= 20]))
                    m = m & ~ndi.binary_dilation(big, iterations=K // 2)
            pieces[(row, c)] = paint(m, px, bg)
        s = min(112.0 / max(p.height for p in pieces.values()), 114.0 / max(p.width for p in pieces.values()))
        atlas = Image.new('RGBA', (CELL * 6, CELL * 2), (0, 0, 0, 0))
        for (row, c), p in pieces.items():
            w, h = max(1, round(p.width * s)), max(1, round(p.height * s))
            q = p.resize((w, h), Image.LANCZOS)
            atlas.paste(q, (c * CELL + (CELL - w) // 2, (1 - row) * CELL + 122 - h), q)
        atlas.save(os.path.join(ROOT, 'offline_pwa', 'sprites', 'p%d.webp' % (first + n)), quality=95, method=6, exact=True)
        print(sheet, 'panel', n + 1, '-> p%d' % (first + n))


for sheet, first in [s for s in SHEETS if not sys.argv[1:] or s[0] in sys.argv[1:]]:
    cut(sheet, first)
