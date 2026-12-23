"""NSBudget 1.23 optional tools in real Chrome for Android (23 Dec 2026), on the Android test phone (emulator). Made-up data only.
   Taps like a person: turns on the five tools, adds a note with a checklist, opens every tool screen, and checks Home's helper card
   keeps one size and that no screen scrolls sideways.
   Use: python -X utf8 android_tools_test.py <adb.exe> [device, default emulator-5584] [folder for pictures]"""
import os, subprocess, sys, time
from flow import *

ADB = sys.argv[1]
DEV = sys.argv[2] if len(sys.argv) > 2 else 'emulator-5584'
SHOTS = sys.argv[3] if len(sys.argv) > 3 else ''
adb = lambda *a: subprocess.run([ADB, '-s', DEV, *a], capture_output=True, text=True, timeout=120)
errors = []
site = Site(APP)
adb('reverse', 'tcp:%d' % site.port, 'tcp:%d' % site.port)
adb('shell', 'svc', 'power', 'stayon', 'true')
adb('shell', 'am', 'force-stop', 'com.android.chrome')
adb('shell', 'am', 'start', '-a', 'android.intent.action.VIEW', '-d', site.url('/app/'), 'com.android.chrome')
time.sleep(6)
adb('forward', 'tcp:9339', 'localabstract:chrome_devtools_remote')


def shot(name):
    if SHOTS:
        os.makedirs(SHOTS, exist_ok=True)
        time.sleep(0.6)
        with open(os.path.join(SHOTS, name + '.png'), 'wb') as f:
            f.write(subprocess.run([ADB, '-s', DEV, 'exec-out', 'screencap', '-p'], capture_output=True, timeout=60).stdout)


def flat(pg, where):
    ok(f'{where}: no sideways scroll', pg.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'),
       pg.evaluate('[document.documentElement.scrollWidth, innerWidth]'))


with sync_playwright() as p:
    b = p.chromium.connect_over_cdp('http://127.0.0.1:9339')
    pg = next((x for c in b.contexts for x in c.pages if 'localhost:%d' % site.port in x.url), None)
    ok('Chrome for Android opened the test copy', pg is not None)
    watch(pg, errors)
    pg.add_init_script("const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q)")
    pg.evaluate("indexedDB.databases ? indexedDB.databases().then(l => l.forEach(d => indexedDB.deleteDatabase(d.name))) : 0")
    pg.evaluate("localStorage.clear()")
    pg.reload()
    ok('it is real Chrome on Android', 'Android' in pg.evaluate('navigator.userAgent'))
    pg.wait_for_selector('[data-quick], [data-net]', timeout=60000)
    if pg.query_selector('[data-quick]'):
        pg.click('[data-quick]')
    pg.wait_for_selector('[data-buddy]', timeout=60000)

    # Home's card keeps one size while messages change
    hs = []
    card = "(() => { const e = document.querySelector('.buddy .bubble, .buddy .stand'); return e ? Math.round(e.getBoundingClientRect().height) : 0 })()"
    for i in range(6):
        hs.append(pg.evaluate(card))
        if i == 2:
            pg.click('.buddy-button')   # tap the helper for a new message
        pg.wait_for_timeout(1500)
    hs = [h for h in hs if h]
    ok('Home: the helper card keeps one height', len(hs) >= 4 and len(set(hs)) == 1, hs)
    flat(pg, 'Home')
    shot('1-home')
    pg.click('.card-tell')
    pg.wait_for_selector('[data-tell]')
    ok('Tell me opens from the card corner', True)
    shot('2-tell')
    pg.click('.card-tell')

    visit(pg, '/settings/tools', '[data-optional]')
    for t in ('notes', 'register', 'cash', 'insurance', 'wishlist'):
        pg.locator(f'[data-tool={t}] .switch').scroll_into_view_if_needed()
        pg.click(f'[data-tool={t}] .switch')
        pg.wait_for_selector(f'[data-tool={t}].on')
    flat(pg, 'Optional features')
    shot('3-optional')
    visit(pg, '/more', '[data-my-tools]')
    ok('More lists the five tools', pg.locator('[data-my-tools] li').count() == 5, pg.locator('[data-my-tools] li').count())
    shot('4-more')

    # a note with a checklist, typed with the phone's keyboard path (fill) and tapped buttons
    pg.click('[data-my-tool=notes]')
    pg.wait_for_selector('[data-notes-empty]')
    pg.click('[data-notes-empty] a')
    pg.wait_for_selector('[name=notetitle]')
    pg.fill('[name=notetitle]', 'Before Diwali')
    pg.click('[data-add-item]')
    pg.fill('[name=item0]', 'Gift for Riya')
    pg.press('[name=item0]', 'Enter')
    pg.wait_for_selector('[name=item1]')
    pg.fill('[name=item1]', 'Sweets')
    flat(pg, 'New note')
    shot('5-note-form')
    ok('the + button is hidden on the note form', pg.evaluate("getComputedStyle(document.querySelector('.bottom .plus')).display") == 'none')
    pg.evaluate('document.activeElement && document.activeElement.blur()')   # close the phone keyboard first, like android_test
    pg.wait_for_timeout(1200)
    pg.locator('.save .main').scroll_into_view_if_needed()
    pg.wait_for_timeout(400)
    pg.click('.save .main')
    pg.wait_for_selector('[data-notes]')
    ok('the note is saved and listed', pg.locator('text=Before Diwali').count() >= 1)
    flat(pg, 'Notes')
    shot('6-notes')

    for path, sel, name in (('/register', '[data-new-register]', '7-register'), ('/cash-count', '[data-cash-total]', '8-cash'),
                            ('/insurance', '[data-new-policy]', '9-insurance'), ('/wishlist', '[name=wishname]', '10-wishlist')):
        visit(pg, path, sel)
        flat(pg, path)
        shot(name)
    # the cash counter adds up as you type
    visit(pg, '/cash-count', '[data-cash-total]')
    first = pg.locator('input[inputmode=numeric]').first
    first.fill('3')
    pg.wait_for_timeout(500)
    ok('the cash counter adds up', '1,500' in pg.inner_text('[data-cash-total]'), pg.inner_text('[data-cash-total]'))
    visit(pg, '/', '[data-buddy]')
    flat(pg, 'Home with tools')
    shot('11-home-tools')
    ok('no page errors', not errors, errors)
    adb('shell', 'svc', 'power', 'stayon', 'false')
finish()
