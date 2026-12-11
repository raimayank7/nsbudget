"""The owner's lock bug, on the Android test phone with a real fingerprint (7 Dec 2026): "after Exit it asks for the PIN, the
   fingerprint opens it, and as soon as it opens it locks again". Real Chrome for Android, the phone's own fingerprint reader
   (the emulator's 'finger touch'), a real Home press to leave and a real return. Made-up data only.
   Use: python -X utf8 emu_lock.py <app address> [lock after: 0 or 5]   (address: https://budget.niveshsahayak.in/app/ or a local test copy)"""
import os, re, subprocess, sys, time
from common import *

ADB = r'C:\ClaudeAi-git\android-c\sdk\platform-tools\adb.exe'
DEV = 'emulator-5584'
URL = sys.argv[1]
AFTER = sys.argv[2] if len(sys.argv) > 2 else '0'
os.environ['MSYS_NO_PATHCONV'] = '1'
adb = lambda *a: subprocess.run([ADB, '-s', DEV, *a], capture_output=True, text=True, timeout=120)
finger = lambda: (adb('emu', 'finger', 'touch', '1'), time.sleep(0.8), adb('emu', 'finger', 'remove', '1'))
errors = []


def screen():
    adb('shell', 'rm', '-f', '/sdcard/u.xml')
    adb('shell', 'uiautomator', 'dump', '/sdcard/u.xml')
    x = adb('shell', 'cat', '/sdcard/u.xml').stdout
    return [(m.group(1), [int(v) for v in m.group(2, 3, 4, 5)]) for m in re.finditer(r'text="([^"]+)"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', x)]


def tap_text(*names):
    for t, b in screen():
        if t.strip().lower() in [n.lower() for n in names]:
            adb('shell', 'input', 'tap', str((b[0] + b[2]) // 2), str((b[1] + b[3]) // 2))
            return t
    return None


def chrome_sheets(seconds):
    """answer the phone's own windows (passkey sheet, fingerprint) for a while"""
    end = time.time() + seconds
    seen = []
    while time.time() < end:
        hit = tap_text('Continue', 'Create', 'Use screen lock', 'Allow', 'Use fingerprint', 'Save', 'Done')
        if hit: seen.append(hit)
        finger()
        time.sleep(1)
    return seen


adb('shell', 'svc', 'power', 'stayon', 'true')
adb('shell', 'am', 'force-stop', 'com.android.chrome')
adb('shell', 'am', 'start', '-a', 'android.intent.action.VIEW', '-d', URL, 'com.android.chrome')
time.sleep(8)
adb('forward', 'tcp:9341', 'localabstract:chrome_devtools_remote')
with sync_playwright() as p:
    b = p.chromium.connect_over_cdp('http://127.0.0.1:9341')
    pg = next((x for c in b.contexts for x in c.pages if URL.split('/app')[0] in x.url), None)
    ok('Chrome for Android opened NSBudget', pg is not None, [x.url for c in b.contexts for x in c.pages])
    watch(pg, errors)
    pg.add_init_script("const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q)")
    pg.reload()
    pg.wait_for_selector('[data-quick], [data-net], [data-locked]', timeout=60000)
    print('version', pg.evaluate("document.body.innerText.match(/Version [0-9.]+/)?.[0] || ''"))
    if pg.query_selector('[data-quick]'):
        pg.click('[data-quick]')
    pg.wait_for_selector('[data-net]', timeout=60000)
    pg.evaluate("location.hash = '#/settings/all'")
    pg.wait_for_selector('#s2', timeout=20000)
    if pg.locator('button:has-text("Set a PIN")').count():
        pg.click('button:has-text("Set a PIN")')
        pg.fill('[name=newpin]', '4826'); pg.fill('[name=newpin2]', '4826')
        pg.click('button:has-text("Save PIN")')
        pg.wait_for_selector('[data-pin-code] code', timeout=20000)
        pg.click('button:has-text("I have written it down")')
        time.sleep(1)
    pg.select_option('[name=after]', AFTER)
    time.sleep(1)
    ok('the phone offers fingerprint unlock in Settings', pg.locator('[name=pinbio]').count() == 1)
    if not pg.is_checked('[name=pinbio]'):
        pg.click('[name=pinbio]')
        seen = chrome_sheets(25)
        print('phone windows answered:', seen)
    ok('fingerprint unlock is on (a passkey was made with the real fingerprint)', pg.is_checked('[name=pinbio]'))
    pg.evaluate("location.hash = '#/'")
    pg.wait_for_selector('[data-net]')
    for round_ in (1, 2):
        # leave like a person: Home button, wait, come back to Chrome
        adb('shell', 'input', 'keyevent', '3')
        time.sleep(4 if AFTER == '0' else 2)
        adb('shell', 'am', 'start', '-n', 'com.android.chrome/com.google.android.apps.chrome.Main')
        time.sleep(1.5)
        pg.evaluate("window.__locks=0; window.__opens=0; window.__was=!!document.querySelector('[data-locked]'); window.__mo && window.__mo.disconnect(); window.__mo=new MutationObserver(()=>{const l=!!document.querySelector('[data-locked]'); if(l && !window.__was) window.__locks++; if(!l && window.__was) window.__opens++; window.__was=l}); window.__mo.observe(document.body,{subtree:true,childList:true}); 0")
        locked_on_return = pg.evaluate("!!document.querySelector('[data-locked]')")
        print('round', round_, 'locked on return:', locked_on_return)
        seen = chrome_sheets(6)   # the fingerprint window comes by itself; touch the sensor
        print('  phone windows answered:', seen)
        time.sleep(12)   # watch: the lock timer checks every 5 seconds
        st = pg.evaluate("({locked: !!document.querySelector('[data-locked]'), locks: window.__locks, opens: window.__opens})")
        print('  after 12 s:', st)
        ok('round %d: back after leaving, the fingerprint opens it and it stays open' % round_, locked_on_return and st['opens'] >= 1 and not st['locked'] and st['locks'] == 0, st)
    ok('no errors were reported', not errors, errors[:5])
adb('forward', '--remove', 'tcp:9341')
finish()
