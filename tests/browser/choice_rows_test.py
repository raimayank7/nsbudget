"""Choice buttons (Entries filters, Reports) sit in even rows whose edges line up, at 320 to 390 px and with text twice as big (11 Dec 2026).
   Made-up data only. Use: python -X utf8 choice_rows_test.py [folder for pictures]"""
import sys
from flow import *
errors, profiles = [], Profiles(); site = Site(APP); out = sys.argv[1] if len(sys.argv) > 1 else ''
CHK = """() => [...document.querySelectorAll('[data-rows]')].filter(g => g.offsetParent).map(g => { const k = [...g.children].filter(c => c.tagName !== 'LEGEND'); const r = g.getBoundingClientRect();
  const rows = {}; k.forEach(c => { const b = c.getBoundingClientRect(); (rows[Math.round(b.top)] ??= []).push(b); });
  const lines = Object.values(rows); return { cols: g.style.getPropertyValue('--cols'), rows: lines.map(l => l.length),
    edges: lines.every(l => Math.abs(l[0].left - r.left) < 1.5 && Math.abs(l.at(-1).right - r.right) < 1.5),
    cut: k.some(c => { const s = c.querySelector('span') || c; return s.scrollWidth > s.clientWidth + 1; }) }; })"""
with sync_playwright() as p:
    for w, scheme, zoom in ((320, 'dark', 1), (360, 'light', 1), (390, 'light', 1), (375, 'light', 2)):
        ctx, pg = installed(p, profiles, 'r%d%d' % (w, zoom), site.url('/app/'), 'chrome', errors, viewport={'width': w, 'height': 800}, color_scheme=scheme)
        set_up(pg, {'Cash': '9000'}, keys=False)
        if zoom == 2: pg.evaluate("document.documentElement.style.fontSize = '200%'")
        for r in ('/entries', '/reports'):
            visit(pg, r); pg.wait_for_timeout(700)
            res = pg.evaluate(CHK); side = pg.evaluate('document.documentElement.scrollWidth - innerWidth')
            ok('%s %d px x%d: even rows, edges line up, nothing cut, no sideways scroll' % (r, w, zoom), res and all(g['edges'] and not g['cut'] and max(g['rows']) - min(g['rows']) <= 1 for g in res) and side <= 0, (res, side))
            out and pg.screenshot(path='%s/rows%s-%d-%d.png' % (out, r.replace('/', '-'), w, zoom), full_page=False)
        ctx.close()
site.stop(); profiles.clean(); ok('no script errors', not errors, errors[:3]); finish()
