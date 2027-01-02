"""Screen movement, swiping, the first keypad, Undo, and returning to the same place. All data is made up.
   Use: python -X utf8 motion_test.py chrome   (or msedge)"""
import datetime
import json
import sys

from flow import *

CH = sys.argv[1]
FAKE_APP = "const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q);"
EMPTY = """()=>{window.__empty=[];const f=()=>{const p=document.querySelector('.page');if(document.querySelector('main .opening')||!p||!p.querySelector('h1,h2'))window.__empty.push(location.hash);requestAnimationFrame(f)};f()}"""
T = datetime.date.today()
errors = []


class Finger:
    def __init__(self, c, pg):
        self.cd, self.pg = c.new_cdp_session(pg), pg

    def _send(self, kind, x=None, y=None):
        self.cd.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [] if x is None else [{'x': x, 'y': y}]})

    def drag(self, x, y, dx, dy, steps=8):
        self._send('touchStart', x, y)
        for i in range(1, steps + 1):
            self._send('touchMove', x + dx * i / steps, y + dy * i / steps)
            self.pg.wait_for_timeout(12)
        self._send('touchEnd')
        self.pg.wait_for_timeout(120)

    def on(self, selector, dx, dy=0, at=0.6):
        self.pg.locator(selector).first.scroll_into_view_if_needed()
        self.pg.wait_for_timeout(150)
        b = self.pg.locator(selector).first.bounding_box()
        y = max(70, min(b['y'] + min(b['height'] / 2, 90), 700))
        self.drag(b['x'] + b['width'] * at, y, dx, dy)


CONTRAST = """sel => { const e = document.querySelector(sel), s = getComputedStyle(e);
  const rgb = c => (c.match(/[\d.]+/g) || []).map(Number);
  const lum = ([r, g, b]) => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  let bg = rgb(s.backgroundColor), x = e;
  while (bg.length > 3 && bg[3] === 0 && x.parentElement) { x = x.parentElement; bg = rgb(getComputedStyle(x).backgroundColor); }
  if (s.backgroundImage && s.backgroundImage !== 'none') return 0;   /* a gradient: the general button look won over the button's own colour */
  const a = lum(rgb(s.color)), b = lum(bg.slice(0, 3));
  return Math.round(((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)) * 10) / 10; }"""


def new_page(b, site, width=390, height=844, touch=True, script='', **kw):
    c = b.new_context(viewport={'width': width, 'height': height}, has_touch=touch, is_mobile=touch, **kw)
    pg = c.new_page()
    watch(pg, errors)
    pg.add_init_script(FAKE_APP + script)
    pg.goto(site.url('/app/'))
    pg.click('[data-quick]')
    pg.wait_for_selector('[data-net]')
    return c, pg


def add(pg, amount, payee='', days=0):
    visit(pg, '/new', '[name=tab]')
    if pg.query_selector('dialog[open]'):
        pg.click('dialog[open] button:has-text("Close")')
        js(pg, "!document.querySelector('dialog')")
    pg.fill('[name=amount]', str(amount))
    pick(pg, 'category0', 'Groceries')
    pick(pg, 'account', 'Bank account')
    pg.fill('[name=date]', (T - datetime.timedelta(days=days)).isoformat())
    if payee:
        pg.fill('[name=payee]', payee)
    save(pg, 'Entry saved')


def month(pg):
    return pg.inner_text('.month h2')


