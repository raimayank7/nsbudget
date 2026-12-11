"""The Companion's layouts and accessibility (axe), connected to NSBudget. Made-up data only.
   Build both projects first. Use: python -X utf8 companion_screen_test.py <folder for pictures> <path to axe.min.js>"""
import os, sys
from flow import *

SHOTS, AXE = sys.argv[1], open(sys.argv[2], encoding='utf-8').read()
os.makedirs(SHOTS, exist_ok=True)
errors, profiles = [], Profiles()
helper = Helper()
phone_site, pc_site = Site(APP), Site(COMPANION)
NAMES = {'/': 'home', '/entries': 'entries', '/reports': 'reports', '/accounts': 'accounts', '/calendar': 'calendar', '/budgets': 'budgets', '/bills': 'bills', '/goals': 'goals', '/debts': 'debts',
         '/names': 'names', '/lists': 'lists', '/trash': 'trash', '/settings/all': 'settings', '/more': 'more', '/new': 'new', '/connection': 'connection', '/add-account': 'add-account', '/bill/new': 'bill'}
good, n = True, 0


def look(pg, name, w, cs, shot):
    if os.environ.get('NSB_ANIMS'):
        pg.wait_for_timeout(1500)
        print('MEM', name, w, pg.evaluate("(window.gc && (gc(), gc())), [Math.round(performance.memory.usedJSHeapSize/1e6), document.getElementsByTagName('*').length, document.images.length, document.querySelectorAll('canvas,video').length]"), flush=True)
        print('ANIMS', name, w, pg.evaluate("document.getAnimations().filter(a => a.playState === 'running').map(a => [a.animationName || a.constructor.name, a.effect?.getTiming().iterations, a.effect?.getTiming().duration, (a.effect?.target?.className?.baseVal ?? a.effect?.target?.className ?? '') + '', document.documentElement.dataset.move || ''])"), flush=True)
    global good, n
    n += 1
    pg.wait_for_timeout(250)
    js(pg, "!document.getAnimations().some(a => a.playState === 'running' && a.effect?.getTiming().iterations !== Infinity) && !document.documentElement.dataset.move")   # looping ones (Gullu's sleepy Zs at night) never end
    r = pg.evaluate("""()=>{const seen=x=>x.offsetParent&&getComputedStyle(x).visibility!=='hidden';
      /* computers (960 px and up, with a mouse) use desktop-software sizes (owner, 3 Dec 2026), as in screen_test: the 44 px touch rule is for phones and tablets */
      const small=matchMedia('(min-width: 960px) and (pointer: fine)').matches ? [] : [...document.querySelectorAll('button,.button,select,.tick,.item,summary,nav a,input:not([type=checkbox]):not([type=radio])')].filter(x=>seen(x)&&x.getBoundingClientRect().height<43.5).map(x=>x.outerHTML.slice(0,90));
      const out=[...document.querySelectorAll('body *')].filter(x=>seen(x)&&!x.closest('.sr,.skip,.scroll-x')&&(x.getBoundingClientRect().right>innerWidth+1||x.getBoundingClientRect().left<-1)).map(x=>x.tagName+'.'+x.className).slice(0,4);
      return [document.documentElement.scrollWidth-innerWidth,document.querySelectorAll('h1').length,small.slice(0,3),out]}""")
    if r[0] > 0 or r[1] != 1 or r[2] or r[3]:
        good = ok('layout: %s %d %s' % (name, w, cs), False, r)
    odd = pg.evaluate(r"(document.body.innerText.match(/.{0,20}(\$[a-z{]|undefined|NaN|\[object).{0,20}/g) || []).slice(0, 2)")
    if odd:
        good = ok('words: %s %d %s' % (name, w, cs), False, odd)
    pg.evaluate("(()=>{const s=new CSSStyleSheet();s.replaceSync('.save-bar{position:static!important}');window.__old=[...document.adoptedStyleSheets];document.adoptedStyleSheets=[...window.__old,s]})()")
    a = [] if os.environ.get("NSB_NOAXE") else pg.evaluate(("" if pg.evaluate("!!window.axe") else AXE) + "\n;axe.run(document,{runOnly:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice']}).then(r=>r.violations.map(v=>[v.id,v.impact,v.nodes.length,v.nodes[0].html.slice(0,140),v.nodes[0].failureSummary.slice(0,160)]))")
    pg.evaluate('document.adoptedStyleSheets = window.__old')
    if a:
        good = ok('accessibility: %s %d %s' % (name, w, cs), False, a)
    if shot:
        pg.screenshot(path='%s/pc-%s-%d-%s.png' % (SHOTS, name, w, cs))


SIZES = [(320, 'light'), (320, 'dark'), (375, 'light'), (375, 'dark'), (768, 'light'), (768, 'dark'), (1024, 'light'), (1366, 'light'), (1366, 'dark')]


