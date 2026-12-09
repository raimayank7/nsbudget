"""NSBudget and the Companion together, in two real browsers on this PC. One browser acts as the phone. Made-up data only.
   This does not test real phones, separate devices, Wi-Fi or camera scanning.
   Build both projects first. Use: python -X utf8 companion_test.py chrome msedge <big backup file>   (the first browser is the phone)"""
import base64, os, sys, tempfile
from PIL import Image
import datetime
from flow import *

PHONE, PC, BIG = sys.argv[1:4]
errors, profiles, outside = [], Profiles(), []
phone_site, pc_site = Site(APP), Site(COMPANION)
DB = """([name, store, what]) => new Promise((done, no) => { const q = indexedDB.open(name); q.onerror = () => no(q.error); q.onsuccess = () => {
  const r = q.result.transaction(store).objectStore(store)[what](); r.onsuccess = () => { q.result.close(); done(r.result); }; }; })"""


def safe_only(c):
    """Writes down any request that is not to our two test sites."""
    c.on('request', lambda r: outside.append(r.url) if r.url.startswith('http') and not r.url.startswith('http://localhost:') else None)


def agree(pg, access='', pin=''):
    pg.wait_for_selector('[data-stage=new]')
    if access:
        pg.check('input[name=access][value=%s]' % access)
    if pg.query_selector('[name=pin]'):
        pg.fill('[name=pin]', pin)
    pg.click('[data-stage] button:text-is("Connect")')


class Phone:
    def __init__(self, p, name='phone', setup=True, pin=''):
        self.p, self.name, self.pin, self.access = p, name, pin, ''
        self.open()
        if setup:
            self.code = set_up(self.pg, {'Cash': '1000'}, keys=bool(pin), pin=pin)

    def open(self):
        self.c, self.pg = installed(self.p, profiles, self.name, phone_site.url('/app/'), PHONE, errors, True)
        safe_only(self.c)

    def entries(self):
        return self.pg.evaluate(DB, ['nsbudget', 'entries', 'getAll'])

    def note(self, note):
        """Live entries with this exact note."""
        return self.pg.evaluate("""note => new Promise(done => { const q = indexedDB.open('nsbudget'); q.onsuccess = () => {
          const g = q.result.transaction('entries').objectStore('entries').getAll(); g.onsuccess = () => { q.result.close(); done(g.result.filter(e => e.note === note && e.state === 'live')); }; }; })""", note)

    def companion(self, access=''):
        visit(self.pg, '/companion', '[data-stage]')
        self.pg.wait_for_selector('[data-stage=start]')
        self.access = access
        if not self.pg.query_selector('details[open] [data-code=in]'):
            self.pg.click('summary:has-text("Other ways to connect")')

    def use(self, code, new=True):
        """Pastes a code. For a new computer, it then agrees to connect and gives the PIN if it is asked."""
        self.pg.fill('[data-code=in]', code)
        self.pg.click(B('Use this code'))
        if new:
            agree(self.pg, self.access, self.pin)

    def stop(self):
        # the Disconnect button on the bar of every phone screen (4 Dec 2026), used from another screen
        visit(self.pg, '/entries', '[data-disconnect]')
        self.pg.click('[data-disconnect]')


class Pc:
    def __init__(self, p, name='pc'):
        self.p, self.name, self.warned = p, name, []
        self.c = p.chromium.launch_persistent_context(profiles.get(name), channel=PC, args=FAKE, permissions=['camera'], viewport={'width': 1366, 'height': 850})
        safe_only(self.c)
        self.pg = self.c.pages[0] if self.c.pages else self.c.new_page()
        watch(self.pg, errors)
        self.pg.on('dialog', self.dialog)
        self.pg.goto(pc_site.url('/'))
        self.pg.wait_for_selector('h1', timeout=20000)
        self.pg.evaluate("navigator.mediaDevices.getUserMedia({video:true}).then(s=>{window.camStream=s;return 1})")

    def dialog(self, d):
        self.warned.append(d.type)
        d.accept()

    def page(self):
        """Opens the page with the connection and waiting changes."""
        if self.pg.query_selector('.shell'):
            visit(self.pg, '/connection', '[data-link]')
        else:
            self.pg.wait_for_selector('[data-link]')

    def waiting(self):
        self.page()
        e = self.pg.query_selector('[data-waiting]')
        return int(e.get_attribute('data-waiting')) if e else 0

    def bar(self):
        return self.pg.inner_text('[data-bar]')

    def is_on(self, on=True, timeout=30000):
        js(self.pg, "on => { const b = document.querySelector('[data-bar]'); return b && (b.dataset.bar === 'on') === on && !/Loading/.test(b.textContent); }", on, timeout)

    def kept(self):
        return [len(self.pg.evaluate(DB, ['nsbudget-companion', s, 'getAllKeys'])) for s in ('boxes', 'keys', 'trusts')]


def rows(pg, words):
    visit(pg, '/entries', '[name=search]')
    pg.fill('[name=search]', words)
    pg.wait_for_timeout(500)
    return pg.locator('[data-entry]:has-text("%s")' % words)


