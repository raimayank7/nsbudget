"""Reports, charts, the calculator, quick start, quick filters, copies, hidden amounts and colours.
python -X utf8 report_test.py [chrome|msedge]   Made-up data only."""
import datetime
import re
import sys
from flow import *

browser = sys.argv[1] if len(sys.argv) > 1 else 'chrome'
FAKE_APP = "const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q)"
T = datetime.date.today()
site = Site(APP)
errors = []


def on(days):
    return (T - datetime.timedelta(days=days)).isoformat()


def add(pg, date, tab, amount, payee='', **picks):
    visit(pg, '/new', '[name=tab]')
    pg.check('[name=tab][value=%s]' % tab)
    pg.fill('[name=amount]', amount)
    for k, v in picks.items():
        pick(pg, k, v)
    pg.fill('[name=date]', date)
    if payee:
        pg.fill('[name=payee]', payee)
    save(pg, 'Entry saved')


def shares(pg):
    return pg.evaluate("[...document.querySelectorAll('[data-share]')].map(x=>[x.dataset.share,+x.dataset.n])")


with sync_playwright() as p:
    b = p.chromium.launch(channel=browser)
    c = b.new_context(viewport={'width': 390, 'height': 844})
    pg = c.new_page()
    watch(pg, errors)
    pg.add_init_script(FAKE_APP)
    try:
        pg.goto(site.url('/app/'))
        # --- quick start
        pg.wait_for_selector('[data-quick]')
        pg.click('[data-quick]')
        pg.wait_for_selector('[data-net]', timeout=20000)
        ok('Start now opens Home with one tap, with no "not backed up" message before anything is typed (Office PC test, 12 Dec 2026)', number(pg, 'net') == 0 and 'backed up' not in pg.inner_text('body') and pg.locator('h1').count() == 1)
        pg.click('a:has-text("Add my balance")')
        pg.wait_for_selector('[name=opening]')
        pg.fill('[name=opening]', '50000')
        save(pg, '')
        ok('the bank balance can be added from Home', home(pg)[:2] == [5000000, 5000000], home(pg))

        # --- calculator
        visit(pg, '/new', '[name=amount]')
        pg.click('[data-calculator]')
        pg.wait_for_selector('dialog[open]')
        for k in '120+45×2':
            pg.click('[data-key="%s"]' % k)
        shown = pg.inner_text('.sum')
        pg.click('[data-use]')
        js(pg, "!document.querySelector('dialog')")
        ok('the calculator does × before + and fills in the answer', '₹210.00' in shown and pg.input_value('[name=amount]') == '210.00' and pg.evaluate("document.activeElement.hasAttribute('data-calculator')"), shown)
        pg.click('[data-calculator]')
        pg.wait_for_selector('dialog[open]')
        pg.click('dialog button:has-text("Clear")')
        for k in '5÷0':
            pg.click('[data-key="%s"]' % k)
        stopped = pg.is_disabled('[data-use]')
        pg.click('dialog button:has-text("Clear")')
        pg.focus('dialog h2 ~ button')
        pg.keyboard.type('100/8')
        pg.keyboard.press('=')
        js(pg, "!document.querySelector('dialog')")
        ok('dividing by zero is refused, and the keyboard works in the calculator', stopped and pg.input_value('[name=amount]') == '12.50')
        pg.fill('[name=amount]', '500+50')
        pg.keyboard.press('Enter')
        js(pg, "document.querySelector('[name=amount]').value === '550.00'")
        ok('Enter works out a typed sum without saving the entry', pg.evaluate('location.hash') == '#/new')
        pick(pg, 'category0', 'Groceries')
        pick(pg, 'account', 'Bank account')
        pg.fill('[name=amount]', '1,000 - 250.50')
        pg.fill('[name=payee]', 'Corner shop')
        pg.fill('[name=amount]', '1000/3')
        save(pg, 'Entry saved')
        ok('Save also works out the sum', home(pg)[3] == 33333, home(pg))

        # --- reports
        month = T.replace(day=1)
        prev = (month - datetime.timedelta(days=1)).replace(day=1)
        add(pg, T.isoformat(), 'income', '60000', 'ABC Company', income='Salary', account='Bank account')
        add(pg, T.isoformat(), 'spend', '700', 'corner SHOP', category0='Groceries', account='Cash')
        add(pg, T.isoformat(), 'spend', '1500', category0='Travel', account='Bank account')
        add(pg, T.isoformat(), 'move', '5000', account='Bank account', to='Cash')
        add(pg, prev.isoformat(), 'spend', '400', 'Corner shop', category0='Groceries', account='Bank account')
        visit(pg, '/new', '[name=tab]')
        pg.check('[name=tab][value=spend]')
        pg.fill('[name=amount]', '200')
        pick(pg, 'category0', 'Travel')
        pick(pg, 'account', 'Bank account')
        details(pg)
        pg.check('[name=refund]')
        save(pg, 'Entry saved')
        pg.click('.bottom a[href="#/reports"]')
        pg.wait_for_selector('[data-share]')
        sums = lambda: pg.evaluate("[...document.querySelectorAll('[data-sum]')].map(x=>+x.dataset.n)")
        ok('the month report counts refunds and leaves out transfers', sums() == [233333, 6000000] and shares(pg) == [['Travel', 130000], ['Groceries', 103333]], (sums(), shares(pg)))
        ok('it is compared with the same days of the month before', '₹1,933.33 more than the month before' in pg.inner_text('[data-change]'), pg.inner_text('[data-change]'))
        pg.click('[name=group][value=payee]')
        js(pg, "document.querySelector('[data-share=\"No name\"]')")
        a = shares(pg)
        pg.click('[name=group][value=account]')
        js(pg, "document.querySelector('[data-share=\"Cash\"]')")
        ok('it can be shown by shop or account, and always has the same total', sorted(x[1] for x in a) == [103333, 130000] and sorted(shares(pg)) == [['Bank account', 163333], ['Cash', 70000]], (a, shares(pg)))
        pg.click('[name=side][value=income]')
        js(pg, "document.querySelector('[data-share]') && document.querySelector('[name=side][value=income]').checked")
        pg.click('[name=group][value=category]')
        js(pg, "document.querySelector('[data-share=\"Salary\"]')")
        ok('income has its own report', shares(pg) == [['Salary', 6000000]])
        pg.click('[name=side][value=expense]')
        js(pg, "document.querySelector('[data-share=\"Travel\"]')")
        pg.click('.month button >> nth=0')
        js(pg, "document.querySelectorAll('[data-share]').length === 1")
        ok('the arrow opens the month before', shares(pg) == [['Groceries', 40000]])
        pg.click('[name=by][value=dates]')
        pg.wait_for_selector('[name=rfrom]')
        pg.fill('[name=rfrom]', prev.isoformat())
        js(pg, "d => document.querySelector('[name=rfrom]').value === d", prev.isoformat())
        js(pg, "[...document.querySelectorAll('[data-sum]')][0]?.dataset.n === '273333'")
        ok('a report can use any two dates', shares(pg) == [['Groceries', 143333], ['Travel', 130000]], shares(pg))
        pg.fill('[name=rto]', (prev - datetime.timedelta(days=1)).isoformat())
        js(pg, "document.querySelector('[role=alert]')?.textContent.includes('first date')")
        ok('dates in the wrong order are explained', True)
        visit(pg, '/reports', '[data-share]')
        bars = pg.locator('.chart').first.locator('[data-bar]')
        bars.nth(bars.count() - 2).click()
        cap = pg.locator('.chart').first.locator('figcaption').inner_text().replace('\n', ' ')
        dots = pg.evaluate("[...document.querySelectorAll('.chart figcaption .swatch')].map(e=>{const r=e.getBoundingClientRect(),b=getComputedStyle(e,'::before').content;return [r.width,r.height,b]})")
        ok('the chart key shows two small colour squares, not the note colour buttons', len(dots) >= 2 and all(w <= 14 and h <= 14 and b == 'none' for w, h, b in dots), dots)
        pg.locator('.chart').first.locator('summary').click()
        js(pg, "document.querySelector('.chart table').innerText.includes('2,333.33')")
        table = pg.locator('.chart').first.locator('table').inner_text()
        ok('tapping a bar shows its exact amounts, which are also in a table', '₹400.00' in cap and '₹2,333.33' in table and '₹60,000.00' in table, cap)
        bars.last.focus()
        pg.keyboard.press('Shift+Tab')
        pg.keyboard.press('Enter')
        ok('charts work with the keyboard', pg.evaluate("document.activeElement.getAttribute('aria-pressed')") == 'true')
        # After a scroll, the mouse can be over an earlier month, so the latest month is chosen first.
        pg.locator('.chart').nth(1).locator('[data-bar]').last.click()
        line = pg.locator('.chart').nth(1).locator('figcaption').inner_text()
        want = home(pg)[0]
        ok('the running total is exactly the same as Home', int(re.sub(r'\D', '', re_money(line)[0])) == want, (want, line))
        visit(pg, '/reports', '[data-share]')
        pg.locator('[data-share=Groceries] a').click()
        js(pg, "location.hash.startsWith('#/entries') && document.querySelectorAll('[data-entry]').length === 2")
        ok('a category opens the entries behind it', pg.input_value('[name=ffrom]') == month.isoformat())
        pg.go_back()
        pg.wait_for_selector('[data-share]')
        visit(pg, '/', '[data-spent]')
        ok('Home shows spending this month', number(pg, 'spent') == 233333)
        pg.locator('[name=spent]').first.check()
        js(pg, "document.querySelector('[data-spent]').dataset.spent === '233333'")
        ok('Home shows spending today and the last 7 days', pg.locator('.spent [data-bar]').count() == 7)
        visit(pg, '/categories', '[data-name=Groceries]')
        pg.click('[data-name=Groceries]')
        pg.wait_for_selector('#trend')
        ok('a category page shows its amount for each month', '₹1,033.33' in pg.inner_text('.chart figcaption'))

        # --- the list
        visit(pg, '/entries', '[data-entry]')
        heads = pg.locator('.day-head').first.inner_text()
        n = {}
        for kind in ('out', 'in', 'move'):
            pg.check('[name=fquick][value=%s]' % kind)
            js(pg, "document.querySelectorAll('[data-entry]').length < 8")
            pg.wait_for_timeout(350)
            n[kind] = pg.locator('[data-entry]').count()
        ok('quick filters show spending, income or transfers', n == {'out': 5, 'in': 1, 'move': 1}, n)
        pg.check('[name=fquick] >> nth=0')
        pg.check('[name=ftime] >> nth=2')
        pg.wait_for_selector('[data-period]')
        js(pg, "document.querySelector('[data-period]').textContent.includes('400')")
        ok('each day and chosen month has totals', '+₹60,000.00' in heads and '₹2,333.33' in heads and pg.locator('[data-entry]').count() == 1, heads)
        pg.check('[name=ftime] >> nth=0')

        # --- copy
        pg.wait_for_timeout(300)
        pg.locator('[data-entry]', has_text='Corner shop').last.click()
        pg.wait_for_selector('a:has-text("Make a copy")')
        pg.click('a:has-text("Make a copy")')
        pg.wait_for_selector('h1:has-text("Copy entry")')
        ok('a copy has the same details with today\'s date', pg.input_value('[name=amount]') == '400.00' and pg.input_value('[name=payee]') == 'Corner shop' and pg.input_value('[name=date]') == T.isoformat() and chosen(pg, 'category0') == 'Groceries')
        before = home(pg)[3]
        visit(pg, '/entries', '[data-entry]')
        pg.locator('[data-entry]', has_text='Corner shop').last.click()
        pg.click('a:has-text("Make a copy")')
        pg.wait_for_selector('h1:has-text("Copy entry")')
        save(pg, 'Entry saved')
        ok('the copy is saved as one new entry, and the old one is unchanged', home(pg)[3] == before + 40000)

        # --- hide amounts
        visit(pg, '/', '[data-ready]')
        pg.click('[data-hide]')
        js(pg, "document.querySelector('[data-hide]')?.getAttribute('aria-pressed') === 'true'")
        pg.wait_for_selector('[data-spent]')
        texts = []
        for to, sel in (('/', '[data-spent]'), ('/reports', '[data-share]'), ('/entries', '[data-entry]'), ('/accounts', '[data-account]'), ('/calendar', '[data-day]'), ('/history', 'h1')):
            visit(pg, to, sel)
            pg.wait_for_timeout(250)
            texts.append(pg.evaluate("document.querySelector('main').textContent"))
        ok('amounts are hidden on every main screen', all('₹••••' in t for t in texts[:4]) and not any(re_money(t) for t in texts), [re_money(t) for t in texts])
        pg.reload()
        pg.wait_for_selector('main h1')
        visit(pg, '/', '[data-hide]')
        ok('they stay hidden when the app opens again', pg.get_attribute('[data-hide]', 'aria-pressed') == 'true' and '••••' in pg.inner_text('[data-ready]'))
        visit(pg, '/entries', '[data-entry]')
        pg.locator('[data-entry]', has_text='Corner shop').last.click()
        pg.wait_for_selector('[name=amount]')
        ok('amounts can still be seen when changing an entry', pg.input_value('[name=amount]') == '400.00')
        pg.click('button:text-is("Cancel")')
        visit(pg, '/', '[data-hide]')
        pg.click('[data-hide]')
        js(pg, "document.querySelector('[data-hide]')?.getAttribute('aria-pressed') === 'false' && !document.querySelector('[data-ready]').textContent.includes('••')")
        pg.wait_for_timeout(300)
        ok('they can be shown again, and the button keeps the focus', pg.evaluate("document.activeElement.hasAttribute('data-hide')"))

        # --- colours
        visit(pg, '/settings/all', '[name=theme]')
        bg = lambda: pg.evaluate("getComputedStyle(document.body).backgroundColor")
        pg.check('[name=theme][value=dark]')
        dark = bg()
        pg.reload()
        pg.wait_for_selector('[name=theme]')
        kept = bg() == dark and pg.is_checked('[name=theme][value=dark]')
        pg.emulate_media(color_scheme='dark')
        pg.check('[name=theme][value=light]')
        light = bg()
        pg.check('[name=theme][value=device]')
        ok('light, dark or the device\'s colours can be chosen, and the choice is kept', kept and dark != light and bg() == dark, (dark, light, bg()))
        ok('no errors in the pages', not errors, errors[:4])
    except Exception as e:
        ok('the test ran to the end', False, str(e)[:700])
        try:
            print('  at', pg.evaluate('location.hash'), errors[:3])
        except Exception:
            pass
    finally:
        b.close()
        site.stop()
finish()
