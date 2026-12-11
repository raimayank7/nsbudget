"""The phone's status bar follows NSBudget's own Light or Dark choice, not only the phone's (11 Dec 2026). Made-up data only.
   Use: python -X utf8 statusbar_test.py"""
import sys
from flow import *
errors, profiles = [], Profiles(); site = Site(APP)
with sync_playwright() as p:
    ctx, pg = installed(p, profiles, 'bar', site.url('/app/'), 'chrome', errors, viewport={'width': 390, 'height': 800}, color_scheme='light')
    set_up(pg, {'Cash': '9000'}, keys=False)
    bar = lambda: pg.evaluate("[...document.querySelectorAll('meta[name=theme-color]')].map(m => [m.content, m.media])")
    ok('light phone, device theme: light bar', bar() == [['#f7f4ec', '']], bar())
    visit(pg, '/settings/all'); pg.click('label:has(input[value=dark])'); pg.wait_for_timeout(400)
    ok('NSBudget set to Dark on a light phone: dark bar', bar() == [['#0a1513', '']], bar())
    pg.reload(); pg.wait_for_selector('main h1'); pg.wait_for_timeout(300)
    ok('still dark after reopening', bar() == [['#0a1513', '']], bar())
    pg.click('label:has(input[value=light])'); pg.wait_for_timeout(300)
    ok('back to Light: light bar', bar() == [['#f7f4ec', '']], bar())
    ctx.close()
site.stop(); profiles.clean(); ok('no script errors', not errors, errors[:3]); finish()
