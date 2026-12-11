"""Every screen opens in Playwright's WebKit on Windows (11 Dec 2026: Reports, Look ahead, Month summary, Tax year and Streak
   closed the page there, through the moving screen change). This is WebKit's Windows build only: for Safari, iPhone and iPad
   only results on a real Mac count (GitHub Actions run 48722331193, macOS 15, WebKit 18.5 and 27.2: no crash, movement kept).
   Made-up data only.
   Use: python -X utf8 webkit_screens_test.py"""
import sys
from flow import *

F = "const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q)"
ROUTES = ['/', '/entries', '/reports', '/accounts', '/categories', '/more', '/budgets', '/bills', '/calendar', '/goals', '/debts', '/names', '/trash',
          '/settings', '/settings/look', '/settings/helper', '/backup', '/ahead', '/helper', '/report-problem', '/shopping', '/taxyear', '/planning',
          '/recurring', '/streak', '/receive', '/offers', '/summary', '/import', '/history', '/lists', '/new', '/new?tab=income', '/new?tab=move',
          '/add-account?type=bank', '/budget/new', '/goal/new', '/bill/new', '/legal/help', '/home']
errors = []
site = Site(APP)
with sync_playwright() as p:
    b = p.webkit.launch()
    c = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2)
    pg = c.new_page()
    pg.add_init_script(F)
    pg.goto(site.url('/app/'))
    pg.wait_for_selector('[data-quick], [data-net]', timeout=60000)
    if pg.query_selector('[data-quick]'):
        pg.click('[data-quick]')
    pg.wait_for_selector('[data-net]', timeout=60000)
    crashed = []
    for r in ROUTES:
        try:
            pg.evaluate("t => { location.hash = '#' + t }", r)
            pg.wait_for_selector('main h1, main h2, [data-net]', timeout=20000)
            pg.wait_for_timeout(1500)   # the late data and the helper's video arrive
            pg.evaluate('1')
        except Exception as e:
            crashed.append((r, str(e).split('\n')[0][:60]))
            try:
                pg.close()
            except Exception:
                pass
            pg = c.new_page()
            pg.add_init_script(F)
            pg.goto(site.url('/app/'))
            pg.wait_for_selector('[data-net]', timeout=60000)
    ok('every screen opens in WebKit on Windows without the page closing', not crashed, crashed)
    b.close()
site.stop()
finish()
