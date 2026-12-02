"""Writes the privacy policy, terms of use and disclaimer of NSBudget and NSBudget Companion into public/<page>/index.html.
Change the text here, then run: python -X utf8 scripts/make_legal.py   (then build). Raise DATE when the meaning changes."""
import os

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'public')
DATE = '2 December 2026'
SITE = 'https://budget.niveshsahayak.in'
CONTACT = 'https://www.niveshsahayak.in/p/contact.html'

PAGES = {
    'privacy-policy': ('Privacy policy', 'How NSBudget and NSBudget Companion handle your information: your budget stays on your device.', '''
<p class="lead">NSBudget is a home budget app. NSBudget Companion lets you see and use that budget on a computer. Both are made by <a href="https://www.niveshsahayak.in/">Nivesh Sahayak</a>. In this policy, "we" means Nivesh Sahayak.</p>
<div class="key"><p><strong>In short:</strong> your budget is saved only on your own device. We have no account system, no ads and no trackers, and we never receive your entries.</p></div>

<h2>1. Your budget stays on your device</h2>
<p>Everything you enter (accounts, entries, budgets, bills, goals, loans, categories and settings) is saved in your browser's storage on the device where you installed NSBudget. It is not sent to us, and we have no server that holds budgets.</p>
<ul>
<li>The budget saved on your device is <strong>not encrypted</strong>. Anyone who can open your device and your browser may be able to see it. Use a screen lock on your device.</li>
<li>The optional PIN in NSBudget only hides the screens. It does not encrypt the saved budget.</li>
<li>A few choices for one device only, such as dark mode or hidden amounts, are kept in that browser's storage.</li>
<li>If you delete the app, clear the browser's site data or lose the device, the budget on it is gone. Only your own backups can bring it back.</li>
</ul>

<h2>2. Backups</h2>
<p>Backups are files that you choose to save, for example on your device, a pen drive or your own cloud storage. Every backup is locked (encrypted) with AES-256-GCM. It opens only with your passphrase, your recovery code or your optional key file.</p>
<p>We never receive your backups, your passphrase, your recovery code or your key file. <strong>If you lose all of them, nobody, including us, can open the backup.</strong></p>
<p>Files you export yourself, such as spreadsheet (CSV) files, calendar (.ics) files or printouts, are not encrypted. Keep them safe.</p>

<h2>3. NSBudget Companion on a computer</h2>
<p>The Companion connects your phone and your computer directly on the same Wi-Fi. What they send to each other is encrypted (WebRTC). <strong>Your budget does not travel to us or over the internet.</strong></p>
<ul>
<li>On a computer you have not marked as trusted, the budget is kept only while the Companion is open, in the computer's memory.</li>
<li>On a computer you mark as trusted, the Companion keeps a locked copy of the budget and any changes still waiting for your phone. The copy is deleted after 7 days without connecting. Waiting changes are kept until your phone saves them or you choose Clear this PC.</li>
<li>Use the Companion only on your own computer.</li>
</ul>

<h2>4. The pairing helper</h2>
<p>When you connect a new computer with a QR code or six digits, a small online helper passes connection details between your phone and your computer. These details are the devices' addresses on your Wi-Fi and one-time connection codes. They contain nothing from your budget, and the codes stop working after a few minutes.</p>
<ul>
<li>The helper runs on Cloudflare Workers. Our helper does not save or log these details.</li>
<li>To stop misuse, the helper counts requests from each internet address for 10 minutes. These counts are kept only in memory.</li>
<li>Cloudflare receives each device's internet (IP) address and may keep its own records, under the <a href="https://www.cloudflare.com/privacypolicy/">Cloudflare privacy policy</a>.</li>
<li>Trusted computers and the "two codes" way of connecting do not use the helper.</li>
</ul>

<h2>5. The camera</h2>
<p>The camera is used only to scan a connection code, and only after you press the scan button. The picture is read on your device. Nothing from the camera is saved or sent anywhere.</p>

<h2>6. Hosting</h2>
<p>GitHub Pages hosts the files of NSBudget, NSBudget Companion and this website. When you open them, GitHub receives your internet (IP) address and basic browser details, under the <a href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement">GitHub privacy statement</a>. GitHub does not receive your entries.</p>

<h2>7. What we do not do</h2>
<ul>
<li>No sign-up, account, email or phone number is needed.</li>
<li>No advertising, analytics, tracking, cookies or third-party scripts.</li>
<li>We do not sell, share or look at your budget, because we never have it.</li>
</ul>

<h2>8. Your rights</h2>
<p>Your budget is under your control on your own device. You can change, export or delete it at any time in the app. Because we do not hold your budget, we cannot see, correct or delete it for you. Under India's Digital Personal Data Protection Act, 2023 and other laws, you may contact us with any question about your information.</p>

<h2>9. Children</h2>
<p>NSBudget is meant for adults. Someone under 18 should use it only with a parent or guardian.</p>

<h2>10. Changes to this policy</h2>
<p>If we change how information is handled, we will update this page and the date at the top. NSBudget is an early version, so this may happen more often for now.</p>

<h2>11. Contact</h2>
<p>For questions about this policy, use the <a href="''' + CONTACT + '''">Nivesh Sahayak contact page</a>. Please never send us your entries, codes, passphrase, recovery code or backups.</p>
'''),
    'terms-of-use': ('Terms of use', 'The terms for using NSBudget and NSBudget Companion, free apps by Nivesh Sahayak.', '''
<p class="lead">These terms apply to NSBudget, NSBudget Companion and this website, made by <a href="https://www.niveshsahayak.in/">Nivesh Sahayak</a>. By using them, you agree to these terms. If you do not agree, please do not use them.</p>

<h2>1. Free to use</h2>
<p>NSBudget and NSBudget Companion are free. You may use them for your own household and personal budget.</p>

<h2>2. Early version</h2>
<p>NSBudget is an early version. It may change, have mistakes, or be withdrawn at any time. <strong>For now, please use only made-up entries.</strong> A later version may not open budgets or backups made by this one.</p>

<h2>3. Your responsibility</h2>
<ul>
<li>You are responsible for your device, your entries and your backups. Make backups regularly and keep your passphrase and recovery code safe.</li>
<li>We cannot recover a budget or backup that is lost, deleted or locked with a forgotten passphrase.</li>
<li>Use NSBudget Companion only on your own computer, and keep it off shared or public computers.</li>
<li>Check important figures against your bank statements and receipts.</li>
</ul>

<h2>4. Fair use</h2>
<p>Do not misuse the apps or the pairing helper. For example, do not try to guess other people's connection codes, overload the helper, break the apps' security, or use the apps for anything unlawful.</p>

<h2>5. No warranty</h2>
<p>The apps are provided "as is" and "as available", without any warranty, as far as the law allows. We do not promise that they will always work, be free of mistakes, or work on every device, browser or network.</p>

<h2>6. Limit of liability</h2>
<p>As far as the law allows, Nivesh Sahayak is not liable for any loss or damage from using or being unable to use the apps, including lost data, wrong figures or financial decisions. Please also read the <a href="../disclaimer/">disclaimer</a>.</p>

<h2>7. Names, logos and licences</h2>
<p>NSBudget, Nivesh Sahayak and their logos belong to Nivesh Sahayak. The apps use open-source libraries under their own licences, listed in the <a href="../app/licences.txt">open-source licences</a>. Names of banks, shops or other companies in the ready-made lists belong to their owners and are used only so you can name your own accounts.</p>

<h2>8. Changes</h2>
<p>We may change these terms. We will update this page and the date at the top. If you keep using the apps after a change, you accept the new terms.</p>

<h2>9. Law</h2>
<p>These terms are governed by the laws of India.</p>

<h2>10. Contact</h2>
<p>For questions about these terms, use the <a href="''' + CONTACT + '''">Nivesh Sahayak contact page</a>.</p>
'''),
    'disclaimer': ('Disclaimer', 'NSBudget is a record-keeping tool. It does not give financial, tax or investment advice.', '''
<p class="lead">NSBudget and NSBudget Companion help you write down and organise your own money. Please read this before you rely on them.</p>

<h2>1. Not financial advice</h2>
<p>NSBudget does not give financial, investment, tax, legal or credit advice. Budgets, goals, reports and figures in the app come only from what you enter. For decisions about money, tax or loans, please talk to a qualified professional.</p>

<h2>2. Figures can be wrong</h2>
<p>Totals, balances, reports, loan figures and bill dates depend on the entries and settings you give. Mistakes in entries, or in the app itself, can make figures wrong. <strong>Always check important figures against your bank statements, bills and receipts.</strong></p>

<h2>3. Not connected to your bank</h2>
<p>NSBudget does not connect to banks, cards, UPI apps or any financial account. It cannot make or receive payments. Account names in the ready-made lists are only labels for your own records. They do not mean that any bank or company supports or works with NSBudget.</p>

<h2>4. Early version</h2>
<p>NSBudget is an early version. Please use only made-up entries for now. Features may change, and data from this version may not open in a later one.</p>

<h2>5. Keeping your data safe</h2>
<p>Your budget is saved only on your device. If the device is lost or the app is deleted, the budget can be lost, unless you have a backup and its passphrase or recovery code. We cannot recover it.</p>

<h2>6. Contact</h2>
<p>If you find a mistake in the app, please tell us on the <a href="''' + CONTACT + '''">Nivesh Sahayak contact page</a>.</p>
'''),
}