def every(pg, names, where):
    for w, cs in SIZES:
        pg.set_viewport_size({'width': w, 'height': 850})
        pg.emulate_media(color_scheme=cs)
        for to, name in names.items():
            if to:
                visit(pg, to)
            look(pg, where + name, w, cs, (w, cs) in ((375, 'light'), (1366, 'light'), (1366, 'dark')))


with sync_playwright() as p:
    c = b = None
    try:
        helper.start()
        c, phone = installed(p, profiles, 'phone', phone_site.url('/app/'), 'chrome', errors, True, more=helper.browser_args)
        set_up(phone, {'Cash': '25000'}, keys=False)
        phone.evaluate("navigator.mediaDevices.getUserMedia({video:true}).then(s=>{window.camStream=s;return 1})")
        for amount, cat, note in (('1250', 'Groceries', 'Weekly shop'), ('340', 'Eating out', 'Lunch'), ('899', 'Mobile and internet', 'Phone bill'), ('2100', 'Electricity', 'Power bill')):
            entry(phone, 'spend', amount, note, category0=cat)
        b = p.chromium.launch(channel='msedge', args=FAKE + helper.browser_args)
        x = b.new_context(permissions=['camera'], viewport={'width': 1366, 'height': 850})
        pc = x.new_page()
        watch(pc, errors)
        pc.on('dialog', lambda d: d.accept())
        pc.goto(pc_site.url('/'))
        pc.evaluate("navigator.mediaDevices.getUserMedia({video:true}).then(s=>{window.camStream=s;return 1})")
        pc.wait_for_selector(B('Connect to my phone'))
        every(pc, {'': 'start'}, '')
        pc.click(B('Connect to my phone'))
        pc.wait_for_selector('[data-digits]')
        every(pc, {'': 'pair'}, '')
        ok('the code to scan, the six digits and Stop fit on one computer screen', pc.evaluate("[...document.querySelectorAll('.pair .qr, [data-digits], section[aria-label=Connection] button')].filter(x => x.offsetParent && x.textContent !== 'Use two codes').every(x => x.getBoundingClientRect().bottom <= innerHeight)"))
        # The picture of the codes is made before they are used.
        pc.click('summary:has-text("Other ways to connect")')
        pc.click(B('Use two codes'))
        one = pc.wait_for_selector('[data-code=out]').input_value()
        every(pc, {'': 'codes'}, '')
        visit(phone, '/companion', '[data-stage=start]')
        for w in (375, 1366):
            phone.set_viewport_size({'width': w, 'height': 850})
            look(phone, 'phone-start', w, 'light', True)
            phone.click('summary:has-text("Other ways to connect")')
            look(phone, 'phone-other', w, 'light', True)
            phone.click('summary:has-text("Other ways to connect")')
        phone.click('summary:has-text("Other ways to connect")')
        phone.fill('[data-code=in]', one)
        phone.click(B('Use this code'))
        for w in (320, 375, 1366):
            phone.set_viewport_size({'width': w, 'height': 850})
            look(phone, 'phone-new', w, 'light', w == 375)
            sizes = phone.evaluate("[...document.querySelectorAll('.tick input[type=radio]')].map(x => Math.round(x.getBoundingClientRect().width))")
            ok('the access choices are a normal size at %d px' % w, sizes == [24, 24], sizes)
        phone.click('[data-stage] button:text-is("Connect")')
        two = phone.wait_for_selector('[data-code=out]').input_value()
        for w in (375, 1366):
            phone.set_viewport_size({'width': w, 'height': 850})
            look(phone, 'phone-code', w, 'light', True)
        pc.fill('[data-code=in]', two)
        pc.click(B('Use this code'))
        pc.wait_for_selector('[data-check]')
        every(pc, {'': 'check'}, '')
        phone.set_viewport_size({'width': 375, 'height': 850})
        look(phone, 'phone-check', 375, 'light', True)
        phone.click(B('They match'))
        pc.click(B('They match'))
        pc.wait_for_selector('.shell')
        js(pc, "!/Loading/.test(document.querySelector('[data-bar]').textContent)")
        for w in (375, 1366):
            phone.set_viewport_size({'width': w, 'height': 850})
            look(phone, 'phone-connected', w, 'light', True)
        every(pc, NAMES, '')
        ok('every Companion screen fits, with no accessibility problems found', good, '%d screens so far' % n)

        # --- View only
        phone.click('input[name=now][value=view]')
        js(pc, "document.querySelector('[data-bar]').textContent.includes('View only')")
        first = pc.evaluate("1") and phone.evaluate("new Promise(r=>{const q=indexedDB.open('nsbudget');q.onsuccess=()=>{const g=q.result.transaction('entries').objectStore('entries').getAll();g.onsuccess=()=>{q.result.close();r(g.result.find(e=>e.kind==='expense').id)}}})")
        every(pc, {'/': 'home', '/entries': 'entries', '/entry/' + first: 'entry', '/new': 'new', '/bills': 'bills', '/budgets': 'budgets', '/trash': 'trash'}, 'view-')
        visit(pc, '/entry/' + first)
        look_at = pc.evaluate("[...document.querySelectorAll('.view-form .tabs input')].every(x => getComputedStyle(x).opacity === '0')")
        words = [x for x in pc.locator('main button >> visible=true').all_inner_texts()]
        ok('View only shows no buttons that make changes', not [x for x in words if any(y in x for y in ('Save', 'Trash', 'Add', 'Split', 'Cancel', 'Calculator'))] and look_at, words)
        visit(pc, '/entries')
        names = pc.evaluate("[...document.querySelectorAll('[data-entry] .text')].map(x => x.innerText.trim())")
        ok('View only still shows the name of every entry, including opening balances', len(names) == 5 and all(names), names)
        phone.click('input[name=now][value=edit]')
        js(pc, "!document.querySelector('[data-bar]').textContent.includes('View only')")

        # --- offline, with waiting changes, then a choice to make
        phone.evaluate("(()=>{const o=RTCDataChannel.prototype.send;window.__send=o;return 1})()")
        visit(phone, '/companion', '[data-stage=on]')
        phone.click('[data-stage] button:text-is("Disconnect")')
        js(pc, "document.querySelector('[data-bar]').dataset.bar === 'off'")
        pc.set_viewport_size({'width': 1366, 'height': 850})
        for where, amount, note in ((pc, '2000', 'Changed on the PC'), (phone, '1300', 'Changed on the phone')):
            visit(where, '/entry/' + first, '[name=amount]')
            where.fill('[name=amount]', amount)
            where.fill('[name=note]', note)
            here = where.evaluate('location.hash')
            where.click('button:text-is("Save") >> visible=true')
            js(where, 'h => location.hash !== h', here)
        if os.environ.get('NSB_DBG'):
            pc.evaluate("location.hash = '/'"); pc.wait_for_timeout(4000)
            pc.screenshot(path=os.environ['NSB_DBG'] + '/stuck.png')
            print('DBG', pc.evaluate("[location.hash, document.querySelector('.page')?.dataset.route, document.documentElement.dataset.move || '', document.querySelector('main')?.innerText.slice(0, 300)]"), flush=True)
        every(pc, {'/': 'home', '/connection': 'connection'}, 'waiting-')
        visit(phone, '/companion', '[data-stage=start]')
        visit(pc, '/connection')
        pc.click(B('Connect to my phone'))
        phone.fill('[name=digits]', pc.wait_for_selector('[data-digits]').get_attribute('data-digits'))
        phone.click(B('Continue'))
        phone.click('[data-stage] button:text-is("Connect")')
        pc.wait_for_selector('[data-check]')
        phone.wait_for_selector('[data-check]')
        every(pc, {'': 'numbers'}, '')
        phone.set_viewport_size({'width': 375, 'height': 850})
        look(phone, 'phone-numbers', 375, 'light', True)
        phone.click(B('They match'))
        pc.wait_for_selector('[data-stuck]')
        every(pc, {'/': 'home', '/connection': 'connection'}, 'choice-')

        # --- keyboard
        pc.set_viewport_size({'width': 1366, 'height': 850})
        visit(pc, '/connection')
        pc.evaluate('document.activeElement.blur()')
        seen = []
        for i in range(45):
            pc.keyboard.press('Tab')
            seen.append(pc.evaluate("(()=>{const e=document.activeElement;if(e===document.body)return 'page|true';return (e.innerText||e.getAttribute('aria-label')||e.tagName).trim().slice(0,40)+'|'+(getComputedStyle(e).outlineStyle!=='none'||getComputedStyle(e).boxShadow!=='none')})()"))
        need = ['Use my change', "Keep the phone's version", 'Disconnect', 'Clear this PC']
        ok('the keyboard reaches every choice, and the focus can be seen', all(any(s.startswith(x) for s in seen) for x in need) and not [s for s in seen if s.endswith('|false')], [s for s in seen if s.endswith('|false')][:4])
        ok('all Companion screens passed', good, '%d screens, 320 to 1366 px wide, light and dark' % n)
        ok('no errors in the pages', not errors, errors[:4])
    except Exception as e:
        import traceback
        traceback.print_exc()
        ok('the test ran to the end', False, str(e)[:500])
        print('errors', errors[:4])
    finally:
        for z in (c, b):
            try:
                z.close()
            except Exception:
                pass
        helper.clean()
        phone_site.stop()
        pc_site.stop()
        profiles.clean()
finish()
