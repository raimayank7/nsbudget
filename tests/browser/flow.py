"""Steps used by several browser tests. Made-up data only."""
import re

from common import *

PASS = 'four random words रुपया here'
B = lambda text: 'button:has-text("%s")' % text


def step(pg, name):
    pg.wait_for_selector('[data-step=%s]' % name, timeout=60000)


def set_up(pg, balances=None, keys=True, pin=''):
    """Goes through setup. Returns the recovery code if backups were set up."""
    step(pg, 'start')
    pg.click(B('Choose my own setup'))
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
    pg.click(B('Later'))
    pg.wait_for_selector('[data-net]', timeout=20000)
    code = ''
    if keys:
        visit(pg, '/backup', '[data-save-backup]')
        pg.click('[data-add-password]')
        code = make_keys(pg)
        if pin:
            set_pin(pg, pin)
    return code


MORE_FORMS = ('entry', 'bill', 'account', 'budget')


def keep_more_open(pg, on=True):
    """The forms keep their less-used fields under More (11 Dec 2026). Most tests use those fields, so they use the app's own
    choice to keep More open (remembered on the device, as when a person opens it). easy_forms_test checks the closed default."""
    pg.evaluate("([names, on]) => names.forEach((n) => localStorage.setItem('nsbudget-more-' + n, on ? '1' : '0'))", [list(MORE_FORMS), on])


def set_pin(pg, pin, after=None):
    visit(pg, '/settings/all', '#s2')
    pg.click(B('Set a PIN'))
    pg.fill('[name=newpin]', pin)
    pg.fill('[name=newpin2]', pin)
    if after is not None:
        pg.select_option('[name=after]', after)
    pg.click(B('Save PIN'))
    pg.wait_for_selector('[data-pin-code] code', timeout=20000)   # a new PIN shows its recovery code once
    code = pg.inner_text('[data-pin-code] code')
    pg.click(B('I have written it down'))
    js(pg, "!document.querySelector('[name=newpin]') && !document.querySelector('[data-pin-code]')", timeout=20000)
    return code


def make_keys(pg, password=PASS, key_to=''):
    pg.fill('[name=pass]', password)
    pg.fill('[name=again]', password)
    if key_to:
        pg.click('summary:text-is("More")')
        pg.check('[name=wantfile]')
    pg.click(B('Lock my backups') + ' >> visible=true')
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
    # The old screen stays until the new one is ready.
    js(pg, "t => { const p = document.querySelector('.page'); return !p || p.dataset.route === t; }", to)
    pg.wait_for_timeout(120)
    pg.wait_for_selector(ready, timeout=20000)


def pick(pg, name, label):
    box = pg.locator('[name=%s]' % name).first
    if box.evaluate('e => e.tagName') == 'SELECT':
        return box.select_option(label=label)
    box.click()
    pg.locator('dialog[open] [data-option="%s"]' % label).first.click()
    js(pg, "!document.querySelector('dialog')")


def chosen(pg, name):
    """The name of the chosen account or category."""
    return pg.evaluate("""n => { const b = document.querySelector(`[name=${n}]`);
      const tile = b.closest('.tiles')?.querySelector('[aria-pressed=true]');
      return (tile ?? b).querySelector('span:not(.badge)').textContent; }""", name)


def details(pg):
    """Opens the less-used details in the entry form."""
    if not pg.evaluate("document.querySelector('[data-details]').open"):
        pg.click('[data-details] summary')


def open_bill(row):
    """Opens a bill, and returns it so its buttons can be used."""
    if not row.locator('details').evaluate('d => d.open'):
        row.locator('summary').click()
    return row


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
        details(pg)
        pg.fill('[name=note]', note)
    save(pg, 'Entry saved')


def account(pg, name, kind, opening=''):
    visit(pg, '/add-account?type=' + kind + ('&kind=other' if kind in ('savings', 'investment') else ''), '[name=name]')
    pg.fill('[name=name]', name)
    if opening:
        pg.fill('[name=opening]', opening)
    save(pg, 'added')


def re_money(text):
    """Any rupee amount that can be read in the text."""
    return re.findall(r'₹\s?\d[\d,.]*', text)[:3]


def number(pg, what):
    return int(pg.get_attribute('[data-%s]' % what, 'data-' + what))


def home(pg):
    visit(pg, '/', '[data-income]')
    pg.wait_for_timeout(250)
    return [number(pg, x) for x in ('net', 'ready', 'income', 'spending')]
