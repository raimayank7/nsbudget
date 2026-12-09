"""Where the coin is in each of Gullu's pictures (owner 9 Dec 2026: "sign is a little off"). The coin moves a little from pose to
pose, so the currency sign is placed on each picture's own coin. Finds the gold blob at the top of every gullu*.webp and writes
src/data/coins.json: {picture name: [centre x, centre y, radius]} in the 120-unit frame the app draws in.
Usage: python -X utf8 scripts/coin_spots.py [preview.png]"""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PICS = os.path.join(ROOT, 'public', 'app', 'helpers')
OUT = os.path.join(ROOT, 'src', 'data', 'coins.json')


def coin_of(path):
    im = np.asarray(Image.open(path).convert('RGBA')).astype(int)
    h, w = im.shape[:2]
    r, g, b, a = im[..., 0], im[..., 1], im[..., 2], im[..., 3]
    gold = (a > 200) & (r > 190) & (g > 140) & (b < 120) & (r - b > 110) & (g - b > 60)
    gold[int(h * 0.42):] = False                       # the coin is always in the top part
    lab, n = ndimage.label(gold)
    if not n:
        return None
    sizes = ndimage.sum(gold, lab, range(1, n + 1))
    k = int(np.argmax(sizes)) + 1
    ys, xs = np.nonzero(lab == k)
    x0, x1, y0 = xs.min(), xs.max(), ys.min()
    rad = (x1 - x0 + 1) / 2
    if rad < w * 0.02:
        return None
    cx, cy = (x0 + x1 + 1) / 2, y0 + rad
    s = 120 / w
    return [round(cx * s, 2), round(cy * s, 2), round(rad * s, 2)]


def main():
    found = {}
    for f in sorted(os.listdir(PICS)):
        if f.startswith('gullu') and f.endswith('.webp'):
            c = coin_of(os.path.join(PICS, f))
            if c:
                found[f[:-5]] = c
            print(f, c)
    with open(OUT, 'w', encoding='utf-8', newline='\n') as fh:
        json.dump(found, fh, indent=1)
    if len(sys.argv) > 1:                              # a sheet with a ring drawn round each coin found
        tiles = []
        for name, (cx, cy, rad) in found.items():
            im = Image.open(os.path.join(PICS, name + '.webp')).convert('RGBA')
            bg = Image.new('RGBA', im.size, (246, 242, 232, 255)); bg.alpha_composite(im)
            k = im.width / 120
            ImageDraw.Draw(bg).ellipse([(cx - rad) * k, (cy - rad) * k, (cx + rad) * k, (cy + rad) * k], outline=(220, 0, 0, 255), width=2)
            tiles.append(bg.crop((0, 0, im.width, im.height // 2)).resize((160, 80)))
        cols = 8
        sheet = Image.new('RGBA', (160 * cols, 80 * ((len(tiles) + cols - 1) // cols)), 'white')
        for i, t in enumerate(tiles):
            sheet.paste(t, ((i % cols) * 160, (i // cols) * 80))
        sheet.save(sys.argv[1])


main()
