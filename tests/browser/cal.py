from flow import *
FAKE_APP = "const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q);"
with sync_playwright() as p:
    site=Site(APP);b=p.chromium.launch(channel='chrome')
    for sch in ['dark','light']:
        c=b.new_context(viewport={'width':1536,'height':830},color_scheme=sch);pg=c.new_page();pg.add_init_script(FAKE_APP)
        pg.goto(site.url('/app/'));pg.click('[data-quick]');pg.wait_for_selector('[data-net]');visit(pg,'/calendar','.calendar');pg.wait_for_timeout(400)
        print(sch,pg.evaluate("""()=>{const b=document.querySelector('.calendar button[aria-pressed=true]');const c=getComputedStyle(b);return [c.backgroundColor,c.color,c.backgroundImage.slice(0,60)]}"""))
        h=pg.evaluate("""()=>{const b=document.querySelector('.hide-button');const c=getComputedStyle(b);return [c.paddingLeft,c.paddingRight,c.backgroundColor,b.getBoundingClientRect().right,innerWidth]}""") if pg.query_selector('.hide-button') else None
        visit(pg,'/','[data-net]');pg.wait_for_timeout(300)
        print(' hide',pg.evaluate("""()=>{const b=document.querySelector('.hide-button');const c=getComputedStyle(b);const r=b.getBoundingClientRect();return [c.paddingLeft,c.paddingRight,c.backgroundColor,Math.round(r.right),Math.round(b.parentElement.getBoundingClientRect().right)]}"""))
        c.close()
