"""Make a place's moving background (owner 11 Dec 2026: every still picture becomes a video).

python -X utf8 scripts/make_place.py <veo clip.mp4> <place id>
python -X utf8 scripts/make_place.py --picture <place id> ...   (zoom the sparkle out of public/app/helpers/place-<id>.webp; once only)

Gemini puts a small four-point sparkle in the bottom-right corner of its pictures and Veo copies it into the clip. The app's
picture is the original zoomed in 6% from the top left, which leaves the sparkle out (--picture, done once); the clip is cut to
exactly that same area (found from where the sparkle is), so it lines up with the picture and the sparkle is gone. Then the
end of the clip blends into its start over 1 second so it loops with no jump, and it is written as
public/app/helpers/video/place-<id>.mp4: H.264, 960x540, no sound, small enough for phones (every browser, iPhone too).
Add the id to PLACE_CLIPS in src/ui/wardrobe.ts afterwards.
"""
import subprocess
import sys
from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
HELPERS = ROOT / 'public' / 'app' / 'helpers'


# where the sparkle is in the original 1280x720 place pictures (centre)
SPARK = (1245, 647)


def sparkle(img: np.ndarray) -> np.ndarray:
    """mask of the sparkle (white = fill in), found in the bottom-right corner"""
    h, w = img.shape[:2]
    y0, x0 = int(h * 0.74), int(w * 0.84)
    corner = img[y0:, x0:]
    hsv = cv2.cvtColor(corner, cv2.COLOR_BGR2HSV)
    gray = cv2.cvtColor(corner, cv2.COLOR_BGR2GRAY).astype(np.int16)
    around = cv2.medianBlur(gray.astype(np.uint8), 31).astype(np.int16)
    spot = ((gray - around) > 14) & (hsv[..., 1] < 70)
    spot = cv2.morphologyEx(spot.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    n, _, st, _ = cv2.connectedComponentsWithStats(spot, 8)
    best = None
    for i in range(1, n):
        x, y, bw, bh, area = st[i]
        if 12 <= bw <= 90 and 12 <= bh <= 90 and 0.6 <= bw / bh <= 1.6 and area >= 40 and (best is None or area > best[0]):
            best = (area, x, y, bw, bh)
    mask = np.zeros((h, w), np.uint8)
    if best:
        _, x, y, bw, bh = best
        cv2.circle(mask, (x0 + x + bw // 2, y0 + y + bh // 2), max(bw, bh) // 2 + max(6, bw // 3), 255, -1)
    return mask


def clean_picture(pid: str) -> None:
    """the 1280x720 place pictures carry Gemini's sparkle at the same spot (x 1211-1279, y 613-681; checked on all six,
    11 Dec 2026). Zooming in 6% from the top left drops that strip; the framing hardly changes and nothing is painted over."""
    p = HELPERS / f'place-{pid}.webp'
    img = cv2.imread(str(p))
    h, w = img.shape[:2]
    keep = img[:round(h / 1.06), :round(w / 1.06)]
    cv2.imwrite(str(p), cv2.resize(keep, (w, h), interpolation=cv2.INTER_LANCZOS4), [cv2.IMWRITE_WEBP_QUALITY, 86])
    print(f'place-{pid}.webp cleaned, {p.stat().st_size // 1024} KB')


def make_clip(src: str, pid: str) -> None:
    """Veo's frame is the place picture a little zoomed out (more ground at the right and bottom). The sparkle it copied sits at
    the same spot of the picture, so its position gives the zoom; the clip is then cut to exactly the area the app's picture
    shows (clean_picture), so the clip fading in over the picture does not jump, and the sparkle is outside it."""
    cap = cv2.VideoCapture(src)
    ok, first = cap.read()
    if not ok: sys.exit('could not read the clip')
    # the zoom: the top-left area of the first frame that matches the app's picture best (11 Dec 2026: the sparkle was not
    # always found or placed exactly, and Flow clips keep the picture's own size), coarse then fine
    pic = cv2.imread(str(HELPERS / f'place-{pid}.webp'))
    if pic is None: sys.exit(f'no app picture public/app/helpers/place-{pid}.webp')
    ref = cv2.cvtColor(cv2.resize(pic, (320, 180), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY).astype(np.float32)
    fh, fw = first.shape[:2]
    def score(k: float) -> float:
        cw0, ch0 = int(fw / 1.06 * k), int(fh / 1.06 * k)
        if cw0 > fw or ch0 > fh: return 1e9
        g = cv2.cvtColor(cv2.resize(first[:ch0, :cw0], (320, 180), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY).astype(np.float32)
        return float(np.abs(g - ref).mean())
    k = min(np.arange(0.80, 1.061, 0.01), key=score)
    k = min(np.arange(k - 0.01, k + 0.0101, 0.001), key=score)
    cw, ch = round(fw / 1.06 * k / 2) * 2, round(fh / 1.06 * k / 2) * 2
    print(f'zoom {k:.3f}, keeping {cw}x{ch} from the top left (difference {score(k):.1f})')
    cap.release()
    dur = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', src], capture_output=True, text=True, check=True).stdout)
    end = min(dur, 10.0) - 0.05
    fade = 1.0
    out = HELPERS / 'video' / f'place-{pid}.mp4'
    # main = 1 s .. end; its last second fades into the clip's own first second, whose last frame is where main starts: a seamless loop
    flt = (f'[0:v]crop={cw}:{ch}:0:0,scale=960:540:flags=lanczos,fps=24,format=yuv420p,split[a][b];'
           f'[a]trim={fade}:{end},setpts=PTS-STARTPTS[main];[b]trim=0:{fade},setpts=PTS-STARTPTS[head];'
           f'[main][head]xfade=transition=fade:duration={fade}:offset={end - fade - fade:.3f},format=yuv420p[v]')
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', src, '-filter_complex', flt, '-map', '[v]', '-an',
                    '-c:v', 'libx264', '-preset', 'slow', '-crf', '27', '-profile:v', 'high', '-movflags', '+faststart', str(out)], check=True)
    print(f'place-{pid}.mp4 {out.stat().st_size // 1024} KB')


if sys.argv[1] == '--picture':
    for pid in sys.argv[2:]: clean_picture(pid)
else:
    make_clip(sys.argv[1], sys.argv[2])
