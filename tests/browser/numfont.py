from flow import *
FAKE_APP = "const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q);"
with sync_playwright() as p:
    site=Site(APP);b=p.chromium.launch(channel='chrome');c=b.new_context(viewport={'width':1536,'height':830});pg=c.new_page();pg.add_init_script(FAKE_APP)
    pg.goto(site.url('/app/'));pg.click('[data-quick]');pg.wait_for_selector('[data-net]')
    cdp=c.new_cdp_session(pg);cdp.send('DOM.enable');cdp.send('CSS.enable')
    def fonts(sel):
        doc=cdp.send('DOM.getDocument',{'depth':-1})
        nid=cdp.send('DOM.querySelector',{'nodeId':doc['root']['nodeId'],'selector':sel})['nodeId']
        if not nid: return 'none'
        return [(f['familyName'],f['glyphCount']) for f in cdp.send('CSS.getPlatformFontsForNode',{'nodeId':nid})['fonts']]
    for fid in ['classic','modern','friendly','clear','device']:
        visit(pg,'/settings/all','[name=font]');pg.locator('label:has([name=font][value=%s])'%fid).click();pg.wait_for_timeout(600)
        visit(pg,'/','[data-net]');pg.wait_for_timeout(500)
        print(fid,'hero amount',fonts('.hero .amount'),'| nav',fonts('.side-nav a span'))
        visit(pg,'/calendar','.calendar');pg.wait_for_timeout(400)
        print('   calendar day',fonts('.calendar button'))
