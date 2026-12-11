"""Backups, restore, folder copies, the PIN, and speed with 50,000 entries. Made-up data only.
   First make the big backup:  NSB_BIG=<file> npx vitest run tests/big.test.ts
   Use: python -X utf8 safe_test.py chrome <big file>   (or msedge)"""
import re, sys, tempfile
from flow import *

CH, BIG = sys.argv[1], sys.argv[2]
errors, profiles = [], Profiles()
work = tempfile.mkdtemp(prefix='nsb-files-')
site = Site(APP)
BACK = 'section:has(#b3)'
SKIP = "(()=>{if(!window.realNow){window.realNow=Date.now.bind(Date);window.skip=0;Date.now=()=>realNow()+skip}return 1})()"


def choose(pg, how, secret, f):
    """Opens and checks a backup. Returns the problem, if there is one."""
    pg.set_input_files('[name=backup]', f)
    pg.wait_for_timeout(400)
    if pg.query_selector('[name=by]'):
        pg.select_option('[name=by]', how)
        if how == 'keyfile':
            pg.set_input_files('[name=keyfile]', secret)
        else:
            pg.fill('[name=secret]', secret)
    pg.click(B('Open and check'))
    js(pg, "document.querySelector('[data-found]') || [...document.querySelectorAll('[data-problem]')].some(x => x.textContent)", timeout=90000)
    return '' if pg.query_selector('[data-found]') else ' '.join(pg.locator('[data-problem]').all_inner_texts()).strip()


def make_backup(pg, to):
    visit(pg, '/backup', BACK)
    with pg.expect_download(timeout=90000) as d:
        pg.click('[data-save-backup]')
    d.value.save_as(to)
    js(pg, "document.querySelector('[data-waiting]').dataset.waiting === '0'", timeout=90000)


def hide(pg, on):
    pg.evaluate("on=>{Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>on?'hidden':'visible'});document.dispatchEvent(new Event('visibilitychange'))}", on)
    pg.wait_for_timeout(200)


def type_pin(pg, pin):
    pg.fill('[name=pin]', pin)
    pg.wait_for_timeout(400)
    if pg.query_selector('[data-locked]') and not pg.query_selector('[data-busy]') and pg.input_value('[name=pin]'): pg.click('button:text-is("Open")')   # a typed PIN opens by itself when complete
    js(pg, "!document.querySelector('[data-locked]') || (!document.querySelector('[data-busy]') && document.querySelector('[data-problem]').textContent)", timeout=20000)


def locked(pg):
    return bool(pg.query_selector('[data-locked]'))


