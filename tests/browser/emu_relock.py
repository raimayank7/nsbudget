"""The owner's lock bug on the Android test phone (7 Dec 2026), with the phone's real fingerprint reader: set a PIN and fingerprint
   unlock with a lock time, leave with the Home button for longer than that time, come back, touch the sensor, and record every lock
   and unlock for 20 seconds. Live 1.11 showed: OPEN at 84.9 s, LOCK again at 88.6 s.
   Use: python -X utf8 emu_relock.py [address; default: this PC's test copy through adb reverse]   Made-up data only."""
import os, re, subprocess, sys, time
from common import *

ADB = r'C:\ClaudeAi-git\android-c\sdk\platform-tools\adb.exe'
os.environ['MSYS_NO_PATHCONV'] = '1'
adb = lambda *a: subprocess.run([ADB, '-s', 'emulator-5584', *a], capture_output=True, text=True, timeout=180)
site = None
if len(sys.argv) > 1:
    URL = sys.argv[1]
else:
    site = Site(APP)
    adb('reverse', 'tcp:%d' % site.port, 'tcp:%d' % site.port)
    URL = 'http://localhost:%d/app/' % site.port
errors = []


def screen_texts():
    adb('shell', 'rm', '-f', '/sdcard/u.xml'); adb('shell', 'uiautomator', 'dump', '/sdcard/u.xml')
    return re.findall(r'text="([^"]+)"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', adb('shell', 'cat', '/sdcard/u.xml').stdout)


def finger_until(gone_text, seconds=30):
    """touch the sensor while the phone's verify window is up"""
    end = time.time() + seconds
    while time.time() < end:
        texts = screen_texts()
        for t, *b in texts:
            if t in ('Continue', 'Create', 'Save'):
                x1, y1, x2, y2 = map(int, b); adb('shell', 'input', 'tap', str((x1 + x2) // 2), str((y1 + y2) // 2))
        if any('fingerprint sensor' in t or 'verify' in t for t, *_ in texts):
            adb('emu', 'finger', 'touch', '1'); time.sleep(1); adb('emu', 'finger', 'remove', '1')
            return True
        time.sleep(0.5)
    return False


LOG = ("window.__log=[]; window.__t0=Date.now(); window.__mo&&window.__mo.disconnect(); window.__was=!!document.querySelector('[data-locked]');"
       "window.__mo=new MutationObserver(()=>{const l=!!document.querySelector('[data-locked]'); if(l!==window.__was){window.__log.push((l?'LOCK ':'OPEN ')+((Date.now()-window.__t0)/1000).toFixed(1)); window.__was=l}});"
       "window.__mo.observe(document.body,{subtree:true,childList:true}); 0")

adb('shell', 'svc', 'power', 'stayon', 'true')
adb('shell', 'am', 'force-stop', 'com.android.chrome')
adb('shell', 'am', 'start', '-a', 'android.intent.action.VIEW', '-d', URL, 'com.android.chrome')
time.sleep(8)
adb('forward', 'tcp:9342', 'localabstract:chrome_devtools_remote')
with sync_playwright() as p:
    b = p.chromium.connect_over_cdp('http://127.0.0.1:9342')
    pg = next(x for c in b.contexts for x in c.pages if URL.split('/app')[0] in x.url)
    watch(pg, errors)
    pg.add_init_script("const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q)")
    pg.reload()
    pg.wait_for_selector('[data-quick], [data-net], [data-locked]', timeout=60000)
    if pg.query_selector('[data-locked]'):
        if not finger_until('Use PIN', 8) and pg.query_selector('[data-bio]'):
            pg.click('[data-bio]'); finger_until('Use PIN', 15)
        pg.wait_for_selector('[data-net], [data-quick]', timeout=30000)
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
    opts = pg.eval_on_selector_all('[name=after] option', 'x => x.map(o => o.value)')
    pg.select_option('[name=after]', '1')
    time.sleep(1)
    if not pg.is_checked('[name=pinbio]'):
        pg.click('[name=pinbio]')
        finger_until('Use PIN', 25)
        time.sleep(2)
    ok('PIN set, lock after 1 minute, fingerprint unlock on', pg.is_checked('[name=pinbio]') and pg.input_value('[name=after]') == '1', opts)
    pg.evaluate("location.hash = '#/'")
    pg.wait_for_selector('[data-net]')
    pg.evaluate(LOG)
    b.close()   # stay out of Chrome while away: a test tool attached to the page stops the phone's fingerprint window
# away and back like a person
adb('shell', 'input', 'keyevent', '3')
time.sleep(75)
adb('shell', 'am', 'start', '-n', 'com.android.chrome/com.google.android.apps.chrome.Main')
time.sleep(3)
asked = finger_until('Use PIN', 15)
time.sleep(20)
with sync_playwright() as p:
    b = p.chromium.connect_over_cdp('http://127.0.0.1:9342')
    pg = next(x for c in b.contexts for x in c.pages if URL.split('/app')[0] in x.url)
    ok('back after the lock time: the phone asks for the fingerprint by itself', asked)
    log = pg.evaluate('window.__log')
    print('log', log)
    opens = [x for x in log if x.startswith('OPEN')]
    after = log[log.index(opens[0]) + 1:] if opens else []
    ok('away longer than the lock time: locked, the fingerprint opened it, and it stayed open for 20 seconds', any(x.startswith('LOCK') for x in log) and opens and not after and not pg.query_selector('[data-locked]'), log)
adb('forward', '--remove', 'tcp:9342')
if site:
    adb('reverse', '--remove-all'); site.stop()
finish()