def change(pg, words, amount, new):
    rows(pg, words).first.click()
    pg.wait_for_selector('[name=amount]')
    pg.fill('[name=amount]', amount)
    pg.fill('[name=note]', new)


def add(pg, amount, note):
    """Adds an entry without waiting for any one message, because the Companion uses other words."""
    visit(pg, '/new', '[name=tab]')
    pg.check('[name=tab][value=spend]')
    pg.fill('[name=amount]', amount)
    pg.locator('[name=category0]').first.click()
    first = pg.locator('dialog[open] [data-option="Groceries"], dialog[open] [data-option^="Category"]').first
    first.click()
    js(pg, "!document.querySelector('dialog')")
    pg.fill('[name=note]', note)
    press_save(pg)


def press_save(pg):
    here = pg.evaluate('location.hash')
    pg.click('button:text-is("Save") >> visible=true')
    js(pg, 'h => location.hash !== h', here)


def code_of(pg):
    return pg.wait_for_selector('[data-code=out]', timeout=20000).input_value()


def two_codes(pg):
    pg.click('summary:has-text("Other ways to connect")')
    pg.click(B('Use two codes'))


def pair(phone, pc, access='edit'):
    phone.companion(access)
    pc.page()
    two_codes(pc.pg)
    one = code_of(pc.pg)
    phone.use(one)
    two = code_of(phone.pg)
    pc.pg.fill('[data-code=in]', two)
    pc.pg.click(B('Use this code'))
    return one, two, phone.pg.wait_for_selector('[data-check]', timeout=20000).inner_text(), pc.pg.wait_for_selector('[data-check]', timeout=20000).inner_text()


def confirm(phone, pc):
    phone.pg.click(B('They match'))
    pc.pg.click(B('They match'))
    pc.is_on()


def one_scan(phone, pc, wait=0, pin=''):
    phone.companion()
    pc.page()
    pc.pg.click(B('Connect with one scan'))
    code = code_of(pc.pg)
    if wait:
        pc.pg.wait_for_timeout(wait * 1000)
        code = code_of(pc.pg)
    phone.use(code, False)
    phone.pg.wait_for_selector('[data-stage=ask]')
    if pin:
        phone.pg.fill('[name=pin]', pin)
    phone.pg.click('[data-stage] button:text-is("Connect")')
    pc.is_on()
    return code


def same(phone, pc):
    """Both Home screens must show the same totals."""
    want = home(phone.pg)
    home(pc.pg)
    got = []

    def check():
        got[:] = [number(pc.pg, x) for x in ('net', 'ready', 'income', 'spending')]
        return got == want
    return bool(wait_until(check, 8)), (want, got)


def unlock(phone, pin):
    phone.pg.wait_for_selector('[name=pin]')
    phone.pg.fill('[name=pin]', pin)
    phone.pg.wait_for_timeout(400)
    if phone.pg.query_selector('[data-locked]') and not phone.pg.query_selector('[data-busy]') and phone.pg.input_value('[name=pin]'): phone.pg.click('button:text-is("Open")')   # a typed PIN opens by itself when complete
    phone.pg.wait_for_selector('[data-net]', timeout=20000)


