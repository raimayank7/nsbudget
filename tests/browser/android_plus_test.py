"""The + menu on real Chrome for Android: the phone's Back key closes it and stays on the page (11 Dec 2026).
   Made-up data only. Start the emulator first, then: python -X utf8 android_plus_test.py <adb.exe> [device] [folder for pictures]"""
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
for _ in range(40):   # a busy phone can take half a minute to open Chrome's test socket
    time.sleep(2)
    if 'chrome_devtools_remote' in adb('shell', 'cat /proc/net/unix').stdout:
        break
time.sleep(2)
adb('forward', 'tcp:9339', 'localabstract:chrome_devtools_remote')


def shot(name):
    if SHOTS:
        with open(os.path.join(SHOTS, name), 'wb') as f:
            f.write(subprocess.run([ADB, '-s', DEV, 'exec-out', 'screencap', '-p'], capture_output=True, timeout=60).stdout)


with sync_playwright() as p:
    b = p.chromium.connect_over_cdp('http://127.0.0.1:9339')
    pg = next((x for c in b.contexts for x in c.pages if 'localhost:%d' % site.port in x.url), None)
    ok('Chrome for Android opened the test copy', pg is not None)
    watch(pg, errors)
    pg.bring_to_front()
    # the budget screens open only in the installed app; pretend it is installed, as every browser test does
    pg.add_init_script("const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q)")
    pg.reload()
    pg.evaluate("location.hash = '#/'")
    pg.wait_for_selector('[data-quick], [data-net]', timeout=60000)
    if pg.query_selector('[data-quick]'):
        pg.click('[data-quick]')
    pg.wait_for_selector('[data-net]', timeout=60000)
    visit(pg, '/entries')
    pg.locator('nav.bottom a.plus').click()
    pg.wait_for_selector('dialog.plus-menu[open]')
    pg.wait_for_timeout(600)
    shot('android-menu.png')
    adb('shell', 'input', 'keyevent', 'KEYCODE_BACK')
    pg.wait_for_timeout(1200)
    ok('Back closes the + menu', pg.locator('dialog.plus-menu').count() == 0)
    ok('Back keeps you on the same page', pg.evaluate('location.hash') == '#/entries', pg.evaluate('location.hash'))
    pg.locator('nav.bottom a.plus').click()
    pg.locator('dialog.plus-menu a.pm-income').click()
    pg.wait_for_selector('input[name=tab][value=income]')
    pg.wait_for_timeout(500)
    ok('tapping Income opens the Income form', pg.is_checked('input[name=tab][value=income]'))
    shot('android-income.png')
    pad = pg.locator('dialog[open]').count()
    if pad:   # on a touch phone the number pad opens by itself; Back closes it first, like an app
        adb('shell', 'input', 'keyevent', 'KEYCODE_BACK')
        pg.wait_for_timeout(1200)
        ok('Back first closes the number pad and stays in the form', pg.locator('dialog[open]').count() == 0 and pg.evaluate('location.hash').startswith('#/new'), pg.evaluate('location.hash'))
    if 'mInputShown=true' in adb('shell', 'dumpsys', 'input_method').stdout:   # the phone's keyboard is open on the amount: Back closes it first, as in every app
        adb('shell', 'input', 'keyevent', 'KEYCODE_BACK')
        pg.wait_for_timeout(1200)
        ok('Back first closes the keyboard and stays in the form', pg.evaluate('location.hash').startswith('#/new'))
    adb('shell', 'input', 'keyevent', 'KEYCODE_BACK')
    pg.wait_for_timeout(1500)
    ok('Back from the form returns to Entries', pg.evaluate('location.hash') == '#/entries', pg.evaluate('location.hash'))
    pg.locator('nav.bottom a.plus').click()
    pg.wait_for_timeout(400)
    pg.mouse.click(40, 200)
    pg.wait_for_timeout(500)
    ok('tapping outside closes it', pg.locator('dialog.plus-menu').count() == 0)
    b.close()
site.stop()
ok('no script errors', not errors, errors[:3])
finish()
