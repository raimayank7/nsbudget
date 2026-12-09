"""Put the open mouth of the talk picture onto the happy picture, so talking never moves the hands.
Use: python -I mouth_swap.py happy.png talk.png out.png preview.png"""
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

happy = Image.open(sys.argv[1]).convert('RGB')
talk = Image.open(sys.argv[2]).convert('RGB')
H = np.asarray(happy, dtype=np.float32)
T = np.asarray(talk, dtype=np.float32)

# find the face: skin colour rows/cols in the top half
def face_box(a):
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    skin = (r > 200) & (g > 150) & (g < 225) & (b > 120) & (b < 200) & (r - b > 35)
    skin[520:] = False
    ys, xs = np.nonzero(skin)
    return int(np.percentile(xs, 3)), int(np.percentile(ys, 3)), int(np.percentile(xs, 97)), int(np.percentile(ys, 97))

x0, y0, x1, y1 = face_box(H)
# align on the eyes and nose band (top two thirds of the face), which is the same in both
band = H[y0:y0 + (y1 - y0) * 2 // 3, x0:x1]
best = None
for dy in range(-30, 31):
    for dx in range(-30, 31):
        ty, tx = y0 + dy, x0 + dx
        if ty < 0 or tx < 0:
            continue
        c = T[ty:ty + band.shape[0], tx:tx + band.shape[1]]
        if c.shape != band.shape:
            continue
        d = np.mean(np.abs(c - band))
        if best is None or d < best[0]:
            best = (d, dx, dy)
d, dx, dy = best
print('face', (x0, y0, x1, y1), 'offset', dx, dy, 'diff %.1f' % d)

shift = Image.new('RGB', talk.size, 'white')
shift.paste(talk, (-dx, -dy))
# soft oval round the mouth and chin only
cx = int(sys.argv[6]) if len(sys.argv) > 6 else (x0 + x1) // 2
mouth_y = int(sys.argv[5]) if len(sys.argv) > 5 else y0 + int((y1 - y0) * 0.78)
w = 58
h = 34
mask = Image.new('L', talk.size, 0)
ImageDraw.Draw(mask).ellipse((cx - w, mouth_y - h, cx + w, mouth_y + h), fill=255)
mask = mask.filter(ImageFilter.GaussianBlur(8))
out = happy.copy()
out.paste(shift, (0, 0), mask)
out.save(sys.argv[3])
pv = Image.new('RGB', (900, 300), 'white')
for i, im in enumerate((happy, out, talk)):
    pv.paste(im.crop((x0 - 60, y0 - 40, x1 + 60, y1 + 80)).resize((300, 300)), (i * 300, 0))
pv.save(sys.argv[4])
