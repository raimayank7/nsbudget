"""Every setting of NSBudget, one after another, on a computer (desktop Chrome) or a phone (real Chrome on the Android test
   phone), with made-up data (7 Dec 2026). After each setting it opens the main screens and checks: errors, words such as
   NaN or undefined on screen, sideways scrolling, things wider than the screen, cut-off text, and that the setting did
   what it says. Pictures of any screen with a problem are kept.
   Use: python -X utf8 settings_sweep.py desktop <folder>
        python -X utf8 settings_sweep.py phone <folder> <adb.exe> <device>"""
import json, os, re, subprocess, sys, time, urllib.request
from flow import *

MODE, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
F = "const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q);window.__gullus=[]"
BAD = re.compile(r'\bNaN\b|\bundefined\b|\[object |\bInfinity\b|Invalid Date|\bnull\b')
CHECK = r"""() => {
  const W = innerWidth, out = { wide: [], cut: [] };
  const name = (e) => (e.getAttribute('aria-label') || e.innerText || e.tagName).trim().replace(/\s+/g, ' ').slice(0, 40);
  for (const e of document.querySelectorAll('main *, .bottom *, .buddy *')) {
    const r = e.getBoundingClientRect(), s = getComputedStyle(e);
    if (!r.width || s.visibility === 'hidden' || s.display === 'none') continue;
    if (r.right > W + 1 && !e.closest('.scroll-x, .tabs, .chips, [data-wide-ok], .buddy, .print-credit, .sr') && s.position !== 'fixed') out.wide.push(e.tagName + ' ' + name(e) + ' ' + Math.round(r.right - W) + 'px');
    if (e.children.length === 0 && e.innerText && s.overflow === 'hidden' && s.textOverflow === 'ellipsis' && e.scrollWidth > e.clientWidth + 1 && !e.closest('.sr')) out.cut.push(name(e));
  }
  out.sideways = document.documentElement.scrollWidth > W + 1;
  out.text = (document.querySelector('main')?.innerText || '');
  out.h1 = document.querySelector('main h1')?.innerText || '';
  for (const k of ['wide', 'cut']) out[k] = [...new Set(out[k])].slice(0, 8);
  return out;
}"""
errors, problems, log = [], [], []
site = Site(APP)

def note(tag, what, detail=''):
    problems.append({'when': tag, 'what': what, 'detail': detail})
    print('PROBLEM', tag, what, str(detail)[:200], flush=True)

def look(pg, tag, screens):
    for s in screens:
        pg.evaluate("p => location.hash = p", s)
        try:
            pg.wait_for_selector('main h1', timeout=20000)
        except Exception:
            note(tag, 'no heading on ' + s)
        pg.wait_for_timeout(700 if MODE == 'desktop' else 1400)
        r = pg.evaluate(CHECK)
        bad = sorted(set(BAD.findall(r['text'])))
        shot = False
        if bad: note(tag, s + ' shows ' + ', '.join(bad)); shot = True
        if r['sideways']: note(tag, s + ' scrolls sideways'); shot = True
        if r['wide']: note(tag, s + ' has things wider than the screen', r['wide']); shot = True
        if r['cut']: note(tag, s + ' cuts off text', r['cut']); shot = True
        if shot:
            pg.screenshot(path=os.path.join(OUT, re.sub(r'[^a-z0-9]+', '-', (tag + s).lower()) + '.png'), full_page=True)
        log.append([tag, s, r['h1']])
    n = len(errors)
    if n:
        for e in errors: note(tag, 'error', e)
        errors.clear()

def settings(pg):
    visit(pg, '/settings/all', '#s1')

def radio(pg, name, value, where='/settings/all'):
    visit(pg, where, '[name=%s]' % name)
    sel = '[name=%s][value="%s"]' % (name, value)
    if not pg.is_checked(sel):
        pg.click('label:has(%s)' % sel)   # people tap the card or tab, not the hidden round button inside it
    pg.wait_for_timeout(300)
    if not pg.is_checked(sel): note('choice ' + name, value + ' was not chosen')

def tick(pg, name, on):
    visit(pg, '/settings/all', '[name=%s]' % name)
    if pg.is_checked('[name=%s]' % name) != on:
        pg.click('[name=%s]' % name)
    pg.wait_for_timeout(300)
    if pg.is_checked('[name=%s]' % name) != on:
        note('tick ' + name, 'the tick did not change')

ALL = ['/', '/entries', '/new', '/reports', '/accounts', '/categories', '/budgets', '/bills', '/calendar', '/goals', '/debts', '/more', '/settings/all', '/home',
       '/recurring', '/planning', '/summary', '/streak', '/receive', '/backup', '/history', '/trash', '/import', '/lists', '/names']
