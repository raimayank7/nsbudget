"""Every NSBudget screen works in the Companion once connected (owner 9 Dec 2026: "Companion should support every feature once connected").
   Two real browsers on this PC (one acts as the phone), made-up data only. On the computer: each screen opens, the helper adds an account,
   a trip is planned, a 600-line statement is imported (sent in parts), and each change must reach the phone.
   Build both projects first. Use: python -X utf8 companion_more_test.py chrome msedge"""
import os, sys, tempfile, datetime
sys.argv = sys.argv[:3] + ['']   # companion_test's helpers take a third argument (a big backup) that this test does not use
exec(open(os.path.join(os.path.dirname(__file__), 'companion_test.py'), encoding='utf-8').read().split('\nprint(\'Acting as the phone')[0])

d = tempfile.mkdtemp()
path = os.path.join(d, 'statement.csv')
lines, bal, day = ['Date,Narration,Chq./Ref.No.,Value Dt,Withdrawal Amt.,Deposit Amt.,Closing Balance'], 500000.0, datetime.date(2026, 10, 1)
for i in range(600):
    when = (day + datetime.timedelta(days=i // 10)).strftime('%d/%m/%y')
    bal -= 100 + i
    lines.append(f'{when},UPI-SHOP {i}-shop{i}@okaxis-UTIB0000001-4123456{i:05d}-Tea,0000412345{i:06d},{when},{100 + i:.2f},,{bal:.2f}')
open(path, 'w', encoding='utf-8').write('\n'.join(lines) + '\n')

PAGES = [('/helper', '[name=helpersay]'), ('/ahead', 'main h1'), ('/summary', 'main h1'), ('/planning', '[data-add-trip]'), ('/shopping', 'main h1'),
         ('/taxyear', 'main h1'), ('/streak', 'main h1'), ('/receive', 'main h1'), ('/import', 'main h1'), ('/report-problem', 'main h1')]


def live(phone, store, test):
    """Counts live items in the phone's database that pass a test (name, note, tag)."""
    return phone.pg.evaluate("""([store, kind, word]) => new Promise(done => { const q = indexedDB.open('nsbudget'); q.onsuccess = () => {
      const g = q.result.transaction(store).objectStore(store).getAll(); g.onsuccess = () => { q.result.close();
        done(g.result.filter(x => x.state === 'live' && (kind === 'name' ? x.name === word : kind === 'tag' ? (x.tags || []).includes(word) : JSON.stringify(x).includes(word))).length); }; }; })""", [store] + list(test))

print('Acting as the phone:', PHONE, '| PC:', PC, flush=True)
helper.start()
with sync_playwright() as p:
    phone = pc = None
    try:
        phone, pc = Phone(p), Pc(p)
        for who, x in (('phone', phone), ('computer', pc)):
            x.pg.on('crash', lambda _, who=who: errors.append(who + ' page crashed'))
        pair(phone, pc)
        confirm(phone, pc)
        pc.pg.wait_for_selector('.shell')
        pc.pg.evaluate("localStorage.setItem('nsbudget-helper','');localStorage.setItem('nsbudget-helper-picked','1');sessionStorage.setItem('nsbudget-gullu-spoke','1')")
        menu = pc.pg.evaluate("[...document.querySelectorAll('a[href^=\"#/\"]')].map(a => a.getAttribute('href'))")
        ok('the menu lists the screens NSBudget has (Helper, Look ahead, Planning, Import and the rest)', all('#' + r in menu for r, _ in PAGES if r not in ('/report-problem', '/taxyear')), menu)
        for route, sel in PAGES:
            n = len(errors)
            visit(pc.pg, route, sel)
            pc.pg.wait_for_timeout(500)
            ok(f'{route} opens in the Companion with no error', len(errors) == n and 'not found' not in pc.pg.inner_text('main').lower(), errors[n:])

        # the helper adds an account, and the phone gets it
        visit(pc.pg, '/helper', '[name=helpersay]')
        before = len(pc.pg.locator('[data-chat-line=helper]').all())
        pc.pg.fill('[name=helpersay]', 'add a bank account HDFC Bank with 20000')
        pc.pg.press('[name=helpersay]', 'Enter')
        wait_until(lambda: pc.pg.locator('[data-chat-line=helper]').count() > before, 10)
        card = pc.pg.locator('[data-chat-line=helper]').last
        ok('the helper shows a card for the new account', card.locator('[data-act-yes]').count() == 1, card.inner_text()[:200])
        card.locator('[data-act-yes]').click()
        ok('the account made by the helper reaches the phone', bool(wait_until(lambda: live(phone, 'accounts', ('name', 'HDFC Bank')) == 1, 30)))

        # a trip planned on the computer
        visit(pc.pg, '/planning', '[data-add-trip]')
        pc.pg.click('[data-add-trip]')
        pc.pg.fill('#pl-name', 'Goa trip')
        pc.pg.fill('#pl-amount', '20000')
        today = datetime.date.today()
        pc.pg.fill('#pl-start', today.isoformat())
        pc.pg.fill('#pl-end', (today + datetime.timedelta(days=5)).isoformat())
        pc.pg.click('.auto-form button:text-is("Save")')
        ok('the trip planned on the computer reaches the phone', bool(wait_until(lambda: live(phone, 'extras', ('has', 'Goa trip')) == 1, 30)))

        # shopping list on the computer (kept on this computer, like each phone keeps its own)
        visit(pc.pg, '/shopping', 'main h1')
        box = pc.pg.locator('main input[type=text], main input:not([type])').first
        box.fill('Milk')
        box.press('Enter')
        pc.pg.wait_for_timeout(500)
        ok('the shopping list works on the computer', 'Milk' in pc.pg.inner_text('main'))

        # a long statement: sent to the phone in parts
        visit(pc.pg, '/import', 'main h1')
        pc.pg.select_option('#imp-acct', label='HDFC Bank')
        pc.pg.set_input_files('#imp-file', path)
        pc.pg.wait_for_selector('.imp-list li', timeout=60000)
        pc.pg.click('button:has-text("Add 600 entries")')
        wait_until(lambda: '600' in (pc.pg.inner_text('[data-toast]') if pc.pg.query_selector('[data-toast]') else ''), 120)
        t = pc.pg.inner_text('[data-toast]') if pc.pg.query_selector('[data-toast]') else ''
        ok('600 statement lines are added from the computer, in parts', '600 entries added' in t and 'parts' in t, t)
        ok('all 600 reach the phone', bool(wait_until(lambda: live(phone, 'entries', ('tag', 'bank statement')) == 600, 180)), live(phone, 'entries', ('tag', 'bank statement')))
        good, dd = same(phone, pc)
        ok('after all that, both Home screens show the same totals', good, dd)
        pc.pg.screenshot(path=os.path.join(d, 'pc.png'))
    except Exception as e:
        ok('the test ran to the end', False, str(e).splitlines()[0])
    finally:
        for x in (phone, pc):
            if x:
                x.c.close()
helper.stop()
phone_site.stop()
pc_site.stop()
profiles.clean()
ok('nothing went anywhere except our own test sites and the pairing helper', not outside, outside[:5])
ok('no page errors', not errors, errors[:5])
finish()