STYLE = '''
@font-face{font-family:"Plus Jakarta Sans Variable";font-style:normal;font-display:swap;font-weight:200 800;src:url(../app/fonts/plus-jakarta-sans-latin-wght-normal.woff2) format("woff2");unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}
@font-face{font-family:"Plus Jakarta Sans Variable";font-style:normal;font-display:swap;font-weight:200 800;src:url(../app/fonts/plus-jakarta-sans-latin-ext-wght-normal.woff2) format("woff2");unicode-range:U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF}
@font-face{font-family:"Fraunces Variable";font-style:normal;font-display:swap;font-weight:100 900;src:url(../app/fonts/fraunces-latin-wght-normal.woff2) format("woff2");unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}
@font-face{font-family:"Fraunces Variable";font-style:normal;font-display:swap;font-weight:100 900;src:url(../app/fonts/fraunces-latin-ext-wght-normal.woff2) format("woff2");unicode-range:U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF}
:root{--bg:#f7f4ec;--card:#fffdf8;--ink:#1a1f1c;--soft:#545a51;--thin:#e8dfcc;--ac:#0b5f56;color-scheme:light dark}
@media(prefers-color-scheme:dark){:root{--bg:#0a1513;--card:#10201d;--ink:#e9f1ee;--soft:#a8beb8;--thin:#22403a;--ac:#7fd8c8}}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}
body{margin:0;font:17px/1.65 "Plus Jakarta Sans Variable",system-ui,"Segoe UI",Roboto,sans-serif;background:var(--bg);color:var(--ink);overflow-wrap:break-word}
a{color:var(--ac)}h1,h2{font-family:"Fraunces Variable",Georgia,"Noto Serif",serif;font-weight:620;line-height:1.25}
.top{background:radial-gradient(130% 120% at 0 0,#13877a,#05302b 65%);padding:18px 0}
.top a{display:inline-flex;align-items:center;gap:6px;max-width:240px;min-height:44px}.top img{display:block;height:auto;min-width:0;flex:0 1 auto}
.wrap{max-width:760px;margin:0 auto;padding:0 20px}
main{padding:28px 0 20px}h1{font-size:clamp(1.8rem,5vw,2.4rem);margin:0 0 4px}.date{color:var(--soft);margin:0 0 20px}
h2{font-size:1.3rem;margin:32px 0 8px}.lead{font-size:1.08rem}
.key{background:var(--card);border:1px solid var(--thin);border-left:4px solid #c4952f;border-radius:12px;padding:4px 16px;margin:18px 0}
ul{padding-left:1.2em}li{margin:6px 0}
nav.legal{display:flex;flex-wrap:wrap;gap:4px 18px;margin:28px 0 0;padding-top:16px;border-top:1px solid var(--thin)}nav.legal a{min-height:44px;display:inline-flex;align-items:center}
footer{padding:12px 0 36px;color:var(--soft);font-size:.95rem}footer p{margin:6px 0}
'''

