"""Turn a Veo idle video of a helper into the see-through resting video the app plays (owner 10 Dec 2026).

The video was made in Gemini (Create video, Landscape) from the helper's happy picture on a plain key colour, 80% size, as made by
the prep step (see the Veo videos folder). This script: crops the helper, keys the colour out, trims the outline a little, plays
it forwards then backwards (so it loops without a jump), writes a VP9 WebM with alpha (320 px, 15 frames a second), and prints
where it sits on the app's 120 frame, matched to the happy picture, for src/data/videos.json.

python -X utf8 scripts/make_video.py <veo.mp4> <out.webm> <magenta|blue|green> <happy.webp> [coin]

Out name <look>-idle.webm = the resting loop. <look>-talk.webm = a talking loop (forwards then backwards, like the rest);
<look>-wave.webm / <look>-cheer.webm = an action played once (no backwards half; its length is saved as 'dur'). Clips from other makers
(Kling, Hailuo) of any 16:9 size are scaled to 1280x720 first.
<look>-think/-worry/-sleep.webm = a mood loop; pass that mood's picture (e.g. gullu-think.webp) as <happy.webp> so it lines up.

With coin (Gullu), it also finds his gold coin in every frame, so the app can keep the currency sign on it while he moves.
"""
import os, subprocess, sys, tempfile, glob, json
from PIL import Image, ImageChops, ImageFilter

KEY = {'magenta': '0xFF00FF', 'blue': '0x0047FF', 'green': '0x00B140'}
# NSB_VSIZE: picture size of the clip (320 until 11 Dec 2026, now 640 so the big wardrobe view stays sharp on 3x phones).
# NSB_VNOSAVE=1: only make the file, leave src/data/videos.json alone (used to find which source made a clip).
SIZE = int(os.environ.get('NSB_VSIZE', '640'))
src, out, key, happy = sys.argv[1:5]
coin = 'coin' in sys.argv[5:]
base = os.path.basename(out)[:-5]
look, act = base.rsplit('-', 1)
once = act in ('wave', 'cheer', 'surprise', 'proud', 'thumbs', 'yawn', 'bless')   # played once from rest; talk/think/worry/sleep loop (forwards then backwards)
tmp = tempfile.mkdtemp(prefix='veo-')
# NSB_VCROP=w:h:x:y (square): a wider part of the 1280x720 video, when the helper's hands or a held thing leave the usual
# 600 px square (owner 12 Dec 2026: Gullu's cricket bat was cut off while he talks). The place on the frame is worked out as usual.
CROP = os.environ.get('NSB_VCROP', '600:600:340:70')
spill = {'blue': ',despill=type=blue:mix=0.6', 'green': ',despill=type=green:mix=0.6'}.get(key, '')
# NSB_VKEY=colour:similarity:blend (owner 18 Dec 2026): Flow's Nidhi clips sit on pure blue 0x0003F7, and the usual blue key
# (0x0047FF, 0.30) also takes dark blue sarees (paithani, sambalpuri) out. Key the clip's own colour, more tightly.
KEYF = os.environ.get('NSB_VKEY') or f'{KEY[key]}:0.30:0.08'
# NSB_VSPILL=0: no despill (the blue despill turns dark blue sarees purple; a tight key leaves little blue fringe anyway)
if os.environ.get('NSB_VSPILL') == '0': spill = ''
# the helper sits in the middle of the 1280x720 video, 600 px square around it
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-vf',
                f'scale=1280:720,crop={CROP},fps=15,scale={SIZE}:{SIZE}:flags=lanczos,colorkey={KEYF}{spill}',
                os.path.join(tmp, 'a%04d.png')], check=True)
CLEAR = [float(v) for v in os.environ['NSB_VCLEAR'].split(':')] if os.environ.get('NSB_VCLEAR') else None
if CLEAR:   # the same frames before the key colour is taken out
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-vf', f'scale=1280:720,crop={CROP},fps=15,scale={SIZE}:{SIZE}:flags=lanczos', os.path.join(tmp, 'k%04d.png')], check=True)
frames = sorted(glob.glob(os.path.join(tmp, 'a*.png')))
# NSB_VFRAMES: keep only the first N frames (the clip's cut; 15 frames a second), for remaking a clip that was cut shorter
if os.environ.get('NSB_VFRAMES'):
    for f in frames[int(os.environ['NSB_VFRAMES']):]: os.remove(f)
    frames = frames[:int(os.environ['NSB_VFRAMES'])]
