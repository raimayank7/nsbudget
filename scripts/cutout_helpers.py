"""Cut the character pictures out of their white background (flood fill from the edges, so eye whites stay),
remove the soft floor shadow, clean the white fringe, then align every pose of a character on one canvas
(feet on the same line, body centred) and save WebP files for the app.
usage: python -I cutout.py <src folder> <out folder> <name> [size]"""
import sys, os, glob
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

src, out, name = sys.argv[1], sys.argv[2], sys.argv[3]
SIZE = int(sys.argv[4]) if len(sys.argv) > 4 else 360
STRICT = '-' in name
os.makedirs(out, exist_ok=True)


def cut(path):
    im = Image.open(path).convert('RGB')
    if im.width != 1024:
        im = im.resize((1024, round(im.height * 1024 / im.width)), Image.LANCZOS)
    a = np.asarray(im).astype(np.int16)
    mx, mn = a.max(2), a.min(2)
    # background candidates: light and grey (the white page and the soft grey floor shadow)
    cand = (mn > 150) & ((mx - mn) < 22)
    if STRICT:
        # outfits can be white or cream (a kurta): only near-pure white is page, and the grey floor shadow only low down near the feet
        low = np.zeros_like(cand); low[int(cand.shape[0] * 0.86):] = True
        cand = ((mn >= 247) & ((mx - mn) < 7)) | (cand & low)
    m = Image.fromarray(np.where(cand, 255, 0).astype(np.uint8), 'L').copy()
    h, w = cand.shape
    seeds = [(x, 0) for x in range(0, w, 16)] + [(x, h - 1) for x in range(0, w, 16)] + [(0, y) for y in range(0, h, 16)] + [(w - 1, y) for y in range(0, h, 16)]
    for s in seeds:
        if m.getpixel(s) == 255:
            ImageDraw.floodfill(m, s, 128)
    bg = np.asarray(m) == 128
    # the grey floor shadow under the feet can sit inside a ring of the character's feet: also take grey blobs touching the bottom area
    alpha = np.where(bg, 0, 255).astype(np.uint8)
    # soft edge: one pixel feather and pull the white fringe out of the colours
    al = Image.fromarray(alpha, 'L').filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.8))
    A = np.asarray(al).astype(np.float32) / 255.0
    rgb = a.astype(np.float32)
    edge = (A > 0.02) & (A < 0.98)
    for c in range(3):
        ch = rgb[:, :, c]
        ch[edge] = np.clip((ch[edge] - (1 - A[edge]) * 255) / A[edge], 0, 255)
    rgba = np.dstack([rgb, A * 255]).astype(np.uint8)
    return Image.fromarray(rgba, 'RGBA')


def box(img):
    a = np.asarray(img)[:, :, 3] > 40
    ys, xs = np.where(a)
    return xs.min(), ys.min(), xs.max(), ys.max()


# everyday poses are <who>-<pose>.png; an outfit's are <who>-<outfit>-<pose>.png (name = '<who>-<outfit>')
files = sorted(p for p in glob.glob(os.path.join(src, f'{name}-*.png')) if not p.endswith('-master.png') and '-' not in os.path.basename(p)[len(name) + 1:-4])
REF = sys.argv[5] if len(sys.argv) > 5 else ''
FEET = len(sys.argv) > 6 and sys.argv[6] == 'feet'
COIN = len(sys.argv) > 6 and sys.argv[6] == 'coin'   # an everyday picture already made: outfits are lined up on it
cuts = {os.path.basename(p)[len(name) + 1:-4]: cut(p) for p in files}
# common scale: the body (lower 40% of the figure) should be equally wide in every pose; feet on one line
ref = None
info = {}
for k, img in cuts.items():
    x0, y0, x1, y1 = box(img)
    a = np.asarray(img)[:, :, 3] > 40
    if name.startswith('gullu'):
        # Gullu's arms move, his teal lid does not: measure the lid (teal pixels in the top third)
        px = np.asarray(img).astype(int)
        top = px[y0:int(y0 + (y1 - y0) * 0.35)]
        teal = (top[:, :, 3] > 200) & (top[:, :, 1] - top[:, :, 0] > 25) & (top[:, :, 2] - top[:, :, 0] > 25)
        cols = np.where(teal.any(0))[0]
    else:
        band = a[int(y1 - (y1 - y0) * 0.25):y1 + 1]          # lower quarter: the lotus
        cols = np.where(band.any(0))[0]
    if COIN:
        px = np.asarray(img).astype(int)
        top = px[y0:int(y0 + (y1 - y0) * 0.30)]
        gold = (top[:, :, 3] > 200) & (top[:, :, 0] > 220) & (top[:, :, 1] > 190) & (top[:, :, 2] < 80)
        if img.width == 1024:   # a generated picture: the coin sits in the top middle (keeps a raised bat or a brooch out)
            gold[:, :380] = False; gold[:, 650:] = False; gold[max(0, 150 - y0):] = False
        cols = np.where(gold.any(0))[0]
    elif FEET or not len(cols):
        band = a[int(y1 - (y1 - y0) * 0.10):y1 + 1]
        cols = np.where(band.any(0))[0]
    info[k] = (x0, y0, x1, y1, cols.min(), cols.max())
