"""Gullu smarter and livelier (7 Dec 2026): Hindi and Hinglish, answers in the same language, can I afford it, where the money
   went, a double entry, a big spend, the pot filling with savings goals, goal pots, festival looks, moods. Made-up data only.
   Use: python -X utf8 gullu2_test.py"""
import datetime
from flow import *

F = "const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q);window.__gullus=[]"
errors = []
site = Site(APP)


def tell(pg, text):
    visit(pg, '/', '[data-net]')
    pg.wait_for_timeout(800)
    if pg.query_selector('[data-bubble] .close'):
        pg.click('[data-bubble] .close')
    for _ in range(8):
        if pg.query_selector('[data-tell]'):
            break
        if pg.query_selector('[data-bubble] [data-tell-open]'):
            pg.click('[data-bubble] [data-tell-open]')
        else:
            pg.click('.buddy-button')
        pg.wait_for_timeout(700)
    pg.fill('#tell-box', text)
    pg.press('#tell-box', 'Enter')


def answer(pg):
    pg.wait_for_selector('[data-bubble="answer"]', timeout=10000)
    pg.wait_for_timeout(2600)   # it types itself out
    return pg.inner_text('[data-bubble] p .sr') if pg.query_selector('[data-bubble] p .sr') else pg.inner_text('[data-bubble]')


def quip(pg):
    visit(pg, '/', '[data-net]')
    pg.wait_for_selector('[data-quip]', timeout=8000)
    return pg.inner_text('[data-quip]')