FEW = ['/', '/entries', '/new', '/reports', '/accounts', '/settings/all', '/receive']

with sync_playwright() as p:
    if MODE == 'phone':
        ADB, DEV = sys.argv[3], sys.argv[4]
        adb = lambda *a: subprocess.run([ADB, '-s', DEV, *a], capture_output=True, text=True, timeout=120)
        adb('reverse', 'tcp:%d' % site.port, 'tcp:%d' % site.port)
        adb('shell', 'svc', 'power', 'stayon', 'true')
        adb('shell', 'pm', 'clear', 'com.android.chrome')
        adb('shell', 'am', 'start', '-a', 'android.intent.action.VIEW', '-d', site.url('/app/'), 'com.android.chrome')
        time.sleep(8)
        for _ in range(60):
            adb('forward', 'tcp:9339', 'localabstract:chrome_devtools_remote')
            try:
                urllib.request.urlopen('http://127.0.0.1:9339/json/version', timeout=3).read(); break
            except Exception:
                time.sleep(2)
        b = p.chromium.connect_over_cdp('http://127.0.0.1:9339')
        pg = next(x for c in b.contexts for x in c.pages if 'localhost:%d' % site.port in x.url)
        pg.add_init_script(F)
        pg.reload()
    else:
        b = p.chromium.launch(channel='chrome')
        ctx = b.new_context(viewport={'width': 1536, 'height': 864}, device_scale_factor=1.25, timezone_id='Asia/Kolkata')
        pg = ctx.new_page()
        pg.add_init_script(F)
        pg.goto(site.url('/app/'))
    watch(pg, errors)
    pg.wait_for_selector('[data-quick], [data-net]', timeout=90000)
    if pg.query_selector('[data-quick]'):
        pg.click('[data-quick]')
    pg.wait_for_selector('[data-net]', timeout=60000)

    # ---- made-up data, added the way a person would
    account(pg, 'HDFC Bank', 'bank', '52000')
    entry(pg, 'spend', '450', 'Vegetables and milk', category0='Groceries', account='Cash')
    entry(pg, 'spend', '1200', 'Petrol', category0='Groceries', account='HDFC Bank')
    entry(pg, 'income', '52000', 'November salary', income='Salary', account='HDFC Bank')
    print('data ready', flush=True)
    look(pg, 'plain', ALL)

    # ---- Look: every colour theme, light and dark
    for pal in ['teal', 'royal', 'plum', 'graphite']:
        radio(pg, 'palette', pal)
        for th in ['light', 'dark']:
            radio(pg, 'theme', th)
            ok_set = pg.evaluate("document.documentElement.dataset.theme") == th
            if not ok_set: note(f'{pal} {th}', 'the page did not switch to ' + th)
            look(pg, f'{pal} {th}', FEW)
    radio(pg, 'palette', 'teal'); radio(pg, 'theme', 'device')
    # ---- every font, every text size (the biggest is the riskiest for layout)
    for f in ['modern', 'friendly', 'clear', 'device', 'classic']:
        radio(pg, 'font', f)
        look(pg, 'font ' + f, FEW)
    for sz in ['large', 'larger']:
        radio(pg, 'size', sz)
        look(pg, 'size ' + sz, ALL)
    radio(pg, 'size', 'normal')
    # ---- .00 after whole amounts
    tick(pg, 'feel-zeros', False)
    visit(pg, '/entries', 'main h1')
    if re.search(r'52,000\.00', pg.inner_text('main')): note('zeros off', 'whole amounts still show .00')
    look(pg, 'zeros off', ['/', '/entries', '/reports'])
    tick(pg, 'feel-zeros', True)
    # ---- movement and touch
    tick(pg, 'feel-motion', False)
    if 'still' not in pg.evaluate("Object.keys(document.documentElement.dataset)"): note('motion off', 'the page is not marked still')
    look(pg, 'motion off', FEW)
    tick(pg, 'feel-motion', True)
    for name in ['feel-vibration', 'feel-swipe']:
        tick(pg, name, False); look(pg, name + ' off', ['/', '/reports']); tick(pg, name, True)
    tick(pg, 'feel-keypad', True)
    visit(pg, '/new', '[name=amount]')
    pg.wait_for_timeout(900)
    if not pg.query_selector('dialog[open]'):
        if MODE == 'phone': note('keypad first', 'the number pad did not open first')   # on computers it is for phones only, by design
    else: pg.keyboard.press('Escape')
    pg.wait_for_timeout(300)
    if pg.query_selector('button:has-text("Cancel")'): pg.click('button:has-text("Cancel")')
    tick(pg, 'feel-keypad', False)
    tick(pg, 'feel-gullu', False)
    visit(pg, '/', '[data-net]'); pg.wait_for_timeout(800)
    if pg.query_selector('[data-buddy]'): note('gullu off', 'Gullu still shows')
    tick(pg, 'feel-gullu', True)
    visit(pg, '/', '[data-net]'); pg.wait_for_timeout(800)
    if not pg.query_selector('[data-buddy]'): note('gullu on', 'Gullu does not come back')
    tick(pg, 'feel-gsound', True); look(pg, 'sounds on', ['/']); tick(pg, 'feel-gsound', False)
    tick(pg, 'feel-streak', False)
    visit(pg, '/', '[data-net]'); pg.wait_for_timeout(800)
    if pg.query_selector('[data-streak-chip]'): note('streak off', 'the streak flame still shows')
    tick(pg, 'feel-streak', True)
    # ---- everyday use: start page and account for a new entry
    for value, ready in [('/entries', '[data-entry], main h1'), ('/calendar', '.calendar'), ('/accounts', 'main h1'), ('/reports', 'main h1'), ('/new', '[name=amount]'), ('', '[data-net]')]:
        visit(pg, '/settings/all', '[name=startpage]')
        pg.select_option('[name=startpage]', value)
        pg.wait_for_timeout(300)
        pg.evaluate("location.hash = ''"); pg.reload()
        try:
            pg.wait_for_selector(ready, timeout=30000)
            if value and not pg.evaluate("location.hash").startswith('#' + value): note('start ' + value, 'opened ' + pg.evaluate("location.hash"))
        except Exception:
            note('start ' + (value or 'home'), 'did not open there')
        if pg.query_selector('button:has-text("Cancel")') and value == '/new': pg.click('button:has-text("Cancel")')
    visit(pg, '/settings/all', '[name=startaccount]')
    pg.select_option('[name=startaccount]', label='Always HDFC Bank')
    visit(pg, '/new?tab=spend', '[name=amount]')
    if 'HDFC' not in pg.inner_text('main'): note('start account', 'a new entry does not start on HDFC Bank')
    pg.click('button:has-text("Cancel")')
    # ---- months and weeks
    visit(pg, '/settings/all', '[name=monthstart]')
    pg.select_option('[name=monthstart]', '25'); pg.click('[data-save-start]')
    pg.wait_for_timeout(1500)
    look(pg, 'month starts 25', ['/', '/reports', '/calendar', '/summary', '/budgets', '/entries'])
    visit(pg, '/settings/all', '[name=monthstart]')
    pg.select_option('[name=monthstart]', '1'); pg.click('[data-save-start]'); pg.wait_for_timeout(1500)
    visit(pg, '/settings/all', '[name=weekstart]')
    pg.select_option('[name=weekstart]', '0'); pg.wait_for_timeout(1200)
    look(pg, 'week starts Sunday', ['/calendar', '/reports?by=week'])
    visit(pg, '/settings/all', '[name=weekstart]'); pg.select_option('[name=weekstart]', '1'); pg.wait_for_timeout(1200)
    # ---- Home: every part hidden, then all back
    visit(pg, '/home', '[data-part]')
    for part in ['spent', 'soon', 'near', 'goals', 'month', 'latest']:
        if pg.query_selector('[name=part-%s]' % part) and pg.is_checked('[name=part-%s]' % part):
            pg.click('[name=part-%s]' % part); pg.wait_for_timeout(250)
    look(pg, 'home parts hidden', ['/'])
    visit(pg, '/home', '[data-part]')
    if pg.query_selector('button:text-is("Put it back")'): pg.click('button:text-is("Put it back")')
    else:
        for part in ['spent', 'soon', 'near', 'goals', 'month', 'latest']:
            if pg.query_selector('[name=part-%s]' % part) and not pg.is_checked('[name=part-%s]' % part):
                pg.click('[name=part-%s]' % part); pg.wait_for_timeout(250)
    # ---- hide amounts: no money shows anywhere
    visit(pg, '/', '[data-hide]'); pg.click('[data-hide]'); pg.wait_for_timeout(500)
    for s in ['/', '/entries', '/reports', '/accounts', '/summary', '/budgets']:
        pg.evaluate("p => location.hash = p", s); pg.wait_for_timeout(1000)
        t = pg.inner_text('main')
        shown = re.findall(r'₹\s?\d[\d,]*', t)
        if shown: note('hidden amounts', s + ' still shows amounts', shown[:5])
    visit(pg, '/', '[data-hide]'); pg.click('[data-hide]')
    # ---- budget name
    visit(pg, '/settings/all', '[name=budget]')
    pg.fill('[name=budget]', 'Family budget'); pg.click('button:has-text("Save name")'); pg.wait_for_timeout(800)
    visit(pg, '/', '[data-net]')
    if 'Family budget' not in pg.inner_text('main'): note('budget name', 'Home does not show the new name')
    visit(pg, '/settings/all', '[name=budget]'); pg.fill('[name=budget]', 'Home budget'); pg.click('button:has-text("Save name")'); pg.wait_for_timeout(600)
    # ---- storage, check totals, ID copy, problem log
    visit(pg, '/settings/all', '#s3')
    btn = pg.query_selector('#s3 ~ button, section:has(#s3) button')
    if btn: btn.click(); pg.wait_for_timeout(800)
    visit(pg, '/settings/all', '#s4')
    pg.click('section:has(#s4) button'); pg.wait_for_timeout(3000)
    t = pg.inner_text('section:has(#s4)')
    if not re.search(r'correct|right|match|fine|checked', t, re.I): note('check totals', 'no clear result', t[:200])
    look(pg, 'after the checks', ['/settings/all'])
    # ---- screen lock: set a PIN, lock, open, remove
    try:
        set_pin(pg, '2468')
        pg.reload()
        pg.wait_for_selector('[name=pin]', timeout=30000)
        pg.fill('[name=pin]', '2468')
        pg.wait_for_selector('[data-net], main h1', timeout=30000)
        visit(pg, '/settings/all', '#s2')
        pg.click('button:has-text("Remove PIN")'); pg.wait_for_timeout(600)
        box = pg.query_selector('section:has(#s2) input[type=password], section:has(#s2) input[inputmode=numeric]')
        if box: box.fill('2468')
        for label in ['Remove the PIN', 'Remove PIN', 'Yes, remove']:
            b2 = pg.query_selector('section:has(#s2) button:has-text("%s")' % label)
            if b2: b2.click(); break
        pg.wait_for_timeout(1500)
        if 'Set a PIN' not in pg.inner_text('section:has(#s2)'): note('PIN', 'the PIN could not be removed the usual way', pg.inner_text('section:has(#s2)')[:300])
    except Exception as e:
        note('PIN', 'set or open failed', str(e)[:300] + ' | hash ' + pg.evaluate('location.hash') + ' | ' + pg.inner_text('body')[:300])
        pg.screenshot(path=os.path.join(OUT, 'pin-failed.png'), full_page=True)
    look(pg, 'end', ALL)
    if MODE == 'phone':
        b.close()
    else:
        ctx.close()

        # ---- budgets in other currencies (desktop only): the setup offers them, money and Gullu's coin follow
        for cur in ['USD', 'AED', 'NPR', 'JPY', 'BDT']:
            c2 = b.new_context(viewport={'width': 1536, 'height': 864}, timezone_id='Asia/Kolkata')
            pg = c2.new_page(); pg.add_init_script(F); watch(pg, errors)
            pg.goto(site.url('/app/'))
            step(pg, 'start'); pg.click(B('Choose my own setup'))
            step(pg, 'name')
            if not pg.query_selector('[name=currency] option[value=%s]' % cur): note('currency ' + cur, 'not offered')
            pg.select_option('[name=currency]', cur)
            pg.click('button:text-is("Next")'); step(pg, 'accounts')
            pg.click('button:text-is("Next")'); step(pg, 'categories')
            pg.click(B('Make my budget')); step(pg, 'backup'); pg.click(B('Later'))
            pg.wait_for_selector('[data-net]', timeout=20000)
            try:
                entry(pg, 'spend', '1234' if cur == 'JPY' else '1234.5', 'Test', category0='Groceries', account='Cash')
            except Exception as e:
                note('currency ' + cur, 'adding an entry failed', str(e)[:200] + ' | ' + pg.inner_text('main')[:400])
                pg.screenshot(path=os.path.join(OUT, 'currency-%s-failed.png' % cur), full_page=True)
                c2.close(); continue
            look(pg, 'currency ' + cur, FEW)
            visit(pg, '/', '[data-buddy]'); pg.wait_for_timeout(600)
            coin = pg.evaluate("document.querySelector('.buddy [data-p=coin]')?.innerHTML || ''")
            if not coin: note('currency ' + cur, 'no coin on Gullu')
            c2.close()
        b.close()
site.stop()
json.dump({'problems': problems, 'screens': len(log)}, open(os.path.join(OUT, 'report.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('screens checked:', len(log), 'problems:', len(problems))
