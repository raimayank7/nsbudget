"""Steps used by several browser tests. Made-up data only."""
from common import *

PASS = 'four random words रुपया here'
B = lambda text: 'button:has-text("%s")' % text


def step(pg, name):
    pg.wait_for_selector('[data-step=%s]' % name, timeout=60000)


def set_up(pg, balances=None, keys=True, pin=''):
    """Goes through setup. Returns the recovery code if backups were set up."""
    step(pg, 'start')
    pg.click(B('Start a new budget'))
    step(pg, 'name')
    pg.click('button:text-is("Next")')
    step(pg, 'accounts')
    for name, n in (balances or {}).items():
        box = pg.locator('.pick', has=pg.locator('.tick', has_text=name)).first
        if not box.locator('input[type=checkbox]').is_checked():
            box.locator('input[type=checkbox]').check()
        box.locator('[name=balance]').fill(n)
    pg.click('button:text-is("Next")')
    step(pg, 'categories')
    pg.click(B('Make my budget'))
    step(pg, 'backup')
    code = ''
    if keys:
        code = make_keys(pg)
        step(pg, 'pin')
        if pin:
            pg.fill('[name=newpin]', pin)
            pg.fill('[name=newpin2]', pin)
            pg.click(B('Save PIN'))
        else:
            pg.click(B('Not now'))
    else:
        pg.click(B('Skip for now'))
    pg.wait_for_selector('[data-net]', timeout=20000)
    return code


def make_keys(pg, password=PASS, key_to=''):
    pg.fill('[name=pass]', password)
    pg.fill('[name=again]', password)
    if key_to:
        pg.check('[name=wantfile]')
    pg.click(B('Set up backups') + ' >> visible=true')
    code = pg.wait_for_selector('[data-recovery]', timeout=90000).inner_text().strip()
    if key_to:
        with pg.expect_download() as d:
            pg.click(B('Save key file'))
        d.value.save_as(key_to)
    assert pg.is_disabled('button:text-is("Finish")')
    pg.check('[name=kept]')
    pg.click('button:text-is("Finish")')
    return code


def visit(pg, to, ready='.page h1'):
    pg.evaluate('t => { location.hash = t; }', to)
    js(pg, 't => location.hash === "#" + t', to)
    pg.wait_for_timeout(120)
    pg.wait_for_selector(ready, timeout=20000)


def pick(pg, name, label):
    pg.select_option('[name=%s]' % name, label=label)


def save(pg, text='saved'):
    here = pg.evaluate('location.hash')
    pg.click('button:text-is("Save")')
    toast(pg, text)
    js(pg, 'h => location.hash !== h', here)


def toast(pg, text):
    js(pg, 't => document.querySelector("[data-toast]")?.textContent.includes(t)', text, timeout=60000)


def entry(pg, tab, amount, note='', **picks):
    """Adds an entry. picks are the drop-down names and the choice in each."""
    visit(pg, '/new', '[name=tab]')
    pg.check('[name=tab][value=%s]' % tab)
    pg.fill('[name=amount]', amount)
    for name in sorted(picks, key=lambda n: n == 'costAccount'):
        pick(pg, name, picks[name])
    if note:
        pg.fill('[name=note]', note)
    save(pg, 'Entry saved')


def account(pg, name, kind, opening=''):
    visit(pg, '/add-account?type=' + kind, '[name=name]')
    pg.fill('[name=name]', name)
    if opening:
        pg.fill('[name=opening]', opening)
    save(pg, 'added')


def number(pg, what):
    return int(pg.get_attribute('[data-%s]' % what, 'data-' + what))


def home(pg):
    visit(pg, '/', '[data-income]')
    pg.wait_for_timeout(250)
    return [number(pg, x) for x in ('net', 'ready', 'income', 'spending')]