for f in frames:
    im = Image.open(f).convert('RGBA')
    a = im.getchannel('A')
    # the pale floor shadow of the source picture (an off-white oval under the feet or the leaf) is not part of the helper
    bb = a.getbbox()
    if bb:
        px = im.load(); ap = a.load()
        # NSB_VFLOOR=0: leave the lowest part alone, for a helper with white boots (owner 19 Dec 2026: the astronaut had no feet)
        for yy in range(bb[3] - int((bb[3] - bb[1]) * 0.08), bb[3] if os.environ.get('NSB_VFLOOR') != '0' else 0):
            for xx in range(bb[0], bb[2]):
                r, g, b, al = px[xx, yy]
                if al and min(r, g, b) > 150 and max(r, g, b) - min(r, g, b) < 40: ap[xx, yy] = 0
        # magenta key (owner 10 Dec 2026: pink smear by Gullu's feet and bat): Veo paints a soft white glow round the feet and
        # the bat, which comes out pink-white on magenta. A pixel whose red AND blue are well above its green is key colour
        # mixed in: fade it out, and take the pink cast off what is left. Orange, blue, white and pink cheeks have red or blue
        # at or below green, so the helper's own colours are untouched.
        if key == 'magenta':
            for yy in range(bb[1], bb[3]):
                for xx in range(bb[0], bb[2]):
                    r, g, b, al = px[xx, yy]
                    if not al: continue
                    m = min(r, b) - g
                    if m > 18:
                        ap[xx, yy] = int(ap[xx, yy] * max(0.0, 1 - (m - 18) / 50))
                        px[xx, yy] = (r - m, g, b - m, al)
    # NSB_VWHITE=<share>: Veo's white glow can stay as a patch between a held thing and the body (owner 12 Dec 2026: white patch
    # behind Gullu's cricket bat). Near-white pixels below that share of the figure's height (cap, eyes and teeth are above it) go.
    if bb and os.environ.get('NSB_VWHITE'):
        top = bb[1] + int((bb[3] - bb[1]) * float(os.environ['NSB_VWHITE']))
        for yy in range(top, bb[3]):
            for xx in range(bb[0], bb[2]):
                r, g, b, al = px[xx, yy]
                if al and min(r, g, b) > 185 and max(r, g, b) - min(r, g, b) < 35: ap[xx, yy] = 0
    k = max(3, round(5 * SIZE / 320) | 1)   # the outline trim, the same width in the picture at any size
    a2 = ImageChops.multiply(a.filter(ImageFilter.MinFilter(k)).filter(ImageFilter.GaussianBlur(0.6 * SIZE / 320)), a)
    # NSB_VCLEAR=x0:y0:x1:y1 (parts of the crop): something see-through there, such as a clear umbrella on a blue key. Its
    # blue is worked out as see-through instead of being cut away (owner 19 Dec 2026: only bits of Nidhi's umbrella were left).
    if CLEAR:
        import numpy as np
        x0, y0, x1, y1 = [int(v * SIZE) for v in CLEAR]
        full = np.asarray(Image.open(os.path.join(tmp, 'k' + os.path.basename(f)[1:])).convert('RGB')).astype(float)[y0:y1, x0:x1]
        m = np.clip(1 - (full[..., 2] - np.maximum(full[..., 0], full[..., 1])) / 240, 0, 1)
        m = np.where(m < 0.10, 0, m)
        key_rgb = np.array([0, 3, 247.0])
        col = np.clip((full - (1 - m[..., None]) * key_rgb) / np.maximum(m[..., None], 0.1), 0, 255)
        arr = np.asarray(im).copy(); al = np.asarray(a2).copy()
        part, pa = arr[y0:y1, x0:x1], al[y0:y1, x0:x1]
        more = m * 255 > pa
        part[more, :3] = col[more]; pa[more] = (m * 255)[more]
        im = Image.fromarray(arr, 'RGBA'); a2 = Image.fromarray(al, 'L')
    im.putalpha(a2)
    im.save(f)
