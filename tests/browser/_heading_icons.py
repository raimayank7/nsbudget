"""Heading icons (11 Dec 2026): every screen, light and dark, computer and phone width.
Checks each icon next to its heading text: same size everywhere, centred on the first text line, nothing wider than the screen.
Use: python -X utf8 _heading_icons.py <folder for pictures>"""
import os, sys
from flow import *
OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True)
FAKE_APP = "const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q);"
R = ['/', '/ahead', '/planning', '/summary', '/reports', '/bills', '/debts', '/backup', '/settings', '/streak', '/helper', '/offers',
     '/recurring', '/import', '/taxyear', '/budgets', '/calendar', '/names', '/categories', '/accounts', '/keep', '/receive']
MEASURE = r"""()=>[...document.querySelectorAll('h2>.hi')].filter(i=>i.getBoundingClientRect().width).map(i=>{
 const h=i.parentElement, r=i.getBoundingClientRect(), rg=document.createRange();
 const t=[...h.childNodes].find(n=>n!==i&&(n.nodeType===3?n.textContent.trim():true));
 let mid=null; if(t){rg.selectNodeContents(t); const rs=rg.getClientRects()[0]; if(rs) mid=rs.top+rs.height/2}
 return {text:h.textContent.trim().slice(0,30), w:Math.round(r.width), off: mid===null?null:Math.round((r.top+r.height/2-mid)*10)/10}})"""
bad = 0; seen = set()
with sync_playwright() as p:
    site = Site(APP); b = p.chromium.launch(channel='chrome')
    for sch in ('light', 'dark'):
        for W in (1536, 390):
            c = b.new_context(viewport={'width': W, 'height': 860}, color_scheme=sch); pg = c.new_page(); pg.add_init_script(FAKE_APP)
            pg.goto(site.url('/app/')); pg.click('[data-quick]'); pg.wait_for_selector('[data-net]')
            entry(pg, 'spend', '250', 'tea', category0='Groceries', account='Cash')
            entry(pg, 'income', '50000', income='Salary', account='Bank account')
            for r in R:
                try: visit(pg, r, 'main')
                except Exception: print(sch, W, r, 'OPEN FAIL'); bad += 1; continue
                pg.wait_for_timeout(600)
                got = pg.evaluate(MEASURE)
                over = pg.evaluate('document.documentElement.scrollWidth-innerWidth')
                for g in got:
                    seen.add(g['text'])
                    if abs((g['off'] or 0)) > 1.5 or not 17 <= g['w'] <= 22:
                        bad += 1; print('BAD', sch, W, r, g)
                if over > 1: bad += 1; print('BAD sideways', sch, W, r, over)
                if (sch, W) in (('light', 390), ('dark', 1536)) and r in ('/', '/ahead', '/settings', '/planning', '/reports', '/backup'):
                    pg.screenshot(path=f'{OUT}/{sch}-{W}{r.replace("/", "-") or "-home"}.png', full_page=True)
            c.close()
    b.close()
print('headings with icons seen:', len(seen)); print('problems', bad)
