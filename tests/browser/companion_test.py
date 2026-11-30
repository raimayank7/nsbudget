"""NSBudget and the Companion together, in two real browsers on this PC (one stands in for the phone).
   This does not test real phones, separate devices, Wi-Fi or camera scanning."""
import shutil, sys, tempfile
from common import *

PHONE, PC = (sys.argv + ['chrome', 'msedge'])[1:3] if len(sys.argv) > 2 else ('chrome', 'msedge')
CAM = 'cam' in sys.argv
errors, profiles = [], Profiles()
phone_site, pc_site = Site(APP), Site(COMPANION)
B = lambda text: 'button:has-text("%s")' % text


class Phone:
    def __init__(self, p, name='phone'):
        self.p, self.name = p, name
        self.open()

    def open(self):
        self.c, self.pg = installed(self.p, profiles, self.name, phone_site.url('/app/'), PHONE, errors, CAM)
        self.pg.wait_for_selector('[data-total]', timeout=30000)
        if CAM:
            self.pg.evaluate("navigator.mediaDevices.getUserMedia({video:true}).then(s=>{window.camStream=s;return 1})")

    def total(self):
        return int(self.pg.get_attribute('[data-total]', 'data-total'))

    def add(self, amount, note):
        n = self.total()
        self.pg.fill('section:has(#add) [name=amount]', str(amount))
        self.pg.fill('section:has(#add) [name=note]', note)
        self.pg.click('section:has(#add) button[type=submit]')
        js(self.pg, 'n => +document.querySelector("[data-total]").dataset.total === n', n + 1)

    def change(self, note, amount, new_note):
        self.pg.click('li[data-entry]:has-text("%s") %s' % (note, B('Change')))
        self.pg.fill('section:has(#add) [name=amount]', str(amount))
        self.pg.fill('section:has(#add) [name=note]', new_note)
        self.pg.click(B('Save changes'))
        self.pg.wait_for_selector('li[data-entry]:has-text("%s")' % new_note)

    def companion(self, access=None):
        if self.pg.query_selector(B('Open Companion')):
            self.pg.click(B('Open Companion'))
        self.pg.wait_for_selector("text=Scan the Companion's code")
        if access:
            self.pg.check('text=' + access)

    def use(self, code):
        self.pg.fill('[data-code=in]', code)
        self.pg.click(B('Use this code'))


class Pc:
    def __init__(self, p, name='pc'):
        self.p, self.name = p, name
        self.open()

    def open(self):
        self.c = self.p.chromium.launch_persistent_context(profiles.get(self.name), channel=PC, args=FAKE if CAM else [], permissions=['camera'] if CAM else [])
        self.pg = self.c.pages[0] if self.c.pages else self.c.new_page()
        watch(self.pg, errors)
        self.leaving = []
        self.pg.on('dialog', self.dialog)
        self.pg.goto(pc_site.url('/'))
        self.pg.wait_for_selector('#connect', timeout=20000)
        if CAM:
            self.pg.evaluate("navigator.mediaDevices.getUserMedia({video:true}).then(s=>{window.camStream=s;return 1})")

    def dialog(self, d):
        self.leaving.append((d.type, d.message))
        d.accept()

    def link(self):
        return self.pg.get_attribute('[data-link]', 'data-link')

    def waiting(self):
        e = self.pg.query_selector('[data-waiting]')
        return int(e.get_attribute('data-waiting')) if e else 0

    def add(self, amount, note):
        self.pg.fill('section:has(#add) [name=amount]', str(amount))
        self.pg.fill('section:has(#add) [name=note]', note)
        self.pg.click('section:has(#add) button[type=submit]')
        self.find(note)

    def find(self, note):
        self.pg.fill('#find', note)
        return self.pg.wait_for_selector('li[data-entry]:has-text("%s")' % note)

    def change(self, note, amount, new_note):
        self.find(note)
        self.pg.click('li[data-entry]:has-text("%s") %s' % (note, B('Change')))
        self.pg.fill('section:has(#add) [name=amount]', str(amount))
        self.pg.fill('section:has(#add) [name=note]', new_note)
        self.pg.click(B('Save changes'))
        self.find(new_note)

    def loaded(self, n):
        js(self.pg, 'n => { const e = document.querySelector("[data-total]"); return e && +e.dataset.total === n && /entries\\./.test(e.textContent) }', n, 60000)
        return int(self.pg.get_attribute('[data-total]', 'data-load'))


