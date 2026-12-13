"""Phone backups (12 Dec 2026) in real Chrome for Android on the test phone (emulator), with a stand-in for Google
   (drive_standin.py): nothing reaches Google. Made-up data only.
   Checks: no Chrome "Allow this site to edit files?" box, the Backup page has just the two choices (no daily or monthly copies),
   Save a copy puts NSBudget-....nsbudget in Downloads with its real name, Start online backup signs in and puts the backup in
   Drive, Bring back from Drive checks it, and the weekly card offers the same two choices.
   Needs a build with a test sign-in ID (VITE_DRIVE_CLIENT=test-client, see drive_test.py) in NSB_DIST.
   Start the emulator first, then: python -X utf8 android_drive_test.py <adb.exe> [device, default emulator-5584] [folder for pictures]
   Never with a real phone connected."""
import os, re, subprocess, sys, time
from flow import *
from drive_standin import Standin

ADB = sys.argv[1]
DEV = sys.argv[2] if len(sys.argv) > 2 else 'emulator-5584'
SHOTS = sys.argv[3] if len(sys.argv) > 3 else ''
adb = lambda *a: subprocess.run([ADB, '-s', DEV, *a], capture_output=True, text=True, timeout=120)
errors = []
g = Standin()
site = Site(APP)
adb('reverse', 'tcp:%d' % site.port, 'tcp:%d' % site.port)
adb('shell', 'svc', 'power', 'stayon', 'true')
before = set(adb('shell', 'ls', '/sdcard/Download/').stdout.split())
adb('shell', 'am', 'force-stop', 'com.android.chrome')
adb('shell', 'am', 'start', '-a', 'android.intent.action.VIEW', '-d', site.url('/app/'), 'com.android.chrome')
time.sleep(8)
adb('forward', 'tcp:9339', 'localabstract:chrome_devtools_remote')


def shot(name):
    if SHOTS:
        with open(os.path.join(SHOTS, name), 'wb') as f:
            f.write(subprocess.run([ADB, '-s', DEV, 'exec-out', 'screencap', '-p'], capture_output=True, timeout=60).stdout)


def screen_text():
    adb('shell', 'uiautomator', 'dump', '/sdcard/ui.xml')
    return ' | '.join(re.findall(r'text="([^"]+)"', adb('shell', 'cat', '/sdcard/ui.xml').stdout))


def no_file_box(where):
    t = screen_text()
    ok('no Chrome box asking to edit files (%s)' % where, not re.search(r'edit files|Allow this site', t, re.I), t[:200])


