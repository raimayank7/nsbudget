"""Pictures of the wardrobe's Coming soon part (11 Dec 2026), 390 and 1366 px, light and dark. Not part of the test run.
   Use: python -X utf8 _coming_soon_shots.py <folder for pictures>"""
import sys
from flow import *

F = "const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q)"
SHOTS = sys.argv[1]
errors = []
site = Site(APP)

with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    for w, h in ((390, 844), (1366, 900)):
        for theme in ('light', 'dark'):
            pg = b.new_page(viewport={'width': w, 'height': h})
            pg.add_init_script(F)
            pg.add_init_script("localStorage.setItem('nsbudget-theme','%s')" % theme)
            watch(pg, errors)
            pg.goto(site.url('/app/'))
            pg.click('[data-quick]')
            pg.wait_for_selector('[data-net]')
            visit(pg, '/streak', '.wardrobe')
            pg.wait_for_selector('[data-coming]')
            pg.wait_for_timeout(1200)
            n = pg.locator('[data-coming] [data-bundle]').count()
            ok('%d px %s: three bundles under Coming soon' % (w, theme), n == 3, n)
            ok('%d px %s: no sideways scroll' % (w, theme), pg.evaluate('document.documentElement.scrollWidth <= innerWidth'))
            fs = pg.evaluate("Math.min(...[...document.querySelectorAll('[data-coming] small, [data-coming] strong, [data-coming] p')].map(e=>parseFloat(getComputedStyle(e).fontSize)))")
            ok('%d px %s: no text under 14 px (%s)' % (w, theme, fs), fs >= 14, fs)
            words = pg.inner_text('[data-coming]')
            ok('%d px %s: says how bundles open' % (w, theme), 'Opens in the monsoon (June to September)' in words and 'Opens in Lohri week' in words and 'At 60 days in a row' in words, words[:300])
            ok('no word form', ' form' not in pg.inner_text('.wardrobe').lower())
            pg.evaluate("document.querySelectorAll('nav.bottom,.fab,[data-fab],.statusbar').forEach(e=>e.style.visibility='hidden')")
            pg.locator('[data-coming]').scroll_into_view_if_needed()
            pg.locator('[data-coming]').screenshot(path='%s/coming-%d-%s.png' % (SHOTS, w, theme))
            pg.close()
    ok('no errors', not errors, errors)
    b.close()
finish()
