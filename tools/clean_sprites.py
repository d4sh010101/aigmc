"""Removes the pale paper left around and between the pieces of a sprite atlas (sprites/pN.webp), so gaps between
battlements and crown points, the bishop's slit and the space under a knight's chin become see-through.
Usage: clean_sprites.py N [N ...]   (run once on an uncleaned atlas).

How a set is cut depends on how it is drawn:
  outline  every piece has a continuous outline: a piece is exactly what the outline encloses
  stripes  white pieces are outlined; black pieces carry white lines that run to the edge, so the black piece is
           shaped by its white twin (Retro Swiss)
  flat     no outlines: the black piece stands out from the paper, and gives the shape for the white one too
           (Color-Block Flat)"""
import os
import sys
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
K, CELL = 6, 128
# set: (way of cutting, brightness above which a pixel counts as paper)
SETS = {0: ('outline', 140), 2: ('outline', 175), 8: ('outline', 170), 10: ('stripes', 170), 11: ('outline', 170),
        13: ('flat', 205)}
LUM = np.array([0.3, 0.59, 0.11], np.float32)
CREAM_ROW, DARK_ROW = 0, 1


def upscale(cell):
    return np.array(Image.fromarray(cell).resize((CELL * K, CELL * K), Image.BICUBIC)).astype(np.float32)


def specks(m, least=40):
    lab, num = ndi.label(m)
    sizes = ndi.sum(m, lab, range(1, num + 1))
    return np.isin(lab, 1 + np.where(sizes > least * K * K)[0])


def fit(shape, onto):
    """shape, stretched to the bounding box of onto."""
    def box(m):
        ys, xs = np.where(m)
        return ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    a, b, c, d = box(shape)
    e, f, g, h = box(onto)
    out = np.zeros_like(onto)
    out[e:f, g:h] = np.array(Image.fromarray(shape[a:b, c:d].astype(np.uint8) * 255).resize((h - g, f - e), Image.BILINEAR)) > 127
    return out


def enclosed(big, paper):
    drawn = (big[..., :3] @ LUM < paper) & (big[..., 3] > 128)
    return drawn, specks(ndi.binary_fill_holes(ndi.binary_closing(drawn, iterations=2)))


def open_pockets(m, big):
    """Black pieces have no paper-white of their own: open any pocket of it near the edge."""
    return m & ~((big[..., :3] @ LUM > 200) & (ndi.distance_transform_edt(m) <= 4 * K))


def flat_dark(big, paper):
    return specks((big[..., :3] @ LUM < paper) & (big[..., 3] > 128))


def write(cell, big, m, edge_ink=True):
    edge = m & (ndi.distance_transform_edt(m) <= 1.2 * K) & (big[..., 3] > 128)
    pix = big[..., :3][edge]
    ink = np.median(pix[pix @ LUM <= np.percentile(pix @ LUM, 60)], axis=0)     # the colour of the edge itself
    soft = ndi.gaussian_filter(m.astype(np.float32), K * 0.35)
    soft = np.clip((soft - 0.5) * 2.5 + 0.55, 0, 1)                             # a crisp but smooth edge
    small = np.array(Image.fromarray((soft * 255).astype(np.uint8)).resize((CELL, CELL), Image.LANCZOS))
    cell[..., 3] = small
    if edge_ink:          # pale pixels left on the edge take the edge's colour, so no light rim shows on a dark square
        rim = (ndi.distance_transform_edt(cell[..., 3] > 40) <= 1.2) & (cell[..., :3] @ LUM > (ink @ LUM) + 45) & (cell[..., 3] > 0)
        cell[rim, :3] = ink.astype(np.uint8)


def clean(n):
    path = os.path.join(ROOT, 'offline_pwa', 'sprites', 'p%d.webp' % n)
    atlas = np.array(Image.open(path).convert('RGBA'))
    way, paper = SETS[n]
    for col in range(6):
        cells = [atlas[r * CELL:(r + 1) * CELL, col * CELL:(col + 1) * CELL] for r in (0, 1)]     # views into the atlas
        big = [upscale(c) for c in cells]
        if way == 'flat':
            dark = open_pockets(flat_dark(big[DARK_ROW], paper), big[DARK_ROW])
            write(cells[DARK_ROW], big[DARK_ROW], dark)
            cream = big[CREAM_ROW]
            own = (cream[..., 3] > 200) & ndi.binary_erosion(dark, iterations=K)
            body = np.median(cream[..., :3][own], axis=0)
            shape = fit(dark, ndi.binary_opening(cream[..., 3] > 200, iterations=K))
            empty = shape & (cream[..., 3] < 200)           # parts of the piece that were missing
            colour = cream[..., :3].copy()
            colour[empty] = body
            cells[CREAM_ROW][..., :3] = np.array(Image.fromarray(colour.astype(np.uint8)).resize((CELL, CELL), Image.LANCZOS))
            write(cells[CREAM_ROW], big[CREAM_ROW], shape, edge_ink=False)
            continue
        drawn, cream = enclosed(big[CREAM_ROW], paper)
        write(cells[CREAM_ROW], big[CREAM_ROW], cream)
        drawn, dark = enclosed(big[DARK_ROW], paper)
        if way == 'stripes':
            twin = ndi.binary_erosion(fit(cream, drawn), iterations=int(1.5 * K))
            dark = specks((drawn & fit(cream, drawn)) | twin)
        else:
            dark = open_pockets(dark, big[DARK_ROW])
        write(cells[DARK_ROW], big[DARK_ROW], dark)
    if n == 13:                     # the queen's right-hand ball is squared off in the drawing: mirror the left one
        for r in (0, 1):
            cell = atlas[r * CELL:(r + 1) * CELL, CELL:2 * CELL]
            ys, xs = np.where(cell[CELL * 3 // 4:, :, 3] > 128)
            axis = xs.min() + xs.max()                                    # twice the middle of the base
            left = cell[31:49, 25:41].copy()
            cell[31:49, axis - 40:axis - 24] = left[:, ::-1]
    Image.fromarray(atlas, 'RGBA').save(path, quality=95, method=6, exact=True)
    print('cleaned p%d' % n)


for arg in sys.argv[1:]:
    clean(int(arg))
