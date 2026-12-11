"""The helper question's Share the video and More › Recommend NSBudget in real Chrome for Android (11 Dec 2026), on the
Android test phone (emulator). Checks that Android's own share menu opens with the 30-second video. Made-up data only.
Use: python -X utf8 android_share_test.py <adb.exe> [device, default emulator-5584] [folder for pictures]"""
import datetime as dt, os, re, subprocess, sys, time
from flow import *

ADB = sys.argv[1]
DEV = sys.argv[2] if len(sys.argv) > 2 else 'emulator-5584'
SHOTS = sys.argv[3] if len(sys.argv) > 3 else ''
if SHOTS: os.makedirs(SHOTS, exist_ok=True)
CDP = 9341
adb = lambda *a: subprocess.run([ADB, '-s', DEV, *a], capture_output=True, text=True, timeout=120)
site = Site(APP)
adb('reverse', 'tcp:%d' % site.port, 'tcp:%d' % site.port)
adb('shell', 'svc', 'power', 'stayon', 'true')
adb('shell', 'am', 'force-stop', 'com.android.chrome')
adb('shell', 'am', 'start', '-a', 'android.intent.action.VIEW', '-d', site.url('/app/'), 'com.android.chrome')
time.sleep(6)
adb('forward', 'tcp:%d' % CDP, 'localabstract:chrome_devtools_remote')
passed = failed = 0
def check(what, cond, extra=''):
    global passed, failed
    if cond: passed += 1
    else: failed += 1; print('FAIL', what, extra)
def shot(name):
    if SHOTS:
        with open(os.path.join(SHOTS, name), 'wb') as f:
            f.write(subprocess.run([ADB, '-s', DEV, 'exec-out', 'screencap', '-p'], capture_output=True, timeout=60).stdout)
def screen_text():
    adb('shell', 'rm', '-f', '/sdcard/ui.xml')
    adb('shell', 'uiautomator', 'dump', '/sdcard/ui.xml')
    x = adb('shell', 'cat', '/sdcard/ui.xml').stdout
    return x, ' | '.join(sorted(set(re.findall(r'text="([^"]+)"', x))))
def share_menu(label):
    time.sleep(4)
    x, words = screen_text()
    pkg = set(re.findall(r'package="([^"]+)"', x))
    shot(label + '.png')
    is_menu = any('intentresolver' in p or p == 'android' for p in pkg) and 'chrome' not in ' '.join(pkg)
    check(label + ': Android share menu opened', is_menu, str(pkg))
    adb('shell', 'input', 'keyevent', 'KEYCODE_BACK')
    time.sleep(2)
    return words

with sync_playwright() as p:
    for i in range(20):   # Chrome opens its debugging connection some seconds after it starts
        try: b = p.chromium.connect_over_cdp('http://127.0.0.1:%d' % CDP); break
        except Exception: time.sleep(3)
    pg = next((x for c in b.contexts for x in c.pages if 'localhost:%d' % site.port in x.url), None)
    check('Chrome for Android opened the test copy', pg is not None)
    pg.add_init_script("const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q)")
    pg.reload()
    pg.evaluate("location.hash = '#/'")
    pg.wait_for_selector('[data-quick], [data-net]', timeout=60000)
    if pg.query_selector('[data-quick]'): pg.click('[data-quick]')
    pg.wait_for_selector('[data-net]', timeout=60000)
    check('share menu exists for files in this Chrome', pg.evaluate("!!navigator.canShare && navigator.canShare({files:[new File(['x'],'a.mp4',{type:'video/mp4'})]})"))
    # pretend NSBudget was opened on 4 earlier days; opening it today makes the fifth
    days = [(dt.date.today() - dt.timedelta(days=d)).isoformat() for d in (4, 3, 2, 1)]
    pg.evaluate("""d => new Promise(res => { const q = indexedDB.open('nsbudget'); q.onsuccess = () => { const t = q.result.transaction('device', 'readwrite');
        t.objectStore('device').put({ key: 'used-days', value: d }); t.oncomplete = () => res(1); }; })""", days)
    pg.reload()
    pg.wait_for_selector('[data-net]', timeout=60000)
    pg.wait_for_selector('dialog[data-helper-ask="ask"]', timeout=15000)
    check('the question opens full screen on Home', pg.evaluate("(()=>{const r=document.querySelector('dialog[data-helper-ask]').getBoundingClientRect();return Math.abs(r.width-innerWidth)<2&&Math.abs(r.height-innerHeight)<2})()"))
    shot('1-question.png')
    pg.click('[data-mood="love"]')
    pg.wait_for_selector('dialog[data-helper-ask="happy"] [data-share-video]')
    shot('2-happy.png')
    pg.click('[data-share-video]')
    words = share_menu('3-share-menu-from-question')
    print('share menu showed:', words[:400])
    check('the question closed after the share menu', pg.locator('dialog[data-helper-ask][open]').count() == 0)
    visit(pg, '/recommend', '.recommend [data-share-video]')
    pg.wait_for_timeout(800)
    shot('4-recommend.png')
    pg.click('.recommend [data-share-video]')
    share_menu('5-share-menu-from-recommend')
    pg.click('[data-share-link]')
    share_menu('6-share-menu-link')
    b.close()
adb('forward', '--remove', 'tcp:%d' % CDP)
adb('reverse', '--remove', 'tcp:%d' % site.port)
print('checks passed', passed, 'failed', failed)
