"""Pictures and a short video of the helpers' new art (9 Dec 2026). Made-up data only. Not part of the test run.
   Use: python -X utf8 _art_shots.py <out folder>"""
import sys, os, datetime
from flow import *

OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)
F = "const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q);window.__gullus=[]"
site = Site(APP)
errors = []
LIVE = "window.__gullus.filter(g => g.svg.isConnected && g.svg.closest('.buddy')).at(-1)"

def run(p, who, dark):
    b = p.chromium.launch(channel='chrome')
    c = b.new_context(viewport={'width': 390, 'height': 844}, timezone_id='America/New_York', color_scheme='dark' if dark else 'light',
                      record_video_dir=OUT if not dark else None, record_video_size={'width': 390, 'height': 844})
    c.clock.set_fixed_time(datetime.datetime.now(datetime.timezone.utc).replace(hour=15, minute=0, second=0, microsecond=0))
    pg = c.new_page()
    pg.add_init_script(F + (";localStorage.setItem('nsbudget-helper','nidhi')" if who == 'nidhi' else ''))
    watch(pg, errors)
    pg.goto(site.url('/app/'))
    pg.click('[data-quick]')
    pg.wait_for_selector('[data-buddy]')
    pg.wait_for_timeout(3500)
    art = pg.evaluate("!!document.querySelector('.buddy svg.helper')?.dataset.art")
    pg.screenshot(path=f'{OUT}/{who}-{"dark" if dark else "light"}-home.png')
    if not dark:
        for a in ['wave', 'cheer', 'surprise', 'proud', 'thumbs', 'worry', 'yawn', 'look']:
            pg.evaluate(f"{LIVE}.act('{a}')")
            pg.wait_for_timeout(450)
            pg.locator('.buddy').screenshot(path=f'{OUT}/{who}-{a}.png')
            pg.wait_for_timeout(1500)
        pg.evaluate(f"{LIVE}.setTalking(true)"); pg.wait_for_timeout(1500); pg.evaluate(f"{LIVE}.setTalking(false)"); pg.wait_for_timeout(800)
    c.close(); b.close()
    return art

with sync_playwright() as p:
    for who in ('gullu', 'nidhi'):
        for dark in (False, True):
            print(who, 'dark' if dark else 'light', 'art shown:', run(p, who, dark))
print('errors:', errors)