with sync_playwright() as p:
    b = p.chromium.connect_over_cdp('http://127.0.0.1:9339')
    pg = next((x for c in b.contexts for x in c.pages if 'localhost:%d' % site.port in x.url), None)
    ok('Chrome for Android opened the test copy', pg is not None)
    g.attach(pg.context)
    # Playwright stops downloads on a browser it connects to; put Chrome back to its normal way, as on a real phone
    pg.context.new_cdp_session(pg).send('Browser.setDownloadBehavior', {'behavior': 'default'})
    watch(pg, errors)
    pg.add_init_script("const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q)")
    pg.reload()
    info = pg.evaluate("({ua: navigator.userAgent, coarse: matchMedia('(pointer: coarse)').matches})")
    ok('real Chrome on Android with touch', 'Android' in info['ua'] and info['coarse'], info)
    pg.wait_for_selector('[data-quick], [data-net]', timeout=60000)
    if pg.query_selector('[data-quick]'):
        pg.click('[data-quick]')
    pg.wait_for_selector('[data-net]', timeout=60000)
    entry(pg, 'spend', '120', category0='Groceries', account='Cash')
    for to in ['/', '/entries', '/reports']:
        visit(pg, to, 'h1')
        pg.wait_for_timeout(4000)
        no_file_box('after opening ' + to)

    # --- the Backup page: just the two choices
    visit(pg, '/backup', '[data-save-backup]')
    ok('the Backup page offers Save a copy and Start online backup', pg.locator('[data-save-backup]:has-text("Save a copy")').count() == 1 and pg.locator('[data-drive-start]:has-text("Start online backup")').count() == 1)
    ok('no daily or monthly copies, no folder part', pg.locator('[data-inside-copies]').count() == 0 and pg.locator('text=Copies kept by themselves').count() == 0 and pg.locator('text=Choose a folder').count() == 0)
    shot('phone-backup-two-choices.png')

    # --- Save a copy: a real download with the real name
    pg.click('[data-save-backup]')
    js(pg, "document.body.innerText.includes('Saved in Downloads as NSBudget-')", timeout=15000)
    ok('NSBudget says where the file went', True)
    time.sleep(5)
    t = screen_text()
    new = sorted(set(adb('shell', 'ls', '/sdcard/Download/').stdout.split()) - before)
    ok('Save a copy puts NSBudget-....nsbudget in Downloads', any(re.fullmatch(r'NSBudget-[\d-]+\.nsbudget', n) for n in new), new)
    ok('no "download failed"', 'failed' not in t.lower(), t[:200])
    shot('phone-save-a-copy.png')

    # --- Start online backup
    pg.click('[data-drive-start]')
    pg.wait_for_url(lambda u: '#/backup' in u and 'code=' not in u, timeout=60000)
    js(pg, "document.querySelector('[data-drive]')?.dataset.drive === 'on' && /Last backup/.test(document.querySelector('[data-drive-last]')?.innerText || '')", timeout=60000)
    ok('online backup is on and the backup is in Drive', g.backups() == ['NSBudget backup.nsbudget'], g.backups())
    no_file_box('after online backup')
    shot('phone-online-backup-on.png')
    pg.click('[data-drive-back]')
    pg.wait_for_selector('[data-drive-restore] button:text-is("Open and check")', timeout=30000)
    pg.click('[data-drive-restore] button:text-is("Open and check")')
    pg.wait_for_selector('[data-drive-restore] [data-found]', timeout=60000)
    ok('Bring back from Drive checks the backup and asks first', pg.locator('[data-drive-restore] button:text-is("Replace this budget")').count() == 1)
    shot('phone-bring-back-drive.png')
    pg.click('[data-drive-restore] button:text-is("Close without restoring")')

    # --- the weekly card, with online backup off and nothing backed up for 8 days
    pg.click('button:text-is("Stop online backup")')
    pg.click('.ask button:text-is("Stop online backup")')
    js(pg, "document.querySelector('[data-drive]')?.dataset.drive === 'off'", timeout=20000)
    pg.evaluate("""() => { localStorage.removeItem('nsbudget-sent-out'); localStorage.removeItem('nsbudget-send-snooze');
      localStorage.setItem('nsbudget-backup-since', new Date(Date.now() - 8 * 864e5).toISOString()); }""")
    pg.evaluate("""() => new Promise((ok) => { const r = indexedDB.open('nsbudget'); r.onsuccess = () => { const t = r.result.transaction('device', 'readwrite');
      const s = t.objectStore('device'); const q = s.get('backup-status'); q.onsuccess = () => { const v = q.result; if (v) { v.value.lastFile = null; v.value.lastDrive = null; s.put(v); } };
      t.oncomplete = () => { r.result.close(); ok(); }; }; })""")
    pg.reload()
    pg.evaluate("location.hash = '#/'")
    pg.wait_for_selector('[data-net]', timeout=60000)
    pg.wait_for_selector('[data-send-out]', timeout=20000)
    ok('Home shows the weekly card with the two choices', pg.locator('[data-send-drive-start]').count() == 1 and pg.locator('[data-send-out] [data-send-now]:has-text("Save a copy")').count() == 1)
    pg.locator('[data-send-out]').scroll_into_view_if_needed()
    shot('phone-weekly-card.png')
    pg.click('[data-send-not-now]')
    ok('Not now puts the card away', pg.locator('[data-send-out]').count() == 0)
    no_file_box('end')
    ok('no script errors', not errors, errors)
finish()
