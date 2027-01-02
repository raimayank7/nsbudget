"""Gullu's motion engine (7 Dec 2026): it moves on its own, reacts to saves, talks while a bubble types out, rests when nothing
   happens, keeps still when movement is off, and its sounds are off until turned on. Made-up data only.
   Use: python -X utf8 gullu_test.py"""
import datetime
from flow import *

F = "const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q);window.__gullus=[]"
errors = []
site = Site(APP)

def body(pg):
    return pg.evaluate("document.querySelector('.buddy [data-p=body]')?.getAttribute('transform') || ''")

with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    c = b.new_context(viewport={'width': 390, 'height': 844}, timezone_id='America/New_York')
    # Gullu sleeps at night (and then his Zs float): the test pins the clock to late morning in that time zone
    c.clock.set_fixed_time(datetime.datetime.now(datetime.timezone.utc).replace(hour=15, minute=0, second=0, microsecond=0))
    pg = c.new_page()
    pg.add_init_script(F)
    watch(pg, errors)
    pg.goto(site.url('/app/'))
    pg.click('[data-quick]')
    pg.wait_for_selector('[data-buddy]')
    pg.wait_for_timeout(600)
    a = body(pg); pg.wait_for_timeout(400); b2 = body(pg)
    ok('Gullu breathes and sways by itself: its body keeps changing', a and b2 and a != b2, [a, b2])
    running = pg.evaluate("document.getAnimations().filter(x => x.effect?.target?.closest?.('.buddy')).map(a => [a.animationName || a.transitionProperty, String(a.effect.target.className.baseVal ?? a.effect.target.className)])")
    ok('no CSS animations run for it (tests and battery)', running == [], running)
    ok('the white circle behind Gullu is gone', pg.evaluate("getComputedStyle(document.querySelector('.buddy-button')).backgroundImage") == 'none')

    pg.wait_for_timeout(2500)   # Gullu speaks up by itself once, which draws it again with that mood
    pg.evaluate("document.querySelector('[data-bubble]') && document.querySelector('.buddy-button').click()")
    pg.wait_for_timeout(400)
    pg.evaluate("window.__gullus.filter(g => g.svg.isConnected && g.svg.closest('.buddy')).at(-1).act('cheer')")
    # watched until both have been seen (up to 6 s), not read once at a fixed moment: GitHub's slower machines can be late for one look
    seen = {'cheer': False, 'jump': False}
    def cheered():
        st = pg.evaluate("""({look: [...document.querySelectorAll('.buddy svg.helper')].some(s => (s.dataset.look || '').includes('cheer')),
          hop: document.querySelector('.buddy [data-p=hop]')?.getAttribute('transform') || ''})""")
        seen['cheer'] |= st['look']
        seen['jump'] |= '-' in st['hop']
        return seen['cheer'] and seen['jump']
    wait_until(cheered, 6, 0.05)
    ok('cheering shows his cheering picture (or clip) and he jumps', seen['cheer'] and seen['jump'], seen)

    pg.wait_for_timeout(2200)   # the cheer is over: talking shows over his resting picture
    pg.evaluate("window.__gullus.filter(g => g.svg.isConnected && g.svg.closest('.buddy')).at(-1).setTalking(true)")
    seen = set()
    for i in range(200):   # up to 12 s: GitHub's machines are slow (failed there three times on time alone, 2 Jan 2027)
        seen.add(pg.evaluate("[...document.querySelectorAll('.buddy svg.helper')].some(s => (s.dataset.look || '').includes('talk'))"))
        if True in seen:
            break
        pg.wait_for_timeout(60)
    pg.evaluate("window.__gullus.filter(g => g.svg.isConnected && g.svg.closest('.buddy')).at(-1).setTalking(false)")
    ok('his talking mouth (or talking clip) shows while Gullu talks', True in seen, sorted(seen))

    # since 22 Dec 2026 the words show whole at once (a calm card, owner), with the whole text there for screen readers
    # always a fresh bubble: one Gullu opened by itself may already be typed out (slow machines, GitHub)
    if pg.query_selector('[data-bubble]'):
        pg.click('.buddy-button')
        pg.wait_for_selector('[data-bubble]', state='detached')
    pg.click('.buddy-button')
    pg.wait_for_selector('[data-bubble]')
    first = pg.evaluate("document.querySelector('[data-bubble] p span').textContent.length")
    full = pg.evaluate("document.querySelector('[data-bubble] p .sr').textContent.length")
    ok('the message shows whole at once, with the whole text there for screen readers', first == full and full > 10, [first, full])
    pg.evaluate("document.querySelector('[data-bubble]') && document.querySelector('.buddy-button').click()")

    # money in makes the coin jingle
    entry(pg, 'income', '5000', 'Gift', income='Salary', account='Cash')
    visit(pg, '/', '[data-buddy]')
    # Since 12 Dec 2026 the helper sits in its own place beside Home's title (owner: it covered the cards), so it no longer
    # walks across the screen: a walk would cross the title. A walk asked for keeps it in place.
    pg.evaluate("window.__gullus.filter(g => g.svg.isConnected && g.svg.closest('.buddy')).at(-1).act('walk')")
    pg.wait_for_timeout(900)
    moved = pg.evaluate("document.querySelector('.buddy-row').style.transform")
    ok('the helper stays in its own place beside the title (no walk across the page)', moved == '' and pg.locator('#buddy-slot .buddy-button').count() == 1, moved)
    box = pg.evaluate("(() => { const b = document.querySelector('.buddy-button').getBoundingClientRect(), h = document.querySelector('.hero').getBoundingClientRect(); return b.bottom <= h.top + 1 })()")
    ok('the helper does not cover the first card', box)
    pg.wait_for_timeout(4200)   # the same pause the walk check used to have, so the next check sees the same moment

    # it rests when nothing happens: the loop stops and he goes back to his plain pose
    pg.evaluate("window.__gullus.forEach(g => g.quietUntil = 0)")
    pg.wait_for_timeout(2500)
    ok('when nothing happens it settles and stops moving', body(pg) == '', body(pg))

    # sounds: off by default, a switch in Settings
    visit(pg, '/settings/all', '[name=feel-gsound]')
    ok("Gullu's sounds are off until turned on", not pg.is_checked('[name=feel-gsound]'))
    c.close()

    # movement off: Gullu stays still
    c = b.new_context(viewport={'width': 390, 'height': 844}, reduced_motion='reduce', timezone_id='America/New_York')
    pg = c.new_page()
    pg.add_init_script(F)
    pg.goto(site.url('/app/'))
    pg.click('[data-quick]')
    pg.wait_for_selector('[data-buddy]')
    pg.wait_for_timeout(800)
    pg.evaluate("window.__gullus.filter(g => g.svg.isConnected && g.svg.closest('.buddy')).at(-1)?.act('cheer')")
    pg.wait_for_timeout(400)
    ok('with less movement asked for, Gullu does not move at all', body(pg) == '' and pg.evaluate("document.querySelector('.buddy-row').style.transform") == '')
    ok('no errors were reported', not errors, errors[:5])
    c.close()
    b.close()
site.stop()
finish()
