import sys
from flow import *
O=sys.argv[1]
FAKE_APP = "const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q);"
with sync_playwright() as p:
    site=Site(APP);b=p.chromium.launch(channel='chrome')
    for W,H,r,sel,n in [(1024,768,'/more','main','more'),(360,780,'/','main','home'),(320,700,'/reports','main','rep'),(320,700,'/new','main','new')]:
        c=b.new_context(viewport={'width':W,'height':H});pg=c.new_page();pg.add_init_script(FAKE_APP)
        pg.goto(site.url('/app/'));pg.click('[data-quick]');pg.wait_for_selector('[data-net]');visit(pg,r,'main');pg.wait_for_timeout(400)
        if n=='more': print(pg.evaluate("[...document.querySelectorAll('strong')].filter(s=>s.textContent=='Calendar').map(s=>s.parentElement.outerHTML.slice(0,300)+' || '+s.closest('a,li,div').className)"))
        if n=='home': print(pg.evaluate("[...document.querySelectorAll('span')].filter(s=>s.textContent.includes('Hide amounts')).map(s=>s.parentElement.outerHTML.slice(0,200))"))
        if n=='new': print(pg.evaluate("[...document.querySelectorAll('span')].filter(s=>s.textContent=='Electricity').map(s=>s.parentElement.outerHTML.slice(0,250))"))
        pg.screenshot(path='%s/w-%s.png'%(O,n));c.close()
