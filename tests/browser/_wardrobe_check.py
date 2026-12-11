"""Outfits and places with stand-in pictures (9 Dec 2026). Not part of the test run: it needs pictures in READY.
   Use: python -X utf8 _wardrobe_check.py <folder for pictures>"""
import sys, datetime
from flow import *

F = "const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q)"
SHOTS = sys.argv[1]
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
    visit(pg, '/', '[data-net]')
    pg.wait_for_timeout(3000)
    ok('the new outfit and places were announced while recording', 'gullu-kurta' in (pg.evaluate("localStorage.getItem('nsbudget-gullu-unlocked')") or ''), pg.evaluate("localStorage.getItem('nsbudget-gullu-unlocked')"))
    pg.evaluate("localStorage.removeItem('nsbudget-gullu-unlocked')")
    pg.reload(); pg.wait_for_selector('[data-net]')
    pg.wait_for_selector('[data-bubble="unlock"]', timeout=12000)
    ok('the announcement names it and opens the wardrobe', 'Kurta and jacket' in pg.inner_text('[data-bubble="unlock"]') or 'Himalayan' in pg.inner_text('[data-bubble="unlock"]'), pg.inner_text('[data-bubble="unlock"]'))
    pg.screenshot(path=SHOTS + '/w-home.png')
    visit(pg, '/streak', '.wardrobe')
    pg.wait_for_timeout(1500)
    ok('the wardrobe lists Everyday and Kurta and jacket', pg.locator('[data-ward=everyday]').count() == 1 and pg.locator('[data-ward=kurta]').count() == 1)
    ok('cricket is locked until 21 days, desert until 30 (longer unlock days, 11 Dec 2026)', pg.get_attribute('[data-ward=cricket]', 'aria-disabled') == 'true' and pg.get_attribute('[data-ward=place-desert]', 'aria-disabled') == 'true')
    ok('the next unlock is named', 'Cricket day' in pg.inner_text('[data-next]'), pg.inner_text('[data-next]'))
    pg.click('[data-ward=kurta]')
    pg.wait_for_timeout(1500)
    ok('Kurta and jacket is worn on the stage', pg.get_attribute('.ward-stage .helper-art', 'data-outfit') == 'kurta')
    pg.click('[data-ward=place-himalaya]')
    pg.wait_for_timeout(500)
    ok('the place shows behind the stage', 'place-himalaya' in (pg.get_attribute('.ward-stage', 'style') or ''))
    pg.click('[data-ward=place-desert]', force=True)
    ok('a locked place cannot be chosen', pg.get_attribute('.ward-stage', 'data-place') == 'himalaya')
    pg.screenshot(path=SHOTS + '/w-streak.png', full_page=True)
    pg.evaluate("window.__gullus=[]")
    pg.reload(); pg.wait_for_selector('.wardrobe'); pg.wait_for_timeout(2500)
    ok('after a reload: still wearing it', pg.get_attribute('.ward-stage .helper-art', 'data-outfit') == 'kurta')
    visit(pg, '/', '[data-net]'); pg.wait_for_selector('.buddy .helper-art'); pg.wait_for_timeout(1500)
    ok('the corner helper on Home wears it too', pg.get_attribute('.buddy .helper-art', 'data-outfit') == 'kurta')
    pg.screenshot(path=SHOTS + '/w-home2.png')
    visit(pg, '/streak', '.wardrobe'); pg.wait_for_timeout(800)
    pg.click('[data-ward=everyday]'); pg.wait_for_timeout(1200)
    ok('Everyday takes it off', pg.get_attribute('.ward-stage .helper-art', 'data-outfit') is None)
    ok('no errors', not errors, errors)
    b.close()
finish()
