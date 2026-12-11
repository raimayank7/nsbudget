"""NSBudget in real Chrome for Android (6 Dec 2026), on the Android test phone (an emulator on this PC). Made-up data only.
   The phone reaches this PC's test copy as http://localhost (adb reverse), which Chrome treats as a secure page like https.
   Start the emulator first, then: python -X utf8 android_test.py <adb.exe> [device, default emulator-5584] [folder for pictures]
   Never run it with the owner's own phone connected: it clears Chrome's data for the test copy's address only, but use the emulator."""
import os, subprocess, sys, time
from flow import *

ADB = sys.argv[1]
DEV = sys.argv[2] if len(sys.argv) > 2 else 'emulator-5584'
SHOTS = sys.argv[3] if len(sys.argv) > 3 else ''
adb = lambda *a, **k: subprocess.run([ADB, '-s', DEV, *a], capture_output=True, text=k.get('text', True), timeout=120)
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
        with open(os.path.join(SHOTS, name), 'wb') as f:
            f.write(subprocess.run([ADB, '-s', DEV, 'exec-out', 'screencap', '-p'], capture_output=True, timeout=60).stdout)

with sync_playwright() as p:
    b = p.chromium.connect_over_cdp('http://127.0.0.1:9339')
    pg = next((x for c in b.contexts for x in c.pages if 'localhost:%d' % site.port in x.url), None)
    ok('Chrome for Android opened the test copy', pg is not None, [x.url for c in b.contexts for x in c.pages])
    watch(pg, errors)
    # the budget screens open only in the installed app; this test pretends it is installed (as every browser test does)
    pg.add_init_script("const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q)")
    pg.reload()
    info = pg.evaluate("({ua: navigator.userAgent, secure: isSecureContext, w: innerWidth, sw: 'serviceWorker' in navigator})")
    ok('it is real Chrome on Android, on a secure page', 'Android' in info['ua'] and info['secure'], info)
    pg.evaluate("location.hash = '#/'")
    pg.wait_for_selector('[data-quick], [data-net]', timeout=60000)
    if pg.query_selector('[data-quick]'):
        pg.click('[data-quick]')
    pg.wait_for_selector('[data-net]', timeout=60000)
    ok('quick start works and Home opens', True)
    shot('android-home.png')
    # on a touch phone the amount opens NSBudget's own number pad: tap it like a person
    visit(pg, '/new', '[name=tab]')
    pg.check('[name=tab][value=spend]')
    pg.wait_for_timeout(600)
    if not pg.query_selector('dialog[open]'):
        pg.click('[data-calculator]')
    pg.wait_for_selector('dialog[open] [data-use]', timeout=10000)
    for k in '250':
        pg.click('dialog[open] button:text-is("%s")' % k)
    pg.click('dialog[open] [data-use]')
    pg.wait_for_selector('dialog[open]', state='detached')
    ok('the number pad put in the amount', '250' in pg.input_value('[name=amount]'), pg.input_value('[name=amount]'))
    pick(pg, 'category0', 'Groceries')
    pick(pg, 'account', 'Cash')
    details(pg)   # the note is under More details (11 Dec 2026)
    pg.fill('[name=note]', 'Tea on Android')
    save(pg, 'Entry saved')
    visit(pg, '/entries', '[data-entry]')
    ok('an entry is saved and listed', pg.locator('[data-entry]:has-text("Tea on Android")').count() == 1)
    visit(pg, '/recurring', '[data-auto-add]')
    pg.click('[data-auto-add]')
    pg.fill('#au-name', 'Rent')
    pg.select_option('#au-account', index=1)
    pg.select_option('#au-other', index=1)
    pg.fill('#au-amount', '9000')
    pg.evaluate('document.activeElement && document.activeElement.blur()')
    pg.wait_for_timeout(1200)
    shot('android-recurring-form.png')
    pg.locator('.auto-form button:text-is("Save")').scroll_into_view_if_needed()
    pg.wait_for_timeout(500)
    pg.click('.auto-form button:text-is("Save")')
    pg.wait_for_selector('[data-auto-name="Rent"]', timeout=30000)
    ok('a recurring entry is saved, and its first rent added', pg.locator('[data-auto-name="Rent"]').count() == 1)
    shot('android-recurring.png')
    visit(pg, '/planning', '[data-add-doc]')
    ok('Planning opens', True)
    ok('no sideways scroll on the phone', pg.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'))
    pg.reload()
    pg.wait_for_selector('main h1', timeout=60000)
    visit(pg, '/entries', '[data-entry]')
    ok('the budget is still there after a reload', pg.locator('[data-entry]:has-text("Tea on Android")').count() == 1)
    ok('the app files are kept for offline use', pg.evaluate("navigator.serviceWorker.getRegistration().then(r => !!r)"))
    ok('no errors were reported', not errors, errors[:5])
    b.close()
adb('reverse', '--remove-all')
adb('forward', '--remove-all')
adb('shell', 'am', 'force-stop', 'com.android.chrome')
site.stop()
finish()
