"""Pictures of each outfit on the Streak page (9 Dec 2026). Made-up data only. Use: python -X utf8 _wardrobe_shots.py <folder>"""
import sys, datetime
from flow import *

F = "const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q)"
OUT = sys.argv[1]
WHO = sys.argv[2] if len(sys.argv) > 2 else 'gullu'
PLACES = len(sys.argv) > 3 and sys.argv[3] == 'places'
OUTFITS = {'gullu': ['kurta', 'cricket', 'wedding', 'winter', 'traveller'], 'nidhi': ['blue', 'green', 'festive', 'winter', 'golden']}[WHO]
if PLACES:
    OUTFITS = ['place-' + x for x in ['kerala', 'himalaya', 'desert', 'marinedrive', 'tea', 'ladakh']]
DAYS = 50 if PLACES else 30
errors = []
site = Site(APP)
now = datetime.datetime.now().replace(hour=11, minute=0, second=0, microsecond=0)
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    pg = b.new_page(viewport={'width': 390, 'height': 844})
    pg.add_init_script(F + (";localStorage.setItem('nsbudget-helper','nidhi')" if WHO == 'nidhi' else ''))
    watch(pg, errors)
    pg.clock.set_fixed_time(now - datetime.timedelta(days=DAYS))
    pg.goto(site.url('/app/'))
    pg.click('[data-quick]')
    pg.wait_for_selector('[data-net]')
    for back in range(DAYS, -1, -1):
        pg.clock.set_fixed_time(now - datetime.timedelta(days=back))
        pg.reload()
        pg.wait_for_selector('main h1')
        entry(pg, 'spend', '100', 'Day %d' % back, category0='Groceries', account='Cash')
    visit(pg, '/streak', '.wardrobe')
    pg.wait_for_timeout(1500)
    pg.locator('.wardrobe').screenshot(path=OUT + '/ward-list-%s.png' % WHO)
    for o in OUTFITS:
        pg.click('[data-ward=%s]' % o, force=True)
        pg.wait_for_timeout(1800)
        pg.locator('.ward-stage').screenshot(path=OUT + '/ward-%s-%s.png' % (WHO, o))
    ok('everything up to %d days is open' % DAYS, all(pg.get_attribute('[data-ward=%s]' % o, 'aria-disabled') == 'false' for o in OUTFITS))
    ok('no errors', not errors, errors)
    b.close()
finish()