with sync_playwright() as p:
    site = Site(APP)
    b = p.chromium.launch(channel=CH)

    # --- A phone with touch
    c, pg = new_page(b, site)
    f = Finger(c, pg)
    visit(pg, '/new', '[name=tab]')
    pg.wait_for_timeout(600)
    ok('by default a new entry opens the form first, not the number pad', not pg.query_selector('dialog[open]'))
    pg.click('button:has-text("Cancel")')
    visit(pg, '/settings/all', '[name=feel-keypad]')
    ok('the choice in Settings is off at first', not pg.is_checked('[name=feel-keypad]'))
    pg.check('[name=feel-keypad]')
    visit(pg, '/new', '[name=tab]')
    js(pg, "!!document.querySelector('dialog[open] [data-key]')")
    ok('turned on in Settings, the pad opens first from then on', True)
    ok('the keypad opens first for a new entry', pg.inner_text('dialog[open] h2') == 'Amount' and pg.inner_text('[data-use]') == 'Next')
    pg.wait_for_timeout(400)
    for k in '250':
        pg.tap('[data-key="%s"]' % k)
    pg.tap('[data-use]')
    js(pg, "!document.querySelector('dialog')")
    ok('Next puts the amount in the box', pg.input_value('[name=amount]') == '250.00', pg.input_value('[name=amount]'))
    pick(pg, 'category0', 'Groceries')
    pick(pg, 'account', 'Bank account')
    pg.click('button:has-text("Change date to yesterday")')
    ok('one tap changes the date to yesterday', pg.input_value('[name=date]') == (T - datetime.timedelta(days=1)).isoformat() and not pg.query_selector('button:has-text("Change date to yesterday")'))
    pg.click('button:text-is("Save and new")')
    toast(pg, 'Entry saved')
    js(pg, "!!document.querySelector('dialog[open] [data-key]')")
    ok('Save and new opens the keypad again, with no amount', pg.inner_text('[data-sum-text]') == '0')
    pg.wait_for_timeout(350)
    head = pg.locator('.sheet-head').bounding_box()
    f.drag(head['x'] + 120, head['y'] + 10, 0, 40)
    pg.wait_for_timeout(350)
    stays = bool(pg.query_selector('dialog[open]'))
    f.drag(head['x'] + 120, head['y'] + 10, 0, 180)
    js(pg, "!document.querySelector('dialog')")
    ok('a panel closes when it is dragged down far enough, and stays open otherwise', stays)
    pg.click('button:has-text("Cancel")')
    for i in range(34):
        add(pg, 100 + i, 'Shop %d' % i, i // 2)

    # --- Returning to the same place
    visit(pg, '/entries', '[data-entry]')
    pg.evaluate('scrollTo(0, 1200)')
    pg.wait_for_timeout(250)
    y = pg.evaluate('scrollY')
    row = pg.evaluate("[...document.querySelectorAll('a[data-entry]')].find(a => a.getBoundingClientRect().top > 200).dataset.entry")
    pg.evaluate("id => document.querySelector(`a[data-entry='${id}']`).click()", row)
    pg.wait_for_selector('button:has-text("Move to Trash")')
    top = pg.evaluate('scrollY')
    pg.go_back()
    pg.wait_for_selector('a[data-entry="%s"]' % row)
    js(pg, 'y => Math.abs(scrollY - y) < 3', y)
    ok('a new page starts at the top, and Back returns to the same place', top == 0 and y > 900, [top, y, pg.evaluate('scrollY')])
    pg.evaluate('scrollTo(0, 0)')
    pg.fill('[name=search]', 'Shop 3')
    pg.click('[name=fquick][value=out]')
    js(pg, "document.querySelectorAll('a[data-entry]').length < 12")
    pg.wait_for_timeout(300)
    found = pg.evaluate("document.querySelectorAll('a[data-entry]').length")
    pg.locator('a[data-entry]').first.click()
    pg.wait_for_selector('button:has-text("Move to Trash")')
    pg.go_back()
    pg.wait_for_selector('[name=search]')
    js(pg, "n => document.querySelectorAll('a[data-entry]').length === n", found)
    ok('Back keeps the search and filters', found > 0 and pg.input_value('[name=search]') == 'Shop 3' and pg.is_checked('[name=fquick][value=out]'), found)
    pg.click('.bottom a[href="#/reports"]')
    js(pg, "document.querySelector('.page').dataset.route === '/reports'")
    pg.click('.bottom a[href="#/entries"]')
    js(pg, "document.querySelector('.page').dataset.route === '/entries'")
    ok('opening Entries from the menu starts with no search', pg.input_value('[name=search]') == '' and pg.is_checked('[name=fquick][value=""]'))
    pg.evaluate('scrollTo(0, 900)')
    pg.wait_for_timeout(300)
    js(pg, "document.documentElement.hasAttribute('data-away')")
    hid = pg.evaluate("getComputedStyle(document.querySelector('.plus')).pointerEvents") == 'none'
    pg.evaluate("document.querySelector('.plus').focus()")
    pg.keyboard.press('Shift')
    keys = pg.evaluate("document.querySelector('.plus').matches(':focus-visible') ? getComputedStyle(document.querySelector('.plus')).pointerEvents : 'auto'")
    pg.evaluate("document.activeElement.blur(); scrollTo(0, 700)")
    js(pg, "!document.documentElement.hasAttribute('data-away')")
    # owner 13 Dec 2026: the + floats above the bar again (1.17.1), so it steps aside on the way down
    ok('the + button hides on the way down, and comes back on the way up or with the keyboard', hid and keys != 'none')
    pg.click('.bottom a[href="#/entries"]')
    js(pg, 'scrollY === 0')
    ok('tapping the open tab again goes to the top', True)

    # --- Swiping an entry
    count_ = lambda: pg.evaluate("document.querySelectorAll('a[data-entry]').length")
    net = home(pg)[0]
    visit(pg, '/entries', '[data-entry]')
    total = count_()
    first = pg.get_attribute('a[data-entry]', 'data-entry')
    f.on('a[data-entry]', 10, 160)
    f.on('a[data-entry]', -30)
    pg.wait_for_timeout(300)
    ok('scrolling or a short swipe does not open the Trash button or the entry', not pg.query_selector('[data-swipe-trash]') and pg.evaluate("location.hash") == '#/entries')
    pg.evaluate('scrollTo(0, 0)')
    f.on('a[data-entry]', -130)
    pg.wait_for_selector('[data-swipe-trash]')
    pg.wait_for_timeout(300)
    here = pg.evaluate('location.hash')
    size = pg.locator('[data-swipe-trash]').bounding_box()
    f.on('a[data-entry] >> nth=1', -130)
    pg.wait_for_timeout(350)
    one = pg.evaluate("[...document.querySelectorAll('.swipe .item')].filter(x => x.style.translate.startsWith('-')).length")
    f.on('a[data-entry] >> nth=1', 130, at=0.5)
    pg.wait_for_timeout(350)
    closed = not pg.query_selector('[data-swipe-trash]')
    ok('swiping left shows one Trash button at a time, and swiping right hides it', here == '#/entries' and size['width'] >= 80 and one == 1 and closed, [here, size, one, closed])
    pg.evaluate('scrollTo(0, 0)')
    f.on('a[data-entry]', -130)
    pg.wait_for_selector('[data-swipe-trash]')
    pg.wait_for_timeout(300)
    pg.tap('a[data-entry="%s"] strong' % first)
    pg.wait_for_timeout(350)
    ok('tapping an open row closes it, and does not open the entry', not pg.query_selector('[data-swipe-trash]') and pg.evaluate('location.hash') == '#/entries')
    pg.emulate_media(color_scheme='dark')   # owner screenshots 7 Dec 2026: in dark mode Trash and Undo were dark on dark
    pg.wait_for_timeout(300)
    f.on('a[data-entry]', -130)
    pg.wait_for_selector('[data-swipe-trash]')
    pg.wait_for_timeout(300)
    trash_c = pg.evaluate(CONTRAST, '[data-swipe-trash]')
    pg.tap('[data-swipe-trash]')
    toast(pg, 'Moved to Trash')
    pg.wait_for_selector('[data-undo]')
    undo_c = pg.evaluate(CONTRAST, '[data-undo]')
    ok('dark mode: the Trash button and the Undo button are easy to read (contrast at least 4.5)', trash_c >= 4.5 and undo_c >= 4.5, [trash_c, undo_c])
    pg.emulate_media(color_scheme='light')
    js(pg, "id => !document.querySelector(`a[data-entry='${id}']`)", first)
    moved = home(pg)[0]
    pg.tap('[data-undo]')
    toast(pg, 'Change undone')
    js(pg, "n => document.querySelector('[data-net]').dataset.net === String(n)", net)
    visit(pg, '/entries', 'a[data-entry="%s"]' % first)
    ok('the swiped entry goes to Trash, and Undo brings it and the totals back', moved != net and count_() == total, [net, moved])
    pg.locator('a[data-entry]').first.click()
    pg.click('button:has-text("Move to Trash")')
    toast(pg, 'Moved to Trash')
    js(pg, "id => !document.querySelector(`a[data-entry='${id}']`)", first)
    pg.tap('[data-undo]')
    pg.wait_for_selector('a[data-entry="%s"]' % first)
    ok('Undo also works after using the button on the entry', True)
    add(pg, 77, 'Marked')
    pg.wait_for_selector('.fresh')
    ok('a saved entry is marked for a moment', pg.locator('.fresh').count() == 1 and 'Marked' in pg.inner_text('.fresh'))

    # --- Swiping between months
    for name, to, sel in (('Home', '/', 'section.turns .flow'), ('Budgets', '/budgets', '.on-budgets .three'), ('Calendar', '/calendar', '.calendar tbody'), ('Reports', '/reports', '.turns .sides')):
        visit(pg, to, sel)
        start = month(pg)
        f.on(sel, 150, at=0.3)
        js(pg, "t => document.querySelector('.month h2').textContent !== t", start)
        before = month(pg)
        pg.wait_for_timeout(500)
        f.on(sel, -150, at=0.8)
        js(pg, "t => document.querySelector('.month h2').textContent === t", start)
        f.on(sel, 20, 120, at=0.5)
        pg.wait_for_timeout(300)
        ok('%s: swiping right and left changes the month, and scrolling does not' % name, before != start and month(pg) == start, [start, before, month(pg)])
        pg.wait_for_timeout(300)
    visit(pg, '/', '[data-income]')
    start = month(pg)
    box = pg.locator('section.turns .flow').first
    box.scroll_into_view_if_needed()
    f.drag(6, box.bounding_box()['y'] + 20, 160, 0)
    pg.wait_for_timeout(300)
    ok("the phone's own Back swipe at the edge does not change the month", month(pg) == start)

    # --- Smooth and safe changes
    visit(pg, '/more', '.more-grid')
    pg.wait_for_timeout(700)
    pg.evaluate(EMPTY)
    for to in ('/entries', '/reports', '/accounts', '/more', '/budgets', '/', '/calendar', '/bills', '/goals', '/debts', '/names', '/history', '/trash', '/settings/all', '/backup', '/'):
        visit(pg, to, '.page h1')
        pg.wait_for_timeout(350)
    ok('no empty screen appears between 16 screens', pg.evaluate('window.__empty.length') == 0, pg.evaluate('window.__empty'))
    pg.evaluate("for (const t of ['/entries', '/reports', '/more', '/accounts', '/budgets']) location.hash = t")
    js(pg, "document.querySelector('.page').dataset.route === '/budgets' && !document.documentElement.dataset.move")
    for _ in range(4):
        pg.evaluate('history.back()')
    js(pg, "location.hash === '#/entries' && document.querySelector('.page').dataset.route === '/entries'")
    ok('many quick changes always end on the right screen', pg.inner_text('.page h1') == 'Entries')
    wrong = []
    for gap in list(range(0, 60, 3)) + [80, 120, 200]:
        visit(pg, '/bills', '.page h1')
        pg.evaluate("location.hash = '/goals'")
        js(pg, "document.querySelector('.page').dataset.route === '/goals' && !document.documentElement.dataset.move")
        pg.evaluate("g => new Promise((r) => { history.back(); setTimeout(() => { location.hash = '/budgets'; r(1); }, g); })", gap)
        pg.wait_for_timeout(700)
        x = pg.evaluate("[location.hash, document.querySelector('.page').dataset.route]")
        if x[0] != '#' + x[1] or (gap > 30 and x[1] != '/budgets'):
            wrong.append((gap, x))
    ok('going back and opening another page always shows the page in the address, whatever the gap', not wrong, wrong)
    visit(pg, '/more', '.more-grid')
    pg.wait_for_timeout(500)
    pg.evaluate("document.querySelector('.bottom a[href=\"#/reports\"]').click()")
    pg.wait_for_timeout(40)
    box = pg.locator('.bottom a[href="#/accounts"]').bounding_box()
    pg.touchscreen.tap(box['x'] + 20, box['y'] + 20)
    js(pg, "document.querySelector('.page').dataset.route === '/accounts'")
    ok('a tap works while a screen is still moving', True)

    # --- Choices in Settings
    visit(pg, '/settings/all', '[name=feel-motion]')
    pg.click('[name=feel-keypad]')
    pg.click('[name=feel-motion]')
    still = pg.evaluate("'still' in document.documentElement.dataset")
    visit(pg, '/new', '[name=amount]')
    pg.wait_for_timeout(400)
    off = not pg.query_selector('dialog[open]')
    pg.click('[data-calculator]')
    pg.wait_for_selector('dialog[open]')
    run = pg.evaluate("document.getAnimations().filter(a => a.playState === 'running').length")
    pg.keyboard.press('Escape')
    js(pg, "!document.querySelector('dialog')")
    pg.click('button:has-text("Cancel")')
    pg.reload()
    pg.wait_for_selector('.page h1')
    again = pg.evaluate("'still' in document.documentElement.dataset")
    visit(pg, '/settings/all', '[name=feel-motion]')
    states = [pg.is_checked('[name=feel-%s]' % n) for n in ('motion', 'vibration', 'keypad')]
    ok('animations and the first keypad can be turned off, and the choices are kept', still and off and run == 0 and again and states == [False, True, False], [still, off, run, again, states])
    c.close()

    # --- A device that asks for less movement
    c, pg = new_page(b, site, reduced_motion='reduce')
    visit(pg, '/more', '.more-grid')
    pg.evaluate("location.hash = '/budgets'")
    most = 0
    for _ in range(12):
        most = max(most, pg.evaluate("document.getAnimations().filter(a => a.playState === 'running' && a.effect.getComputedTiming().duration > 1).length"))
        pg.wait_for_timeout(20)
    visit(pg, '/new', '[name=amount]')
    pg.click('[data-calculator]')   # the keypad opens by itself only when turned on in Settings (6 Dec 2026)
    js(pg, "!!document.querySelector('dialog[open]')")
    panel = pg.evaluate("document.getAnimations().filter(a => a.playState === 'running' && a.effect.getComputedTiming().duration > 1).length")
    pg.click('dialog[open] button:has-text("Close")')
    js(pg, "!document.querySelector('dialog')")
    ok('nothing moves when the device asks for less movement', most == 0 and panel == 0, [most, panel])
    c.close()

    # --- A browser without screen transitions
    c, pg = new_page(b, site, script='Document.prototype.startViewTransition = undefined;')
    add(pg, 50, 'Plain')
    for i in range(16):
        add(pg, 60 + i, 'Plain %d' % i, i)
    visit(pg, '/entries', '[data-entry]')
    pg.evaluate('scrollTo(0, 500)')
    pg.wait_for_timeout(200)
    y = pg.evaluate('scrollY')
    pg.evaluate("[...document.querySelectorAll('a[data-entry]')].at(-3).click()")
    pg.wait_for_selector('button:has-text("Move to Trash")')
    pg.go_back()
    pg.wait_for_selector('[data-entry]')
    js(pg, 'y => Math.abs(scrollY - y) < 3', y)
    ok('browsers without screen transitions work too, and return to the same place', y > 300, y)
    c.close()

    # --- A computer
    c, pg = new_page(b, site, 1440, 900, touch=False)
    visit(pg, '/new', '[name=amount]')
    pg.wait_for_timeout(300)
    ok('on a computer, the cursor is in the amount box and no keypad opens', not pg.query_selector('dialog[open]') and pg.evaluate("document.activeElement.name") == 'amount')
    for i in range(30):
        add(pg, 200 + i, 'Alpha shop' if i % 3 == 0 else 'Beta shop', i)
    visit(pg, '/entries', 'tr[data-entry]')
    pg.fill('[name=search]', 'Alpha')
    js(pg, "document.querySelectorAll('tr[data-entry]').length === 10")
    pg.locator('tr[data-entry] a').nth(2).click()
    pg.wait_for_selector('.side-panel button:has-text("Move to Trash")')
    same = pg.input_value('[name=search]')
    pg.click('.side-panel button:has-text("Move to Trash")')
    toast(pg, 'Moved to Trash')
    js(pg, "document.querySelectorAll('tr[data-entry]').length === 9")
    pg.click('[data-undo]')
    js(pg, "document.querySelectorAll('tr[data-entry]').length === 10")
    ok('the list beside an entry keeps its search, and Undo works there', same == 'Alpha' and pg.input_value('[name=search]') == 'Alpha')
    pg.evaluate("location.hash = '/reports'")
    js(pg, "document.querySelector('.page').dataset.route === '/reports'")
    pg.wait_for_timeout(1500)
    ok('no movement is left behind after a change', pg.evaluate("!document.documentElement.dataset.move && document.getAnimations().filter(a => a.playState === 'running').length") == 0)
    c.close()

    # --- Shortcuts on the app icon
    m = json.load(open(APP + '/app/manifest.webmanifest', encoding='utf-8'))
    c, pg = new_page(b, site, script="Object.defineProperty(window, 'launchQueue', { value: { setConsumer: (f) => { window.__launch = f; } } });")
    good = []
    for s, sel in zip(m['shortcuts'], ('[name=tab][value=spend]', '[name=pastetext]', '[name=tab][value=income]', 'h1:has-text("Receive money")')):
        visit(pg, '/more', '.more-grid')
        pg.evaluate("u => window.__launch({ targetURL: new URL(u, location.href).href })", s['url'])
        pg.wait_for_selector(sel)
        good.append(pg.is_checked(sel) if 'tab' in sel else True)
    pg.evaluate("window.__launch({ targetURL: new URL('./', location.href).href })")
    pg.wait_for_timeout(200)
    ok('the app icon shortcuts use this window and open the right page', good == [True] * 4 and m['launch_handler']['client_mode'] == 'focus-existing' and pg.evaluate('location.hash') == '#/receive', good)
    c.close()

    ok('no errors were reported', not errors, errors[:5])
    b.close()
    site.stop()
finish()