# forwards then backwards
n = len(frames)
if not once:
    for i, f in enumerate(reversed(frames[1:-1])):
        Image.open(f).save(os.path.join(tmp, 'a%04d.png' % (n + 1 + i)))
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-framerate', '15', '-i', os.path.join(tmp, 'a%04d.png'), '-c:v', 'libvpx-vp9',
                '-pix_fmt', 'yuva420p', '-b:v', '0', '-crf', '34', '-row-mt', '1', '-an', out], check=True)
# place on the 120 frame: match the top and bottom of the figure and its middle to the happy picture
h = Image.open(happy).convert('RGBA'); hb = h.getchannel('A').getbbox(); hs = 120 / h.width
vb = Image.open(frames[0]).getchannel('A').getbbox()
s = (hb[3] - hb[1]) * hs / (vb[3] - vb[1])
x = (hb[0] + hb[2]) / 2 * hs - (vb[0] + vb[2]) / 2 * s
y = hb[1] * hs - vb[1] * s
box = [round(x, 2), round(y, 2), round(SIZE * s, 2), round(SIZE * s, 2)]
import hashlib
entry = {'box': box, 'v': hashlib.sha256(open(out, 'rb').read()).hexdigest()[:8]}
if coin:
    # the gold coin sits at the top of the figure: the gold pixels in the top 30% of it, frame by frame (forwards then backwards)
    allf = sorted(glob.glob(os.path.join(tmp, 'a*.png')))
    pts, rs = [], []
    for f in allf:
        im = Image.open(f).convert('RGBA'); bb = im.getchannel('A').getbbox(); px = im.load(); sx = sy = k = 0
        for yy in range(bb[1], bb[1] + int((bb[3] - bb[1]) * 0.3)):
            for xx in range(bb[0], bb[2]):
                r, g, b, al = px[xx, yy]
                if al > 200 and r > 200 and g > 170 and b < 110: sx += xx; sy += yy; k += 1
        pts.append((sx / k, sy / k) if k else pts[-1]); rs.append((k / 3.14159) ** 0.5)
    # a little smoothing so the sign does not shiver
    sm = [(sum(p[0] for p in pts[max(0, i - 1):i + 2]) / len(pts[max(0, i - 1):i + 2]), sum(p[1] for p in pts[max(0, i - 1):i + 2]) / len(pts[max(0, i - 1):i + 2])) for i in range(len(pts))]
    rr = sorted(rs)[len(rs) // 2] * s
    # 'at' is where the gold is on the happy picture: the app moves the sign by (xy - at)
    # the same measure on the happy picture, so the sign keeps the size it has there
    hp = h.load(); hb2 = hb; kh = hx = hy = 0
    for yy in range(hb2[1], hb2[1] + int((hb2[3] - hb2[1]) * 0.3)):
        for xx in range(hb2[0], hb2[2]):
            r, g, b, al = hp[xx, yy]
            if al > 200 and r > 200 and g > 170 and b < 110: kh += 1; hx += xx; hy += yy
    rr = rr / ((kh / 3.14159) ** 0.5 * hs)
    entry['coin'] = {'k': round(rr, 3), 'at': [round(hx / kh * hs, 2), round(hy / kh * hs, 2)], 'xy': [v for p in sm for v in (round(x + p[0] * s, 2), round(y + p[1] * s, 2))]}
print(json.dumps(box), os.path.getsize(out), 'bytes', n, 'frames')
if os.environ.get('NSB_VNOSAVE'):
    print(json.dumps(entry)); sys.exit(0)
vj = os.path.join(os.path.dirname(__file__), '..', 'src', 'data', 'videos.json')
data = json.load(open(vj, encoding='utf-8')) if os.path.exists(vj) else {}
if act == 'idle':
    key_name = look
    data[key_name] = {**entry, **({'acts': data[look]['acts']} if 'acts' in data.get(look, {}) else {})}
else:
    key_name = look + ' ' + act
    if once: entry['dur'] = round(n / 15, 2)
    data.setdefault(look, {}).setdefault('acts', {})[act] = entry
with open(vj, 'w', encoding='utf-8') as fh:
    json.dump(data, fh, separators=(',', ':'))
    fh.write(chr(10))
print('saved', key_name, 'in src/data/videos.json', 'coin size vs picture' if coin else '', entry.get('coin', {}).get('k', ''))
