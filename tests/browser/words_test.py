"""Plain words (owner rule): no screen, Help page or helper answer says "form" (government names such as Form 16 or Form 121 are
   fine). Opens every screen with made-up data and reads all visible text and labels. Use: python -X utf8 words_test.py"""
import re
from flow import *

F = "const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q)"
site = Site(APP)
hits = []
SCREENS = ['/', '/entries', '/new', '/reports', '/accounts', '/categories', '/add-account', '/add-account?type=investment', '/add-account?type=savings', '/add-account?type=investment&kind=lic', '/add-account?type=savings&kind=fd', '/lists', '/budgets', '/bills', '/bill/new', '/calendar', '/goals',
           '/debts', '/names', '/trash', '/more', '/settings/all', '/summary', '/recurring', '/planning', '/import', '/import?what=sheet', '/streak', '/receive',
           '/backup', '/history', '/helper', '/ahead', '/shopping', '/taxyear', '/report-problem', '/offers', '/companion', '/legal/help', '/legal/whats-new',
           '/legal/privacy-policy', '/legal/terms-of-use', '/legal/disclaimer', '/legal/keyboard-shortcuts']
TEXT = """document.body.innerText + ' ' + [...document.querySelectorAll('[aria-label],[title],[placeholder]')]
  .map((e) => (e.getAttribute('aria-label') || '') + ' ' + (e.getAttribute('title') || '') + ' ' + (e.getAttribute('placeholder') || '')).join(' ')"""
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    pg = b.new_page(viewport={'width': 1366, 'height': 860})
    pg.add_init_script(F)
    pg.add_init_script("localStorage.setItem('nsbudget-helper','');localStorage.setItem('nsbudget-helper-picked','1')")
    pg.goto(site.url('/app/'))
    pg.click('[data-quick]')
    pg.wait_for_selector('[data-net]')
    visit(pg, '/helper', '[data-helper-page]')
    for q in ('200 on tea', 'add HDFC bank account with 2000', 'How do I add an entry?'):
        pg.fill('[name=helpersay]', q)
        pg.press('[name=helpersay]', 'Enter')
        pg.wait_for_timeout(700)
    for s in SCREENS:
        try:
            visit(pg, s, 'h1')
            pg.wait_for_timeout(400)
        except Exception:
            hits.append((s, 'could not open'))
            continue
        for m in re.finditer(r'.{0,40}\bforms?\b.{0,40}', pg.evaluate(TEXT), re.I):
            if not re.search(r'form\s*(1[0-9]{1,2}|no)', m.group(0), re.I):
                hits.append((s, m.group(0).replace('\n', ' ')))
    b.close()
site.stop()
ok('no screen says "form" (%d screens)' % len(SCREENS), not hits, hits[:5])
finish()
