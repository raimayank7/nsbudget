"""Pictures for Help (owner 11 Dec 2026: guides, help, what it is and how it works, easy to understand, with screenshots).
   Made-up budget only. Writes public/app/help-shots/<name>.webp: a phone screen (light theme) with the button to tap circled.
   Use: python -X utf8 help_shots.py   (run again after a screen changes, then build; Help shows these files)"""
import os, tempfile
from PIL import Image
from flow import *

F = "const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q)"
OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'app', 'help-shots')
os.makedirs(OUT, exist_ok=True)
site = Site(APP)
CSV = """Date,Narration,Chq./Ref.No.,Value Dt,Withdrawal Amt.,Deposit Amt.,Closing Balance
01/12/26,UPI-SWIGGY-swiggy@icici-ICIC0000001-412345678901-Food order,0000412345678901,01/12/26,450.00,,49550.00
02/12/26,NEFT CR-SBIN0001234-ABC COMPANY PVT LTD-DEC SALARY,SBINN12345,02/12/26,,60000.00,109550.00
03/12/26,ATW-512345XXXXXX1234-S1ANLD12-LUDHIANA,000000123456,03/12/26,2000.00,,107550.00
04/12/26,UPI-RAMESH KUMAR-ramesh@okaxis-UTIB0000001-412345671111-Rent,0000412345671111,04/12/26,15000.00,,92550.00
"""
CALM = "document.querySelectorAll('.toast, .buddy .quip, .buddy .bubble, [data-quip], .update-note').forEach(e => e.style.visibility = 'hidden')"
RING = "e => { e.scrollIntoView({block: 'center'}); e.style.outline = '4px solid #e8a317'; e.style.outlineOffset = '4px'; e.style.borderRadius = e.style.borderRadius || '12px'; e.style.boxShadow = '0 0 0 9px rgb(232 163 23 / .28)'; }"
made = []


def shot(pg, name, ring=None, wait=900):
    pg.wait_for_timeout(wait)
    pg.evaluate(CALM)
    if ring:
        loc = pg.locator(ring).first
        if loc.count():
            loc.evaluate(RING)
            pg.wait_for_timeout(250)
        else:
            print('  (nothing to circle for', name, ring + ')')
    raw = os.path.join(OUT, name + '.png')
    pg.screenshot(path=raw)
    im = Image.open(raw)
    im = im.resize((360, round(im.height * 360 / im.width)), Image.LANCZOS)
    im.save(os.path.join(OUT, name + '.webp'), 'WEBP', quality=80)
    os.remove(raw)
    made.append(name)
    print('wrote', name)
    pg.reload()
    pg.wait_for_timeout(400)


def fill(pg):
    account(pg, 'HDFC Bank', 'bank', '85000')
    entry(pg, 'income', '62000', 'December salary', income='Salary', account='HDFC Bank')
    for amt, note, cat, acc in [('1850', 'Vegetables, milk and fruit', 'Groceries', 'Cash'), ('640', 'Dinner with family', 'Eating out', 'HDFC Bank'),
                                ('349', 'Mobile recharge', 'Mobile and internet', 'HDFC Bank'), ('1450', 'Electricity bill', 'Electricity', 'HDFC Bank'),
                                ('520', 'Medicines', 'Health', 'Cash'), ('2300', 'Weekly groceries', 'Groceries', 'HDFC Bank')]:
        entry(pg, 'spend', amt, note, category0=cat, account=acc)
    entry(pg, 'move', '3000', 'Cash for the week', account='HDFC Bank', to='Cash')
    visit(pg, '/budget/new', '[name=account]')
    pg.select_option('[name=account]', label='Groceries')
    pg.fill('[name=amount]', '8000')
    save(pg, 'Budget saved')
    visit(pg, '/', '[data-net]')
    if pg.query_selector('.first-steps button.icon'):
        pg.click('.first-steps button.icon')


