"""LivePortrait clip -> a small animated head layer for NSBudget's helpers (owner 9 Dec 2026: "try LivePortrait").
LivePortrait moves only the head; everything else stays as in the still. So only a box around the head is kept, as an animated
WebP with soft edges, laid over the resting picture in the app. Usage: python make_clip.py <video> <who> <name> <x0> <y0> <x1> <y1>
(box in the 512-pixel frame). Writes clips/<who>-<name>.webp and prints the box in the app's 120-unit frame."""
import sys, json, imageio.v3 as iio, numpy as np
from PIL import Image, ImageFilter

video, who, name = sys.argv[1:4]
x0, y0, x1, y1 = map(int, sys.argv[4:8])
fr = iio.imread(video)
k = 360 / 512
box = (round(x0 * k), round(y0 * k), round(x1 * k), round(y1 * k))
w, h = box[2] - box[0], box[3] - box[1]
# soft edges: fully shown in the middle, fading over 10 pixels to the box edge
edge = np.ones((h, w), np.float32)
for i in range(10):
    f = (i + 1) / 11
    edge[i, :] = np.minimum(edge[i, :], f); edge[h - 1 - i, :] = np.minimum(edge[h - 1 - i, :], f)
    edge[:, i] = np.minimum(edge[:, i], f); edge[:, w - 1 - i] = np.minimum(edge[:, w - 1 - i], f)
frames = []
for f in fr[::2]:                                   # 12.5 frames a second is smooth enough for a face
    im = Image.fromarray(f).resize((360, 360), Image.LANCZOS).crop(box)
    a = np.asarray(im).astype(np.int32)
    green = (a[:, :, 1] - np.maximum(a[:, :, 0], a[:, :, 2]))      # how green each pixel is
    alpha = np.clip(255 - (green - 40) * 4, 0, 255).astype(np.float32) / 255
    alpha = np.asarray(Image.fromarray((alpha * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.6)), np.float32) / 255
    rgba = np.dstack([a.astype(np.uint8), (alpha * edge * 255).astype(np.uint8)])
    frames.append(Image.fromarray(rgba, 'RGBA'))
out = f'clips/{who}-{name}.webp'
frames[0].save(out, save_all=True, append_images=frames[1:], duration=80, loop=0, quality=80, method=6)
print(out, len(frames), 'frames', json.dumps([round(v / 3, 2) for v in (box[0], box[1], w, h)]))
