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
    visit(pg, '/settings', '#s2')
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
    visit(pg, '/settings', '#s2')
    pg.uncheck('[name=pinbio]')
    pg.wait_for_timeout(800)
    lock(pg)
    pg.wait_for_selector('[data-locked]', timeout=10000)
    pg.wait_for_timeout(1000)
    ok('turned off: the PIN is needed again, no fingerprint button', pg.query_selector('[data-locked]') is not None and pg.locator('[data-bio]').count() == 0)
    ok('no errors were reported', not errors, errors[:5])
    b.close()
site.stop()
finish()
