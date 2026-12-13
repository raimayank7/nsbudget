"""The report card picture includes the helper's own picture; no grade before anything is recorded (owner 13 Dec 2026)."""
import sys
from flow import *
from PIL import Image
OUT = sys.argv[1]
site = Site(APP)
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    for who in ('gullu', 'nidhi'):
        c = b.new_context(viewport={'width': 1366, 'height': 900}, color_scheme='dark', accept_downloads=True); pg = c.new_page()
        pg.add_init_script("const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q);localStorage.setItem('nsbudget-helper','%s');delete Navigator.prototype.canShare" % who)
        pg.goto(site.url('/app/')); pg.click('[data-quick]'); pg.wait_for_selector('[data-net]')
        visit(pg, '/summary', '[data-card-share]')
        print(who, 'grade on screen:', pg.locator('.rc-grade').count())
        with pg.expect_download() as d:
            pg.click('[data-card-share]')
        f = f'{OUT}/card-{who}.png'; d.value.save_as(f)
        im = Image.open(f).convert('RGB').crop((90, 110, 390, 410))
        colours = sum(1 for px in im.getdata() if max(px) - min(px) > 60)
        print(who, 'coloured pixels where the helper should be:', colours)
        c.close()
    b.close()
site.stop()
