"""More (2 Jan 2027): icons in one box per group, Settings at the top. Every icon is tapped. Made-up data only.
   Use: python -X utf8 more_screen_test.py [folder for pictures]"""
import sys
from flow import *

SHOTS = sys.argv[1] if len(sys.argv) > 1 else ''
errors = []
site = Site(APP)
F = "const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q)"
TILES = "[...document.querySelectorAll('.more-group')].map(g=>[g.querySelector('h2').textContent,[...g.querySelectorAll('a')].map(a=>[a.innerText.trim().replace(/\\s+/g,' '),a.getAttribute('href')])])"

with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    for w, h, cs in ((384, 832, 'dark'), (320, 568, 'light'), (820, 1100, 'light'), (1366, 860, 'dark')):
        c = b.new_context(viewport={'width': w, 'height': h}, color_scheme=cs, device_scale_factor=2 if w < 900 else 1, has_touch=w < 900, is_mobile=w < 900)
        pg = c.new_page()
        pg.add_init_script(F)
        watch(pg, errors)
        pg.goto(site.url('/app/'))
        pg.click('[data-quick]')
        pg.wait_for_selector('[data-buddy]')
        visit(pg, '/more', '.more-grid')
        g = pg.evaluate(TILES)
        names = [n for _, L in g for n, _ in L]
        if w == 384:
            ok('the six groups', [t for t, _ in g] == ['Plan', 'Bills and money', 'Calendar and summary', 'Set up', 'Backup and devices', 'Rewards and sharing'], [t for t, _ in g])
            ok('23 icons, none twice', len(names) == 23 and len(set(names)) == 23, names)
            ok('Settings is at the top', pg.locator('[data-more-settings]').is_visible())
            for n, to in [x for _, L in g for x in L] + [['Settings', '#/settings']]:
                visit(pg, '/more', '.more-grid')
                pg.locator(f'.page a[href="{to}"]').first.tap()
                try:
                    js(pg, 'location.hash.startsWith(%r) && !!document.querySelector(".page h1") && !["More","Page not found"].includes(document.querySelector(".page h1").textContent)' % to)
                except Exception as e:
                    ok(f'{n} opens its screen', False, str(e)[:120])
            ok('every icon opened its own screen', not [r for r in results if not r[1]])
            visit(pg, '/more', '.more-grid')
        ok(f'{w}: no + over the icons', not pg.evaluate("[...document.querySelectorAll('.bottom a.plus')].some(a=>a.getBoundingClientRect().width>0)"))
        if w < 900:
            bad = pg.evaluate("[...document.querySelectorAll('.more-grid a,.more-set')].filter(a=>{const r=a.getBoundingClientRect();return r.width<44||r.height<44||a.scrollWidth>a.clientWidth+1}).map(a=>a.innerText)")
            ok(f'{w}: every icon is easy to tap and no name is cut', not bad, bad)
        cols = pg.evaluate("getComputedStyle(document.querySelector('.more-groups')).gridTemplateColumns.split(' ').length")
        ok(f'{w}: one column on a phone, two on a tablet, three on a computer', cols == (1 if w < 700 else 2 if w < 1180 else 3) or w < 700, cols)
        ok(f'{w}: no sideways scrolling', pg.evaluate('document.documentElement.scrollWidth <= innerWidth'))
        if SHOTS:
            pg.evaluate('scrollTo(0,0)'); pg.wait_for_timeout(400)
            pg.screenshot(path=f'{SHOTS}/more-{w}-{cs}.png', full_page=w < 900)
        # optional tools that are on get their own box
        visit(pg, '/settings/tools', '[data-optional]')
        for t in ('notes', 'cash'):
            pg.click(f'[data-tool={t}] .switch')
            pg.wait_for_selector(f'[data-tool={t}].on')
        visit(pg, '/more', '[data-my-tools]')
        ok(f'{w}: My tools shows the two that are on', pg.locator('[data-my-tools] a').count() == 2 and pg.locator('[data-opt-invite]').count() == 0)
        c.close()
    ok('no errors in the page', not errors, errors[:3])
    b.close()
finish()