widths = sorted(v[5] - v[4] for v in info.values())
bw = widths[len(widths) // 2]
heights = []
for k, (x0, y0, x1, y1, b0, b1) in info.items():
    heights.append((y1 - y0) * bw / (b1 - b0))
SC = 0.80 if name.startswith('gullu') else 0.92
H = max(heights)
def measure(img):
    x0, y0, x1, y1 = box(img)
    a = np.asarray(img)[:, :, 3] > 40
    if COIN:
        # headwear hides the lid: line up on the gold coin (same size in every picture)
        px = np.asarray(img).astype(int)
        top = px[y0:int(y0 + (y1 - y0) * 0.30)]
        gold = (top[:, :, 3] > 200) & (top[:, :, 0] > 220) & (top[:, :, 1] > 190) & (top[:, :, 2] < 80)
        if img.width == 1024:   # a generated picture: the coin sits in the top middle (keeps a raised bat or a brooch out)
            gold[:, :380] = False; gold[:, 650:] = False; gold[max(0, 150 - y0):] = False
        cols = np.where(gold.any(0))[0]
    elif FEET:
        # headwear hides the lid: line up on the feet (the lowest tenth of the figure)
        band = a[int(y1 - (y1 - y0) * 0.10):y1 + 1]
        cols = np.where(band.any(0))[0]
    elif name.startswith('gullu'):
        px = np.asarray(img).astype(int)
        top = px[y0:int(y0 + (y1 - y0) * 0.35)]
        teal = (top[:, :, 3] > 200) & (top[:, :, 1] - top[:, :, 0] > 25) & (top[:, :, 2] - top[:, :, 0] > 25)
        cols = np.where(teal.any(0))[0]
    else:
        band = a[int(y1 - (y1 - y0) * 0.25):y1 + 1]
        cols = np.where(band.any(0))[0]
    return x0, y0, x1, y1, cols.min(), cols.max()
def coin_geo(img):
    # coin centre and top, and the lowest point of the feet under it (a bat or bag beside him does not count)
    px = np.asarray(img).astype(int)
    al = px[:, :, 3] > 40
    w = img.width
    gold = al & (px[:, :, 0] > 220) & (px[:, :, 1] > 190) & (px[:, :, 2] < 80)
    if w == 1024:
        gold[:, :380] = False; gold[:, 650:] = False; gold[150:] = False
    else:
        gold[int(img.height * 0.35):] = False
    ys, xs = np.where(gold)
    cx = (xs.min() + xs.max()) / 2
    band = al[:, int(cx - w * 0.22):int(cx + w * 0.22)]
    bottom = np.where(band.any(1))[0].max()
    return cx, ys.min(), bottom
if REF and COIN:
    rc, rt, rb = coin_geo(Image.open(REF).convert('RGBA'))
    for k, img in cuts.items():
        cx, top, bottom = coin_geo(img)
        s = (rb - rt) / (bottom - top)
        x0, y0, x1, y1 = box(img)
        crop = img.crop((x0, y0, x1 + 1, y1 + 1))
        crop = crop.resize((max(1, round(crop.width * s)), max(1, round(crop.height * s))), Image.LANCZOS)
        can = Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0))
        can.alpha_composite(crop, (round(rc - (cx - x0) * s), round(rt - (top - y0) * s)))
        can.save(os.path.join(out, f'{name}-{k}.webp'), 'WEBP', quality=82, method=6)
        print(k, os.path.getsize(os.path.join(out, f'{name}-{k}.webp')))
    sys.exit(0)
if REF:
    # same lid (or lotus) width, centre and feet line as the everyday picture
    r = measure(Image.open(REF).convert('RGBA'))
    for k, img in cuts.items():
        x0, y0, x1, y1, b0, b1 = measure(img)
        s = (r[5] - r[4]) / (b1 - b0)
        crop = img.crop((x0, y0, x1 + 1, y1 + 1))
        crop = crop.resize((max(1, round(crop.width * s)), max(1, round(crop.height * s))), Image.LANCZOS)
        cx = ((b0 + b1) / 2 - x0) * s
        can = Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0))
        can.alpha_composite(crop, (round((r[4] + r[5]) / 2 - cx), round(r[3] + 1 - crop.height)))
        can.save(os.path.join(out, f'{name}-{k}.webp'), 'WEBP', quality=82, method=6)
        print(k, os.path.getsize(os.path.join(out, f'{name}-{k}.webp')))
    sys.exit(0)
# canvas: square, figure height takes 92% of it, feet 3% above the bottom
for k, img in cuts.items():
    x0, y0, x1, y1, b0, b1 = info[k]
    s = (SIZE * SC / H) * bw / (b1 - b0)
    crop = img.crop((x0, y0, x1 + 1, y1 + 1))
    crop = crop.resize((max(1, round(crop.width * s)), max(1, round(crop.height * s))), Image.LANCZOS)
    cx = ((b0 + b1) / 2 - x0) * s           # body centre inside the crop
    can = Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0))
    can.alpha_composite(crop, (round(SIZE / 2 - cx), round(SIZE * 0.97 - crop.height)))
    can.save(os.path.join(out, f'{name}-{k}.webp'), 'WEBP', quality=82, method=6)
    print(k, os.path.getsize(os.path.join(out, f'{name}-{k}.webp')))