with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    opts = dict(viewport={'width': 390, 'height': 780}, device_scale_factor=2, color_scheme='light', locale='en-IN', timezone_id='Asia/Kolkata', is_mobile=True, has_touch=True)

    # 1. before installing: the website's install screen (not an installed app)
    c = b.new_context(**opts); pg = c.new_page()
    pg.goto(site.url('/app/')); pg.wait_for_selector('main h1')
    shot(pg, 'setup-install', 'main button.main, main a.main')
    c.close()

    c = b.new_context(**opts); pg = c.new_page()
    pg.add_init_script(F)
    pg.add_init_script("try{localStorage.setItem('nsbudget-offer-last','[]')}catch(e){}")
    pg.goto(site.url('/app/')); pg.wait_for_selector('[data-quick]')
    shot(pg, 'setup-start', '[data-quick]')
    pg.click('[data-quick]'); pg.wait_for_selector('[data-net]')
    fill(pg)
    keep_more_open(pg, False)   # the pictures show the forms as a new person sees them

    visit(pg, '/', '[data-net]'); shot(pg, 'what-home')
    visit(pg, '/', '[data-net]'); shot(pg, 'spend-plus', '.bottom .plus, a.plus')
    visit(pg, '/new', '[name=tab]')
    pg.check('[name=tab][value=spend]'); pg.fill('[name=amount]', '250'); pick(pg, 'category0', 'Groceries')
    pg.wait_for_timeout(500); pg.evaluate(CALM)
    pg.locator('[name=amount]').first.evaluate(RING); pg.wait_for_timeout(250)
    raw = os.path.join(OUT, 'spend-form.png'); pg.screenshot(path=raw); im = Image.open(raw); im.resize((360, round(im.height * 360 / im.width)), Image.LANCZOS).save(os.path.join(OUT, 'spend-form.webp'), 'WEBP', quality=80); os.remove(raw); made.append('spend-form'); print('wrote spend-form')
    pg.locator('[name=amount]').first.evaluate("e => { e.style.outline = ''; e.style.boxShadow = ''; }")
    pg.locator('button:text-is("Save")').first.evaluate(RING); pg.wait_for_timeout(250)
    raw = os.path.join(OUT, 'spend-save.png'); pg.screenshot(path=raw); im = Image.open(raw); im.resize((360, round(im.height * 360 / im.width)), Image.LANCZOS).save(os.path.join(OUT, 'spend-save.webp'), 'WEBP', quality=80); os.remove(raw); made.append('spend-save'); print('wrote spend-save')
    pg.locator('button:text-is("Save")').first.evaluate("e => { e.style.outline = ''; e.style.boxShadow = ''; }")
    save(pg, 'Entry saved')
    visit(pg, '/entries', '[data-entry]'); shot(pg, 'spend-list', '[data-entry]')

    visit(pg, '/budget/new', '[name=account]')
    pg.select_option('[name=account]', label='Eating out'); pg.fill('[name=amount]', '2000')
    shot(pg, 'budget-new', 'button:text-is("Save")') if False else None
    pg.evaluate(CALM); pg.locator('button:text-is("Save")').first.evaluate(RING); pg.wait_for_timeout(250)
    raw = os.path.join(OUT, 'budget-new.png'); pg.screenshot(path=raw); im = Image.open(raw); im.resize((360, round(im.height * 360 / im.width)), Image.LANCZOS).save(os.path.join(OUT, 'budget-new.webp'), 'WEBP', quality=80); os.remove(raw); made.append('budget-new'); print('wrote budget-new')
    pg.locator('button:text-is("Save")').first.evaluate("e => { e.style.outline = ''; e.style.boxShadow = ''; }")
    save(pg, 'Budget saved')
    visit(pg, '/budgets', '[data-budget]'); shot(pg, 'budget-list', '[data-budget]')

    visit(pg, '/import', 'main h1'); shot(pg, 'import-pick', '#imp-file, label:has(#imp-file)')
    visit(pg, '/import', 'main h1')
    d = tempfile.mkdtemp(); path = os.path.join(d, 'statement.csv'); open(path, 'w', encoding='utf-8').write(CSV)
    pg.select_option('#imp-acct', label='HDFC Bank'); pg.set_input_files('#imp-file', path); pg.wait_for_selector('.imp-list li')
    pg.wait_for_timeout(600); pg.evaluate(CALM); pg.locator('button:has-text("Add 4 entries")').first.evaluate(RING); pg.wait_for_timeout(250)
    raw = os.path.join(OUT, 'import-review.png'); pg.screenshot(path=raw); im = Image.open(raw); im.resize((360, round(im.height * 360 / im.width)), Image.LANCZOS).save(os.path.join(OUT, 'import-review.webp'), 'WEBP', quality=80); os.remove(raw); made.append('import-review'); print('wrote import-review')

    visit(pg, '/backup', '[data-save-backup]'); shot(pg, 'backup-save', '[data-save-backup]')
    visit(pg, '/backup', '[data-save-backup]'); shot(pg, 'backup-restore', 'section:has(h2:has-text("Restore")), section:has(h2:has-text("Bring back"))')
    visit(pg, '/companion', 'main h1'); shot(pg, 'computer-phone', 'button:has-text("Scan the computer")')

    for name, route, ready in [('topic-entries', '/entries', '[data-entry]'), ('topic-accounts', '/accounts', 'main h1'), ('topic-plan', '/budgets', '[data-budget]'),
                               ('topic-recurring', '/recurring', 'main h1'), ('topic-ahead', '/ahead', 'main h1'), ('topic-loans', '/debts', 'main h1'),
                               ('topic-reports', '/reports', 'main h1'), ('topic-helper', '/helper', '[data-choose-helper], .chat-box')]:
        visit(pg, route, ready); shot(pg, name, wait=1400)
    c.close()
    b.close()
site.stop()
print(len(made), 'pictures')
