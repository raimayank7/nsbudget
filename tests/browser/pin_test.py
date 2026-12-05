"""Screen lock (5 Dec 2026): a PIN without any backup password, its recovery code, and the lock on opening. All data is made up.
   Use: python -X utf8 pin_test.py chrome   (or msedge)"""
import re
import sys

from flow import *

CH = sys.argv[1]
FAKE_APP = "const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q);"
errors = []

with sync_playwright() as p:
    site = Site(APP)
    b = p.chromium.launch(channel=CH)
    c = b.new_context(viewport={'width': 390, 'height': 844})
    pg = c.new_page()
    watch(pg, errors)
    pg.add_init_script(FAKE_APP)
    pg.goto(site.url('/app/'))
    pg.click('[data-quick]')
    pg.wait_for_selector('[data-net]')

    visit(pg, '/settings', '#s2')
    ok('the section is called Screen lock', 'Screen lock' in pg.inner_text('#s2'))
    ok('a PIN can be set without a backup password', pg.query_selector(B('Set a PIN')) is not None and 'First add a password' not in pg.inner_text('main'))
    code = set_pin(pg, '4826')
    ok('setting the PIN showed a recovery code', re.fullmatch(r'[2-9A-HJ-NP-Z]{4}(-[2-9A-HJ-NP-Z]{4}){3}', code) is not None, code)

    # --- opening the app again: locked until the PIN is typed
    pg.reload()
    pg.wait_for_selector('[data-locked]', timeout=30000)
    ok('the app opens locked, nothing of the budget is shown', not pg.query_selector('.shell:not([hidden]) [data-net]') or pg.evaluate("!!document.querySelector('[inert]')"))
    pg.fill('[name=pin]', '1111')
    pg.click('button:text-is("Open")')
    js(pg, "(document.querySelector('[data-problem]')||{}).textContent.includes('not right')")
    ok('a wrong PIN is refused', pg.query_selector('[data-locked]') is not None)
    pg.fill('[name=pin]', '4826')
    pg.click('button:text-is("Open")')
    js(pg, "!document.querySelector('[data-locked]') && document.querySelector('.page h1')", timeout=30000)
    ok('the right PIN opens the app', not pg.query_selector('[data-locked]'))

    # --- leaving the app: locks when it comes back (Lock the app: at once)
    visit(pg, '/settings', '#s2')
    pg.select_option('[name=after]', '0')
    pg.wait_for_timeout(800)
    pg.evaluate("Object.defineProperty(document,'visibilityState',{configurable:true,get:()=> 'hidden'});document.dispatchEvent(new Event('visibilitychange'))")
    pg.wait_for_timeout(300)
    pg.evaluate("Object.defineProperty(document,'visibilityState',{configurable:true,get:()=> 'visible'});document.dispatchEvent(new Event('visibilitychange'))")
    pg.wait_for_selector('[data-locked]', timeout=10000)
    ok('leaving the app and coming back locks it', True)

    # --- forgotten PIN: the recovery code
    pg.click(B('Forgot your PIN?'))
    pg.wait_for_selector('[name=pinrec]')
    ok('without a backup password the recovery code is asked, no backup password choice', not pg.query_selector(B('Use the backup password instead')))
    pg.fill('[name=pinrec]', 'AAAA-AAAA-AAAA-AAAA')
    pg.click('button:text-is("Open")')
    js(pg, "(document.querySelector('[data-problem]')||{}).textContent.includes('not right')")
    ok('a wrong recovery code is refused', pg.query_selector('[name=pinrec]') is not None)
    pg.fill('[name=pinrec]', code.lower().replace('-', ' '))
    pg.click('button:text-is("Open")')
    js(pg, "!document.querySelector('[data-locked]') && document.querySelector('.page h1')", timeout=30000)
    toast(pg, 'PIN was removed')
    ok('the recovery code opens the app and removes the PIN', True)
    pg.reload()
    pg.wait_for_selector('.page h1', timeout=30000)
    ok('with the PIN removed the app opens without asking', not pg.query_selector('[data-locked]'))

    # --- a new recovery code from Settings
    code2 = set_pin(pg, '7391')
    pg.click(B('New recovery code'))
    pg.fill('[name=oldpin]', '7391')
    pg.click('button.main:has-text("Make the code")')
    pg.wait_for_selector('[data-pin-code] code', timeout=20000)
    code3 = pg.inner_text('[data-pin-code] code')
    pg.click(B('I have written it down'))
    ok('New recovery code needs the PIN and shows a different code', code3 != code2)
    c.close()

    ok('no errors were reported', not errors, errors[:5])
    b.close()
    site.stop()
finish()