def code_of(pg):
    return pg.wait_for_selector('[data-code=out]', timeout=20000).input_value()


def pair(phone, pc, access='View and edit'):
    phone.companion(access)
    pc.pg.click(B('Use two codes') if pc.pg.query_selector(B('Use two codes')) else B('Connect to NSBudget'))
    one = code_of(pc.pg)
    phone.use(one)
    two = code_of(phone.pg)
    pc.pg.fill('[data-code=in]', two)
    pc.pg.click(B('Use this code'))
    a = phone.pg.wait_for_selector('[data-check]', timeout=20000).inner_text()
    b = pc.pg.wait_for_selector('[data-check]', timeout=20000).inner_text()
    return one, two, a, b


def confirm(phone, pc):
    phone.pg.click(B('The codes match'))
    pc.pg.click(B('The codes match'))
    js(pc.pg, "document.querySelector('[data-link]').dataset.link === 'on'")


def one_scan(phone, pc, wait=0):
    phone.companion()
    pc.pg.click(B('with one scan'))
    code = code_of(pc.pg)
    if wait:
        pc.pg.wait_for_timeout(wait * 1000)
        code = code_of(pc.pg)
    phone.use(code)
    phone.pg.click(B('Connect'))
    js(pc.pg, "document.querySelector('[data-link]').dataset.link === 'on'", timeout=25000)
    return code


