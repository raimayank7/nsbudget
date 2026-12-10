"""Undo a slow camera zoom in a Veo clip of a helper on a plain key colour (owner 10 Dec 2026).
python dezoom.py <in.mp4> <out.mp4> <m|b>
Per frame: find the figure (not key colour), its height and bottom-centre; scale the frame so the height matches frame 0,
keeping the bottom-centre fixed; fill the edges with the key colour. Heights are smoothed so the fix itself does not shake."""
import subprocess, sys, numpy as np
from PIL import Image
src, out, bg = sys.argv[1:4]
W, H = 1280, 720
key = (255, 0, 255) if bg == 'm' else (0, 71, 255)
raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', src, '-vf', f'scale={W}:{H}', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True).stdout
fr = np.frombuffer(raw, np.uint8).reshape(-1, H, W, 3)
def box(f):
    a = f.astype(int)
    m = (a[..., 0] > 190) & (a[..., 1] < 90) & (a[..., 2] > 190) if bg == 'm' else (a[..., 2] > 200) & (a[..., 0] < 60) & (a[..., 1] < 120)
    ys, xs = np.nonzero(~m)
    ys, xs = ys[ys > 8], xs[ys > 8]
    return np.percentile(ys, 0.5), np.percentile(ys, 99.5), np.percentile(xs, 1), np.percentile(xs, 99)
bx = np.array([box(f) for f in fr])
h = bx[:, 1] - bx[:, 0]; cx = (bx[:, 2] + bx[:, 3]) / 2; by = bx[:, 1]
k = 9
sm = lambda v: np.convolve(np.pad(v, k, mode='edge'), np.ones(2 * k + 1) / (2 * k + 1), mode='valid')
h, cx, by = sm(h), sm(cx), sm(by)
p = subprocess.Popen(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', '24', '-i', '-', '-c:v', 'libx264', '-crf', '14', '-pix_fmt', 'yuv420p', out], stdin=subprocess.PIPE)
for i, f in enumerate(fr):
    s = h[0] / h[i]
    im = Image.fromarray(f).resize((round(W * s), round(H * s)), Image.LANCZOS)
    c = Image.new('RGB', (W, H), key)
    c.paste(im, (round(cx[0] - cx[i] * s), round(by[0] - by[i] * s)))
    p.stdin.write(np.asarray(c).tobytes())
p.stdin.close(); p.wait()
print('scale first/last', 1.0, round(h[0] / h[-1], 3), 'frames', len(fr))
