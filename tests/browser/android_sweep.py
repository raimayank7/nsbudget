"""Every screen of NSBudget in real Chrome for Android, with made-up data, in light and dark (6 Dec 2026). For each screen it saves a
   picture and checks: sideways scroll, things wider than the screen, buttons and links smaller than 40 px, text cut off, errors.
   Start the Android test phone first. Use: python -X utf8 android_sweep.py <adb.exe> <device> <folder for pictures and report>"""
import json, os, subprocess, sys, time
from flow import *

ADB, DEV, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
os.makedirs(OUT, exist_ok=True)
adb = lambda *a: subprocess.run([ADB, '-s', DEV, *a], capture_output=True, text=True, timeout=120)
errors = []
site = Site(APP)
adb('reverse', 'tcp:%d' % site.port, 'tcp:%d' % site.port)
adb('shell', 'svc', 'power', 'stayon', 'true')
adb('shell', 'am', 'force-stop', 'com.android.chrome')
adb('shell', 'am', 'start', '-a', 'android.intent.action.VIEW', '-d', site.url('/app/'), 'com.android.chrome')
time.sleep(6)
adb('forward', 'tcp:9339', 'localabstract:chrome_devtools_remote')
import urllib.request
for _ in range(60):
    try:
        urllib.request.urlopen('http://127.0.0.1:9339/json/version', timeout=3).read(); break
    except Exception:
        time.sleep(2); adb('forward', 'tcp:9339', 'localabstract:chrome_devtools_remote')

CHECK = r"""() => {
  const W = innerWidth, out = { wide: [], small: [], cut: [] };
  const name = (e) => (e.getAttribute('aria-label') || e.innerText || e.getAttribute('name') || e.tagName).trim().replace(/\s+/g, ' ').slice(0, 40);
  for (const e of document.querySelectorAll('main *, .bottom *, .buddy *')) {
    const r = e.getBoundingClientRect(), s = getComputedStyle(e);
    if (!r.width || s.visibility === 'hidden' || s.display === 'none') continue;
    if (r.right > W + 1 && !e.closest('.scroll-x, .tabs, .chips, [data-wide-ok]') && s.position !== 'fixed') out.wide.push(e.tagName + ' ' + name(e) + ' ' + Math.round(r.right - W) + 'px');
    if (e.matches('button, a.button, a.item, input, select, .tabs span, .chips span') && !e.closest('.sr, [data-scrub]') && (r.height < 40 || r.width < 40) && !e.matches('input[type=checkbox], input[type=radio], .chips input, .tabs input')) out.small.push(name(e) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height));
    if (e.children.length === 0 && e.innerText && s.overflow === 'hidden' && s.textOverflow === 'ellipsis' && e.scrollWidth > e.clientWidth + 1) out.cut.push(name(e));
  }
  out.sideways = document.documentElement.scrollWidth > W + 1;
  for (const k of ['wide', 'small', 'cut']) out[k] = [...new Set(out[k])].slice(0, 12);
  return out;
}"""

def pad_amount(pg, amount):
    """On a touch phone the amount opens NSBudget's own number pad."""
    pg.wait_for_timeout(600)
    if not pg.query_selector('dialog[open]'):
        pg.click('[data-calculator]')
    pg.wait_for_selector('dialog[open] [data-use]', timeout=10000)
    for k in amount:
        pg.click('dialog[open] button:text-is("%s")' % k)
    pg.click('dialog[open] [data-use]')
    pg.wait_for_selector('dialog[open]', state='detached')

def press(pg, sel):
    """Close the phone keyboard first, as a person would, then press the button."""
    pg.evaluate('document.activeElement && document.activeElement.blur()')
    pg.wait_for_timeout(1200)
    pg.locator(sel).first.scroll_into_view_if_needed()
    pg.wait_for_timeout(400)
    pg.click(sel)

def snap(name):
    subprocess.run([ADB, '-s', DEV, 'exec-out', 'screencap', '-p'], stdout=open(os.path.join(OUT, name), 'wb'), timeout=60)

def add(pg, tab, amount, note, **picks):
    try:
        visit(pg, '/new', '[name=tab]')
    except Exception:
        snap('failed-new.png'); print('hash', pg.evaluate('location.hash'), pg.inner_text('body')[:300]); raise
    pg.check('[name=tab][value=%s]' % tab)
    pad_amount(pg, amount)
    for k, v in picks.items():
        pick(pg, k, v)
    details(pg)   # the note is under More details (11 Dec 2026)
    pg.fill('[name=note]', note)
    pg.evaluate('document.activeElement && document.activeElement.blur()')
    try:
        save(pg, 'Entry saved')
    except Exception:
        snap('failed-save.png'); print('PROBLEM:', [t.inner_text() for t in pg.query_selector_all('.problem, [role=alert]')], pg.input_value('[name=amount]')); raise