with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    c = b.new_context(viewport={'width': 390, 'height': 844}, timezone_id='Asia/Kolkata')
    # late morning, an ordinary day (Gullu sleeps at night; no festival today)
    c.clock.set_fixed_time(datetime.datetime(2026, 12, 7, 11, 0, tzinfo=datetime.timezone(datetime.timedelta(hours=5, minutes=30))))
    pg = c.new_page()
    pg.add_init_script(F)
    watch(pg, errors)
    pg.goto(site.url('/app/'))
    pg.click('[data-quick]')
    pg.wait_for_selector('[data-net]')
    entry(pg, 'income', '50000', income='Salary', account='Bank account')

    # 1. Hinglish entry through Tell me
    tell(pg, 'chai pe 50 kharch kiye cash se')
    pg.wait_for_selector('[name=amount]')
    pg.wait_for_timeout(500)
    ok('Hinglish: "chai pe 50 kharch kiye cash se" fills ₹50, Eating out, Cash', pg.input_value('[name=amount]').startswith('50') and chosen(pg, 'category0') == 'Eating out' and chosen(pg, 'account') == 'Cash',
       [pg.input_value('[name=amount]'), chosen(pg, 'category0'), chosen(pg, 'account')])
    save(pg, 'Entry saved')
    tell(pg, 'kal petrol 500')
    pg.wait_for_selector('[name=amount]')
    pg.wait_for_timeout(500)
    y = (datetime.date(2026, 12, 7) - datetime.timedelta(days=1)).isoformat()
    ok('"kal petrol 500": Travel, dated yesterday', chosen(pg, 'category0') == 'Travel' and y in pg.evaluate("[...document.querySelectorAll('input[type=date]')].map(i => i.value).join(' ')"), chosen(pg, 'category0'))
    save(pg, 'Entry saved')

    # 2. questions answered in the language asked
    tell(pg, 'is mahine kitna kharch hua')
    t = answer(pg)
    ok('asked in Hinglish, Gullu answers in Hinglish', 'kharch kiye' in t and '₹550' in t, t)
    tell(pg, 'इस महीने कितना खर्च हुआ?')
    t = answer(pg)
    ok('asked in Hindi, Gullu answers in Hindi', 'खर्च किए' in t, t)

    # 3. can I afford it, and where did the money go
    tell(pg, 'Can I afford 3000 shoes?')
    t = answer(pg)
    ok('can I afford it: yes, with what would be left', t.startswith('Yes') and '₹3,000' in t, t)
    tell(pg, 'can I afford 90000?')
    t = answer(pg)
    ok('and a careful no when it is too much', t.startswith('Hmm') and 'short' in t or 'more than' in t, t)
    tell(pg, 'Where did my money go this month?')
    t = answer(pg)
    ok('where the money went: the biggest category first', t.startswith('Most went to Travel') and '%' in t, t)

    # 4. the same spend twice, and a big one
    entry(pg, 'spend', '450', 'milk', category0='Groceries', account='Cash')
    entry(pg, 'spend', '450', 'milk', category0='Groceries', account='Cash')
    t = quip(pg)
    ok('the same spend twice today: "Added twice by mistake?"', 'twice by mistake' in t, t)
    for r in ('300', '320', '310', '280', '305'):
        entry(pg, 'spend', r, '', category0='Shopping', account='Cash')
    entry(pg, 'spend', '4000', '', category0='Shopping', account='Cash')
    t = quip(pg)
    ok('a spend much bigger than usual: "That was a big one"', 'big one for Shopping' in t, t)

    # 5. the pot fills with savings goals, and each goal has its own pot
    visit(pg, '/goal/new', '[name=goalname]')
    pg.fill('[name=goalname]', 'Emergency money')
    pg.fill('[name=target]', '100000')
    pg.click(B('Link an account'))
    pick(pg, 'link0', 'Bank account')
    pg.fill('[name=n0]', '100')
    save(pg, 'Goal added')
    visit(pg, '/goals', '[data-goal]')
    ok('each goal shows its own pot, filled as far as it has come', pg.get_attribute('.goal-pot', 'data-fill') == '50', pg.get_attribute('.goal-pot', 'data-fill'))
    ok('and how much a month would reach it when it has a date, or how much is left', 'to go' in pg.inner_text('[data-goal]'))
    visit(pg, '/', '[data-net]')
    ok('Gullu on Home is his picture only (the old drawn pot that filled with savings is gone, owner 12 Dec 2026)', not pg.query_selector('.buddy .drawn') and not pg.query_selector('.buddy [data-fill]'))

    # 6. Gullu's guess, the report card, the name
    visit(pg, '/new', '[name=amount]')
    pg.wait_for_selector('.habit-guess button', timeout=8000)
    g = pg.inner_text('.habit-guess button')
    ok("Gullu's guess on a new spend: Shopping from Cash (spent there 6 times around now)", 'Shopping' in g and 'Cash' in g, g)
    pg.click('.habit-guess button')
    pg.wait_for_timeout(300)
    ok('one tap fills the category and account', chosen(pg, 'category0') == 'Shopping' and chosen(pg, 'account') == 'Cash', [chosen(pg, 'category0'), chosen(pg, 'account')])
    visit(pg, '/summary', '.report-card')
    rc = pg.inner_text('.report-card')
    ok('Month summary has the report card with a grade, something that went well and a tip', 'A' in rc and 'saved' in rc.lower() and pg.query_selector('.report-card button') is not None, rc[:200])
    visit(pg, '/settings/all', '#g-name')
    pg.fill('#g-name', 'Asha')
    pg.reload()
    pg.wait_for_selector('#g-name')
    ok('the name for Gullu is kept', pg.input_value('#g-name') == 'Asha')
    visit(pg, '/', '[data-net]')

    # 7. festival looks, with the setting
    c.clock.set_fixed_time(datetime.datetime(2026, 12, 25, 11, 0, tzinfo=datetime.timezone(datetime.timedelta(hours=5, minutes=30))))
    pg.reload()
    pg.wait_for_selector('[data-net]')
    pg.wait_for_selector('.buddy [data-deco="santa"]', timeout=8000)
    ok('on Christmas Gullu wears a Santa hat', True)
    visit(pg, '/settings/all', 'main h1')
    box = pg.locator('label:has-text("Festival looks") input')
    ok('Festival looks is a setting, on by default', box.count() == 1 and box.is_checked())
    box.uncheck()
    visit(pg, '/', '[data-net]')
    pg.wait_for_timeout(600)
    ok('turned off, no festival look', not pg.query_selector('.buddy [data-deco]'))
    visit(pg, '/settings/all', 'main h1')
    pg.locator('label:has-text("Speak in Hindi") input').check()
    ok('Speak in Hindi is a setting, off until turned on', pg.locator('label:has-text("Speak in Hindi") input').is_checked())
    # 8. Nidhi, the other helper, chosen in Settings
    visit(pg, '/settings/all', '.helper-pick')
    ok('Settings offers Gullu and Nidhi, Gullu chosen at first', pg.locator('.helper-pick input[value=gullu]').is_checked() and pg.locator('.helper-pick input[value=nidhi]').count() == 1)
    pg.locator('.helper-pick label:has(input[value=nidhi])').click()
    visit(pg, '/', '[data-net]')
    pg.wait_for_selector('.buddy [data-who="nidhi"]', timeout=8000)
    ok("Nidhi takes Gullu's place on Home, with her own name", pg.get_attribute('.buddy-button', 'aria-label').startswith('Nidhi'), pg.get_attribute('.buddy-button', 'aria-label'))
    ok('no party hat for Nidhi', not pg.query_selector('.buddy .g-hat'))
    live = "window.__gullus.filter(g => g.svg.isConnected && g.svg.closest('.buddy')).at(-1)"
    ok("Nidhi has her own movements, not Gullu's", pg.evaluate(live + ".svg.dataset.who") == 'nidhi' and pg.evaluate(live + ".svg.querySelector('[data-p]') === null"))
    pg.evaluate(live + ".act('jingle')")
    ok('money in: she blesses (her blessing picture or clip shows)', wait_until(lambda: pg.evaluate("""(p => [...document.querySelectorAll('.buddy [data-pose="' + p + '"], .buddy [data-actvideo="' + p + '"], .buddy [data-patch="' + p + '"]')].some(e => Math.max(parseFloat(e.getAttribute('opacity') || '0'), parseFloat(e.style.opacity || '0')) > 0.05))('bless')"""), 3))
    ok('no coin on her head', not pg.query_selector('.buddy [data-who=nidhi] [data-p="coin"]'))
    for _ in range(7):
        pg.click('.buddy-button', force=True)
        pg.wait_for_timeout(60)
        if pg.query_selector('[data-bubble] .close'):
            pg.click('[data-bubble] .close')
    pg.wait_for_timeout(300)
    q = pg.inner_text('[data-quip]') if pg.query_selector('[data-quip]') else ''
    ok('and she does not sneeze', 'choo' not in q.lower(), q)
    visit(pg, '/summary', '.report-card')
    ok("the report card is Nidhi's", "Nidhi's report card" in pg.inner_text('.report-card'))
    visit(pg, '/', '[data-net]')
    ok('no sideways scroll on Home with the new parts', pg.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'))
    ok('no errors were reported', not errors, errors[:5])
    b.close()
site.stop()
finish()
