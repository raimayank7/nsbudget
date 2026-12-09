"""Gullu's arms as separate layers (owner 9 Dec 2026: "cut parts from the pictures" so the helpers really move).
The clay pot is close to a circle; the arms hang outside it on both sides. For each Gullu picture set this cuts the resting (happy)
picture into the body (pot, face, feet, lid) and the two arms, so the app can swing each arm from its shoulder.
Writes public/app/helpers/parts/<set>-body.webp (the whole 360-pixel frame without the arms), <set>-armL.webp and <set>-armR.webp
(cut to the arm), and src/data/armparts.json: for each arm its place [x, y, w, h] and shoulder [px, py], in the 120-unit frame.
Run after adding or changing Gullu's pictures:  python -X utf8 scripts/arm_layers.py"""
import json, os
import numpy as np
from PIL import Image, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
PICS = os.path.join(HERE, '..', 'public', 'app', 'helpers')
PARTS = os.path.join(PICS, 'parts')
OUT = os.path.join(HERE, '..', 'src', 'data', 'armparts.json')
CX = 179.5                         # the middle of the pot; the right arm mirrors the left
# where the left arm meets the pot, row by row (y, x), read from the pictures: the pot stays wide to the bottom
EDGE = [(192, 88), (200, 85), (215, 81), (230, 79), (260, 79), (280, 81), (295, 85), (305, 89)]
TOP, BOTTOM = 192, 302             # where the arms are, top to bottom
ROOT = 6                          # how far each arm reaches into the pot, so no gap shows at the shoulder when it swings


def cut(name):
    img = Image.open(os.path.join(PICS, f'{name}-happy.webp')).convert('RGBA')
    a = np.asarray(img).copy()
    h, w = a.shape[:2]
    yy, xx = np.mgrid[0:h, 0:w]
    edge = np.interp(yy, [e[0] for e in EDGE], [e[1] for e in EDGE])
    gap = np.where(xx < CX, edge - xx, xx - (2 * CX - edge))   # > 0 outside the pot, on the arm's side
    band = (yy >= TOP) & (yy <= BOTTOM) & (a[:, :, 3] > 8)
    out = {}
    body = a.copy()
    for side, left in (('armL', True), ('armR', False)):
        sidex = xx < CX - 40 if left else xx > CX + 40
        outer = band & sidex & (gap > 0)                     # the arm itself
        root = band & sidex & (gap > -ROOT) & (gap <= 0) & (yy < TOP + 30)  # a little of the shoulder, so no gap shows
        if outer.sum() < 200:
            continue
        m = (outer | root).astype(np.uint8) * 255
        soft = np.asarray(Image.fromarray(m).filter(ImageFilter.GaussianBlur(1.2)), dtype=np.float32) / 255
        arm = a.copy()
        arm[:, :, 3] = (arm[:, :, 3].astype(np.float32) * soft).astype(np.uint8)
        # the shoulder: where the arm meets the pot, near the top of the arm
        ys, xs = np.nonzero(outer)
        top = ys.min()
        near = ys < top + 14
        px = (xs[near].max() if left else xs[near].min())
        py = top + 6
        body[outer, 3] = 0                                   # the body keeps the pot, the arm is gone
        im = Image.fromarray(arm)
        box = im.getchannel('A').getbbox()
        im.crop(box).save(os.path.join(PARTS, f'{name}-{side}.webp'), quality=90)
        k = 1 / 3
        out[side] = [round(float(v), 2) for v in (box[0] * k, box[1] * k, (box[2] - box[0]) * k, (box[3] - box[1]) * k, px * k, py * k)]
    Image.fromarray(body).save(os.path.join(PARTS, f'{name}-body.webp'), quality=90)
    return out


os.makedirs(PARTS, exist_ok=True)
res = {}
for f in sorted(os.listdir(PICS)):
    if f.startswith('gullu') and f.endswith('-happy.webp'):
        name = f[:-len('-happy.webp')]
        res[name] = cut(name)
        print(name, res[name])
with open(OUT, 'w', encoding='utf-8', newline='\n') as fh:
    json.dump(res, fh, indent=1)
