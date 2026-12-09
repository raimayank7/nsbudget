"""Gentle 'alive' clips for every helper look (owner 9 Dec 2026: version A, everything at 45%). For each picture set: the resting
picture on green, LivePortrait moved by sample video d0 at 45% strength, then only the head box kept as an animated WebP.
Writes into NSBudget: public/app/helpers/clips/<set>-alive.webp and src/data/clips.json ({set: [x, y, w, h, ms]})."""
import json, os, subprocess, sys
from PIL import Image
NS = 'C:/ClaudeAi-git/nsbudget-auditfix'
PICS = NS + '/public/app/helpers'
OUT = PICS + '/clips'
BOX = {'nidhi': (140, 10, 372, 270), 'gullu': (140, 30, 372, 300)}     # 512-pixel frame: head (and headwear), not the arms
os.makedirs(OUT, exist_ok=True)
os.makedirs('work/all', exist_ok=True)
done = {}
for f in sorted(os.listdir(PICS)):
    if not f.endswith('-happy.webp'):
        continue
    name = f[:-len('-happy.webp')]
    who = name.split('-')[0]
    im = Image.open(f'{PICS}/{f}').convert('RGBA').resize((512, 512), Image.LANCZOS)
    bg = Image.new('RGBA', im.size, (0, 255, 0, 255)); bg.alpha_composite(im); bg.convert('RGB').save(f'work/all/{name}.png')
    r = subprocess.run([sys.executable, 'inference.py', '-s', f'work/all/{name}.png', '-d', 'assets/examples/driving/d0.mp4', '-o', 'work/all/out',
                        '--driving_multiplier', '0.45', '--det_thresh', '0.03'], capture_output=True, text=True, encoding='utf-8', errors='replace')
    video = f'work/all/out/{name}--d0.mp4'
    if r.returncode or not os.path.exists(video):
        print(name, 'FAILED', r.stderr[-300:]); continue
    x0, y0, x1, y1 = BOX[who]
    r = subprocess.run([sys.executable, 'make_clip.py', video, name, 'alive', str(x0), str(y0), str(x1), str(y1)], capture_output=True, text=True)
    line = r.stdout.strip().splitlines()[-1]
    box = json.loads(line[line.index('['):])
    os.replace(f'clips/{name}-alive.webp', f'{OUT}/{name}-alive.webp')
    frames = int(line.split()[1])
    done[name] = box + [frames * 80]
    print(name, done[name], os.path.getsize(f'{OUT}/{name}-alive.webp') // 1024, 'KB')
with open(NS + '/src/data/clips.json', 'w', encoding='utf-8', newline='\n') as fh:
    json.dump(done, fh, indent=1)