with sync_playwright() as p:
    try:
        # --- set up backups and a PIN during setup
        c, pg = installed(p, profiles, 'a', site.url('/app/'), CH, errors)
        step(pg, 'start')
        pg.click(B('Choose my own setup'))
        pg.click('button:text-is("Next")')
        pg.locator('[name=balance]').first.fill('1000')
        pg.click('button:text-is("Next")')
        pg.click(B('Make my budget'))
        step(pg, 'backup')
        pg.click(B('Later'))
        pg.wait_for_selector('[data-net]')
        visit(pg, '/settings/all', '#s2')
        ok('a PIN can be set without a backup password (screen lock for everyone, 5 Dec 2026)', pg.query_selector(B('Set a PIN')) is not None)
        visit(pg, '/backup', '[data-save-backup]')
        pg.click('[data-add-password]')
        pg.fill('[name=pass]', 'short1')
        pg.fill('[name=again]', 'short1')
        pg.click(B('Lock my backups'))
        js(pg, "document.querySelector('section:has(#b5) [data-problem]').textContent")
        a = pg.inner_text('section:has(#b5) [data-problem]')
        pg.fill('[name=pass]', PASS)
        pg.click(B('Lock my backups'))
        js(pg, "document.querySelector('section:has(#b5) [data-problem]').textContent.includes('different')")
        ok('a short password, or two that are different, is refused', 'at least 8' in a)
        key = work + '/test.nsbkey'
        code = make_keys(pg, key_to=key)
        ok('the recovery code must be saved before finishing', re.fullmatch(r'(\w{4}-){8}\w{4}', code))
        visit(pg, '/settings/all', '#s2')
        pg.click(B('Set a PIN'))
        for pin, again, want in (('1234', '1234', 'easy to guess'), ('12', '12', '4 to 12'), ('2580', '2581', 'different')):
            pg.fill('[name=newpin]', pin)
            pg.fill('[name=newpin2]', again)
            pg.click(B('Save PIN'))
            js(pg, "t => document.querySelector('section:has(#s2) [data-problem]').textContent.includes(t)", want)
        ok('easy, short and different PINs are refused', True)
        pg.fill('[name=newpin]', '2580')
        pg.fill('[name=newpin2]', '2580')
        pg.select_option('[name=after]', '1')
        pg.click(B('Save PIN'))
        pg.wait_for_selector('[data-pin-code] code', timeout=20000)
        pincode = pg.inner_text('[data-pin-code] code')
        ok('setting a PIN shows a recovery code to write down', re.fullmatch(r'(\w{4}-){3}\w{4}', pincode), pincode)
        pg.click(B('I have written it down'))
        js(pg, "!document.querySelector('[name=newpin]') && !document.querySelector('[data-pin-code]')", timeout=20000)
        kept = pg.evaluate("""new Promise(r=>{const q=indexedDB.open('nsbudget');q.onsuccess=()=>{const g=q.result.transaction('device').objectStore('device').get('backup-keys');g.onsuccess=()=>{q.result.close();r(g.result.value.slots.map(s=>[s.by,s.key.extractable,s.key.usages.join()]))}}})""")
        ok('the saved backup keys cannot be read out and can only lock files', kept == [[x, False, 'encrypt'] for x in ('passphrase', 'recovery', 'keyfile')], kept)
        entry(pg, 'spend', '250', 'SECRET-WORD', category0='Groceries', account='Cash')

        # --- make a backup
        bak = work + '/test.nsbudget'
        make_backup(pg, bak)
        raw = open(bak, 'rb').read()
        ok('the backup is encrypted', raw.startswith(b'NSBUDGET1\n') and b'SECRET-WORD' not in raw and code.encode() not in raw, '%d bytes' % len(raw))
        ok('one press saves the backup and counts it as backed up', pg.inner_text('[data-last-file]') != 'None yet')
        ok('a check opens the backup without changing anything', choose(pg, 'passphrase', PASS, bak) == '' and 'All checks passed' in pg.inner_text('[data-found]'), pg.inner_text('[data-found]').split('\n')[0])
        pg.click(B('Close without restoring'))

        # --- PIN: locks when reopened, and hides everything
        c.close()
        c, pg = installed(p, profiles, 'a', site.url('/app/'), CH, errors)
        pg.wait_for_selector('[data-locked]')
        pg.wait_for_timeout(800)
        ok('the app opens locked, with no budget details on the page', not pg.query_selector('[data-net]') and not pg.query_selector('.shell') and 'Groceries' not in pg.content() and 'Home budget' not in pg.content())
        type_pin(pg, '9999')
        a = pg.inner_text('[data-problem]')
        type_pin(pg, '2580')
        pg.wait_for_selector('[data-net]')
        ok('a wrong PIN is refused and the right one opens the budget', 'not right' in a and home(pg)[0] == 75000)
        visit(pg, '/new', '[name=tab]')
        pg.fill('[name=amount]', '77')
        pg.fill('[name=note]', 'Half-typed while locking')
        pg.evaluate(SKIP)
        pg.evaluate('skip += 50000')
        pg.wait_for_timeout(5500)
        a = locked(pg)
        pg.evaluate('skip += 70000')
        pg.wait_for_selector('[data-locked]', timeout=12000)
        hidden = pg.evaluate("(()=>{const s=document.querySelector('.shell').parentElement;return s.hidden&&s.inert&&!document.querySelector('[name=note]').offsetParent&&document.activeElement.name==='pin'})()")
        ok('it locks after 1 minute without use, not before, and the page is hidden', not a and hidden, pg.evaluate("(()=>{const s=document.querySelector('.shell').parentElement;return [s.hidden,s.inert,!!document.querySelector('[name=note]').offsetParent,document.activeElement.name||document.activeElement.tagName]})()"))
        type_pin(pg, '2580')
        js(pg, "!document.querySelector('[data-locked]')")
        ok('what was typed is still there after unlocking, and the cursor goes back to it', pg.input_value('[name=note]') == 'Half-typed while locking' and pg.evaluate('document.activeElement.name') == 'note')
        pg.click('[name=account]')
        pg.wait_for_selector('dialog[open]')
        hide(pg, True)
        covered = pg.evaluate("getComputedStyle(document.querySelector('dialog')).visibility") == 'hidden'
        hide(pg, False)
        pg.evaluate('skip += 70000')
        pg.wait_for_selector('[data-locked]', timeout=12000)
        ok('an open list is covered, then closes when the app locks', covered and not pg.query_selector('dialog[open]'))
        type_pin(pg, '2580')
        js(pg, "!document.querySelector('[data-locked]')")
        ok('the PIN still works after a list was open, and the typing is kept', pg.input_value('[name=note]') == 'Half-typed while locking')
        hide(pg, True)
        a = bool(pg.query_selector('[data-cover]')) and not locked(pg)
        hide(pg, False)
        b1 = not pg.query_selector('[data-cover]') and not locked(pg)
        pg.evaluate('skip -= 600000')
        pg.mouse.click(5, 5)
        pg.wait_for_selector('[data-locked]', timeout=8000)
        ok('the screen is covered when the app is out of sight, and a clock set back locks it', a and b1)
        type_pin(pg, '2580')
        js(pg, "!document.querySelector('[data-locked]')")
        pg.click('button:text-is("Cancel")')
        pg.wait_for_selector('[name=tab]', state='detached')
        visit(pg, '/settings/all', '[name=after]')
        pg.select_option('[name=after]', '0')
        pg.wait_for_timeout(400)
        hide(pg, True)
        hide(pg, False)
        ok('"When I leave the app" locks straight away', locked(pg))

        # --- too many wrong tries, also after closing the app
        for i in range(4):
            type_pin(pg, '111%d' % i)
        c.close()
        c, pg = installed(p, profiles, 'a', site.url('/app/'), CH, errors)
        pg.wait_for_selector('[data-locked]')
        type_pin(pg, '8888')
        js(pg, "document.querySelector('[data-problem]').textContent.includes('Too many')")
        a = pg.is_disabled('button:text-is("Open")')
        c.close()
        c, pg = installed(p, profiles, 'a', site.url('/app/'), CH, errors)
        pg.wait_for_selector('[data-locked]')
        js(pg, "document.querySelector('[data-problem]').textContent.includes('Too many')")
        ok('after 5 wrong tries there is a wait, even after closing the app', a and pg.is_disabled('button:text-is("Open")'), pg.inner_text('[data-problem]'))

        # --- forgotten PIN: the PIN's own recovery code is offered first, the backup password second
        pg.click(B('Forgot your PIN?'))
        pg.wait_for_selector('[name=pinrec]')
        pg.fill('[name=pinrec]', 'AAAA-AAAA-AAAA-AAAA')
        pg.click('button:text-is("Open")')
        js(pg, "document.querySelector('[data-problem]').textContent")
        ok('a wrong PIN recovery code does not open the app', not pg.query_selector('.shell'))
        pg.click(B('Use the backup password instead'))
        pg.select_option('[name=by]', 'recovery')
        pg.fill('[name=secret]', code[:-1] + ('7' if code[-1] != '7' else '8'))
        pg.click('button:text-is("Open")')
        js(pg, "document.querySelector('[data-problem]').textContent")
        a = not pg.query_selector('.shell')
        pg.fill('[name=secret]', code.lower())
        pg.click('button:text-is("Open")')
        pg.wait_for_selector('[data-net]', timeout=20000)
        toast(pg, 'PIN was removed')
        ok('the recovery code opens the app and removes a forgotten PIN, and a wrong code does not', a and home(pg)[0] == 75000)
        visit(pg, '/settings/all', 'text=Set a PIN')
        pg.click(B('Set a PIN'))
        pg.fill('[name=newpin]', '4826')
        pg.fill('[name=newpin2]', '4826')
        pg.click(B('Save PIN'))
        pg.wait_for_selector('[data-pin-code] code', timeout=20000)
        pg.click(B('I have written it down'))
        toast(pg, 'The PIN is set')
        pg.click(B('Remove PIN'))
        pg.fill('[name=oldpin]', '0001')
        pg.click('button.main:has-text("Remove PIN")')
        js(pg, "[...document.querySelectorAll('[data-problem]')].some(x => x.textContent.includes('not right'))")
        pg.fill('[name=oldpin]', '4826')
        pg.click('button.main:has-text("Remove PIN")')
        toast(pg, 'The PIN was removed')
        ok('removing the PIN needs the current PIN', bool(pg.wait_for_selector(B('Set a PIN'))))

        # --- folder copies, using the browser's own private folder as a stand-in
        pg.evaluate("(()=>{window.showDirectoryPicker=async()=>{const r=await navigator.storage.getDirectory();return r.getDirectoryHandle('copies',{create:true})};return 1})()")
        visit(pg, '/', '[data-income]')
        visit(pg, '/backup', BACK)
        pg.click(B('Choose a folder'))
        toast(pg, 'first copy')
        names = "navigator.storage.getDirectory().then(r=>r.getDirectoryHandle('copies')).then(d=>d.getDirectoryHandle('NSBudget')).then(async d=>{const o=[];for await(const [n,h] of d)o.push([n,(await h.getFile()).size]);return o.sort()})"
        files = pg.evaluate(names)
        outside = pg.evaluate("navigator.storage.getDirectory().then(r=>r.getDirectoryHandle('copies')).then(async d=>{const o=[];for await(const [n,h] of d)o.push(n+':'+h.kind);return o})")
        ok('copies go only into its own NSBudget folder inside the chosen one', outside == ['NSBudget:directory'], outside)
        ok('a folder gets one copy for the day and one for the month', len(files) == 2 and all(re.fullmatch(r'NSBudget-(Sun|Mon|Tue|Wed|Thu|Fri|Sat|\d{4}-\d\d)\.nsbudget', f[0]) and f[1] > 500 for f in files), files)
        copy = pg.evaluate("n=>navigator.storage.getDirectory().then(r=>r.getDirectoryHandle('copies')).then(d=>d.getDirectoryHandle('NSBudget')).then(d=>d.getFileHandle(n)).then(h=>h.getFile()).then(f=>f.arrayBuffer()).then(b=>[...new Uint8Array(b)])", files[0][0])
        open(work + '/copy.nsbudget', 'wb').write(bytes(copy))
        ok('the folder copy can be opened', choose(pg, 'keyfile', key, work + '/copy.nsbudget') == '')
        pg.click(B('Close without restoring'))

        # --- new keys
        pg.click(B('Change the password'))
        new_pass = PASS + ' new one'
        pg.locator('section:has(#b5) [name=pass]').fill(new_pass)
        pg.locator('section:has(#b5) [name=again]').fill(new_pass)
        pg.click('section:has(#b5) button:has-text("Lock my backups")')
        pg.wait_for_selector('[data-recovery]', timeout=60000)
        pg.check('[name=kept]')
        pg.click('button:text-is("Finish")')
        toast(pg, 'locked with this password')
        bak2 = work + '/new.nsbudget'
        make_backup(pg, bak2)
        a = choose(pg, 'passphrase', PASS, bak2)
        b1 = choose(pg, 'passphrase', new_pass, bak2)
        pg.click(B('Close without restoring'))
        b2 = choose(pg, 'passphrase', PASS, bak)
        pg.click(B('Close without restoring'))
        ok('new backups need the new passphrase, and old ones still need the old passphrase', 'does not open' in a and b1 == '' and b2 == '', a)
        c.close()

        # --- restore on new devices, all three ways
        for how, secret in (('passphrase', PASS), ('recovery', code.lower().replace('-', ' ')), ('keyfile', key)):
            c, pg = installed(p, profiles, how, site.url('/app/'), CH, errors)
            step(pg, 'start')
            pg.click(B('Restore a backup'))
            problem = choose(pg, how, secret, bak)
            pg.click(B('Use this budget'))
            step(pg, 'backup')
            pg.click(B('Later'))
            pg.wait_for_selector('[data-net]')
            good = home(pg)[0] == 75000 and problem == ''
            visit(pg, '/entries', '[data-entry]')
            ok('a new device can restore with the ' + how, good and 'SECRET-WORD' in pg.inner_text('main'))
            if how != 'keyfile':
                c.close()

        # --- bad files never change the budget
        bad = bytearray(raw)
        bad[len(bad) // 2] ^= 1
        open(work + '/bad.nsbudget', 'wb').write(bad)
        open(work + '/cut.nsbudget', 'wb').write(raw[:-100])
        open(work + '/other.nsbudget', 'wb').write(b'hello')
        visit(pg, '/backup', BACK)
        t = [choose(pg, 'passphrase', PASS + 'x', bak)]
        for f in ('bad', 'cut', 'other'):
            pg.wait_for_timeout(100)
            t.append(choose(pg, 'passphrase', PASS, work + '/%s.nsbudget' % f))
        ok('a wrong passphrase, or a changed, cut or wrong file is refused', 'does not open' in t[0] and all(t[1:]) and home(pg)[0] == 75000, t)

        # --- 50,000 entries
        visit(pg, '/backup', BACK)
        s = time.time()
        problem = choose(pg, 'passphrase', PASS, BIG)
        opened = time.time() - s
        found = pg.inner_text('[data-found]').split('\n')[0]
        s = time.time()
        pg.click(B('Replace this budget'))
        js(pg, "document.querySelector('[data-toast]').textContent.includes('was restored')", timeout=120000)
        ok('50,000 entries are restored', problem == '' and '50,000' in found, '%s Opened in %.1f s, restored in %.1f s, file %d KB' % (found, opened, time.time() - s, os.path.getsize(BIG) // 1024))
        big = home(pg)
        pg.wait_for_selector('[data-safety]') if pg.evaluate("location.hash==='#/backup'") else visit(pg, '/backup', '[data-safety]')
        pg.click(B('Undo the restore'))
        pg.click(B('Bring it back'))
        toast(pg, 'earlier budget is back')
        a = home(pg)[0]
        visit(pg, '/backup', '[data-safety]')
        waiting = int(pg.get_attribute('[data-waiting]', 'data-waiting')) if pg.query_selector('[data-waiting]') else -1
        pg.click(B('Undo the restore'))
        pg.click(B('Bring it back'))
        js(pg, "document.querySelector('[data-safety]').innerText.includes('Home budget')", timeout=90000)
        pg.wait_for_timeout(1500)
        ok('a restore can be undone, and then switched back', a == 75000 and home(pg) == big, big)

        def timed(name, job, limit):
            s = time.time()
            job()
            t = time.time() - s
            ok('%s with 50,000 entries' % name, t < limit, '%.2f s' % t)

        timed('Home opens', lambda: (visit(pg, '/', '[data-income]'), js(pg, "document.querySelectorAll('[data-entry]').length === 5")), 2)
        timed('spending appears on Home', lambda: (visit(pg, '/', '[data-spent]')), 2.5)
        year = pg.evaluate("new Date().getFullYear()")
        timed('a report of one year opens', lambda: (visit(pg, '/reports?by=year&at=%d-01-01' % year, '[data-share], .report-grid .empty')), 4)
        timed('a report of every entry opens', lambda: (visit(pg, '/reports?by=dates&from=1950-01-01&to=2199-12-31', '[data-share]')), 8)
        timed('it can be shown by shop', lambda: (pg.click('[name=group][value=payee]'), js(pg, "document.querySelector('[name=group][value=payee]').checked")), 8)
        timed('the entries page opens', lambda: (visit(pg, '/entries', '[data-entry]'), js(pg, "document.querySelectorAll('[data-entry]').length === 50")), 2)
        timed('Show more works', lambda: (pg.click(B('Show more')), js(pg, "document.querySelectorAll('[data-entry]').length === 100")), 2)
        timed('searching for one old entry works', lambda: (pg.fill('[name=search]', 'made-up 12345'), js(pg, "document.querySelectorAll('[data-entry]').length === 1 && document.querySelector('[data-entry]').innerText.includes('entry 12345')")), 5)
        visit(pg, '/accounts', '[data-account]')
        timed('an account with about 37,000 entries opens', lambda: (pg.click('[data-name="Test bank"]'), js(pg, "document.querySelectorAll('[data-entry]').length === 50")), 6)
        timed('budgets with 10 years of carry-over open', lambda: (visit(pg, '/budgets', '[data-budget]'), js(pg, "document.querySelectorAll('[data-budget]').length === 13")), 3)
        timed('10 years of bills open', lambda: visit(pg, '/bills', '[data-late], [data-next]'), 3)
        timed('the calendar opens', lambda: (visit(pg, '/calendar', '[data-day]'), js(pg, "document.querySelectorAll('[data-day]').length > 27")), 3)
        visit(pg, '/entries', '[name=search]')
        pg.click('summary:has-text("Filters")')
        pg.fill('[name=fleast]', '50000')
        timed('finding large amounts with a filter works', lambda: js(pg, "[...document.querySelectorAll('[data-entry]')].length === 50 && [...document.querySelectorAll('[data-entry]')].every(x => x.innerText.includes('50,000.00'))"), 5)
        timed('adding an entry works', lambda: entry(pg, 'spend', '9', 'New one', category0='Category 1', account='Cash'), 4)
        now = home(pg)
        ok('its totals are right', now[0] == big[0] - 900, now)
        visit(pg, '/settings/all', B('Check now'))
        timed('checking every total works', lambda: (pg.click(B('Check now')), pg.wait_for_selector('[data-totals]:has-text("All totals are right")', timeout=30000)), 12)
        timed('the history opens', lambda: visit(pg, '/history', '[data-batch]'), 3)
        big2 = work + '/big2.nsbudget'
        timed('making and checking a backup works', lambda: make_backup(pg, big2), 20)
        c.close()
        c, pg = installed(p, profiles, 'keyfile', site.url('/app/'), CH, errors)
        timed('the app starts again', lambda: pg.wait_for_selector('[data-income]'), 5)

        # --- closed in the middle of a restore: either all old or all new, never a mix
        new_state, seen, mixed = None, {'old': 0, 'new': 0}, []
        visit(pg, '/backup', BACK)
        choose(pg, 'passphrase', PASS, BIG)
        pg.click(B('Replace this budget'))
        toast(pg, 'was restored')
        new_state = home(pg)
        for i, delay in enumerate((0, 500, 1500, 3000, 5000, 8000, 12000, 15000, 20000, None)):
            if home(pg) == new_state:
                entry(pg, 'spend', '3%d' % i, 'Only in the old budget', category0='Category 2', account='Cash')
            old_state = home(pg)
            visit(pg, '/backup', BACK)
            choose(pg, 'passphrase', PASS, BIG)
            pg.click(B('Replace this budget'))
            if delay is None:
                toast(pg, 'was restored')
            else:
                pg.wait_for_timeout(delay)
            c.close()
            c, pg = installed(p, profiles, 'keyfile', site.url('/app/'), CH, errors)
            pg.wait_for_selector('[data-income]', timeout=30000)
            now = home(pg)
            visit(pg, '/settings/all', B('Check now'))
            pg.click(B('Check now'))
            right = 'All totals are right' in pg.wait_for_selector('[data-totals]', timeout=30000).inner_text()
            if now == old_state and right:
                seen['old'] += 1
            elif now == new_state and right:
                seen['new'] += 1
            else:
                mixed.append((delay, now, right))
        ok('closing the app during a restore never leaves a mixed budget (10 tries)', not mixed and sum(seen.values()) == 10 and min(seen.values()) > 0, (seen, mixed))
        c.close()
        ok('no errors in the pages', not errors, errors[:5])
    except Exception as e:
        ok('the test ran to the end', False, str(e)[:900])
        try:
            pg.screenshot(path=tempfile.gettempdir() + '/nsb-failed.png')
            print('  at', pg.evaluate('location.hash'), errors[:3])
        except Exception:
            pass
    finally:
        site.stop()
        profiles.clean()
        shutil.rmtree(work, ignore_errors=True)
finish()
