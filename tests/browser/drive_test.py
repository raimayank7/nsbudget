"""Google Drive backup (12 Dec 2026) with a stand-in for Google (drive_standin.py): nothing reaches Google. Made-up data only.
   Needs a build with a test sign-in ID:  set VITE_DRIVE_CLIENT=test-client  then  npx vite build --outDir dist-drive
   Use: NSB_DIST=<that folder> python -X utf8 drive_test.py chrome [folder for pictures]"""
import os, sys
from flow import *
from drive_standin import Standin

CH = sys.argv[1] if len(sys.argv) > 1 else 'chrome'
SHOTS = sys.argv[2] if len(sys.argv) > 2 else ''
FAKE_APP = "const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q);"
errors = []
g = Standin()


def shot(pg, name):
    if SHOTS:
        pg.screenshot(path=os.path.join(SHOTS, name), full_page=False)


def drive_state(pg):
    return pg.get_attribute('[data-drive]', 'data-drive')


with sync_playwright() as p:
    site = Site(APP)
    b = p.chromium.launch(channel=CH)
    c = b.new_context(viewport={'width': 390, 'height': 844})
    g.attach(c)
    pg = c.new_page()
    watch(pg, errors)
    pg.add_init_script(FAKE_APP)
    pg.goto(site.url('/app/'))
    pg.click('[data-quick]')
    pg.wait_for_selector('[data-net]')
    visit(pg, '/backup', '[data-drive]')
    ok('the Backup screen offers the two choices', drive_state(pg) == 'off' and pg.locator('[data-drive-start]:has-text("Start online backup")').count() == 1 and pg.locator('[data-save-backup]:has-text("Save a copy")').count() == 1)
    ok('no daily or monthly copies on the Backup screen', pg.locator('[data-inside-copies]').count() == 0 and pg.locator('text=Copies kept by themselves').count() == 0)
    shot(pg, 'drive-off.png')

    # --- Cancel on Google's page
    g.deny = True
    pg.click('[data-drive-start]')
    pg.wait_for_url(lambda u: '#/backup' in u and 'state=' not in u, timeout=30000)
    pg.wait_for_selector('[data-drive]')
    js(pg, "document.body.innerText.includes('Online backup was not turned on')", timeout=15000)
    ok('pressing Cancel on Google leaves Drive off, in plain words', drive_state(pg) == 'off')
    g.deny = False

    # --- Sign in
    pg.click('[data-drive-start]')
    pg.wait_for_url(lambda u: '#/backup' in u and 'code=' not in u, timeout=30000)
    auth = [x[1] for x in g.calls if x[0] == 'auth'][-1]
    ok('only the drive.file permission is asked for, with PKCE', auth['scope'] == 'https://www.googleapis.com/auth/drive.file' and auth['code_challenge_method'] == 'S256' and auth['access_type'] == 'offline', auth)
    ok('Google sends the person back to the app start page', auth['redirect_uri'] == site.url('/app/'), auth['redirect_uri'])
    ok("Google's answer is taken out of the address", 'code=' not in pg.url and 'state=' not in pg.url, pg.url)
    js(pg, "document.querySelector('[data-drive]')?.dataset.drive === 'on' && /Last backup/.test(document.querySelector('[data-drive-last]')?.innerText || '')", timeout=30000)
    ok('online backup is on and the first backup is in Drive', g.folder_names() == ['NSBudget backups'] and g.backups() == ['NSBudget backup.nsbudget'], (g.folder_names(), g.backups()))
    ok('the refresh key is not in the page storage', '1//test-refresh' not in pg.evaluate("JSON.stringify(localStorage) + JSON.stringify(sessionStorage)"))
    shot(pg, 'drive-on.png')

    # --- a change does not upload again at once (at most every six hours)
    before = sum(1 for x in g.calls if x[0] == 'drive' and 'upload' in x[1])
    entry(pg, 'spend', '250', category0='Groceries', account='Cash')
    pg.wait_for_timeout(2500)
    after = sum(1 for x in g.calls if x[0] == 'drive' and 'upload' in x[1])
    ok('a change does not send a new copy straight away', after == before, (before, after))

    # --- Back up now replaces the one file, never adds more
    visit(pg, '/backup', '[data-drive-now]')
    pg.click('[data-drive-now]')
    js(pg, "document.body.innerText.includes('Your budget is backed up in Google Drive')", timeout=30000)
    ok('Back up now replaces the backup (still one file)', g.backups() == ['NSBudget backup.nsbudget'] and any(x[1].startswith('PATCH') for x in g.calls if x[0] == 'drive'), g.backups())

    # --- after a reload the one-hour key is gone from memory: the helper gives a fresh one, no Google window
    auths = sum(1 for x in g.calls if x[0] == 'auth')
    pg.goto(site.url('/app/'))
    pg.wait_for_selector('[data-net]', timeout=60000)
    visit(pg, '/backup', '[data-drive-now]')
    pg.click('[data-drive-now]')
    js(pg, "document.body.innerText.includes('Your budget is backed up in Google Drive')", timeout=30000)
    ok("a fresh key comes from the helper, with no Google window", g.refresh_ok >= 1 and sum(1 for x in g.calls if x[0] == 'auth') == auths, g.refresh_ok)

    # --- Bring back from Drive
    pg.click('[data-drive-back]')
    pg.wait_for_selector('[data-drive-restore] button:text-is("Open and check")', timeout=20000)
    pg.locator('[data-drive-restore]').scroll_into_view_if_needed()
    shot(pg, 'drive-open.png')
    pg.click('[data-drive-restore] button:text-is("Open and check")')
    pg.wait_for_selector('[data-drive-restore] [data-found]', timeout=60000)
    ok('Bring back checks the Drive copy and asks before changing anything', pg.locator('[data-drive-restore] button:text-is("Replace this budget")').count() == 1)
    shot(pg, 'drive-bring-back.png')
    pg.click('[data-drive-restore] button:text-is("Close without restoring")')

    # --- a copy this device did not write is never replaced; after bringing it back it can be again
    one = next(i for i, f in g.files.items() if f['name'] == 'NSBudget backup.nsbudget')
    theirs = g.files[one]['bytes']
    g.files[one]['modified'] = '2030-01-01T00:00:00.000Z'
    visit(pg, '/backup', '[data-drive-now]')
    pg.click('[data-drive-now]')
    js(pg, "document.body.innerText.includes('did not make')", timeout=30000)
    ok('another copy in Drive is not overwritten', g.files[one]['bytes'] == theirs and g.files[one]['modified'].startswith('2030'))
    pg.click('[data-drive-back]')
    pg.wait_for_selector('[data-drive-restore] button:text-is("Open and check")', timeout=20000)
    pg.click('[data-drive-restore] button:text-is("Open and check")')
    pg.wait_for_selector('[data-drive-restore] [data-found]', timeout=60000)
    pg.click('[data-drive-restore] button:text-is("Replace this budget")')
    js(pg, "document.body.innerText.includes('The backup was restored')", timeout=60000)
    visit(pg, '/backup', '[data-drive-now]')
    pg.click('[data-drive-now]')
    js(pg, "document.body.innerText.includes('Your budget is backed up in Google Drive')", timeout=30000)
    ok('after bringing it back, Back up now works again', not g.files[one]['modified'].startswith('2030'))

    # --- Google withdrew the access: the person is asked to sign in again
    g.again = True
    pg.goto(site.url('/app/'))
    pg.wait_for_selector('[data-net]', timeout=60000)
    visit(pg, '/backup', '[data-drive-now]')
    pg.click('[data-drive-now]')
    js(pg, "document.querySelector('[data-drive]')?.dataset.drive === 'again' || document.body.innerText.includes('sign in again')", timeout=30000)
    pg.goto(site.url('/app/'))
    pg.wait_for_selector('[data-net]', timeout=60000)
    visit(pg, '/backup', '[data-drive]')
    ok('when Google withdraws access, Sign in again shows', drive_state(pg) == 'again' and pg.locator('[data-drive-start]:has-text("Sign in again")').count() == 1)
    g.again = False

    # --- Stop Drive backup
    pg.click('button:text-is("Stop online backup")')
    pg.click(".ask button:text-is(\"Stop online backup\")")
    js(pg, "document.querySelector('[data-drive]')?.dataset.drive === 'off'", timeout=20000)
    ok('Stop online backup tells Google to forget the access, the backup stays', any(x[0] == 'helper/revoke' for x in g.calls) and g.backups() == ['NSBudget backup.nsbudget'])

    ok('no script errors', not errors, errors)
    b.close()
finish()
