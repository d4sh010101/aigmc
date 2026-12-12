"""Every icon, splash screen and the feature graphic's icon, from art/icon-knight.jpg. Needs Pillow."""
import glob, os
from PIL import Image, ImageDraw, ImageFont, ImageOps

ROOT = os.path.join(os.path.dirname(__file__), '..')
P = lambda *a: os.path.join(ROOT, *a)
RES = P('google_play_capacitor_starter', 'android', 'app', 'src', 'main', 'res')
art = Image.open(P('art', 'icon-knight.jpg')).convert('RGB')
W = art.width

# Android masks adaptive icons to the middle two thirds, so the knight needs more board around it:
# mirror the tiles outwards, then centre a larger square on the knight.
big = Image.new('RGB', (W * 3, W * 3))
for i, x in enumerate((ImageOps.mirror(art), art, ImageOps.mirror(art))):
    big.paste(x, (i * W, W)); big.paste(ImageOps.flip(x), (i * W, 0)); big.paste(ImageOps.flip(x), (i * W, 2 * W))
def square(side, cx=510, cy=560):
    return big.crop((W + cx - side // 2, W + cy - side // 2, W + cx + side // 2, W + cy + side // 2))
padded = square(1180)

def rounded(img, size, radius):
    img = img.resize((size, size), Image.LANCZOS).convert('RGBA')
    m = Image.new('L', (size * 4, size * 4), 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, size * 4 - 1, size * 4 - 1), radius * 4, fill=255)
    img.putalpha(m.resize((size, size), Image.LANCZOS))
    return img

for dpi, k in (('mdpi', 1), ('hdpi', 1.5), ('xhdpi', 2), ('xxhdpi', 3), ('xxxhdpi', 4)):
    d = os.path.join(RES, 'mipmap-' + dpi)
    layer, legacy = int(108 * k), int(48 * k)
    padded.resize((layer, layer), Image.LANCZOS).save(os.path.join(d, 'ic_launcher_bg.png'))
    Image.new('RGBA', (layer, layer)).save(os.path.join(d, 'ic_launcher_foreground.png'))
    rounded(art, legacy, legacy // 6).save(os.path.join(d, 'ic_launcher.png'))
    rounded(square(1000), legacy, legacy // 2).save(os.path.join(d, 'ic_launcher_round.png'))

# web app icons are declared "any maskable"; the knight needs the padded version to survive a circle mask
for s in (192, 512):
    padded.resize((s, s), Image.LANCZOS).save(P('offline_pwa', f'icon-{s}.png'))
art.resize((512, 512), Image.LANCZOS).save(P('store', 'play-icon-512.png'))

for f in glob.glob(os.path.join(RES, 'drawable*', 'splash.png')):
    w, h = Image.open(f).size
    bg = Image.new('RGBA', (w, h), (28, 66, 52, 255))
    s = int(min(w, h) * .4)
    icon = rounded(art, s, s // 5)
    bg.alpha_composite(icon, ((w - s) // 2, (h - s) // 2))
    bg.convert('RGB').save(f)

# feature graphic: swap in the new icon
fg = Image.open(P('store', 'feature-graphic-1024x500.png')).convert('RGBA')
fg.alpha_composite(rounded(art, 302, 64), (59, 99))
fg.convert('RGB').save(P('store', 'feature-graphic-1024x500.png'))
