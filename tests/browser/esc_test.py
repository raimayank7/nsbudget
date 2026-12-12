"""Esc steps back like desktop programs (owner, 12 Dec 2026: "Esc isn't working in NSBudget"). Made-up data only.
   python -X utf8 esc_test.py"""
from flow import *
FAKE_APP = "const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q);"
errors = []
with sync_playwright() as p:
    site = Site(APP); b = p.chromium.launch(channel='chrome')
    for w in (1366, 390):
        c = b.new_context(viewport={'width': w, 'height': 820}); pg = c.new_page(); watch(pg, errors); pg.add_init_script(FAKE_APP)
        pg.goto(site.url('/app/')); pg.click('[data-quick]'); pg.wait_for_selector('[data-net]')
        h = lambda: pg.evaluate('location.hash')
        pg.click('.bottom a[href="#/entries"]' if w < 900 else '.side-nav a[href="#/entries"]'); js(pg, "location.hash === '#/entries'")
        pg.fill('[name=search]', 'tea'); pg.focus('[name=search]'); pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
        ok(f'{w}: Esc in a search box with text clears it and stays', h() == '#/entries' and pg.input_value('[name=search]') == '')
        pg.keyboard.press('Escape'); pg.wait_for_timeout(500)
        ok(f'{w}: Esc again leaves Entries for Home', h() in ('', '#/', '#'), h())
        pg.keyboard.press('Escape'); pg.wait_for_timeout(400)
        ok(f'{w}: Esc on Home does nothing', h() in ('', '#/', '#') and pg.query_selector('[data-net]') is not None)
        pg.goto(site.url('/app/#/settings/all')); pg.wait_for_selector('h1'); pg.goto(site.url('/app/#/new')); pg.wait_for_selector('[name=amount]')
        pg.fill('[name=amount]', '250'); pg.keyboard.press('Escape'); pg.wait_for_timeout(500)
        ok(f'{w}: Esc on New entry goes back to the screen before', h() == '#/settings/all', h())
        pg.goto(site.url('/app/#/new')); pg.wait_for_selector('[name=amount]')
        ok(f'{w}: the typed amount was kept', pg.input_value('[name=amount]').startswith('250'), pg.input_value('[name=amount]'))
        pg.goto(site.url('/app/#/')); pg.wait_for_selector('[data-net]'); pg.wait_for_timeout(500)
        pg.click('a.plus' if w < 960 else '.side .add'); pg.wait_for_timeout(500)
        if w < 960:
            ok(f'{w}: + menu open', pg.query_selector('dialog.plus-menu[open]') is not None)
            pg.keyboard.press('Escape'); pg.wait_for_timeout(400)
            ok(f'{w}: Esc closes only the + menu, stays on Home', pg.query_selector('dialog.plus-menu[open]') is None and h() in ('', '#/', '#'))
        else:
            js(pg, "location.hash.startsWith('#/new')"); pg.keyboard.press('Escape'); pg.wait_for_timeout(500)
            ok(f'{w}: Esc closes the New entry opened from the menu', h() in ('', '#/', '#'), h())
        pg.evaluate("document.querySelector('.buddy-button')?.click()"); pg.wait_for_timeout(600)
        if pg.query_selector('[data-bubble]'):
            pg.keyboard.press('Escape'); pg.wait_for_timeout(400)
            ok(f'{w}: Esc closes the helper bubble first', pg.query_selector('[data-bubble]') is None and h() in ('', '#/', '#'))
        c.close()
    ok('no errors', not errors, errors[:3])
    b.close()
finish()