report = {}
with sync_playwright() as p:
    b = p.chromium.connect_over_cdp('http://127.0.0.1:9339')
    pg = next(x for c in b.contexts for x in c.pages if 'localhost:%d' % site.port in x.url)
    watch(pg, errors)
    pg.add_init_script("const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q)")
    pg.reload()
    pg.wait_for_selector('[data-quick], [data-net]', timeout=60000)
    if pg.query_selector('[data-quick]'):
        pg.click('[data-quick]')
    pg.wait_for_selector('[data-net]', timeout=60000)
    # made-up data, added the way a person would
    visit(pg, '/add-account?type=bank', '[name=name]')
    pg.fill('[name=name]', 'HDFC Bank')
    pg.fill('[name=opening]', '52000')
    pg.wait_for_timeout(1500)
    subprocess.run([ADB, '-s', DEV, 'exec-out', 'screencap', '-p'], stdout=open(os.path.join(OUT, 'keyboard-add-account.png'), 'wb'), timeout=60)
    pg.evaluate('document.activeElement && document.activeElement.blur()')
    pg.wait_for_timeout(1500)
    pg.locator('button:text-is("Save")').scroll_into_view_if_needed()
    pg.wait_for_timeout(500)
    pg.click('button:text-is("Save")')
    toast(pg, 'added')
    add(pg, 'spend', '450', 'Vegetables and milk', category0='Groceries', account='Cash')
    add(pg, 'spend', '1200', 'Petrol', category0='Groceries', account='HDFC Bank')
    add(pg, 'income', '52000', 'November salary', income='Salary', account='HDFC Bank')
    add(pg, 'move', '5000', 'To cash', account='HDFC Bank', to='Cash')
    visit(pg, '/accounts', 'main h1')
    pg.click('a:has-text("HDFC Bank") >> nth=0')
    pg.click('[data-pay-add]')
    pg.fill('#pay-holder', 'Asha Rai'); pg.fill('#pay-number', '50100123456789'); pg.fill('#pay-ifsc', 'HDFC0001234'); pg.fill('#pay-upi', 'asha.rai@okhdfcbank')
    press(pg, '[data-pay-form] button.main'); pg.wait_for_selector('[data-pay-card]')
    bank = pg.evaluate('location.hash').split('/')[2]
    visit(pg, '/recurring', '[data-auto-add]'); pg.click('[data-auto-add]')
    pg.fill('#au-name', 'Rent'); pg.select_option('#au-account', label='HDFC Bank'); pg.select_option('#au-other', index=1); pg.fill('#au-amount', '15000'); pg.fill('#au-day', '1')
    press(pg, '.auto-form button:text-is("Save")'); pg.wait_for_selector('[data-auto-name="Rent"]')
    visit(pg, '/planning', '[data-add-doc]'); pg.click('[data-add-doc]')
    pg.fill('#kp-name', 'Car insurance'); pg.fill('#kp-end', time.strftime('%Y-%m-%d', time.localtime(time.time() + 12 * 86400)))
    press(pg, '[data-doc-form] button.main'); pg.wait_for_selector('[data-doc="Car insurance"]')
    pg.click('[data-add-rule]'); pg.fill('#kp-match', 'petrol'); pg.fill('#kp-amount', '1000'); press(pg, '[data-rule-form] button.main'); pg.wait_for_selector('[data-rule-row]')
    print('data ready', flush=True)

    screens = ['/', '/entries', '/new', '/reports', '/reports?group=who', '/accounts', '/categories', '/account/' + bank, '/account/' + bank + '/edit', '/add-account',
               '/lists', '/budgets', '/bills', '/bill/new', '/calendar', '/goals', '/debts', '/names', '/trash', '/more', '/settings/all', '/summary', '/summary?year=2026',
               '/recurring', '/planning', '/import', '/import?what=sheet', '/streak', '/receive', '/backup', '/history', '/legal/help', '/legal/whats-new', '/helper', '/ahead', '/shopping', '/taxyear', '/report-problem', '/offers', '/legal/privacy-policy', '/companion']
    # NSB_LOOKS="teal/classic/normal,royal/modern/large": every colour theme, font and text size, each in light and dark (9 Dec 2026)
    looks = [x.split('/') for x in os.environ.get('NSB_LOOKS', 'teal/classic/normal').split(',')]
    for pal, font, size in looks:
      tag = '' if (pal, font, size) == ('teal', 'classic', 'normal') else f'{pal}-{font}-{size}-'
      for mode in ('light', 'dark'):
        theme = tag + mode
        pg.evaluate("([m, p, f, z]) => { try { localStorage.setItem('nsbudget-theme', m); localStorage.setItem('nsbudget-palette', p); localStorage.setItem('nsbudget-font', f); localStorage.setItem('nsbudget-size', z) } catch {} }", [mode, pal, font, size])
        pg.reload(); pg.wait_for_selector('main h1', timeout=60000)
        for s in screens:
            pg.evaluate("p => location.hash = p", s)
            try:
                pg.wait_for_selector('main h1', timeout=20000)
            except Exception:
                pass
            pg.wait_for_timeout(1400)
            name = (s.strip('/').replace('/', '_').replace('?', '_').replace('=', '-') or 'home').replace(bank, 'bank')
            pg.screenshot(path=os.path.join(OUT, f'{theme}-{name}.png'), full_page=True)
            r = pg.evaluate(CHECK)
            r['h1'] = pg.evaluate("document.querySelector('main h1')?.innerText || ''")
            report[f'{theme} {s.replace(bank, "<bank>")}'] = r
            print(theme, s.replace(bank, '<bank>'), 'sideways' if r['sideways'] else '', len(r['wide']), len(r['small']), len(r['cut']), flush=True)
    pg.evaluate("() => { try { for (const k of ['theme', 'palette', 'font', 'size']) localStorage.removeItem('nsbudget-' + k) } catch {} }")
    b.close()
report['errors'] = errors[:30]
json.dump(report, open(os.path.join(OUT, 'report.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
adb('reverse', '--remove-all'); adb('forward', '--remove-all'); adb('shell', 'am', 'force-stop', 'com.android.chrome')
site.stop()
print('errors:', errors[:10])
