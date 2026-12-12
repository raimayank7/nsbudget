"""Unlock with fingerprint or face (6 Dec 2026), with Chrome's virtual authenticator standing in for the phone's fingerprint reader.
   Use: python -X utf8 bio_test.py [folder for pictures]"""
import sys
from flow import *

F = "const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q)"
SHOTS = sys.argv[1] if len(sys.argv) > 1 else ''
errors = []
site = Site(APP)


def lock(pg):
    pg.evaluate("Object.defineProperty(document,'visibilityState',{configurable:true,get:()=> 'hidden'});document.dispatchEvent(new Event('visibilitychange'))")
    pg.wait_for_timeout(300)
    pg.evaluate("Object.defineProperty(document,'visibilityState',{configurable:true,get:()=> 'visible'});document.dispatchEvent(new Event('visibilitychange'))")


with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    c = b.new_context(viewport={'width': 390, 'height': 844})
    c.clock.install()   # so the test can be "away" for minutes without waiting
    pg = c.new_page()
    cdp = c.new_cdp_session(pg)
    cdp.send('WebAuthn.enable')
    auth = cdp.send('WebAuthn.addVirtualAuthenticator', {'options': {'protocol': 'ctap2', 'transport': 'internal', 'hasResidentKey': True, 'hasUserVerification': True, 'isUserVerified': True, 'automaticPresenceSimulation': True}})['authenticatorId']
    pg.add_init_script(F)
    watch(pg, errors)
    pg.goto(site.url('/app/'))
    pg.click('[data-quick]')
    pg.wait_for_selector('[data-net]')
    set_pin(pg, '4826')
    visit(pg, '/settings/all', '#s2')
    pg.select_option('[name=after]', '0')
    pg.wait_for_timeout(500)
    ok('Settings offers fingerprint or face unlock where the device has it', pg.locator('[name=pinbio]').count() == 1)
    pg.check('[name=pinbio]')
    js(pg, "!document.querySelector('[data-busy]')", timeout=20000)
    pg.wait_for_timeout(500)
    ok('turning it on makes a passkey for this device only', len(cdp.send('WebAuthn.getCredentials', {'authenticatorId': auth})['credentials']) == 1)
    lock(pg)
    js(pg, "!document.querySelector('[data-locked]') && document.querySelector('.page h1')", timeout=20000)
    ok('when locked, the fingerprint opens NSBudget by itself', True)
    # a person who is not verified: the PIN pad stays
    cdp.send('WebAuthn.setUserVerified', {'authenticatorId': auth, 'isUserVerified': False})
    lock(pg)
    pg.wait_for_selector('[data-locked]', timeout=10000)
    pg.wait_for_timeout(1500)
    ok('a fingerprint that is not recognised does not open it', pg.query_selector('[data-locked]') is not None)
    if SHOTS: pg.screenshot(path=SHOTS + '/bio-lock.png')
    ok('the lock screen offers the fingerprint button', pg.locator('[data-bio]').count() == 1)
    cdp.send('WebAuthn.setUserVerified', {'authenticatorId': auth, 'isUserVerified': True})
    pg.click('[data-bio]')
    js(pg, "!document.querySelector('[data-locked]') && document.querySelector('.page h1')", timeout=20000)
    ok('the button asks again, and a recognised fingerprint opens it', True)
    # owner 7 Dec 2026: "it opens with the fingerprint, then locks again at once, and I have to open it again"
    visit(pg, '/settings/all', '#s2')
    pg.select_option('[name=after]', '5')
    pg.wait_for_timeout(500)
    pg.evaluate("Object.defineProperty(document,'visibilityState',{configurable:true,get:()=> 'hidden'});document.dispatchEvent(new Event('visibilitychange'))")
    pg.clock.fast_forward('06:00')   # away for 6 minutes (the lock is after 5)
    pg.evaluate("Object.defineProperty(document,'visibilityState',{configurable:true,get:()=> 'visible'});document.dispatchEvent(new Event('visibilitychange'))")
    js(pg, "!document.querySelector('[data-locked]') && document.querySelector('.page h1')", timeout=20000)
    ok('back after 6 minutes: it was locked, and the fingerprint opened it', True)
    # count every lock from now on (the stand-in fingerprint opens it again at once, so look at the record, not one moment)
    pg.evaluate("window.__locks=0; new MutationObserver(()=>{const l=!!document.querySelector('[data-locked]'); if(l && !window.__was) window.__locks++; window.__was=l}).observe(document.body,{subtree:true,childList:true})")
    pg.wait_for_timeout(12000)   # the lock timer checks every 5 seconds
    ok('and it stays open after the fingerprint: no lock again (it used to lock every 5 seconds)', pg.evaluate('window.__locks') == 0, pg.evaluate('window.__locks'))
    # "lock at once when I leave": the phone's fingerprint window can hide the page for a moment; that is not leaving
    visit(pg, '/settings/all', '#s2')
    pg.select_option('[name=after]', '0')
    pg.wait_for_timeout(500)
    pg.evaluate("window.__realGet = navigator.credentials.get.bind(navigator.credentials); navigator.credentials.get = async (o) => { Object.defineProperty(document,'visibilityState',{configurable:true,get:()=> 'hidden'}); document.dispatchEvent(new Event('visibilitychange')); const r = await window.__realGet(o); Object.defineProperty(document,'visibilityState',{configurable:true,get:()=> 'visible'}); document.dispatchEvent(new Event('visibilitychange')); return r; }; 0")
    lock(pg)
    js(pg, "!document.querySelector('[data-locked]') && document.querySelector('.page h1')", timeout=20000)
    pg.wait_for_timeout(1000)
    ok('with "lock at once": the fingerprint window hiding the page does not lock it again', pg.query_selector('[data-locked]') is None)
    pg.evaluate("navigator.credentials.get = window.__realGet; 0")
    visit(pg, '/settings/all', '#s2')
    pg.uncheck('[name=pinbio]')
    pg.wait_for_timeout(800)
    lock(pg)
    pg.wait_for_selector('[data-locked]', timeout=10000)
    pg.wait_for_timeout(1000)
    ok('turned off: the PIN is needed again, no fingerprint button', pg.query_selector('[data-locked]') is not None and pg.locator('[data-bio]').count() == 0)
    # problem log of 12 Dec 2026: the person cancelled the fingerprint prompt; that is not a fault of the app
    pg.fill('[name=pin]', '4826')
    js(pg, "!document.querySelector('[data-locked]')", timeout=20000)
    visit(pg, '/settings/all', '#s2')
    pg.evaluate("localStorage.removeItem('nsbudget-problems'); window.__realCreate = navigator.credentials.create.bind(navigator.credentials); navigator.credentials.create = async () => { throw new DOMException('The operation either timed out or was not allowed.', 'NotAllowedError'); }; 0")
    pg.check('[name=pinbio]')
    js(pg, "!document.querySelector('[data-busy]')", timeout=20000)
    pg.wait_for_timeout(500)
    said = pg.evaluate("[...document.querySelectorAll('[data-problem]')].map(e=>e.textContent).join(' ')")
    ok('a cancelled fingerprint prompt says so in plain words and how to try again', 'cancelled' in said and 'Try again' in said, said)
    ok('and it is not kept in the problem log', 'set up' not in (pg.evaluate("localStorage.getItem('nsbudget-problems')") or ''), pg.evaluate("localStorage.getItem('nsbudget-problems')"))
    ok('the switch stays off', not pg.is_checked('[name=pinbio]'))
    pg.evaluate("navigator.credentials.create = window.__realCreate; 0")
    ok('no errors were reported', not errors, errors[:5])
    b.close()
site.stop()
finish()
