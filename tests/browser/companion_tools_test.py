"""The optional tools in the Companion (23 Dec 2026). Tools are turned on on the phone (the Companion cannot change settings); then on
   the computer: More lists them, every tool screen opens, and changes made there (a note, a leave, a vehicle log) reach the phone.
   Two real browsers on this PC (one acts as the phone), made-up data only. Build both projects first.
   Use: python -X utf8 companion_tools_test.py chrome msedge"""
import os, sys
sys.argv = sys.argv[:3] + ['']   # companion_test's helpers take a third argument (a big backup) that this test does not use
exec(open(os.path.join(os.path.dirname(__file__), 'companion_test.py'), encoding='utf-8').read().split('\nprint(\'Acting as the phone')[0])

TOOLS = ['notes', 'register', 'cash', 'insurance', 'wishlist', 'shagun', 'warranty', 'staff', 'rent', 'vehicle', 'pocket', 'committee', 'gas', 'meter', 'lent', 'event', 'medicine']
PAGES = [('/notes', 'main h1'), ('/register', 'main h1'), ('/cash-count', 'main h1'), ('/insurance', 'main h1'), ('/wishlist', 'main h1'), ('/shagun', '[data-shagun-form]'),
         ('/warranty', 'main h1'), ('/staff', 'main h1'), ('/rent', 'main h1'), ('/vehicle', 'main h1'), ('/pocket', 'main h1'),
         ('/committee', 'main h1'), ('/gas', 'main h1'), ('/meter', 'main h1'), ('/lent', 'main h1'), ('/event', 'main h1'), ('/medicine', 'main h1')]


def live(phone, word):
    """Live saved items on the phone whose data holds a word."""
    return phone.pg.evaluate("""(word) => new Promise(done => { const q = indexedDB.open('nsbudget'); q.onsuccess = () => {
      const g = q.result.transaction('extras').objectStore('extras').getAll(); g.onsuccess = () => { q.result.close();
        done(g.result.filter(x => x.state === 'live' && JSON.stringify(x.data).includes(word)).length); }; }; })""", word)


print('Acting as the phone:', PHONE, '| PC:', PC, flush=True)
helper.start()
with sync_playwright() as p:
    phone = pc = None
    try:
        phone, pc = Phone(p), Pc(p)
        # on the phone: turn every tool on, and add house help
        visit(phone.pg, '/settings/tools', '[data-optional]')
        for t in TOOLS:
            phone.pg.click(f'[data-tool={t}] .switch')
            phone.pg.wait_for_selector(f'[data-tool={t}].on')
        visit(phone.pg, '/staff/new', '[name=staffname]')
        phone.pg.fill('[name=staffname]', 'Sunita')
        phone.pg.fill('[name=staffpay]', '6000')
        phone.pg.click('.save .main')
        phone.pg.wait_for_selector('[data-staff-owed]')
        pair(phone, pc)
        confirm(phone, pc)
        pc.pg.wait_for_selector('.shell')
        pc.pg.evaluate("localStorage.setItem('nsbudget-helper','');localStorage.setItem('nsbudget-helper-picked','1');sessionStorage.setItem('nsbudget-gullu-spoke','1')")

        visit(pc.pg, '/more', '[data-my-tools]')
        ok('the Companion lists every tool turned on on the phone', pc.pg.locator('[data-my-tools] li').count() == len(TOOLS), pc.pg.locator('[data-my-tools] li').count())
        for route, sel in PAGES:
            n = len(errors)
            visit(pc.pg, route, sel)
            pc.pg.wait_for_timeout(400)
            ok(f'{route} opens in the Companion with no error', len(errors) == n and 'not found' not in pc.pg.inner_text('main').lower() and pc.pg.locator('[data-tool-off]').count() == 0, errors[n:])

        # a note written on the computer reaches the phone
        visit(pc.pg, '/note/new', '[name=notetitle]')
        pc.pg.fill('[name=notetitle]', 'Ask the bank about the locker')
        pc.pg.click('.save .main')
        ok('a note written on the computer reaches the phone', bool(wait_until(lambda: live(phone, 'Ask the bank about the locker') == 1, 30)))

        # house help added on the phone shows on the computer, and a leave marked there reaches the phone
        visit(pc.pg, '/staff', '[data-staff=Sunita]')
        pc.pg.click('[data-staff=Sunita]')
        pc.pg.wait_for_selector('[data-leave]')
        day = pc.pg.evaluate("[...document.querySelectorAll('[data-leave]:not([disabled])')].pop().dataset.leave")
        pc.pg.click(f'[data-leave="{day}"]')
        pc.pg.wait_for_selector(f'[data-leave="{day}"][aria-pressed=true]')
        ok('a leave marked on the computer reaches the phone', bool(wait_until(lambda: live(phone, day) >= 1, 30)), day)

        # a vehicle and its fuel log, made on the computer
        visit(pc.pg, '/vehicle/new', '[name=vehname]')
        pc.pg.fill('[name=vehname]', 'Activa')
        pc.pg.click('.save .main')
        pc.pg.wait_for_selector('[data-vehicle-form]')
        pc.pg.fill('[name=vlogkm]', '12000')
        pc.pg.fill('[name=vloglitres]', '5')
        pc.pg.locator('[name=vlogspend]').uncheck(force=True)
        pc.pg.click('[data-vehicle-form] .main')
        ok('a vehicle log made on the computer reaches the phone', bool(wait_until(lambda: live(phone, '12000') == 1, 30)))
        # a medicine added on the computer reaches the phone
        visit(pc.pg, '/medicine/new', '[name=medname]')
        pc.pg.fill('[name=medname]', 'Thyronorm')
        pc.pg.fill('[name=medleft]', '30')
        pc.pg.click('.save .main')
        ok('a medicine added on the computer reaches the phone', bool(wait_until(lambda: live(phone, 'Thyronorm') == 1, 30)))
    except Exception as e:
        import traceback
        traceback.print_exc()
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
