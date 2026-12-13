"""Screen pictures compared with the last good ones (6 Dec 2026), so a change that breaks the layout is caught. Made-up data only.
   The clock is fixed and movement is off, so the same build gives the same pictures.
   Use: python -X utf8 visual_test.py <folder of good pictures> <folder for this run's pictures> [--update]
   With no good pictures yet (or --update) this run's pictures become the good ones and the test passes.
   A screen fails when more than 0.5% of its pixels differ; a picture of the differences is saved next to it."""
import os, shutil, sys
from PIL import Image, ImageChops
from flow import *

BASE, OUT = sys.argv[1], sys.argv[2]
UPDATE = '--update' in sys.argv
LIMIT = 0.005
F = "const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q)"
SCREENS = [('home', '/', '[data-net]'), ('entries', '/entries', 'main h1'), ('reports', '/reports', 'main h1'), ('new', '/new', 'main h1'),
           ('recurring', '/recurring', '[data-auto-add]'), ('planning', '/planning', '[data-add-doc]'), ('bills', '/bills', 'main h1'), ('more', '/more', 'main h1')]
os.makedirs(OUT, exist_ok=True)
os.makedirs(BASE, exist_ok=True)
errors = []
site = Site(APP)
made = []
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    for width, height, tag in [(390, 844, 'phone'), (1366, 900, 'computer')]:
        ctx = b.new_context(viewport={'width': width, 'height': height}, reduced_motion='reduce', color_scheme='light', locale='en-IN', timezone_id='Asia/Kolkata', bypass_csp=True)
        pg = ctx.new_page()
        pg.clock.set_fixed_time('2026-12-06T10:00:00+05:30')
        pg.add_init_script(F)
        # the More screen shows a sponsor offer picked at random: make the pick the same every run (owner 13 Dec 2026)
        pg.add_init_script('(()=>{let s=7;Math.random=()=>((s=s*16807%2147483647)/2147483647);})()')
        watch(pg, errors)
        pg.goto(site.url('/app/'))
        pg.click('[data-quick]')
        pg.wait_for_selector('[data-net]')
        for name, path, ready in SCREENS:
            visit(pg, path, ready)
            pg.wait_for_timeout(700)
            pg.add_style_tag(content='*,*::before,*::after{caret-color:transparent!important;animation:none!important;transition:none!important}[data-toast]{visibility:hidden!important}')
            file = f'{tag}-{name}.png'
            pg.screenshot(path=os.path.join(OUT, file), full_page=True)
            made.append(file)
        ctx.close()
    b.close()
site.stop()

def differs(a, b):
    x, y = Image.open(a).convert('RGB'), Image.open(b).convert('RGB')
    if x.size != y.size:
        return 1.0, None
    d = ImageChops.difference(x, y).convert('L').point(lambda v: 255 if v > 24 else 0)
    n = sum(d.histogram()[255:])
    return n / (x.size[0] * x.size[1]), d

fresh = UPDATE or not any(f.endswith('.png') for f in os.listdir(BASE))
for f in made:
    mine, good = os.path.join(OUT, f), os.path.join(BASE, f)
    if fresh or not os.path.exists(good):
        shutil.copyfile(mine, good)
        ok(f'{f}: saved as the good picture', True)
        continue
    share, d = differs(mine, good)
    if share > LIMIT and d is not None:
        Image.composite(Image.new('RGB', d.size, (230, 0, 80)), Image.open(mine).convert('RGB'), d).save(os.path.join(OUT, 'diff-' + f))
    ok(f'{f} looks the same as before', share <= LIMIT, f'{share:.2%} of pixels differ' + ('' if d is not None else ' (a different size)'))
ok('no errors were reported', not errors, errors[:5])
finish()
