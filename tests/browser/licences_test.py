"""The open-source licences page is written as a page, not a raw text file (owner 13 Dec 2026): a card per part with what it does,
   its version and licence, grouped; each full licence text opens under its card."""
from flow import *
site = Site(APP)
errors = []
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    for name, vp, mob in (('computer', (1366, 800), False), ('phone', (360, 780), True)):
        c = b.new_context(viewport={'width': vp[0], 'height': vp[1]}, is_mobile=mob, has_touch=mob)
        pg = c.new_page()
        watch(pg, errors)
        pg.add_init_script("const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q)")
        pg.goto(site.url('/app/'))
        pg.click('[data-quick]')
        pg.wait_for_selector('[data-net]')
        pg.goto(site.url('/app/#/legal/licences'))
        pg.wait_for_selector('.lic-list', timeout=15000)
        cards = pg.locator('.lic-list > li')
        ok(f'{name}: one card per part ({cards.count()})', cards.count() >= 15)
        ok(f'{name}: grouped as code libraries, fonts, pictures and data', pg.locator('.lic h2').all_inner_texts() == ['Code libraries', 'Fonts', 'Pictures and data'], pg.locator('.lic h2').all_inner_texts())
        ok(f'{name}: every card says what the part does and its licence', pg.evaluate("[...document.querySelectorAll('.lic-list > li')].every(l => l.querySelector('.lic-use')?.textContent.trim() && l.querySelector('.lic-tag')?.textContent.trim())"))
        ok(f'{name}: licence texts are folded at first', pg.locator('.lic-list details[open]').count() == 0)
        pg.locator('.lic-list summary').first.click()
        pg.wait_for_timeout(500)
        opened = pg.locator('.lic-list details[open] pre')
        text = opened.inner_text() if opened.count() else ''
        ok(f'{name}: a tap opens the full licence text', 'Permission is hereby granted' in text, (opened.count(), text[:80]))
        ok(f'{name}: nothing scrolls sideways', pg.evaluate('document.documentElement.scrollWidth <= innerWidth'))
        c.close()
    b.close()
site.stop()
ok('no errors on the page', not [e for e in errors if 'interactive-widget' not in e], errors[:3])
finish()
