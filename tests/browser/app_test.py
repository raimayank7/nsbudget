"""NSBudget test app: install only, offline, updates, 50,000 entries, encrypted backup and restore, one window."""
import os, re, shutil, sys, tempfile
from common import *

CH = sys.argv[1] if len(sys.argv) > 1 else 'chrome'
PASS = 'four random words रुपया here'
errors, profiles = [], Profiles()
work = tempfile.mkdtemp(prefix='nsb-files-')
v1 = work + '/site'
shutil.copytree(APP, v1)
site = Site(v1)
total = lambda pg: int(pg.get_attribute('[data-total]', 'data-total'))
note = lambda pg: pg.inner_text('[data-note]')
DBS = "indexedDB.databases().then(d=>d.map(x=>x.name))"


def ready(pg):
    js(pg, "document.querySelector('[data-offline]')?.dataset.offline", timeout=20000)
    return pg.get_attribute('[data-offline]', 'data-offline')


def add(pg, amount, text):
    n = total(pg)
    pg.fill('section:has(#add) [name=amount]', amount)
    pg.fill('section:has(#add) [name=note]', text)
    pg.click('section:has(#add) button[type=submit]')
    js(pg, 'n => +document.querySelector("[data-total]").dataset.total === n', arg=n + 1)


with sync_playwright() as p:
    try:
        # --- install only
        b = p.chromium.launch(channel=CH)
        pg = b.new_page()
        watch(pg, errors)
        pg.goto(site.url('/'))
        ok('website page opens without the app', pg.inner_text('h1') == 'NSBudget test' and pg.evaluate('document.scripts.length') == 0)
        pg.goto(site.url('/app/'))
        pg.wait_for_selector('text=How to install')
        pg.wait_for_selector('text=ready for offline use', timeout=20000)
        ok('a normal browser tab shows install steps and makes no budget', pg.evaluate(DBS) == [] and not pg.query_selector('[data-total]'))
        ok('the budget code is not run in a tab', not pg.evaluate("performance.getEntriesByType('resource').some(r=>/\\/App-/.test(r.name)&&r.initiatorType==='script')"))
        b.close()

        # --- installed-style window
        c, pg = installed(p, profiles, 'a', site.url('/app/'), CH, errors)
        mode = pg.evaluate("['standalone','window-controls-overlay','minimal-ui','browser'].filter(m=>matchMedia('(display-mode: '+m+')').matches).join()")
        ok('an app window opens the budget', bool(pg.wait_for_selector('[data-total]', timeout=15000)), 'browser says: ' + mode)
        ver = ready(pg)
        ok('says ready offline only after checking the saved files', len(ver) == 12, ver)
        add(pg, '1,234.50', 'First entry')
        ok('an entry is saved and the balance is right', pg.inner_text('[data-account=cash]') == '-₹1,234.50', pg.inner_text('[data-account=cash]'))
        pg.fill('section:has(#add) [name=amount]', '12.345')
        pg.click('section:has(#add) button[type=submit]')
        ok('a wrong amount is refused', 'amount above 0' in pg.inner_text('section:has(#add) [role=alert]') and total(pg) == 1)

        # --- one window
        pg2 = c.new_page()
        pg2.add_init_script("const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q)")
        pg2.goto(site.url('/app/'))
        ok('a second window cannot make changes', bool(pg2.wait_for_selector('text=open in another window')) and not pg2.query_selector('[data-total]'))
        pg2.close()
        c.close()

        # --- offline
        site.stop()
        c, pg = installed(p, profiles, 'a', site.url('/app/'), CH, errors)
        ok('opens with the web server off after the browser was fully closed', bool(pg.wait_for_selector('[data-total]', timeout=15000)) and total(pg) == 1)
        add(pg, '500', 'Added offline')
        pg.click('button:has-text("Open Companion")')
        ok('the Companion part also opens offline', bool(pg.wait_for_selector("text=Scan the Companion's code")))
        c.close()
        site.start()

        # --- a damaged update is not used, a good one waits
        app_file = next(f for f in os.listdir(v1 + '/app/assets') if f.startswith('App-'))
        sw = open(v1 + '/app/sw.js', encoding='utf-8').read()
        import hashlib
        body = open(v1 + '/app/assets/' + app_file, 'rb').read() + b'\n// version two\n'
        old_hash = hashlib.sha256(open(v1 + '/app/assets/' + app_file, 'rb').read()).hexdigest()
        open(v1 + '/app/assets/' + app_file, 'wb').write(body)
        open(v1 + '/app/sw.js', 'w', encoding='utf-8').write(sw.replace(old_hash, hashlib.sha256(body).hexdigest()).replace(ver, 'aaaabbbbcccc'))
        site.damage = app_file
        c, pg = installed(p, profiles, 'a', site.url('/app/'), CH, errors)
        pg.wait_for_selector('[data-total]')
        pg.wait_for_timeout(3000)
        ok('a damaged update is refused and the old version keeps working', not pg.query_selector('text=An update is ready') and ready(pg) == ver and total(pg) == 2)
        ok('nothing from the damaged update is left', pg.evaluate('caches.keys()') == ['nsbudget-app-' + ver], pg.evaluate('caches.keys()'))
        site.damage = None
        pg.evaluate("navigator.serviceWorker.getRegistration('./').then(r=>r.update()).then(()=>1)")
        pg.wait_for_selector('text=An update is ready', timeout=20000)
        pg.fill('section:has(#add) [name=note]', 'Half-typed note')
        pg.wait_for_timeout(1500)
        ok('a good update waits and does not disturb typing', pg.input_value('section:has(#add) [name=note]') == 'Half-typed note' and ready(pg) == ver)
        with pg.expect_navigation():
            pg.click('button:has-text("Use the update")')
        pg.wait_for_selector('[data-total]')
        js(pg, "document.querySelector('[data-offline]')?.dataset.offline === 'aaaabbbbcccc'", timeout=20000)
        ok('the update works after choosing it, and entries stay', total(pg) == 2 and pg.evaluate('caches.keys()') == ['nsbudget-app-aaaabbbbcccc'])

        # --- 50,000 entries
        pg.click('button:has-text("Add 50,000 made-up entries")')
        js(pg, "document.querySelector('[data-test-note]').textContent.startsWith('Added')", timeout=90000)
        js(pg, '+document.querySelector("[data-total]").dataset.total === 50002')
        ok('50,000 entries are saved', True, pg.inner_text('[data-test-note]') + ' ' + pg.inner_text('[data-total]').split('.')[-2])
        add(pg, '7', 'After 50,000')
        before = pg.inner_text('section:has(#accounts)')

        # --- backups
        pg.fill('[name=pass]', 'too short')
        pg.fill('[name=again]', 'too short')
        pg.click('button:has-text("Set up backups")')
        js(pg, "document.querySelector('[data-problem]').textContent")
        ok('a short passphrase is refused', 'at least 12' in pg.inner_text('[data-problem]'))
        pg.fill('[name=pass]', PASS)
        pg.fill('[name=again]', PASS)
        pg.click('button:has-text("Set up backups")')
        code = pg.wait_for_selector('[data-recovery]', timeout=60000).inner_text().strip()
        ok('recovery code is shown once, and Finish waits until it is saved', re.fullmatch(r'(\w{4}-){8}\w{4}', code) and pg.is_disabled('button:has-text("Finish")'), note(pg))
        with pg.expect_download() as d:
            pg.click('button:has-text("Save key file")')
        key = work + '/test.nsbkey'
        d.value.save_as(key)
        pg.check('text=I saved the recovery code')
        pg.click('button:has-text("Finish")')
        pg.wait_for_selector('button:has-text("Make a backup")')
        with pg.expect_download() as d:
            pg.click('button:has-text("Make a backup")')
        bak = work + '/test.nsbudget'
        d.value.save_as(bak)
        raw = open(bak, 'rb').read()
        ok('a backup of 50,003 entries is encrypted', raw.startswith(b'NSBUDGET1\n') and b'Made-up' not in raw and b'First entry' not in raw and code.encode() not in raw, note(pg))
        kept = pg.evaluate("""new Promise(r=>{const q=indexedDB.open('nsbudget-test');q.onsuccess=()=>{const g=q.result.transaction('keys').objectStore('keys').get('backup');g.onsuccess=()=>r(g.result.value.slots.map(s=>[s.by,s.key.extractable,s.key.usages.join()]))}})""")
        ok('the keys on this device cannot be read out and can only lock files', kept == [['passphrase', False, 'encrypt'], ['recovery', False, 'encrypt'], ['keyfile', False, 'encrypt']], kept)
        c.close()

        # --- restore on another device, all three ways
        def choose(pg, how, secret, f=bak):
            pg.set_input_files('[name=backup]', f)
            pg.select_option('[name=by]', how)
            if how == 'keyfile':
                pg.set_input_files('[name=keyfile]', secret)
            else:
                pg.fill('[name=secret]', secret)
            pg.click('button:has-text("Open and check")')
            js(pg, "document.querySelector('[data-problem]').textContent || /Opened and checked/.test(document.querySelector('[data-note]').textContent)", timeout=60000)
            return pg.inner_text('[data-problem]')

        for how, secret in (('passphrase', PASS), ('recovery', code.lower().replace('-', ' ')), ('keyfile', key)):
            c, pg = installed(p, profiles, how, site.url('/app/'), CH, errors)
            pg.wait_for_selector('[data-total]')
            add(pg, '99', 'Made on the other device')
            if how == 'passphrase':
                bad = bytearray(raw)
                bad[len(bad) // 2] ^= 1
                open(work + '/bad.nsbudget', 'wb').write(bad)
                open(work + '/cut.nsbudget', 'wb').write(raw[:-100])
                open(work + '/other.nsbudget', 'wb').write(b'hello')
                t = [choose(pg, how, PASS + 'x'), choose(pg, how, PASS, work + '/bad.nsbudget'), choose(pg, how, PASS, work + '/cut.nsbudget'), choose(pg, how, PASS, work + '/other.nsbudget')]
                ok('a wrong passphrase, or a changed, cut or wrong file is refused, and the budget stays', 'does not open' in t[0] and 'damaged' in t[1] and 'damaged' in t[2] and 'not an NSBudget' in t[3] and total(pg) == 1 and not pg.query_selector('text=Replace this budget'), t)
            problem = choose(pg, how, secret)
            opened = note(pg)
            pg.click('button:has-text("Replace this budget")')
            js(pg, '+document.querySelector("[data-total]").dataset.total === 50003', timeout=90000)
            js(pg, 't => document.querySelector("section:has(#accounts)").innerText === t', arg=before)
            ok('the ' + how + ' opens and restores everything', problem == '', opened + ' ' + note(pg))
            if how == 'passphrase':
                pg.click('button:has-text("Undo restore")')
                js(pg, '+document.querySelector("[data-total]").dataset.total === 1', timeout=90000)
                ok('a restore can be undone', 'Made on the other device' in pg.inner_text('section:has(#latest)'))
            if how == 'recovery':
                # --- closed in the middle of a restore: either all old or all new, never a mix
                seen, mixed = {'old': 0, 'new': 0}, []
                state = lambda: (total(pg), pg.inner_text('section:has(#accounts)'))
                new_state = (50003, before)
                for delay in (0, 300, 800, 1500, 2500, 3500, 4500, 5500, 8000, None):
                    if state() == new_state:
                        add(pg, '31', 'Only in the old budget')
                        pg.wait_for_timeout(300)
                    old_state = state()
                    assert old_state != new_state
                    choose(pg, 'passphrase', PASS)
                    pg.click('button:has-text("Replace this budget")')
                    if delay is None:  # this time, close it only after the restore has finished
                        js(pg, "document.querySelector('[data-note]').textContent.startsWith('Restored')", timeout=90000)
                    else:
                        pg.wait_for_timeout(delay)
                    c.close()
                    c, pg = installed(p, profiles, how, site.url('/app/'), CH, errors)
                    pg.wait_for_selector('[data-total]', timeout=30000)
                    now = state()
                    if now == old_state:
                        seen['old'] += 1
                    elif now == new_state:
                        seen['new'] += 1
                    else:
                        mixed.append((delay, now[0]))
                ok('closing the app during a restore never leaves a mixed budget (10 tries)', not mixed and seen['old'] + seen['new'] == 10 and min(seen.values()) > 0, (seen, mixed))
            c.close()
        ok('no errors in the pages', not errors, errors[:5])
    except Exception as e:
        ok('the test ran to the end', False, str(e)[:600])
    finally:
        site.stop()
        profiles.clean()
        shutil.rmtree(work, ignore_errors=True)
finish()
