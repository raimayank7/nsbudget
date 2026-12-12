"""Switching the helper (owner 7 Dec 2026: "when the user switches to Nidhi, on a tap she still greets as Gullu"; and "the transition
   engine and actions are different for Gullu and Nidhi, but not how they work on information within NSBudget").
   - with no entries, a tap on Gullu: "Hello, I am Gullu!"
   - Settings › Your helper › Nidhi, back to Home WITHOUT reloading: her figure is there at once, and a tap says "Namaste, I am Nidhi!"
   - the same suggestion text apart from the name and greeting (one shared piece of knowledge), each with their own engine
   - back to Gullu: his figure and his words again
   Made-up data only. Use: python -X utf8 helper_test.py"""
from flow import *

F = "const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q);window.__gullus=[]"
errors = []
site = Site(APP)
LIVE = "window.__gullus.filter(g => g.svg.isConnected && g.svg.closest('.buddy')).at(-1)"


def greet(pg):
    """tap the helper and read what it says (it may have just spoken up by itself: close that first)"""
    pg.wait_for_timeout(1500)
    for _ in range(4):
        if pg.query_selector('[data-bubble] .close'):
            pg.click('[data-bubble] .close')
            pg.wait_for_timeout(400)
        pg.click('.buddy-button')
        pg.wait_for_timeout(700)
        if pg.query_selector('[data-bubble]'):
            break
    pg.wait_for_selector('[data-bubble] .sr', timeout=8000)
    return pg.inner_text('[data-bubble] .sr')


def choose(pg, who):
    visit(pg, '/settings/all', '.helper-pick')
    pg.locator('.helper-pick label:has(input[value=%s])' % who).click()
    visit(pg, '/', '[data-net]')
    pg.wait_for_timeout(400)


with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    c = b.new_context(viewport={'width': 390, 'height': 844})
    pg = c.new_page()
    pg.add_init_script(F)
    watch(pg, errors)
    pg.goto(site.url('/app/'))
    set_up(pg, keys=False)
    # save one backup, so the backup reminder does not come before the greeting
    visit(pg, '/backup', '[data-save-backup]')
    with pg.expect_download():
        pg.click('[data-save-backup]')
    pg.wait_for_timeout(800)
    visit(pg, '/', '[data-net]')
    pg.wait_for_timeout(800)

    t = greet(pg)
    ok('Gullu, with nothing recorded yet: "Hello, I am Gullu!"', 'I am Gullu' in t and t.startswith('Hello'), t)
    gullu_words = t.split('!', 1)[1].strip()
    ok("Gullu's own figure and engine", pg.get_attribute('.buddy svg.helper', 'data-who') == 'gullu' and pg.evaluate(LIVE + ".constructor.name") != '')
    g_engine = pg.evaluate(LIVE + ".svg.querySelector('[data-p]') !== null")

    choose(pg, 'nidhi')
    ok('after switching in Settings, Home shows Nidhi at once (no reload)', pg.get_attribute('.buddy svg.helper', 'data-who') == 'nidhi')
    ok('her button has her name', pg.get_attribute('.buddy-button', 'aria-label').startswith('Nidhi'), pg.get_attribute('.buddy-button', 'aria-label'))
    t = greet(pg)
    ok('a tap on Nidhi: "Namaste, I am Nidhi!" (no "Gullu" anywhere)', t.startswith('Namaste') and 'I am Nidhi' in t and 'Gullu' not in t, t)
    ok('the same help in the same words: one shared piece of knowledge for both', t.split('!', 1)[1].strip() == gullu_words, [t, gullu_words])
    ok('her own engine and parts, not Gullu\'s', g_engine and pg.evaluate(LIVE + ".svg.querySelector('[data-p]') === null") and pg.evaluate(LIVE + ".svg.querySelector('[data-n=float]') !== null"))
    wait_until(lambda: pg.query_selector('.buddy [data-pose=bless][data-ok], .buddy [data-actvideo=bless][data-ok]'), 10)
    pg.evaluate(LIVE + ".act('jingle')")
    ok('the same action asked of her is done her way: money in, and she blesses', wait_until(lambda: pg.evaluate("""(p => [...document.querySelectorAll('.buddy [data-pose="' + p + '"], .buddy [data-actvideo="' + p + '"], .buddy [data-patch="' + p + '"]')].some(e => Math.max(parseFloat(e.getAttribute('opacity') || '0'), parseFloat(e.style.opacity || '0')) > 0.05))('bless')"""), 3))

    choose(pg, 'gullu')
    ok('switching back: Gullu again at once', pg.get_attribute('.buddy svg.helper', 'data-who') == 'gullu')
    t = greet(pg)
    ok('and he says "Hello, I am Gullu!" again', t.startswith('Hello') and 'I am Gullu' in t, t)
    ok('no errors were reported', not errors, errors[:5])
    b.close()
site.stop()
finish()
