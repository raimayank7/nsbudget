"""The note after an update (owner screenshot 7 Dec 2026: a long note, with Nidhi sitting on its words).
   - after an update the note is short (fits in about two lines on a phone)
   - the helper (Gullu or Nidhi) does not cover the note's words while it shows, and comes back after
   Made-up data only. Use: python -X utf8 update_note_test.py [folder for pictures]"""
import sys
from flow import *

F = "const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q)"
SHOTS = sys.argv[1] if len(sys.argv) > 1 else ''
errors = []
site = Site(APP)
COVER = """(() => { const p = document.querySelector('[data-toast] p'), b = document.querySelector('[data-buddy] svg');
  if (!p || !b) return 'no note or helper';
  const s = getComputedStyle(document.querySelector('[data-buddy]'));
  if (s.visibility === 'hidden' || +s.opacity === 0) return 'helper out of the way';
  const a = p.getBoundingClientRect(), c = b.getBoundingClientRect();
  return (c.right < a.left || c.left > a.right || c.bottom < a.top || c.top > a.bottom) ? 'apart' : 'covers'; })()"""
for who in ('nidhi', 'gullu'):
    with sync_playwright() as p:
        b = p.chromium.launch(channel='chrome')
        pg = b.new_page(viewport={'width': 360, 'height': 800})
        pg.add_init_script(F)
        pg.add_init_script("localStorage.setItem('nsbudget-helper', '%s')" % ('nidhi' if who == 'nidhi' else ''))
        watch(pg, errors)
        pg.goto(site.url('/app/'))
        pg.click('[data-quick]')
        pg.wait_for_selector('[data-net]')
        pg.wait_for_timeout(1500)
        # pretend this device last ran an older version, then open again
        pg.evaluate("new Promise(r => { const q = indexedDB.open('nsbudget'); q.onsuccess = () => { const t = q.result.transaction('device', 'readwrite'); t.objectStore('device').put({ key: 'seen-version', value: '1.11' }); t.oncomplete = () => { q.result.close(); r(0); }; }; })")
        pg.reload()
        pg.wait_for_selector('[data-toast] p', timeout=20000)
        text = pg.inner_text('[data-toast] p')
        lines = pg.evaluate("Math.round(document.querySelector('[data-toast] p span').getBoundingClientRect().height / parseFloat(getComputedStyle(document.querySelector('[data-toast] p span')).lineHeight))")
        ok('%s: after an update the note is short (%d lines on a phone)' % (who, lines), lines <= 4 and 'Updated to' in text, text)
        pg.wait_for_timeout(400)
        state = pg.evaluate(COVER)
        ok('%s: the helper does not cover the note\'s words' % who, state in ('apart', 'helper out of the way'), state)
        if SHOTS: pg.screenshot(path='%s/update-note-%s.png' % (SHOTS, who))
        js(pg, "!document.querySelector('[data-toast] p')", timeout=30000)
        pg.wait_for_timeout(500)
        ok('%s: the helper is back when the note goes' % who, pg.evaluate("getComputedStyle(document.querySelector('[data-buddy]')).visibility") == 'visible')
        b.close()
ok('no errors were reported', not errors, errors[:5])
site.stop()
finish()