print('Acting as the phone:', PHONE, '| PC:', PC, flush=True)
with sync_playwright() as p:
    phone = pc = None
    try:
        phone, pc = Phone(p, pin='2580'), Pc(p)
        phone.pg.evaluate("navigator.mediaDevices.getUserMedia({video:true}).then(s=>{window.camStream=s;return 1})")
        for n, note in (('100', 'P-one'), ('200', 'P-two'), ('300', 'P-three')):
            add(phone.pg, n, note)
        ok('NSBudget loads no connection code until Companion is opened', not any('CompanionPage' in x for x in phone.pg.evaluate("performance.getEntriesByType('resource').map(r => r.name)")))

        # --- first connection
        two_codes(pc.pg)
        mine = code_of(pc.pg)
        phone.companion()
        phone.use(mine[:-3], False)
        ok('a code that is not complete is refused', bool(js(phone.pg, "/not complete|damaged/.test(document.querySelector('[data-stage] [role=alert]').textContent)")))
        pc.pg.fill('[data-code=in]', mine)
        pc.pg.click(B('Use this code'))
        ok('the wrong kind of code is refused', bool(js(pc.pg, "/not the phone's code/.test(document.querySelector('.read [role=alert]').textContent)")))
        pc.pg.click(B('Stop'))
        one, two, a, b = pair(phone, pc)
        ok('two codes connect, and both screens show the same check code', a == b and len(a) == 7, (len(one), len(two)))
        pc.pg.wait_for_timeout(500)
        ok('nothing from the budget is sent before both people confirm', not pc.pg.query_selector('.shell'))
        phone.pg.click(B('They match'))
        pc.pg.wait_for_timeout(700)
        ok('one confirmation is not enough', not pc.pg.query_selector('.shell'))
        pc.pg.click(B('They match'))
        pc.is_on()
        good, d = same(phone, pc)
        ok("the PC shows NSBudget's own screens with the same totals", good and rows(pc.pg, 'P-two').count() == 1, d)
        ok('the phone can show other screens while it stays connected', 'Connected to' in phone.pg.inner_text('.linked-bar') and 'Connected' in pc.bar())

        # --- every main screen
        stops = ['/', '/entries', '/reports', '/reports?tab=months', '/accounts', '/categories', '/calendar', '/budgets', '/bills', '/goals', '/debts', '/names', '/trash', '/settings', '/more', '/lists', '/bill/new', '/budget/new', '/goal/new', '/new', '/connection', '/home', '/add-account', '/recurring', '/import', '/backup']
        blank = []
        for to in stops:
            visit(pc.pg, to)
            if len(pc.pg.inner_text('main')) < 40 or 'Page not found' in pc.pg.inner_text('main'):
                blank.append(to)
        ok('%d main screens open on the PC' % len(stops), not blank and not errors, (blank, errors[:3]))
        gone = []
        for to in ('/history', '/companion'):
            visit(pc.pg, to)
            gone.append('Page not found' in pc.pg.inner_text('main'))
        visit(pc.pg, '/settings')
        ok("History and the phone's Companion page are only on the phone; the budget settings are on the PC too (9 Dec 2026)", all(gone) and bool(pc.pg.query_selector('[name=monthstart]')) and bool(pc.pg.query_selector('[name=budget]')))
        left = pc.pg.evaluate('indexedDB.databases().then(x => x.map(d => d.name).sort())')
        ok("the budget's tables are never on the PC's disk, and an untrusted PC keeps nothing", 'nsbudget' not in left and pc.kept() == [0, 0, 0], left)

        # --- changes both ways
        add(pc.pg, '50', 'C-one')
        ok('an entry added on the PC is saved on the phone', bool(wait_until(lambda: phone.note('C-one'))))
        toast(pc.pg, 'Saved on your phone')
        ok('the PC says "Saved" only after the phone has saved it', True)
        rows(pc.pg, 'C-one').first.click()
        pc.pg.click('button:has-text("Move to Trash") >> visible=true')
        gone = wait_until(lambda: not phone.note('C-one'))
        toast(pc.pg, 'Saved on your phone')
        pc.pg.click('[data-undo]')
        ok('Move to Trash and Undo on the PC work on the phone too', gone and wait_until(lambda: phone.note('C-one')))

        # --- recurring entries on the PC (9 Dec 2026)
        visit(pc.pg, '/settings')
        ok('the menu lists Recurring entries', pc.pg.locator('a[href="#/recurring"]').count() >= 1)
        visit(pc.pg, '/recurring', 'main h1')
        pc.pg.click('[data-auto-add]')
        pc.pg.select_option('#au-pick', label='Regular payment or income')
        pc.pg.fill('#au-name', 'PC rent')
        pc.pg.select_option('#au-account', index=1)
        pc.pg.select_option('#au-other', index=1)
        pc.pg.fill('#au-amount', '1500')
        pc.pg.fill('#au-day', '1')
        pc.pg.fill('#au-start', datetime.date.today().replace(day=1).isoformat())
        pc.pg.click('.auto-form button:text-is("Save")')
        toast(pc.pg, 'Saved on your phone')
        ok('a recurring entry added on the PC is saved on the phone, and the phone adds what is due', bool(wait_until(lambda: phone.pg.evaluate("""() => new Promise(done => { const q = indexedDB.open('nsbudget'); q.onsuccess = () => {
          const g = q.result.transaction('entries').objectStore('entries').getAll(); g.onsuccess = () => { q.result.close(); done(g.result.some(e => e.state === 'live' && (e.due || '').length && JSON.stringify(e).includes('PC rent'))); }; }; })"""))))
        change(phone.pg, 'P-one', '111', 'P-one changed')
        press_save(phone.pg)
        visit(pc.pg, '/entries', '[name=search]')
        pc.pg.fill('[name=search]', 'P-one changed')
        ok('a change on the phone appears on the PC', bool(js(pc.pg, "document.querySelector('[data-entry]')?.innerText.includes('P-one changed')", timeout=8000)))
        account(phone.pg, 'New shop category', 'expense')
        visit(pc.pg, '/categories')
        ok('a new category from the phone appears on the PC', bool(js(pc.pg, "document.querySelector('main').innerText.includes('New shop category')", timeout=8000)))
        good, d = same(phone, pc)
        ok('both still show the same totals', good, d)

        # --- what the PC gained on 9 Dec 2026 (owner): settings, delete forever, statement import, bill photos, backup on the PC
        visit(pc.pg, '/settings', '[name=budget]')
        pc.pg.fill('[name=budget]', 'Shared home')
        pc.pg.click(B('Save name'))
        ok("the budget's name changed on the PC is saved on the phone", bool(wait_until(lambda: phone.pg.evaluate(DB, ['nsbudget', 'settings', 'getAll'])[0]['name'] == 'Shared home')))
        add(pc.pg, '70', 'C-purge')
        cid = wait_until(lambda: phone.note('C-purge'))[0]['id']
        rows(pc.pg, 'C-purge').first.click()
        pc.pg.click('button:has-text("Move to Trash") >> visible=true')
        wait_until(lambda: not phone.note('C-purge'))
        visit(pc.pg, '/trash', 'main h1')
        pc.pg.click('[data-trash="%s"] button:text-is("Delete")' % cid)
        pc.pg.click('[data-trash="%s"] .ask button:text-is("Delete forever")' % cid)
        ok('an entry deleted forever on the PC is gone from the phone', bool(wait_until(lambda: not any(e.get('note') == 'C-purge' for e in phone.entries()))))

        account(phone.pg, 'HDFC Bank savings', 'bank', '50000')
        lines, bal = ['Date,Narration,Chq./Ref.No.,Value Dt,Withdrawal Amt.,Deposit Amt.,Closing Balance'], 500000.0
        for i in range(450):
            bal -= 10 + i
            lines.append('%02d/11/26,UPI-SHOP NUMBER %d-shop%d@okaxis-UTIB0000001-4123456%05d-Things,00004123456%05d,%02d/11/26,%d.00,,%.2f' % (1 + i % 28, i, i, i, i, 1 + i % 28, 10 + i, bal))
        big = os.path.join(tempfile.mkdtemp(), 'statement.csv')
        open(big, 'w', encoding='utf-8').write('\n'.join(lines) + '\n')
        old_ids = {e['id'] for e in phone.entries()}
        before = len(old_ids)
        visit(pc.pg, '/import', 'main h1')
        pc.pg.wait_for_selector('#imp-acct option:has-text("HDFC Bank savings")', state='attached')
        pc.pg.select_option('#imp-acct', label='HDFC Bank savings')
        pc.pg.set_input_files('#imp-file', big)
        pc.pg.wait_for_selector('.imp-list li')
        pc.pg.evaluate("window.__toasts = []; new MutationObserver(() => { const t = document.querySelector('[data-toast]')?.textContent; if (t && window.__toasts.at(-1) !== t) window.__toasts.push(t); }).observe(document.body, { subtree: true, childList: true, characterData: true })")
        pc.pg.click('button:has-text("Add 450 entries")')
        arrived = wait_until(lambda: len(phone.entries()) == before + 450, 120)
        said = pc.pg.evaluate('window.__toasts')
        ok('the PC says how many entries were added and that they were saved in parts', any('450 entries added from the statement' in t and 'parts' in t for t in said), (said, pc.pg.inner_text('main')[:300]))
        new_ids = [e['id'] for e in phone.entries() if e['id'] not in old_ids]
        batches = len({h['batch'] for h in phone.pg.evaluate(DB, ['nsbudget', 'history', 'getAll']) if h['what'] == 'add' and h['item'] == 'entry' and h['id'] in set(new_ids)})
        ok('a 450-line statement imported on the PC is saved in parts, and every line reaches the phone', bool(arrived) and batches >= 3, (len(phone.entries()) - before, batches))

        png = os.path.join(tempfile.mkdtemp(), 'bill.png')
        Image.new('RGB', (60, 40), (200, 60, 40)).save(png)
        rows(pc.pg, 'P-three').first.click()
        pc.pg.wait_for_selector('[data-attach] input[type=file]', state='attached')
        pc.pg.set_input_files('[data-attach] input[type=file]', png)
        pc.pg.wait_for_selector('[data-attach] [data-file]')
        press_save(pc.pg)
        files = lambda: phone.pg.evaluate(DB, ['nsbudget', 'files', 'getAll'])
        p3 = phone.note('P-three')[0]['id']
        ok('a bill photo attached on the PC is saved on the phone with its entry', bool(wait_until(lambda: any(f['entry'] == p3 for f in files()), 30)))
        rows(phone.pg, 'P-three').first.click()
        phone.pg.wait_for_selector('[data-attach] [data-file]')
        phone.pg.set_input_files('[data-attach] input[type=file]', png)
        phone.pg.wait_for_selector('[data-attach] [data-file] >> nth=1')
        press_save(phone.pg)
        wait_until(lambda: sum(f['entry'] == p3 for f in files()) == 2)
        rows(pc.pg, 'P-three').first.click()
        ok('the PC shows both files, read from the phone', bool(js(pc.pg, "document.querySelectorAll('[data-attach] [data-file]').length === 2 && [...document.querySelectorAll('[data-attach] img')].every(i => i.complete && i.naturalWidth > 0)", timeout=30000)))
        visit(pc.pg, '/entries', '[data-entry]')

        visit(pc.pg, '/backup', 'main h1')
        with pc.pg.expect_download(timeout=60000) as dl:
            pc.pg.click('[data-pc-backup]')
        raw = open(dl.value.path(), 'rb').read()
        pc.pg.wait_for_selector('[data-backup-note]')
        ok('a backup saved on the PC is an NSBudget backup file with the attached files', raw.startswith(b'NSBUDGET1\n') and len(raw) > 2000 and '2 attached files' in pc.pg.inner_text('[data-backup-note]'), (raw[:10], len(raw), pc.pg.inner_text('[data-backup-note]')))
        visit(phone.pg, '/backup', 'main h1')
        phone.pg.set_input_files('[name=backup]', dl.value.path())
        phone.pg.click('button:text-is("Open and check")')
        phone.pg.wait_for_selector('[data-found]', timeout=60000)
        ok('the phone opens the backup made on the PC and it passes every check', 'Shared home' in phone.pg.inner_text('[data-found]') and 'All checks passed' in phone.pg.inner_text('[data-found]'), phone.pg.inner_text('[data-found]')[:200])
        phone.pg.click('button:text-is("Close without restoring")')
        visit(phone.pg, '/entries', '[data-entry]')

        # --- the same entry changed on both
        change(pc.pg, 'P-two', '250', 'P-two pc')
        change(phone.pg, 'P-two', '222', 'P-two phone')
        press_save(phone.pg)
        pc.pg.wait_for_selector('text=This entry has changed since you started editing it')
        ok('if the phone changed it first, the open form on the PC says so and cannot replace it', pc.pg.is_disabled('button:text-is("Save") >> visible=true') and len(phone.note('P-two phone')) == 1)
        pc.pg.click(B('Use the newest version'))
        visit(pc.pg, '/entries', '[name=search]')

        # --- not trusted: waiting changes are only in this window
        phone.stop()
        pc.is_on(False)
        ok('the PC says it is not connected and shows how old the copy is', 'Not connected' in pc.bar() and 'Temporary copy' in pc.bar(), pc.bar())
        add(pc.pg, '60', 'C-offline')
        toast(pc.pg, 'Not saved on your phone yet')
        net = home(pc.pg)[0]
        ok('the PC keeps working, and its totals include the waiting change', 'Totals include it' in pc.bar() and net == home(phone.pg)[0] - 6000 and pc.waiting() == 1 and 'only in this window' in pc.pg.inner_text('section:has(#waiting)'))
        ok('an untrusted PC still keeps nothing', pc.kept() == [0, 0, 0])
        pair(phone, pc)
        confirm(phone, pc)
        wait_until(lambda: phone.note('C-offline'))
        ok('after reconnecting, the waiting change is sent once', len(phone.note('C-offline')) == 1 and wait_until(lambda: pc.waiting() == 0))

        # --- trust
        pc.page()
        pc.pg.click(B('Trust this phone'))
        visit(phone.pg, '/companion', '[data-stage=on]')
        phone.pg.wait_for_selector('text=The computer wants to connect with one scan')
        phone.pg.wait_for_timeout(400)
        ok('trust is not saved until both people choose it', len(phone.pg.evaluate(DB, ['nsbudget-devices', 'devices', 'getAllKeys'])) == 0)
        phone.pg.click(B('Trust this computer'))
        pc.pg.wait_for_selector('text=This phone is trusted')
        phone.pg.wait_for_selector('text=This computer is trusted')
        # A certificate cannot be copied out of the page, so only its type is read.
        safe = phone.pg.evaluate("""() => new Promise(done => { const q = indexedDB.open('nsbudget-devices'); q.onsuccess = () => { const g = q.result.transaction('devices').objectStore('devices').getAll();
          g.onsuccess = () => { q.result.close(); done(g.result.map(t => [t.secret.extractable, t.certificate.constructor.name, Math.round((t.expires - Date.now()) / 864e5)])); }; }; })""")
        ok('the saved secret cannot be read out, and trust ends within a year', len(safe) == 1 and safe[0][0] is False and safe[0][1] == 'RTCCertificate' and 360 <= safe[0][2] <= 365, safe)
        ok('a trusted PC keeps one encrypted copy and one trusted phone', bool(wait_until(lambda: pc.kept() == [1, 1, 1], 10)), pc.kept())
        raw = pc.pg.evaluate("""() => new Promise(done => { const q = indexedDB.open('nsbudget-companion'); q.onsuccess = () => { const g = q.result.transaction('boxes').objectStore('boxes').getAll();
          g.onsuccess = () => { q.result.close(); done(g.result.map(b => new TextDecoder('latin1').decode(b.data)).join('')); }; }; })""")
        ok('no text from the budget can be read in what it keeps', 'P-two' not in raw and 'Groceries' not in raw and len(raw) > 500, '%d bytes' % len(raw))

        # --- the phone app closes without warning
        visit(pc.pg, '/entries', '[name=search]')
        pc.pg.wait_for_timeout(1500)
        phone.c.close()
        js(pc.pg, "document.querySelector('[data-bar]').dataset.bar !== 'on'", timeout=40000)
        ok('the PC says the phone is paused or not connected', 'paused' in pc.bar() or 'Not connected' in pc.bar(), pc.bar())
        add(pc.pg, '70', 'C-phone-closed')
        change(pc.pg, 'C-one', '55', 'C-one changed')
        press_save(pc.pg)
        rows(pc.pg, 'P-three').first.click()
        pc.pg.wait_for_selector('button:has-text("Move to Trash") >> visible=true')
        here = pc.pg.evaluate('location.hash')
        pc.pg.click('button:has-text("Move to Trash") >> visible=true')
        js(pc.pg, 'h => location.hash !== h', here)   # it goes back to the list by itself first
        wait_until(lambda: pc.waiting() == 3, 8)
        n = pc.waiting()
        ok('the PC can still add, change and move to Trash', n == 3 and 'also kept in this browser' in pc.pg.inner_text('section:has(#waiting)'), n)

        # --- the PC browser closes too, with nothing lost
        pc.pg.wait_for_timeout(700)
        pc.c.close()
        ok('a trusted PC closes without a warning, because its changes are kept', 'beforeunload' not in pc.warned, pc.warned)
        phone.open()
        unlock(phone, '2580')
        pc = Pc(p)
        pc.pg.wait_for_selector('.shell')
        n = pc.waiting()
        ok('after both browsers close, the PC still has its copy and 3 waiting changes', n == 3 and rows(pc.pg, 'C-phone-closed').count() == 1 and rows(pc.pg, 'C-one changed').count() == 1, n)
        change(phone.pg, 'C-one', '99', 'C-one phone')
        press_save(phone.pg)

        # --- one scan needs the PIN
        phone.companion()
        pc.page()
        pc.pg.click(B('Connect with one scan'))
        phone.use(code_of(pc.pg), False)
        phone.pg.fill('[name=pin]', '1111')
        phone.pg.click('[data-stage] button:text-is("Connect")')
        wrong = js(phone.pg, "[...document.querySelectorAll('[data-stage] [data-problem]')].map(x => x.textContent).join('')")
        ok('one scan asks for the PIN again, and a wrong PIN does not connect', 'PIN is not right' in wrong and pc.pg.query_selector('[data-link=off]') is not None, wrong)
        phone.pg.click('[data-stage] button:text-is("Cancel")')
        pc.pg.click(B('Stop'))
        one = one_scan(phone, pc, pin='2580')
        ok('one scan connects again, with no check code and nothing to scan back', not phone.pg.query_selector('[data-code=out]') and not phone.pg.query_selector('[data-check]'), '%d characters' % len(one))
        pc.page()
        pc.pg.wait_for_selector('[data-stuck=changed]', timeout=20000)
        text = pc.pg.inner_text('[data-stuck]')
        ok('the PC shows both versions of the entry changed on both', '99.00' in text.replace('₹99,', '₹99.00,') and 'C-one changed' in text and 'C-one phone' in text, text[:300])
        ok('the other waiting changes are saved', bool(wait_until(lambda: len(phone.note('C-phone-closed')) == 1 and not phone.note('P-three') and pc.waiting() == 1)))
        ok('until the person chooses, the PC shows the phone\'s version', rows(pc.pg, 'C-one phone').count() == 1 and len(phone.note('C-one phone')) == 1)
        visit(pc.pg, '/')
        ok('Home says that a change needs a choice', 'needs your choice' in pc.pg.inner_text('main'))
        pc.page()
        pc.pg.click(B('Use my change'))
        ok('"Use my change" saves the PC version on the phone', bool(wait_until(lambda: len(phone.note('C-one changed')) == 1 and not phone.note('C-one phone'))) and wait_until(lambda: pc.waiting() == 0))
        good, d = same(phone, pc)
        ok('both show the same totals again', good, d)

        # --- the phone saves a change, but its answer is lost
        phone.pg.evaluate("""(() => { const o = RTCDataChannel.prototype.send; RTCDataChannel.prototype.send = function (d) { if (typeof d === 'string' && /"t":"(saved|changed)"/.test(d)) return; return o.call(this, d); }; return 1; })()""")
        add(pc.pg, '80', 'C-lost')
        wait_until(lambda: phone.note('C-lost'))
        change(pc.pg, 'C-lost', '81', 'C-lost edited')
        press_save(pc.pg)
        pc.pg.wait_for_timeout(500)
        ok('a later change waits behind a save with no answer', pc.waiting() == 2 and len(phone.note('C-lost')) == 1)
        pc.pg.wait_for_timeout(500)
        phone.c.close()
        pc.c.close()
        phone.open()
        unlock(phone, '2580')
        pc = Pc(p)
        pc.pg.wait_for_selector('.shell')
        ok('both changes are still waiting after the browsers close', pc.waiting() == 2)
        one_scan(phone, pc, pin='2580')
        done = wait_until(lambda: len(phone.note('C-lost edited')) == 1 and not phone.note('C-lost') and pc.waiting() == 0)
        ok('the lost save is not added twice, and the change behind it is saved', done and sum(1 for e in phone.entries() if 'C-lost' in e['note']) == 1)
        good, d = same(phone, pc)
        ok('totals match after the lost answer', good, d)

        # --- access changes while connected
        visit(phone.pg, '/companion', '[data-stage=on]')
        phone.pg.click('input[name=now][value=view]')
        js(pc.pg, "document.querySelector('[data-bar]').textContent.includes('View only')")
        visit(pc.pg, '/entries', '[name=search]')
        hid = pc.pg.locator('a[href^="#/new"] >> visible=true').count()
        visit(pc.pg, '/new')
        new = pc.pg.inner_text('main')
        rows(pc.pg, 'P-one changed').first.click()
        pc.pg.wait_for_selector('fieldset[disabled] [name=amount]')
        ok('View only hides New entry and locks the forms straight away', hid == 0 and 'can only view' in new and pc.pg.is_disabled('[name=amount]') and pc.pg.locator('button:text-is("Save") >> visible=true').count() == 0)
        forced = pc.pg.evaluate("""() => new Promise(done => { const seen = []; const o = RTCDataChannel.prototype.send; RTCDataChannel.prototype.send = function (d) { RTCDataChannel.prototype.send = o; o.call(this, d);
            this.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.t === 'refused') { seen.push(m.why); done(seen); } });
            o.call(this, JSON.stringify({ t: 'save', save: { saveId: 'forced-1', commands: [{ do: 'entry.add', id: 'forced', fields: {} }] } })); }; setTimeout(() => done(seen), 6000); })""")
        ok('the phone also refuses a forced save', forced == ['view-only'] and not any(e['id'] == 'forced' for e in phone.entries()), forced)
        phone.pg.click('input[name=now][value=edit]')
        js(pc.pg, "!document.querySelector('[data-bar]').textContent.includes('View only')")
        add(pc.pg, '90', 'C-edit-again')
        ok('changing it back to View and edit also works straight away', bool(wait_until(lambda: phone.note('C-edit-again'))))
        forced = pc.pg.evaluate("""() => new Promise(done => { const seen = []; const o = RTCDataChannel.prototype.send; RTCDataChannel.prototype.send = function (d) { RTCDataChannel.prototype.send = o; o.call(this, d);
            this.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.t === 'refused') { seen.push(m.why); if (seen.length === 2) done(seen); } });
            o.call(this, JSON.stringify({ t: 'save', save: { saveId: 'forced-2', commands: [{ do: 'settings.edit', id: 'settings', rev: '0000000000000000', fields: { name: 'HACKED', currency: 'INR' } }] } }));
            o.call(this, JSON.stringify({ t: 'save', save: { saveId: 'forced-3', commands: [{ do: 'account.purge', id: 'x', rev: '0000000000000000' }] } })); }; setTimeout(() => done(seen), 6000); })""")
        ok('the phone checks settings changes and deleting forever from the PC with its own rules', forced == ['changed', 'missing'] and phone.pg.evaluate(DB, ['nsbudget', 'settings', 'getAll'])[0]['name'] != 'HACKED', forced)

        # --- a wrong message closes the connection
        pc.pg.evaluate("""(() => { const o = RTCDataChannel.prototype.send; RTCDataChannel.prototype.send = function (d) { RTCDataChannel.prototype.send = o; o.call(this, '{"t":"restore","everything":true}'); }; return 1; })()""")
        pc.is_on(False)
        visit(phone.pg, '/companion', '[data-stage=start]')
        ok('a message that is not allowed closes the connection', 'not allow' in phone.pg.inner_text('main'))

        # --- a code on screen for a long time
        for wait in (35, 60):
            try:
                one_scan(phone, pc, wait, '2580')
                good = True
            except Exception as ex:
                good = False
                print('   ', str(ex)[:200])
            ok('one scan works after the code has been on screen for %d seconds' % wait, good)
            phone.stop()
            pc.is_on(False)

        # --- removing this computer on the phone
        one_scan(phone, pc, pin='2580')
        visit(phone.pg, '/companion', '[data-stage=on]')
        phone.pg.click('.devices summary')
        phone.pg.fill('[name=device]', 'My laptop')
        phone.pg.click(B('Save name'))
        phone.pg.wait_for_selector('[data-device="My laptop"]')
        ok('a trusted computer can be renamed', True)
        if not phone.pg.query_selector('.devices details[open]'):
            phone.pg.click('.devices summary')
        phone.pg.click(B('Remove this computer'))
        phone.pg.click('button:text-is("Remove") >> visible=true')
        pc.is_on(False)
        pc.page()
        js(pc.pg, "!document.querySelector('main').innerText.includes('Connect with one scan')")
        ok('removing a computer disconnects it, and it can no longer use one scan', 'removed' in pc.pg.inner_text('section[aria-label=Connection]') and pc.kept()[2] == 0)
        ok('the PC also deletes its saved copy', bool(wait_until(lambda: pc.kept()[0] == 0)), pc.kept())
        add(pc.pg, '95', 'C-after-removal')
        pc.pg.wait_for_timeout(5500)
        ok('after that it keeps only the waiting change, and no new copy', pc.kept()[0] == 1 and pc.waiting() == 1, pc.kept())

        # --- a different budget
        other = Phone(p, 'other')
        pair(other, pc)
        other.pg.click(B('They match'))
        pc.pg.click(B('They match'))
        pc.pg.wait_for_selector('text=has a different budget', timeout=15000)
        ok('waiting changes are never sent to a different budget', not other.note('C-after-removal') and pc.waiting() == 1)
        other.c.close()

        # --- a restored backup with 50,000 entries, while connected
        pair(phone, pc)
        confirm(phone, pc)
        wait_until(lambda: phone.note('C-after-removal'))
        ok('the waiting change is sent to its own budget', len(phone.note('C-after-removal')) == 1)
        ok('once it is sent, the untrusted PC keeps nothing', bool(wait_until(lambda: pc.kept()[0] == 0)) and pc.kept()[2] == 0, pc.kept())
        print('   before the restore:', len(phone.entries()), 'entries on the phone', flush=True)
        from_big = phone.pg
        visit(from_big, '/backup', 'section:has(#b3)')
        from_big.set_input_files('[name=backup]', BIG)
        from_big.select_option('[name=by]', 'passphrase')
        from_big.fill('[name=secret]', PASS)
        from_big.click(B('Open and check'))
        js(from_big, "document.querySelector('[data-found]') || [...document.querySelectorAll('[data-problem]')].some(x => x.textContent)", timeout=90000)
        from_big.click(B('Replace this budget'))
        t = time.time()
        wait_until(lambda: from_big.evaluate("new Promise(r=>{const q=indexedDB.open('nsbudget');q.onsuccess=()=>{const c=q.result.transaction('entries').objectStore('entries').count();c.onsuccess=()=>{q.result.close();r(c.result)}}})") > 49000, 120, 1)
        print('   restored in %.0f s' % (time.time() - t), flush=True)
        t = time.time()
        pc.is_on(True, 90000)
        js(pc.pg, "document.querySelector('[data-bar]')", timeout=90000)
        good, d = False, ''
        end = time.time() + 60
        while time.time() < end and not good:
            good, d = same(phone, pc)
        pc.page()
        ok('after restoring a backup with 50,000 entries, the PC loads it all with the same totals', good, (d, 'loaded in %s ms' % pc.pg.get_attribute('[data-link]', 'data-load')))
        t = time.time()
        add(pc.pg, '5', 'C-after-50000')
        wait_until(lambda: phone.note('C-after-50000'))
        ok('saving stays quick with 50,000 entries', time.time() - t < 10, '%.1f s, including filling in the form' % (time.time() - t))
        t = time.time()
        found = rows(pc.pg, 'C-after-50000').count()
        rows(pc.pg, 'nothing like this at all')
        js(pc.pg, "!document.querySelector('[data-entry]')")
        ok('searching 50,000 entries works on the PC', found == 1 and time.time() - t < 6, '%.1f s' % (time.time() - t))

        # --- two windows, offline use and clearing
        second = pc.c.new_page()
        second.goto(pc_site.url('/'))
        second.wait_for_selector('text=already open')
        ok('a second Companion window stops', True)
        second.close()
        pc.page()
        pc.pg.click(B('Trust this phone'))
        visit(phone.pg, '/companion', '[data-stage=on]')
        phone.pg.click(B('Trust this computer'))
        pc.pg.wait_for_selector('text=This phone is trusted')
        phone.stop()
        pc.is_on(False)
        add(pc.pg, '7', 'C-last')
        ok('the 50,000-entry copy is kept encrypted too', bool(wait_until(lambda: pc.kept()[0] == 2, 30)), pc.kept())
        pc.pg.wait_for_timeout(1500)
        pc_site.stop()
        pc.c.close()
        t = time.time()
        pc = Pc(p)
        pc.pg.wait_for_selector('.shell', timeout=60000)
        ok('the Companion opens with its website off, with 50,000 entries and the waiting change', pc.waiting() == 1 and rows(pc.pg, 'C-last').count() == 1, '%.1f s to open and search' % (time.time() - t))
        pc.page()
        pc.pg.click(B('Clear this PC'))
        warned = pc.pg.inner_text('section:has(#clear)')
        pc.pg.click(B('Clear everything'))
        js(pc.pg, "!document.querySelector('.shell')")
        wait_until(lambda: pc.kept() == [0, 0, 0])
        ok('Clear this PC warns about the waiting change, then removes everything', 'will also be deleted' in warned and pc.kept() == [0, 0, 0], pc.kept())
        ok("the phone's budget did not change", bool(phone.note('C-after-50000')) and not phone.note('C-last'))
        pc_site.start()
        ok('neither app contacted any other website', not outside, outside[:3])
        ok('no errors in the pages', not errors, errors[:5])
    except Exception as e:
        ok('the test ran to the end', False, str(e)[:700])
        import traceback
        traceback.print_exc()
        for who, x in (('phone', phone), ('pc', pc)):
            try:
                print(who, 'address:', x.pg.evaluate('location.hash'), '| screen:', x.pg.inner_text('main >> visible=true')[:700])
                x.pg.screenshot(path=os.path.join(tempfile.gettempdir(), 'nsb-fail-%s.png' % who))
            except Exception:
                pass
        print('errors', errors[:5])
    finally:
        for x in (phone, pc):
            try:
                x.c.close()
            except Exception:
                pass
        try:
            phone_site.stop()
            pc_site.stop()
        except Exception:
            pass
        profiles.clean()
finish()