print('Phone stand-in:', PHONE, '| PC:', PC, '| camera:', 'on' if CAM else 'off', flush=True)
with sync_playwright() as p:
    try:
        phone, pc = Phone(p), Pc(p)
        phone.add(100, 'P-one')
        phone.add(200, 'P-two')
        phone.add(300, 'P-three')

        # --- first connection
        pc.pg.click(B('Connect to NSBudget'))
        mine = code_of(pc.pg)
        phone.companion()
        phone.use(mine[:-3])
        ok('a code that is not complete is refused', 'not complete' in phone.pg.inner_text('.read [role=alert]') or 'damaged' in phone.pg.inner_text('.read [role=alert]'))
        pc.pg.fill('[data-code=in]', mine)
        pc.pg.click(B('Use this code'))
        ok('the wrong kind of code is refused', "not the phone's code" in js(pc.pg, "document.querySelector('.read [role=alert]').textContent"))
        pc.pg.click(B('Stop'))
        one, two, a, b = pair(phone, pc)
        ok('two codes connect, and both screens show the same check code', a == b and len(a) == 7, (len(one), len(two), a))
        pc.pg.wait_for_timeout(500)
        ok('no budget is sent before both people confirm', not pc.pg.query_selector('#budget') and not pc.pg.query_selector('[data-entry]'))
        phone.pg.click(B('The codes match'))
        pc.pg.wait_for_timeout(700)
        ok('one confirmation is not enough', not pc.pg.query_selector('#budget'))
        pc.pg.click(B('The codes match'))
        pc.loaded(3)
        ok('the PC shows the phone\'s budget', pc.pg.inner_text('section:has(#budget) ul') == phone.pg.inner_text('section:has(#accounts) ul'))

        # --- both directions
        pc.add(50, 'C-one')
        js(phone.pg, '+document.querySelector("[data-total]").dataset.total === 4')
        js(pc.pg, "!document.querySelector('[data-waiting]')")
        ok('an entry added on the PC is saved on the phone', bool(phone.pg.wait_for_selector('li:has-text("C-one")')))
        phone.change('P-one', 111, 'P-one changed')
        ok('a change on the phone appears on the PC', bool(pc.find('P-one changed')))
        pc.find('P-two')
        pc.pg.click('li[data-entry]:has-text("P-two") ' + B('Change'))
        phone.change('P-two', 222, 'P-two phone')
        pc.pg.wait_for_timeout(500)
        pc.pg.fill('section:has(#add) [name=note]', 'P-two pc')
        pc.pg.click(B('Save changes'))
        pc.pg.wait_for_selector('[data-stuck]')
        t = pc.pg.inner_text('[data-stuck]')
        ok('if both change the same entry, the PC shows both and saves nothing yet', 'P-two phone' in t and 'P-two pc' in t and bool(phone.pg.query_selector('li:has-text("P-two phone")')))
        pc.pg.click(B('Use my change'))
        ok('then it uses the version the person chooses', bool(phone.pg.wait_for_selector('li:has-text("P-two pc")')) and phone.total() == 4)
        js(pc.pg, "!document.querySelector('[data-waiting]')")

        # --- not trusted: changes wait in memory, and the page warns before closing
        phone.pg.click(B('Disconnect'))
        js(pc.pg, "document.querySelector('[data-link]').dataset.link === 'off'")
        pc.add(60, 'C-offline')
        ok('the PC keeps working after the phone disconnects', pc.waiting() == 1 and 'only in this window' in pc.pg.inner_text('section:has(#waiting)') and phone.total() == 4)
        ok('an untrusted PC stores nothing', pc.pg.evaluate("new Promise(r=>{const q=indexedDB.open('nsbudget-companion-test');q.onsuccess=()=>{const c=q.result.transaction('boxes').objectStore('boxes').count();c.onsuccess=()=>r(c.result)}})") == 0)
        _, _, a, b = pair(phone, pc)
        confirm(phone, pc)
        js(phone.pg, '+document.querySelector("[data-total]").dataset.total === 5')
        pc.loaded(5)
        ok('the waiting change is sent once after reconnecting', pc.waiting() == 0 and len(phone.pg.query_selector_all('li:has-text("C-offline")')) == 1)

        # --- trust
        pc.pg.click(B('Trust this device'))
        phone.pg.wait_for_selector('text=wants to be a trusted device')
        phone.pg.wait_for_timeout(400)
        n = phone.pg.evaluate("new Promise(r=>{const q=indexedDB.open('nsbudget-test');q.onsuccess=()=>{const c=q.result.transaction('trusts').objectStore('trusts').count();c.onsuccess=()=>r(c.result)}})")
        ok('trust is not saved until both people choose it', n == 0)
        phone.pg.click(B('Trust this device'))
        pc.pg.wait_for_selector('text=This phone is trusted')
        phone.pg.wait_for_selector('text=This is a trusted device')
        safe = phone.pg.evaluate("new Promise(r=>{const q=indexedDB.open('nsbudget-test');q.onsuccess=()=>{const g=q.result.transaction('trusts').objectStore('trusts').getAll();g.onsuccess=()=>r(g.result.map(t=>[t.secret.extractable,t.certificate.constructor.name,Math.round((t.expires-Date.now())/864e5)]))}})")
        ok('the saved secret cannot be read out, and trust ends within a year', len(safe) == 1 and safe[0][0] is False and safe[0][1] == 'RTCCertificate' and 360 <= safe[0][2] <= 365, safe)

        # --- phone app closed without warning
        pc.pg.wait_for_timeout(2500)
        phone.c.close()
        js(pc.pg, "document.querySelector('[data-link]').dataset.link !== 'on'", timeout=40000)
        pc.add(70, 'C-phone-closed')
        pc.change('C-one', 55, 'C-one changed')
        pc.find('P-three')
        pc.pg.click('li[data-entry]:has-text("P-three") ' + B('Delete'))
        js(pc.pg, "document.querySelector('[data-waiting]').dataset.waiting === '3'")
        ok('the PC can still add, change and delete', pc.waiting() == 3)

        # --- PC browser closed too
        pc.pg.wait_for_timeout(500)
        pc.c.close()
        phone, pc = Phone(p), Pc(p)
        ok('after both browsers are closed, the PC still has the copy and 3 waiting changes', pc.waiting() == 3 and bool(pc.find('C-phone-closed')) and phone.total() == 5)
        phone.change('C-one', 99, 'C-one phone')
        one = one_scan(phone, pc)
        pc.pg.wait_for_selector('[data-stuck]', timeout=20000)
        js(phone.pg, '+document.querySelector("[data-total]").dataset.total === 6')
        ok('one scan reconnects, with no check code and nothing scanned back', not phone.pg.query_selector('[data-code=out]'), '%d characters' % len(one))
        ok('the other waiting changes are saved, and only the double change waits', pc.waiting() == 1 and len(phone.pg.query_selector_all('li:has-text("C-phone-closed")')) == 1 and not phone.pg.query_selector('li:has-text("P-three")'))
        pc.pg.click(B("Keep the phone's version"))
        js(pc.pg, "!document.querySelector('[data-waiting]')")
        ok('keeping the phone\'s version changes nothing on the phone', bool(phone.pg.query_selector('li:has-text("C-one phone")')) and bool(pc.find('C-one phone')))
        pc.pg.fill('#find', '')
        js(pc.pg, 't => document.querySelector("section:has(#budget) ul").innerText === t', phone.pg.inner_text('section:has(#accounts) ul'))
        ok('both show the same balances', True)

        # --- PC frozen or reply lost: the phone saves, but the answer never arrives
        phone.pg.evaluate("(()=>{const o=RTCDataChannel.prototype.send;window.__send=o;RTCDataChannel.prototype.send=function(d){if(typeof d==='string'&&/\"t\":\"(saved|changed)\"/.test(d))return;return o.call(this,d)};return 1})()")
        pc.add(80, 'C-lost-reply')
        js(phone.pg, '+document.querySelector("[data-total]").dataset.total === 7')
        pc.change('C-lost-reply', 81, 'C-lost-reply edited')
        ok('a later edit waits behind a save with no reply', pc.waiting() == 2 and phone.total() == 7)
        phone.change('C-lost-reply', 500, 'C-lost-reply phone')
        pc.pg.wait_for_timeout(300)
        phone.c.close()
        pc.c.close()
        phone, pc = Phone(p), Pc(p)
        ok('both are still waiting after the browsers are closed', pc.waiting() == 2, pc.waiting())
        one_scan(phone, pc)
        pc.pg.wait_for_selector('[data-stuck]', timeout=20000)
        t = pc.pg.inner_text('[data-stuck]')
        ok('the lost save is not added twice, and the phone\'s change is not replaced', phone.total() == 7 and 'C-lost-reply phone' in t and 'C-lost-reply edited' in t and bool(phone.pg.query_selector('li:has-text("C-lost-reply phone")')))
        pc.pg.click(B("Keep the phone's version"))
        js(pc.pg, "!document.querySelector('[data-waiting]')")

        # --- 50,000 entries, live
        phone.pg.click(B('Add 50,000 made-up entries'))
        js(phone.pg, '+document.querySelector("[data-total]").dataset.total === 50007', timeout=90000)
        ms = pc.loaded(50007)
        js(pc.pg, 't => document.querySelector("section:has(#budget) ul").innerText === t', phone.pg.inner_text('section:has(#accounts) ul'))
        ok('50,007 entries load on the PC with the same balances', True, '%d ms' % ms)
        import time as T
        t0 = T.time()
        pc.add(5, 'C-after-50000')
        js(phone.pg, '+document.querySelector("[data-total]").dataset.total === 50008')
        ok('saving is still quick with 50,000 entries', T.time() - t0 < 8, '%.1f s from pressing Add to the phone showing it' % (T.time() - t0))

        # --- waiting a while before scanning
        pc.pg.wait_for_timeout(3000)
        phone.pg.click(B('Disconnect'))
        js(pc.pg, "document.querySelector('[data-link]').dataset.link === 'off'")
        for wait in (35, 60):
            try:
                one_scan(phone, pc, wait)
                pc.loaded(50008)
                good = True
            except Exception as ex:
                good = False
                print('   ', str(ex)[:200])
                if pc.pg.query_selector(B('Stop')):
                    pc.pg.click(B('Stop'))
            ok('one scan works after the code has been on screen for %d seconds' % wait, good)
            if good:
                phone.pg.click(B('Disconnect'))
                js(pc.pg, "document.querySelector('[data-link]').dataset.link === 'off'")
            pc.pg.wait_for_timeout(500)

        # --- trust removed on the phone
        one_scan(phone, pc)
        pc.loaded(50008)
        phone.pg.evaluate("new Promise(r=>{const q=indexedDB.open('nsbudget-test');q.onsuccess=()=>{const t=q.result.transaction('trusts','readwrite');t.objectStore('trusts').clear();t.oncomplete=()=>r(1)}})")
        pc.add(6, 'C-after-removal')
        js(pc.pg, "document.querySelector('[data-link]').dataset.link === 'off'")
        pc.pg.wait_for_timeout(500)
        ok('if trust is removed, the next save is refused and the connection closes', phone.total() == 50008 and pc.waiting() == 1 and 'removed from Trusted devices' in pc.pg.inner_text('section:has(#connect)') and not pc.pg.query_selector(B('with one scan')))

        # --- pair again as view only: changes stay on the PC
        pair(phone, pc, 'View only')
        confirm(phone, pc)
        pc.loaded(50008)
        pc.pg.wait_for_timeout(800)
        ok('with View only, the waiting change is kept and nothing is saved', phone.total() == 50008 and pc.waiting() == 1 and not pc.pg.query_selector('section:has(#add)') and 'view only' in pc.pg.inner_text('section:has(#waiting)'))

        # --- a changed Companion cannot get around View only
        forced = pc.pg.evaluate("""async () => { const seen = []; const o = RTCDataChannel.prototype.send;
          return await new Promise((done) => { RTCDataChannel.prototype.send = function (d) { RTCDataChannel.prototype.send = o; o.call(this, d);
            this.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.t === 'refused') { seen.push(m.why); done(seen); } });
            o.call(this, JSON.stringify({t:'save', save:{op:'add', saveId:'forced-1', id:'forced-entry', fields:{date:'2026-11-30', from:'cash', to:'groceries', paise:100, note:'FORCED'}}})); };
            setTimeout(() => done(seen), 6000); }); }""")
        ok('the phone itself refuses a forced save with View only', forced == ['view-only'] and phone.total() == 50008, forced)
        bad = pc.pg.evaluate("""() => { const o = RTCDataChannel.prototype.send; RTCDataChannel.prototype.send = function (d) { RTCDataChannel.prototype.send = o; o.call(this, '{"t":"restore","everything":true}'); }; return 1 }""")
        js(pc.pg, "document.querySelector('[data-link]').dataset.link === 'off'")
        ok('a message that is not allowed closes the connection', phone.total() == 50008 and 'not allow' in phone.pg.inner_text('section:has(#companion)'))

        # --- a different budget
        other = Phone(p, 'other-phone')
        pair(other, pc)
        other.pg.click(B('The codes match'))
        pc.pg.click(B('The codes match'))
        pc.pg.wait_for_selector('text=has a different budget', timeout=15000)
        ok('waiting changes are never sent to a different budget', other.total() == 0 and pc.waiting() == 1)
        other.c.close()

        # --- offline start and clearing
        pc_site.stop()
        pc.c.close()
        pc = Pc(p)
        ok('the Companion opens with its website off, with the waiting change', pc.waiting() == 1)
        pc.pg.click(B('Clear this PC'))
        js(pc.pg, "!document.querySelector('#budget')")
        left = pc.pg.evaluate("new Promise(r=>{const q=indexedDB.open('nsbudget-companion-test');q.onsuccess=()=>{const t=q.result.transaction(['boxes','keys','trusts']);const n=[];for(const s of ['boxes','keys','trusts']){t.objectStore(s).count().onsuccess=e=>n.push(e.target.result)}t.oncomplete=()=>r(n)}})")
        ok('Clear this PC warns first, then removes everything', left == [0, 0, 0] and any('not saved on your phone' in m for _, m in pc.leaving), left)
        pc_site.start()
        ok('no errors in the pages', not errors, errors[:5])
        phone.c.close()
        pc.c.close()
    except Exception as e:
        ok('the test ran to the end', False, str(e)[:700])
        for who, x in (('phone', 'phone'), ('pc', 'pc')):
            try:
                print(who, 'screen:', globals()[x].pg.inner_text('section:has(#companion)' if who == 'phone' else 'section:has(#connect)')[:500])
            except Exception:
                pass
        print('errors', errors[:5])
    finally:
        phone_site.stop()
        pc_site.stop()
        profiles.clean()
finish()
