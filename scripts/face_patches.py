"""Eye and mouth masks for the helpers (owner 9 Dec 2026: "the animation looks like picture switching", then "the overlay looks
like dark circles"). The blink and talk pictures differ from the resting (happy) picture all over the body, and the blink picture
also shades the skin around closed eyes. So the app keeps the resting picture and shows the blink or talk picture only where there
is an eye or a mouth: pixels that are not skin, in either picture, inside the eyes or mouth zone. Skin always comes from the resting
picture, so no darker patch appears around the eyes.
For each picture set this writes public/app/helpers/mask/<set>-<blink|talk>.webp, a small picture of just the changed eyes or mouth
(with the resting picture's skin under the new lines, so no shading or ring shows), and src/data/facepatch.json (where each one
goes, in the 120-unit frame). Run after adding or changing helper pictures:  python -X utf8 scripts/face_patches.py"""
import json, os
import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
PICS = os.path.join(HERE, '..', 'public', 'app', 'helpers')
MASKS = os.path.join(PICS, 'mask')
OUT = os.path.join(HERE, '..', 'src', 'data', 'facepatch.json')
# the eyes zone and the mouth zone of each character, in the 360-pixel pictures (all sets share one frame)
ZONES = {
    'gullu': {'blink': (100, 118, 260, 192), 'talk': (130, 182, 230, 245)},
    'nidhi': {'blink': (122, 78, 238, 136), 'talk': (148, 126, 212, 164)},
}

# how far from the skin colour counts as eye; a set whose closed lids are shaded grey needs more
FAR: dict = {}
# sets whose closed eyes come out patchy that way: their eyes use a soft window instead (as for the mouth)
WINDOW = {'gullu-winter', 'gullu-wedding'}


def skin_of(img, zone):
    """the usual skin colour in the zone: the most common colour of its pixels, roughly"""
    c = img.crop(zone).convert('RGB').quantize(colors=6, method=Image.Quantize.MEDIANCUT)
    pal = c.getpalette()
    i = max(c.getcolors(), key=lambda x: x[0])[1]
    return tuple(pal[i * 3:i * 3 + 3])


def not_skin(img, zone, skin, far):
    """white where a pixel is far from the skin colour (eye whites, iris, lashes, lid line, lips, mouth)"""
    r, g, b = skin
    px = img.convert('RGB').load()
    m = Image.new('L', img.size, 0)
    mp = m.load()
    x0, y0, x1, y1 = zone
    for y in range(y0, y1):
        for x in range(x0, x1):
            p = px[x, y]
            d = ((p[0] - r) ** 2 + (p[1] - g) ** 2 + (p[2] - b) ** 2) ** 0.5
            if d > far:
                mp[x, y] = 255
    return m


def fill_skin(img, hole, steps=400):
    """the resting picture with the eye or mouth area filled by the skin around it (each pixel takes the mean of its four
    neighbours, again and again), so no shading from the other picture shows"""
    a = np.asarray(img.convert('RGBA'), dtype=np.float32).copy()
    m = np.asarray(hole, dtype=np.float32) > 20
    ys, xs = np.nonzero(m)
    if not len(ys):
        return img
    y0, y1, x0, x1 = max(ys.min() - 3, 1), min(ys.max() + 4, a.shape[0] - 1), max(xs.min() - 3, 1), min(xs.max() + 4, a.shape[1] - 1)
    sub, mm = a[y0 - 1:y1 + 1, x0 - 1:x1 + 1, :3], m[y0 - 1:y1 + 1, x0 - 1:x1 + 1]
    for _ in range(steps):
        avg = (np.roll(sub, 1, 0) + np.roll(sub, -1, 0) + np.roll(sub, 1, 1) + np.roll(sub, -1, 1)) / 4
        sub[mm] = avg[mm]
    a[y0 - 1:y1 + 1, x0 - 1:x1 + 1, :3] = sub
    return Image.fromarray(a.clip(0, 255).astype(np.uint8), 'RGBA')


def dark_lines(img, zone, most=95):
    g = img.convert('L')
    m = Image.new('L', img.size, 0)
    x0, y0, x1, y1 = zone
    m.paste(g.crop(zone).point(lambda v: 255 if v < most else 0), (x0, y0))
    return m.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(3))


def mouth_layer(happy, other, zone, far):
    """talking: the talk picture's mouth in a soft window over the resting picture (filling skin under an open mouth looked odd)"""
    d = ImageChops.difference(happy, other).convert('L').crop(zone).point(lambda v: 255 if v > 45 else 0)
    b = d.getbbox()
    if not b:
        return Image.new('RGBA', happy.size, (0, 0, 0, 0))
    x0, y0, x1, y1 = b[0] + zone[0] - 6, b[1] + zone[1] - 6, b[2] + zone[0] + 6, b[3] + zone[1] + 6
    m = Image.new('L', happy.size, 0)
    ImageDraw.Draw(m).rounded_rectangle((x0, y0, x1, y1), radius=min(x1 - x0, y1 - y0) / 3, fill=255)
    layer = other.copy()
    layer.putalpha(ImageChops.multiply(m.filter(ImageFilter.GaussianBlur(3)), other.getchannel('A')))
    return layer


def face_layer(happy, other, zone, far):
    """what shows over the resting picture: its skin where its own eye or mouth was, with only the other picture's eye or mouth
    lines on top (closed lids and lashes, or the open mouth), soft at the edges; transparent everywhere else"""
    skin = skin_of(happy, zone)
    own = not_skin(happy, zone, skin, far).filter(ImageFilter.MaxFilter(7))
    # only the dark lid and lash lines of the closed eyes (grey eyelid shading is left out, it looked like smudges)
    lines = not_skin(other, zone, skin, far).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(0.8))
    base = fill_skin(happy, own)
    base.paste(other, (0, 0), lines)
    alpha = ImageChops.lighter(own, lines).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(1.6))
    layer = base.copy()
    layer.putalpha(ImageChops.multiply(alpha, happy.getchannel('A')))
    return layer


def mask_for(happy, other, zone, far):
    skin = skin_of(happy, zone)
    m = ImageChops.lighter(not_skin(happy, zone, skin, far), not_skin(other, zone, skin, far))
    m = m.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(9))   # drop specks, then grow a little round the eye
    return m.filter(ImageFilter.GaussianBlur(1.6))


os.makedirs(MASKS, exist_ok=True)
out = {}
for f in sorted(os.listdir(PICS)):
    if not f.endswith('-happy.webp'):
        continue
    name = f[:-len('-happy.webp')]
    who = name.split('-')[0]
    happy = Image.open(os.path.join(PICS, f)).convert('RGBA')
    have = []
    for pose in ('blink', 'talk'):
        p = os.path.join(PICS, f'{name}-{pose}.webp')
        if not os.path.exists(p):
            continue
        make = face_layer if pose == 'blink' and name not in WINDOW else mouth_layer
        layer = make(happy, Image.open(p).convert('RGBA'), ZONES[who][pose], FAR.get(name, 70 if who == 'gullu' else 60))
        box = layer.getchannel('A').getbbox()
        if box:
            layer.crop(box).save(os.path.join(MASKS, f'{name}-{pose}.webp'), quality=90)
            have.append([pose, round(box[0] / 3, 2), round(box[1] / 3, 2), round((box[2] - box[0]) / 3, 2), round((box[3] - box[1]) / 3, 2)])
    out[name] = have
with open(OUT, 'w', encoding='utf-8', newline='\n') as fh:
    json.dump(out, fh, indent=1)
for k, v in out.items():
    print(k, v)