LINKS = [('../', 'NSBudget home'), ('../privacy-policy/', 'Privacy policy'), ('../terms-of-use/', 'Terms of use'), ('../disclaimer/', 'Disclaimer')]

for slug, (title, desc, body) in PAGES.items():
    here = ' aria-current="page"'
    nav = ''.join('<a href="%s"%s>%s</a>' % (h, here if h == '../' + slug + '/' else '', t) for h, t in LINKS)
    html = f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src 'self'; font-src 'self'; base-uri 'none'; form-action 'none'">
<meta name="robots" content="noindex">
<meta name="color-scheme" content="light dark">
<meta name="theme-color" content="#05302b">
<title>{title} | NSBudget</title>
<meta name="description" content="{desc}">
<link rel="canonical" href="{SITE}/{slug}/">
<link rel="icon" href="../app/icon-tab.png" type="image/png">
<style>{STYLE}</style>
</head>
<body>
<header class="top"><div class="wrap"><a href="../" aria-label="NSBudget home"><img src="../app/brand/mark-dark.webp" alt="" width="62" height="44"><img src="../app/brand/words-dark.svg" alt="" width="142" height="44"></a></div></header>
<main class="wrap">
<h1>{title}</h1>
<p class="date">Last updated: {DATE}</p>
{body.strip()}
<nav class="legal" aria-label="More pages">{nav}</nav>
</main>
<footer class="wrap"><p>&copy; 2026 Nivesh Sahayak. All rights reserved.</p><p>Designed &amp; Developed by: <a href="https://www.niveshsahayak.in/">Nivesh Sahayak</a></p></footer>
</body>
</html>
'''
    os.makedirs(os.path.join(OUT, slug), exist_ok=True)
    with open(os.path.join(OUT, slug, 'index.html'), 'w', encoding='utf-8', newline='\n') as f:
        f.write(html)
print('wrote', len(PAGES), 'pages')
