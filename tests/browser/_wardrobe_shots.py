"""Pictures of each outfit on the Streak page (9 Dec 2026). Made-up data only. Use: python -X utf8 _wardrobe_shots.py <folder>"""
import sys, datetime
from flow import *

F = "const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q)"
OUT = sys.argv[1]
errors = []
site = Site(APP)
now = datetime.datetime.now().replace(hour=11, minute=0, second=0, microsecond=0)
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    pg = b.new_page(viewport={'width': 390, 'height': 844})
    pg.add_init_script(F)
    watch(pg, errors)
    pg.clock.set_fixed_time(now - datetime.timedelta(days=14))
    pg.goto(site.url('/app/'))
    pg.click('[data-quick]')
    pg.wait_for_selector('[data-net]')
    for back in range(14, -1, -1):
        pg.clock.set_fixed_time(now - datetime.timedelta(days=back))
        pg.reload()
        pg.wait_for_selector('main h1')
        entry(pg, 'spend', '100', 'Day %d' % back, category0='Groceries', account='Cash')
    visit(pg, '/streak', '.wardrobe')
    pg.wait_for_timeout(1500)
    pg.locator('.wardrobe').screenshot(path=OUT + '/ward-list.png')
    for o in ['kurta', 'cricket', 'wedding', 'winter']:
        pg.click('[data-ward=%s]' % o, force=True)
        pg.wait_for_timeout(1800)
        pg.locator('.ward-stage').screenshot(path=OUT + '/ward-%s.png' % o)
    ok('winter locked at 21 days', pg.get_attribute('[data-ward=winter]', 'aria-disabled') == 'true')
    ok('no errors', not errors, errors)
    b.close()
finish()
