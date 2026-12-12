"""Faint text check: every screen, light and dark, computer and phone width, empty and with entries. Prints any text below 3:1 against what is behind it. Use: python -X utf8 contrast_check.py"""
import os, sys
from flow import *
FAKE_APP = "const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q);"
R=['/helper','/report-problem','/legal/help','/summary','/ahead','/shopping','/taxyear','/planning','/receive','/streak','/recurring','/offers','/','/entries','/accounts','/reports','/calendar','/budgets','/bills','/goals','/debts','/categories','/names','/import','/backup','/companion','/history','/trash','/settings/all','/new','/more']
SCAN=r"""()=>{
const P=s=>{const m=s.match(/[\d.]+/g);return m?m.map(Number):null};
const L=c=>{const f=v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4};return .2126*f(c[0])+.7152*f(c[1])+.0722*f(c[2])};
const bgOf=e=>{for(let x=e;x;x=x.parentElement){const cs=getComputedStyle(x);const im=cs.backgroundImage;if(im&&im.includes('gradient')){const m=im.match(/rgba?\([^)]*\)|color\(srgb[^)]*\)/);if(m){let v=P(m[0]);if(m[0].startsWith('color'))v=v.slice(0,3).map(t=>t*255);return v}}let c=P(cs.backgroundColor);if(c&&cs.backgroundColor.startsWith('color('))c=[...c.slice(0,3).map(t=>t*255),c[3]??1];if(c&&(c.length<4||c[3]>.5))return c}return [255,255,255]};
const out=[];const w=document.createTreeWalker(document.querySelector('.shell')||document.body,NodeFilter.SHOW_TEXT);let t;
while(t=w.nextNode()){if(!t.textContent.trim())continue;const e=t.parentElement;const r=e.getBoundingClientRect();if(!r.width||!r.height)continue;const cs=getComputedStyle(e);if(cs.visibility=='hidden'||+cs.opacity<.3||e.closest('.sr,[aria-hidden=true] .sr'))continue;
 if(r.width<2)continue;const fg=P(cs.color),bg=bgOf(e);const a=L(fg),b=L(bg);const cr=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
 if(cr<3)out.push(cr.toFixed(2)+' "'+t.textContent.trim().slice(0,25)+'" '+e.tagName.toLowerCase()+'.'+[...e.classList].join('.'))}
return [...new Set(out)].slice(0,10)}"""
with sync_playwright() as p:
    site=Site(APP);b=p.chromium.launch(channel='chrome')
    # NSB_PALETTES="teal,royal,plum,graphite": every colour theme (9 Dec 2026)
    for pal in os.environ.get('NSB_PALETTES', 'teal').split(','):
     for sch in (['dark'] if len(sys.argv) > 1 else ['dark','light']):
        for W in [1536,390]:
            c=b.new_context(viewport={'width':W,'height':860},color_scheme=sch);pg=c.new_page();pg.add_init_script(FAKE_APP)
            pg.add_init_script("try { localStorage.setItem('nsbudget-palette', %r) } catch {}" % pal); sch2 = pal + ' ' + sch
            pg.goto(site.url('/app/'));pg.click('[data-quick]');pg.wait_for_selector('[data-net]')
            entry(pg, 'spend', '250', 'tea', category0='Groceries', account='Cash')
            entry(pg, 'income', '50000', income='Salary', account='Bank account')
            for r in (os.environ['NSB_ROUTES'].split(',') if os.environ.get('NSB_ROUTES') else R[:1] if len(sys.argv) > 1 else R):
                try: visit(pg,r,'main')
                except Exception: print(sch2,W,r,'OPEN FAIL');continue
                pg.wait_for_timeout(250)
                if r=='/new':
                    try: pg.click('[data-tile]', timeout=3000)
                    except Exception: pass
                if r=='/calendar':
                    try: pg.click('.calendar button:not([aria-pressed=true])', timeout=3000); pg.wait_for_timeout(600)   # let the highlight finish moving (9 Dec 2026)
                    except Exception: pass
                bad=pg.evaluate(SCAN)
                if bad: print(sch2,W,r,bad)
            c.close()
    print('DONE')
