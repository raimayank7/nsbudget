"""Writes the privacy policy, terms of use and disclaimer of NSBudget and NSBudget Companion into public/<page>/index.html.
Change the text here, then run: python -X utf8 scripts/make_legal.py   (then build). Raise DATE when the meaning changes."""
import os

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'public')
PC_OUT = os.path.join(HERE, '..', '..', 'nsbudget-companion-work', 'public')
DATE = '2 January 2027'
SITE = 'https://budget.niveshsahayak.in'
CONTACT = 'https://www.niveshsahayak.in/p/contact.html'
# Grievance contact, court city and how long messages are kept (legal review 6 Dec 2026; confirmed by the owner the same day).
GRIEVANCE = 'Love Rai, Nivesh Sahayak'
GRIEVANCE_EMAIL = 'loveraimfd@gmail.com'
COURTS = 'Ludhiana, Punjab'
KEEP_MESSAGES = '12 months'

PAGES = {
    'privacy-policy': ('Privacy policy', 'How NSBudget and NSBudget Companion handle your information: your budget stays on your device.', '''
<p class="lead">NSBudget is a home budget app. NSBudget Companion lets you see and use that budget on a computer. Both are made by <a href="https://www.niveshsahayak.in/">Nivesh Sahayak</a>. In this policy, "we" means Nivesh Sahayak.</p>
<div class="key"><p><strong>In short:</strong> your budget is saved only on your own device. We have no account system and no trackers in the app, and we never receive your entries unless you send them to us yourself. NSBudget shows a few clearly labelled offers that use nothing about you (section 8).</p></div>

<h2>1. Your budget stays on your device</h2>
<p>Everything you enter (accounts, entries, budgets, bills, goals, loans, categories and settings) is saved in your browser's storage on the device where you installed NSBudget. It is not sent to us, and we have no server that holds budgets.</p>
<ul>
<li>The budget saved on your device is <strong>not encrypted</strong>. Anyone who can open your device and your browser may be able to see it. Use a screen lock on your device.</li>
<li>The optional screen lock (a PIN) stops other people from opening NSBudget on your device. It does not encrypt the saved budget. The PIN and its recovery code are kept on your device only as scrambled values (a one-way hash), never as typed, and never sent to us.</li>
<li>Other websites and apps cannot open NSBudget or the Companion inside their own pages: both refuse to work in another site's frame, and the Companion opens inside NSBudget only after NSBudget proves where it comes from. Links and shared text or photos from other apps can only open a screen or fill in a new entry for you to check; they never save, change, delete, restore or send anything.</li>
<li>With <em>Hide NSBudget when you switch apps</em> (on unless you turn it off, in Settings), NSBudget shows only its logo while another app is in front and in the list of open apps. Your phone or computer can still take screenshots of the screen while NSBudget is open; a web app cannot stop that.</li>
<li>Bill photos you read are read on your device. The reading files come from NSBudget's own website, not another company, and the photo is never sent anywhere. A pasted bank message is also read on your device and is not kept.</li>
<li>For the streak, NSBudget remembers the dates you opened it (only the date, for two years) on this device. Nothing about it is sent anywhere.</li>
<li>The problem log in Settings stays on your device. It holds only what went wrong and on which screen. Long numbers are hidden, but short ones or words in a message may remain, so have a look before you send it. It is sent only if you press Send on WhatsApp or Send by email (to loveraimfd@gmail.com); then WhatsApp's or your email service's own privacy terms apply, and section 14 explains what we receive. Your helper may tell you, at most once a day, when a new problem was noted and offer to send it; nothing is sent unless you send it yourself, and you can turn this off in Settings. Dropped internet connections and errors from browser add-ons are not noted.</li>
<li>Something you share into NSBudget from another app is read on your device. Shared text is not kept. A shared photo is attached to the new entry, so it stays with your budget and goes into your backups.</li>
<li><strong>Say it</strong> uses your phone's speech recognition. In Chrome, what you say is sent to Google's speech service to be turned into text; NSBudget then reads only that text on your device. If you do not want this, type the entry instead.</li>
<li><strong>Read aloud</strong> (off until you turn it on) uses a voice on your device when it has one. Some browsers also offer online voices (in Chrome, voices named Google); if one of those is used, your helper's words are sent to that company to be spoken. The name you give your helper stays on this device and is not in backups.</li>
<li>Recurring entries, planning, spending rules and gold values are worked out on your device from your own entries. Photos of documents, and the payment details you add to accounts (account number, IFSC, UPI ID), stay on your device and go into your backups like everything else; the UPI QR is made on your device. Nothing is sent anywhere, unless you press Share, which sends them to the app and person you choose.</li>
<li>Unlock with fingerprint or face uses your device's own lock through the browser. Your fingerprint or face never reaches NSBudget: the device only answers that it recognised you, and NSBudget checks that answer on the device. Nothing is sent to us. On some devices, the phone or computer may save this unlock key in its own password manager; that key holds no fingerprint or face, and nothing from your budget.</li>
<li>After a few days of use, Home asks once how you like your helper. If you choose <strong>Not really</strong> or <strong>It is okay</strong>, you can write what we should improve. It is sent only if you press <strong>Send</strong>: your words, your answer, the app version, your helper's name and, if you add it, your WhatsApp number or email for a reply. It goes through FormSubmit (formsubmit.co), which emails it to us and may keep a copy for a short time under its own terms. Nothing from your budget is sent. Whether you were asked is kept on this device only.</li>
<li><strong>Share the video</strong> and <strong>Recommend NSBudget</strong> download a short video of Gullu and Nidhi from our website and open your phone's share menu, for example to post it as your WhatsApp Status; you choose where it goes. The video and message hold nothing about you or your budget.</li>
<li>Look ahead (money ahead, charges worth a second look, the emergency fund and what if), search in plain words, the tax year summary and settle up are worked out on your device from your own entries; nothing is sent anywhere. <strong>Ask on WhatsApp</strong> in Settle up only opens WhatsApp with a message for you to send yourself.</li>
<li>When you type a full IFSC in payment details, NSBudget downloads the bank's branch list from our open IFSC site (ifsc.shareyourgroup.com) to fill in the bank and branch. Only the list for the bank's first four letters is downloaded, not your exact code, and nothing from your budget is sent. Like any website, that site can see your internet address.</li>
<li><strong>Bill reminders</strong> (off until you turn them on, Android app only): while NSBudget is open, it keeps a short list of the next two weeks' payments (names and amounts) in the app's own storage on your phone. The phone shows the reminder from that list; nothing is sent to us or anyone else. With a PIN or hidden amounts, the reminder does not show names or amounts. Turning reminders off deletes the list.</li>
<li>The optional tools (notes, the daily register, the insurance, shagun and warranty registers, the wishlist, house help, the rent register, the vehicle log, pocket money, committees, gas cylinder, meter readings, lent things, the function planner and medicine refills) are kept with your budget on your device and go into your backups, and to your own Companion when you connect it. Names and details you type there, such as policy numbers, nominees, your house help's or tenants' names, children's names and the medicines you or your family take, stay on your device like everything else. Nothing is sent to us. The cash count stays on this device only and is not in backups.</li>
<li>A few choices for one device only, such as dark mode, hidden amounts, the chat with your helper, the shopping list, the cash count and the figures you type to compare with Form 16, are kept in that browser's storage and are not in backups.</li>
<li>On a phone or tablet, the budget is kept only in NSBudget's own storage on the device, and nothing else is saved in the background. Keep a backup with one of the two choices on the Backup page: <strong>Save a copy</strong> on the device, or <strong>Start online backup</strong> in your own Google Drive (section 2). If nothing was backed up for a week, Home reminds you.</li>
<li>Files you attach to an entry, such as bill photos or PDF receipts, are kept on your device with the budget, the same way, and go into your backups. Photos are made smaller first. They are never sent to us.</li>
<li>A logo or photo you choose for an account or category is made small on your device and kept with your budget. It goes into your backups, and to your own Companion when you connect it. It is never sent to us.</li>
<li>Your NSBudget ID (like NSBG-7K3P-9QXM-4D2F, in Settings) is worked out from your budget on your device. It is never sent anywhere. You may share it with us yourself when you ask for help.</li>
<li>If you delete the app, clear the browser's site data or lose the device, the budget on it is gone. Only your own backups can bring it back.</li>
</ul>

<h2>2. Backups</h2>
<p>Backups are files that you choose to save, for example on your device, a pen drive or your own cloud storage. We never receive them.</p>
<p><strong>A backup saved without a password is not encrypted.</strong> Anyone who gets the file can open it with NSBudget and read your budget. Keep such files in a safe place.</p>
<p>If you add a password for backups (optional, on the Backup page), every new backup is locked (encrypted) with AES-256-GCM. It opens only with your password, your recovery code or your optional key file. We never receive any of them. <strong>If you lose all of them, nobody, including us, can open a locked backup.</strong></p>
<p><strong>Google Drive backup</strong> (off until you turn it on, on the Backup page): you sign in with your own Google account once. NSBudget asks Google only for access to the files it makes itself (Google calls this <em>drive.file</em>), so it cannot see, change or delete anything else in your Drive. While the app is open, it keeps your latest backup in a folder called <em>NSBudget backups</em> in your Drive: one file, <em>NSBudget backup.nsbudget</em>, replaced when something changed, at most every six hours. It goes straight from your device to Google; it does not pass through us. It is locked with your backup password if you added one; without a password, anyone who can open your Google Drive can open it. Google's own privacy policy applies to what is kept in your Drive.</p>
<p>Google gives a web app a one-hour key only. To get a fresh key without asking you to sign in again, NSBudget uses a small online helper of ours (on Cloudflare). The helper receives only Google's sign-in keys for NSBudget, never your budget or your backups, keeps nothing and writes no logs. The long-lived key stays on your device and is not in backups. <strong>Stop online backup</strong> tells Google to forget NSBudget's access and removes the key from your device; the backup already in your Drive stays there until you delete it. You can also remove NSBudget's access in your Google Account, under Security, Third-party connections.</p>
<p>NSBudget uses its Google access only to save and bring back your own backup file in your Drive. It does not read anything else, show ads with it, sell it, or give it to anyone. NSBudget's use and transfer of information received from Google APIs follows the <a href="https://developers.google.com/terms/api-services-user-data-policy">Google API Services User Data Policy</a>, including the Limited Use requirements.</p>
<p>Files you export yourself, such as spreadsheet (CSV) files, calendar (.ics) files or printouts, are not encrypted. Keep them safe.</p>

<h2>3. Bank statements</h2>
<p>When you import a bank statement, or a PhonePe, Google Pay or Paytm statement (CSV, Excel or PDF), the file is read on your device only. It is not uploaded to us or anyone else, and NSBudget does not keep the file. Only the entries you choose to add are saved in your budget. An app statement can show names, UPI IDs and the names on linked bank accounts; these stay in the file, except the names and notes of the lines you add. A PDF password you type is used only to open the file and is never saved.</p>

<h2>4. NSBudget Companion on a computer</h2>
<p>The Companion connects your phone and your computer directly on the same Wi-Fi. What they send to each other is encrypted (WebRTC). <strong>Your budget does not travel to us or over the internet.</strong></p>
<ul>
<li>On a computer you have not marked as trusted, the budget is kept only while the Companion is open, in the computer's memory.</li>
<li>Attached files stay on your phone. The Companion does not receive them.</li>
<li>A bank statement, Excel sheet or bill photo you open in the Companion is read on that computer only. The entries made from it are sent to your phone like any other change; the file itself is not sent.</li>
<li>The shopping list and your helper's chat are kept on each device separately.</li>
<li>On a computer you mark as trusted, the Companion keeps a locked copy of the budget and any changes still waiting for your phone. The key that opens it is kept in the same browser, so anyone who can use that computer's browser may be able to open it. The copy is deleted after 7 days without connecting. Waiting changes are kept until your phone saves them or you choose Clear this PC.</li>
<li>Use the Companion only on your own computer.</li>
</ul>

<h2>5. The pairing helper</h2>
<p>When you connect a new computer with a QR code or six digits, or reconnect a trusted computer with one scan, a small online helper passes connection details between your phone and your computer. These details are the devices' addresses on your Wi-Fi and one-time connection codes. They contain nothing from your budget, and the codes stop working after a few minutes.</p>
<ul>
<li>The helper is run by us on Cloudflare Workers; Cloudflare handles these details for us. Our helper does not save or log them.</li>
<li>To stop misuse, the helper counts requests from each internet address for 10 minutes. These counts are kept only in memory.</li>
<li>Cloudflare receives each device's internet (IP) address and may keep its own records, under the <a href="https://www.cloudflare.com/privacypolicy/">Cloudflare privacy policy</a>.</li>
<li>When a trusted computer reconnects with one scan, your phone sends its addresses on your Wi-Fi through the helper, locked with a key that only your two devices have, so the helper cannot read them. This lets the computer reach your phone, which most computers' firewalls allow, instead of waiting for your phone to reach in, which they usually block. If the helper cannot be reached, the two devices still try to connect directly.</li>
<li>The "two codes" way of connecting does not use the helper.</li>
</ul>

<h2>6. The camera</h2>
<p>NSBudget uses the camera only when you press a button: to scan a connection code, to take a bill photo, or to add a photo to an entry or a document. A connection code picture is read and not kept. Bill and document photos are kept on your device with your budget and go into your backups. Nothing from the camera is sent to us.</p>

<h2>7. Hosting</h2>
<p>GitHub Pages hosts the files of NSBudget, NSBudget Companion and this website. When you open them, GitHub receives your internet (IP) address and basic browser details, under the <a href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement">GitHub privacy statement</a>. GitHub does not receive your entries.</p>

<h2>8. Offers, and how NSBudget earns</h2>
<p>NSBudget is free and always will be. To pay for it, it shows a few clearly labelled offers. They work like this:</p>
<ul>
<li><strong>From Nivesh Sahayak:</strong> the More screen lists our own products (NSBiz, website designs, DeskOrg) and a Support NSBudget link to our UPI page.</li>
<li><strong>One sponsor card</strong>, labelled Sponsored, on the More screen and after you save a backup, a <strong>partner tip</strong> on Receive money and Bills, and the <strong>Offers</strong> page (More › Offers) that lists them all in one place. These are referral links: if you sign up through one, the company may pay us. We only show offers that fit a money app; no loans, lending, credit cards or betting.</li>
<li><strong>Nothing about you is used or shared.</strong> The offer pictures and words are part of the app, so showing an offer asks no other website for anything. Which offer you see is chosen by chance each time NSBudget opens, never from your budget or what you do. When you open an offer, NSBudget shows its details, fees and conditions on a screen inside the app. Only the last button leaves NSBudget. It opens the website or app of the company, or of a partner that handles its sign-ups, which is told nothing about you or your budget; from then on their own privacy policy applies.</li>
<li><strong>You can turn them off:</strong> Hide offers on the card (it asks once, in case you pressed it by mistake), or Settings › Movement and touch › Show offers. Our own products and the Support link stay on the More screen.</li>
</ul>

<h2>9. What we do not do</h2>
<ul>
<li>No sign-up, account, email or phone number is needed.</li>
<li>No advertising networks, analytics or tracking in the app, and no cookies (only the browser storage described above). The labelled offers in section 8 are part of the app and send nothing anywhere.</li>
<li>Our website pages (this page, the home page, help and guides, but not the app itself at /app/) use Cloudflare Web Analytics to count visits. It sets no cookies and does not identify you; Cloudflare sees the page address, your browser type, country and the time, like any website host. Nothing from your budget is ever part of it.</li>
<li>The home page can show a short video that shows how to install NSBudget in your browser. Until you tap it, it is only a picture from our own site and nothing is loaded from YouTube or Google. If you tap play, the video loads from YouTube's privacy-enhanced address (youtube-nocookie.com): YouTube then receives what any visit to YouTube gives it, such as your IP address and browser, and YouTube's own privacy policy applies. The app at /app/ never shows these videos.</li>
<li>The home page also adds one to a visit count kept by our own small Cloudflare Worker (at most once a day for each browser) and shows the total once it is large. Only the running number is kept: no address, no cookie, nothing about you or your budget.</li>
<li>No scripts are loaded from other companies' websites. The open-source code NSBudget uses is served from our own site.</li>
<li>We do not sell, share or look at your budget, because we never have it.</li>
</ul>

<h2>10. Your rights</h2>
<p>Your budget is under your control on your own device. You can change, export or delete it at any time in the app. Because we do not hold your budget, we cannot see, correct or delete it for you. Under India's Digital Personal Data Protection Act, 2023 and other laws, you may contact us with any question about your information.</p>

<h2>11. Children</h2>
<p>NSBudget is meant for adults. Someone under 18 should use it only with a parent or guardian. We do not knowingly take messages from children; a parent or guardian should write to us for them.</p>

<h2>12. Changes to this policy</h2>
<p>If we change how information is handled, we will update this page and the date at the top.</p>

<h2>13. Contact and complaints</h2>
<p>For questions about this policy, use the <a href="''' + CONTACT + '''">Nivesh Sahayak contact page</a>. Please never send us your entries, codes, password, recovery code or backups.</p>
<p><strong>Grievance contact:</strong> ''' + GRIEVANCE + ''', <a href="mailto:''' + GRIEVANCE_EMAIL + '''">''' + GRIEVANCE_EMAIL + '''</a>. We reply within 30 days.</p>

<h2>14. What we receive when you contact us</h2>
<p>If you send us the problem log on WhatsApp or by email, tell us what to improve from Home, or write to us on the contact page, we receive what you send and your WhatsApp number, name or email. We use it only to answer you and to fix the problem. We keep it for up to ''' + KEEP_MESSAGES + ''', then delete it. You can ask us to delete your messages at any time. Do not include your entries, backups, passwords or codes.</p>
'''),
    'terms-of-use': ('Terms of use', 'The terms for using NSBudget and NSBudget Companion, free apps by Nivesh Sahayak.', '''
<p class="lead">These terms apply to NSBudget, NSBudget Companion and this website, made by <a href="https://www.niveshsahayak.in/">Nivesh Sahayak</a>. By using them, you agree to these terms. If you do not agree, please do not use them.</p>

<h2>1. Free to use</h2>
<p>NSBudget and NSBudget Companion are free. You may use them for your own household and personal budget.</p>
<p>Reports you print or save as a PDF, and statement files (CSV) you download, end with a small line: <em>Made with NSBudget · Designed &amp; Developed by: Nivesh Sahayak</em>. It shows only on the printed or saved copy, never on your screen, and it carries none of your data.</p>

<h2>2. Updates</h2>
<p>NSBudget is updated from time to time, and features may change. Every new version is tested to open the budgets and backups made with earlier versions, from version 1.0 on. Still, keep a recent backup.</p>

<h2>3. Your responsibility</h2>
<ul>
<li>You are responsible for your device, your entries and your backups. Make backups regularly, keep them in a safe place, and if you use a backup password, keep it and the recovery code safe.</li>
<li>We cannot recover a budget or backup that is lost, deleted or locked with a forgotten password.</li>
<li>Use NSBudget Companion only on your own computer, and keep it off shared or public computers.</li>
<li>Attach only files you are allowed to keep, such as your own bills and receipts. Attached files are kept on your device and in your backups, so anyone who can open your device or a backup without a password can see them.</li>
<li>Check important figures against your bank statements and receipts.</li>
</ul>

<h2>4. Fair use</h2>
<p>Do not misuse the apps or the pairing helper. For example, do not try to guess other people's connection codes, overload the helper, break the apps' security, or use the apps for anything unlawful.</p>

<h2>5. No warranty</h2>
<p>The apps are provided "as is" and "as available", without any warranty, as far as the law allows. We do not promise that they will always work, be free of mistakes, or work on every device, browser or network.</p>

<h2>6. Limit of liability</h2>
<p>As far as the law allows, Nivesh Sahayak is not liable for any loss or damage from using or being unable to use the apps, including lost data, wrong figures, financial decisions, or a wrong UPI ID or account number you typed. Please also read the <a href="../disclaimer/">disclaimer</a>.</p>

<h2>7. Names, logos and licences</h2>
<p>NSBudget, Nivesh Sahayak and their logos belong to Nivesh Sahayak. The apps use open-source libraries under their own licences, listed in the <a href="../app/licences.txt">open-source licences</a>. The bank, payment app, card and shop logos come from the open FinAssets collection (MIT licence) and Simple Icons (CC0), and the bill-photo reading uses Tesseract's English language file (Apache 2.0); their notices are in the same file. The logos of insurers, fund houses, brokers and India Post come from those companies' own websites.</p>
<p>Names and logos of banks, payment apps, card networks, shops and other companies belong to their owners. NSBudget shows them only beside the right name, to help you recognise your own accounts. Showing them does not mean that any of these companies made, supports or works with NSBudget. If you own one of these names or logos and want it removed, tell us on the contact page and we will remove it.</p>

<h2>8. Offers and partner links</h2>
<p>NSBudget shows our own products and a few labelled offers from other companies (see the privacy policy, section 8). An offer is between you and that company: their terms apply, and we are not responsible for their products, prices or service. We may earn from a referral link. NSBudget is not a financial adviser and an offer is not advice. You can hide offers in Settings.</p>

<h2>9. Changes</h2>
<p>We may change these terms. We will update this page and the date at the top. If you keep using the apps after a change, you accept the new terms.</p>

<h2>10. Law</h2>
<p>These terms are governed by the laws of India. Courts at ''' + COURTS + ''' will have jurisdiction.</p>

<h2>10. Contact</h2>
<p>For questions about these terms, use the <a href="''' + CONTACT + '''">Nivesh Sahayak contact page</a>.</p>
'''),
    'disclaimer': ('Disclaimer', 'NSBudget is a record-keeping tool. It does not give financial, tax or investment advice.', '''
<p class="lead">NSBudget and NSBudget Companion help you write down and organise your own money. Please read this before you rely on them.</p>

<h2>1. Not financial advice</h2>
<p>NSBudget does not give financial, investment, tax, legal or credit advice. Budgets, goals, reports and figures in the app come only from what you enter. For decisions about money, tax or loans, please talk to a qualified professional.</p>

<h2>2. Calculations, limits and tax</h2>
<p>Interest, maturity amounts, SIP goal dates, debt payoff plans, safe to spend today, repeat charges found in your spending, gold values, tax-saving limits and TDS reminders in NSBudget are estimates. They are based on the rules as we understood them when the app was made, and on the figures you type. Banks, fund houses and tax rules can differ or change. NSBudget does not recommend, sell or compare any investment, insurance or loan product. Nivesh Sahayak is not acting as an investment adviser or a tax practitioner through NSBudget.</p>

<h2>3. Figures can be wrong</h2>
<p>Totals, balances, reports, loan figures and bill dates depend on the entries and settings you give. Mistakes in entries, or in the app itself, can make figures wrong. <strong>Always check important figures against your bank statements, bills and receipts.</strong></p>

<h2>4. Imported statements</h2>
<p>When you import a bank or UPI app statement, NSBudget suggests a category for each line from the words the bank or app printed. These are only suggestions and can be wrong, and a statement can be read wrongly. Check the lines before you add them.</p>

<h2>5. Not connected to your bank</h2>
<p>NSBudget does not connect to banks, cards, UPI apps or any financial account. It cannot make or receive payments. Account names in the ready-made lists, and the logos shown beside them, are only labels for your own records. They do not mean that any bank or company supports or works with NSBudget.</p>
<p><strong>Receive money</strong> only shows a QR code made from the UPI ID you typed. The payment happens in the payer's UPI app and your bank. NSBudget does not handle money, does not see or confirm payments, and is not connected to NPCI, UPI or any UPI app. Check that your UPI ID is right before you share the QR, and always check that the money has arrived in your bank or UPI app.</p>

<h2>6. Updates</h2>
<p>NSBudget changes over time. A change or a mistake in the app can affect how things are shown, so keep a recent backup.</p>

<h2>7. Keeping your data safe</h2>
<p>Your budget, and any files attached to entries, are saved only on your device. If the device is lost or the app is deleted, they can be lost, unless you have a backup (and, if it is locked, its password or recovery code). We cannot recover it.</p>

<h2>8. Contact</h2>
<p>If you find a mistake in the app, please tell us on the <a href="''' + CONTACT + '''">Nivesh Sahayak contact page</a>.</p>
'''),
    'help': ('Help', 'How to use NSBudget: install it, add entries, plan budgets and bills, import bank statements, make backups and use it on a computer.', '''
<p class="lead">Short answers to everyday questions. Each part has the steps and the names of the buttons you will see.</p>
<nav class="toc" aria-label="On this page"><a href="#install">Install</a> <a href="#entries">Entries</a> <a href="#accounts">Accounts and categories</a> <a href="#import">Bank statements</a> <a href="#budgets">Budgets, bills and goals</a> <a href="#ahead">Look ahead</a> <a href="#search">Plain-word search</a> <a href="#reminders">Bill reminders</a> <a href="#loans">Loans and lending</a> <a href="#reports">Reports</a> <a href="#backup">Backups and a new phone</a> <a href="#computer">On a computer</a> <a href="#look">Look and safety</a></nav>

<h2 id="what-is">What is NSBudget?</h2>
<p>NSBudget is a free money app for your home budget. You write down what you spend and earn, and NSBudget shows where your money goes, how much is left to spend this month, and what is coming up.</p>
<ul>
<li><strong>Everything in one place:</strong> cash, bank accounts, cards, savings, loans and money you lent.</li>
<li><strong>Plans that help:</strong> monthly budgets, bills with reminders, savings goals and a look at the money ahead.</li>
<li><strong>A friendly helper:</strong> Gullu or Nidhi gives tips, answers questions and can add an entry when you say "200 on tea, cash".</li>
<li><strong>Private:</strong> no account, no sign-in, no ads in your budget. Your budget stays on your phone.</li>
</ul>
<figure class="shot"><img src="https://budget.niveshsahayak.in/app/help-shots/what-home.webp" alt="The NSBudget Home screen: ready to spend, what you own and owe, and buttons for spend, income, transfer and bills" width="360" height="720" loading="lazy"></figure>
<p>NSBudget is free for everyone and works on Android phones, iPhones and computers.</p>
<h3>Start here</h3>
<ol>
<li>Install NSBudget and tap <strong>Start now</strong> (see <a href="#guide-setup">Set up NSBudget in two minutes</a>).</li>
<li>Add your bank accounts with the money in them today.</li>
<li>Add your first spending with the round <strong>+</strong> button.</li>
<li>Save a backup now and then from <strong>More › Backup</strong>.</li>
</ol>

<h2 id="how-it-works">How NSBudget works</h2>
<ol>
<li><strong>It lives on your phone.</strong> You install it from the website once. After that it opens like any app and works without the internet. Your entries are saved only on this device; nothing is sent to us.</li>
<li><strong>You add entries.</strong> Each spending, income or transfer goes into an account (such as Cash or HDFC Bank) and a category (such as Groceries). You can type them, say them, read them from a bill photo or bank message, or import a whole bank statement.</li>
<li><strong>NSBudget does the sums.</strong> Balances, budgets, bills, reports and "safe to spend today" are worked out on your phone from your entries.</li>
<li><strong>You keep a backup.</strong> Because the budget is only on your phone, save a backup file now and then. With it you can move to a new phone or bring your budget back.</li>
<li><strong>A computer can help.</strong> NSBudget Companion shows your phone's budget on a laptop over your Wi-Fi, so you can type on a big screen. The budget still stays on the phone.</li>
</ol>
<figure class="shot"><img src="https://budget.niveshsahayak.in/app/help-shots/backup-save.webp" alt="The Backup screen with the Save a backup button circled" width="360" height="720" loading="lazy"></figure>

<h2 id="guide-setup">Guide: set up NSBudget in two minutes</h2>
<ol>
<li>Open <strong>budget.niveshsahayak.in</strong> in Chrome, Edge or Brave on Android or a computer, or in Safari on an iPhone, and install it. On an iPhone tap Share, then <strong>Add to Home Screen</strong>.
<figure class="shot"><img src="https://budget.niveshsahayak.in/app/help-shots/setup-install.webp" alt="The NSBudget install screen with the steps to install" width="360" height="720" loading="lazy"></figure></li>
<li>Open NSBudget from its icon on your home screen. Tap <strong>Start now</strong> to begin with the usual accounts (Cash, Bank account) and categories (Groceries, Rent and more). You can change them any time.
<figure class="shot"><img src="https://budget.niveshsahayak.in/app/help-shots/setup-start.webp" alt="The Welcome screen with the Start now button circled" width="360" height="720" loading="lazy"></figure></li>
<li>Home opens. Add your bank accounts in <strong>Accounts</strong>, with the money in them today, and you are ready.</li>
</ol>

<h2 id="guide-spend">Guide: add your first spending</h2>
<ol>
<li>Tap the round <strong>+</strong> button at the bottom (on a computer, <strong>New entry</strong>).
<figure class="shot"><img src="https://budget.niveshsahayak.in/app/help-shots/spend-plus.webp" alt="Home with the round plus button circled" width="360" height="720" loading="lazy"></figure></li>
<li><strong>Spending</strong> is already chosen. Type the amount, tap a category such as <strong>Groceries</strong>, and add a short note if you like.
<figure class="shot"><img src="https://budget.niveshsahayak.in/app/help-shots/spend-form.webp" alt="The New entry screen with 250 typed in the amount box" width="360" height="720" loading="lazy"></figure></li>
<li>Check <strong>Paid from</strong> (the account the money left) and tap <strong>Save</strong>. <strong>Save and new</strong> saves it and opens a fresh one.
<figure class="shot"><img src="https://budget.niveshsahayak.in/app/help-shots/spend-save.webp" alt="The bottom of the New entry screen with the Save button circled" width="360" height="720" loading="lazy"></figure></li>
<li>Your entry is now in <strong>Entries</strong>, newest first. Tap it to change it or delete it.
<figure class="shot"><img src="https://budget.niveshsahayak.in/app/help-shots/spend-list.webp" alt="The Entries list with the new Groceries entry circled" width="360" height="720" loading="lazy"></figure></li>
</ol>

<h2 id="guide-budget">Guide: set a monthly budget</h2>
<ol>
<li>Open <strong>Budgets</strong> (in More on a phone) and tap <strong>Add budget</strong>.</li>
<li>Choose the category, such as <strong>Eating out</strong>, type how much you want to spend in a month, and tap <strong>Save</strong>.
<figure class="shot"><img src="https://budget.niveshsahayak.in/app/help-shots/budget-new.webp" alt="The new budget screen with Eating out, 2000 a month and the Save button circled" width="360" height="720" loading="lazy"></figure></li>
<li>Budgets shows what is spent and what is left, with a bar that fills as you spend. NSBudget warns you before you go over.
<figure class="shot"><img src="https://budget.niveshsahayak.in/app/help-shots/budget-list.webp" alt="The Budgets list with the Eating out budget circled, showing 1,360 rupees left" width="360" height="720" loading="lazy"></figure></li>
</ol>

<h2 id="guide-import">Guide: import a bank statement</h2>
<ol>
<li>Download your statement from your bank's website or app, as Excel, CSV or PDF.</li>
<li>In NSBudget open <strong>More › Import entries</strong>, choose <strong>A bank statement</strong>, pick the account it belongs to, and choose the file.
<figure class="shot"><img src="https://budget.niveshsahayak.in/app/help-shots/import-pick.webp" alt="The Import screen with the statement file box circled" width="360" height="720" loading="lazy"></figure></li>
<li>Check the lines. NSBudget suggests a category for each one; change any you like. Lines it is not sure about go to <strong>To sort later</strong>. Tap <strong>Add</strong> to add them all; <strong>Undo</strong> takes them all out again.
<figure class="shot"><img src="https://budget.niveshsahayak.in/app/help-shots/import-review.webp" alt="The list of statement lines with categories and the Add 4 entries button circled" width="360" height="720" loading="lazy"></figure></li>
</ol>
<p>The file is read on your phone. It is not uploaded anywhere.</p>

<h2 id="guide-backup">Guide: make a backup and move to a new phone</h2>
<ol>
<li>Open <strong>Backup</strong> (in More) and tap <strong>Save a copy</strong>. A file ending in <strong>.nsbudget</strong> is saved in your Downloads (on iPhone, choose <strong>Save to Files</strong>). Or tap <strong>Start online backup</strong> and sign in with Google once: NSBudget then keeps your latest backup in your own Google Drive by itself.
<figure class="shot"><img src="https://budget.niveshsahayak.in/app/help-shots/backup-save.webp" alt="The Backup screen with the Save a backup button circled" width="360" height="720" loading="lazy"></figure></li>
<li>Keep that file safe, for example by sending it to yourself on Google Drive or WhatsApp. Add a password in <strong>Password for backups</strong> if you want it locked.</li>
<li>On the new phone, install NSBudget, choose <strong>Restore a backup</strong> (or open <strong>Backup › Bring back a backup</strong>), choose the file and tap <strong>Open and check</strong>.
<figure class="shot"><img src="https://budget.niveshsahayak.in/app/help-shots/backup-restore.webp" alt="The Bring back a backup part with the file box and the Open and check button circled" width="360" height="720" loading="lazy"></figure></li>
</ol>

<h2 id="guide-computer">Guide: use NSBudget on your computer</h2>
<ol>
<li>On the computer, open <strong>pc.niveshsahayak.in</strong>. It shows a QR code and six digits.</li>
<li>On your phone, open <strong>More › Companion</strong> and tap <strong>Scan the computer's code</strong>, or type the six digits. Both must be on the same Wi-Fi.
<figure class="shot"><img src="https://budget.niveshsahayak.in/app/help-shots/computer-phone.webp" alt="The Companion screen on the phone with the Scan the computer code button circled" width="360" height="720" loading="lazy"></figure></li>
<li>Check that the codes on both screens match, and you are connected. The computer now shows your budget, and what you type there is saved on your phone.</li>
</ol>

<h2 id="install">1. Install NSBudget</h2>
<ol>
<li>Open <strong>budget.niveshsahayak.in</strong> in Chrome on Android or a computer, or in Safari on an iPhone.</li>
<li>Choose <strong>Install NSBudget, free</strong>, then follow the steps on the screen. On an iPhone, tap Share, then <strong>Add to Home Screen</strong>.</li>
<li>Open NSBudget from its icon. Choose <strong>Start now</strong> for the usual accounts and categories, or <strong>Choose my own setup</strong>.</li>
</ol>
<p>Your budget is saved on this device. After installing, NSBudget works without the internet.</p>

<h2 id="entries">2. Add, change and find entries</h2>
<p>Every spending, income or transfer you record is an entry.</p>
<h3>Add an entry</h3>
<ol>
<li>Tap <strong>+</strong> (or <strong>New entry</strong> on a computer).</li>
<li>Choose <strong>Spending</strong>, <strong>Income</strong>, <strong>Transfer</strong> or <strong>Not sure</strong>.</li>
<li>Type the amount, and choose a category and an account.</li>
<li>For a transfer, choose the account the money left (From) and the account it went to (To). If you picked them the wrong way round, tap <strong>Swap From and To</strong> between them.</li>
<li>Tap <strong>Save</strong>, or <strong>Save and new</strong> to add another one.</li>
</ol>
<h3>Change, delete or find an entry</h3>
<ol>
<li>Open <strong>Entries</strong> and tap the entry.</li>
<li>Change what you need and save, or delete it. Deleted entries go to <strong>Trash</strong>, where you can bring them back.</li>
<li>After a change, a message with <strong>Undo</strong> appears for a few seconds. Tap it to take the change back.</li>
<li>To find an entry, type a shop, note or amount in the search box on <strong>Entries</strong>.</li>
</ol>
<h3>Keep a bill photo or receipt with an entry</h3>
<ol>
<li>In the entry, open <strong>More details</strong>.</li>
<li>Choose <strong>Attach a photo or PDF</strong> (up to 5 files).</li>
<li>Tap a file to see it or save a copy, or tap <strong>×</strong> to take it off.</li>
</ol>
<p><strong>Not sure</strong> puts money in <strong>To sort</strong>. It is not counted as spending or income until you choose what it was. Entries with files show a paperclip. The files are in your backups and stay on your phone.</p>

<h2 id="accounts">3. Accounts and categories</h2>
<p>Accounts hold money (cash, bank, wallet, savings) or money you owe (credit card, loan). Categories say what money was for, such as Groceries or Salary.</p>
<ol>
<li>Open <strong>Accounts</strong> and choose <strong>Add account</strong>. NSBudget asks <strong>What are you adding?</strong>: choose, for example, <strong>Bank account</strong>, <strong>Credit card or pay later</strong> or <strong>Money you lent</strong>. To add many at once, choose <strong>Choose from the ready-made list</strong> there. To add a category, open the <strong>Categories</strong> tab and choose <strong>Add category</strong>.</li>
<li>For a bank or wallet, tap your bank under <strong>Or tap your bank</strong>, or type the name. Its logo then appears beside the account.</li>
<li>Type how much is in it today (for a card or loan, how much you owe today), so the balance in NSBudget matches your bank. The type, an earlier date, a note and the other choices are under <strong>More options</strong>.</li>
</ol>
<h3>Make a new category while you add an entry</h3>
<ol>
<li>In the entry, open <strong>Category</strong> (or <strong>What was it for?</strong> for income).</li>
<li>Choose <strong>Add a new category</strong>, type its name and save. It is chosen for the entry at once.</li>
</ol>
<h3>Rename or hide a category</h3>
<ol>
<li>Open <strong>Accounts</strong>, then the <strong>Categories</strong> tab.</li>
<li>Find the category and choose <strong>Change</strong>.</li>
<li>Type the new name, or tick <strong>Hide this category</strong> for one you no longer use, and save.</li>
</ol>
<h3>Choose your own logo, photo or icon</h3>
<ol>
<li>Open the account or category and tap <strong>Change</strong>. Beside <strong>Logo or icon</strong>, tap <strong>Change</strong> again.</li>
<li>For an icon, search for it or tap a sector, then tap the icon. You can choose its colour too.</li>
<li>For your own picture, tap <strong>Use your own picture</strong>. Drag it to move it, use <strong>Zoom</strong> to make it bigger or smaller, then tap <strong>Use this</strong>.</li>
<li>Tap <strong>Done</strong>, then <strong>Save</strong>. To go back to the automatic one, tap <strong>Choose from the name</strong>.</li>
</ol>
<p>Every logo box has the same size. Your picture is made small, stays in your budget and goes into its backups.</p>

<h2 id="import">4. Import a bank statement or your own sheet</h2>
<ol>
<li>Download the statement from your bank's website or app as CSV, Excel or PDF. A PhonePe, Google Pay or Paytm statement works too: download it from the app's history or statement screen.</li>
<li>In NSBudget, open <strong>More</strong>, then <strong>Import entries</strong>, and choose <strong>A bank statement</strong>.</li>
<li>Choose the account the statement belongs to, then the file. If the PDF has a password, type it. It is not saved. For an app statement, choose the bank account the app pays from; if the app paid from more than one account, NSBudget asks which payments to bring in.</li>
<li>Check the lines. Change a category where needed: other lines of the same shop change too. Lines that may already be in NSBudget are not ticked.</li>
<li>Choose <strong>Add</strong>. If something looks wrong, choose <strong>Undo</strong>, or find the change in <strong>History</strong>.</li>
</ol>
<p>The file is read on your device only. Lines NSBudget is not sure about go to <strong>To sort</strong>. A scanned picture of a statement cannot be read: use the CSV or Excel version.</p>
<h3>Your own sheet, or another budget app</h3>
<ol>
<li>Open <strong>More</strong>, then <strong>Import entries</strong>, and choose <strong>My own sheet or another app</strong>. If you are starting a sheet, press <strong>Download the template</strong>: it opens in Excel with the right columns and four examples.</li>
<li>Choose the Excel or CSV file. An export from Money Manager or another budget app works too.</li>
<li>Check <strong>Which column is which</strong>. NSBudget matches the columns by their headings; change any that are wrong.</li>
<li>Check <strong>What each name becomes</strong>: each account and category in the sheet is matched to yours by name. A name NSBudget does not have is added as a new account or category, or you can pick one of yours, or To sort.</li>
<li>Check the lines and choose <strong>Add</strong>. Lines that may already be in NSBudget are not ticked. Everything, including new accounts and categories, is one change that <strong>Undo</strong> takes back.</li>
</ol>

<h2 id="automatic">Recurring entries: rent, salary, SIPs, EMIs, interest</h2>
<ol>
<li>Open <strong>More</strong>, then <strong>Recurring entries</strong>, and press <strong>Add a recurring entry</strong>.</li>
<li>Choose what it is. <strong>Regular payment or income</strong> covers rent, school fees, a subscription, salary or a regular transfer, every week, month, 3 months, 6 months or year, with an optional last date. The others are a SIP or monthly saving, savings account interest, an FD, an RD, PPF, a loan EMI, something that loses value, and the reminders for a credit card bill, a bill that goes up every year and salary day.</li>
<li>Type the amounts and dates. For an FD or RD, NSBudget shows the maturity amount the way banks work it out. Save.</li>
</ol>
<p>From then on, each time you open NSBudget it adds what has fallen due, tagged <strong>auto</strong>, once only. Home shows a short note with Undo.</p>
<h3>Change, stop or delete one</h3>
<ol>
<li>Open <strong>More › Recurring entries</strong>. Each one shows its next date and amount.</li>
<li>Tap <strong>Edit</strong> to change it. A change counts from the next date. Entries already added stay as they are.</li>
<li>Tap <strong>Stop</strong> to stop adding it. <strong>Start again</strong> turns it back on.</li>
<li>Tap <strong>Delete</strong> to remove it. NSBudget asks whether to keep the entries it added or move them to Trash too.</li>
</ol>
<h3>Top-up SIP</h3>
<ol>
<li>Open the SIP (or any regular entry) with <strong>Edit</strong>, or start a new one.</li>
<li>Under <strong>Increase</strong>, choose <strong>By a percentage</strong> or <strong>By a fixed amount</strong>, and type it.</li>
<li>Choose how often (every year, 6 months or 3 months) and, if you like, the highest amount.</li>
<li>Check how it grows, for example ₹5,000, then ₹5,500, ₹6,050, and tap <strong>Save</strong>.</li>
</ol>
<p>Your bank's own figures can differ by a few rupees: change an entry if needed. When FD or savings interest passes ₹50,000 in the year, NSBudget reminds you that banks usually cut TDS. Percentage top-ups are rounded to the rupee, as fund houses do. Set the same top-up as on your SIP mandate. NSBudget records it, it does not change your SIP.</p>

<h2 id="planning">Planning: trips, challenges and tax saving</h2>
<p>Planning keeps trips, savings challenges, tax saving, documents, spending rules and gold in one place. Open <strong>More › Planning</strong> to start.</p>
<h3>Plan a trip or event</h3>
<ol>
<li>Tap <strong>Add a trip or event</strong>.</li>
<li>Type a name, a budget if you like, and the dates, then tap <strong>Save</strong>.</li>
<li>While the trip is on, new spending has a tick <em>Part of …</em>. Tick it for spending that belongs to the trip.</li>
<li>Home shows how much of the trip budget is left.</li>
</ol>
<h3>Start a savings challenge</h3>
<ol>
<li>Tap <strong>Start a savings challenge</strong>.</li>
<li>Type a name, the amount to add each week, the number of weeks and the account you save into, then tap <strong>Save</strong>.</li>
<li>Home shows the week you are in and how much should be saved by now.</li>
</ol>
<h3>Track tax saving</h3>
<ol>
<li>Under <strong>Tax saving</strong>, tap <strong>Choose what counts</strong>.</li>
<li>Choose a saving, investment or category and whether it counts for section 123 (earlier 80C) or section 126 (earlier 80D) of the Income-tax Act, 2025. Tap <strong>Save</strong>.</li>
<li>NSBudget adds up what went into them since 1 April and shows how much more can count.</li>
</ol>
<h3>Keep documents and renewals</h3>
<ol>
<li>Tap <strong>Add a document or renewal</strong>.</li>
<li>Type its name (insurance, vehicle PUC, passport, licence or a warranty), its date and how often it renews. Add a photo if you like, and save.</li>
<li>Home reminds you before the date (30 days by default).</li>
</ol>
<h3>Set a spending rule</h3>
<ol>
<li>Tap <strong>Add a spending rule</strong>.</li>
<li>Choose a category, type a shop name, or both, and the most to spend in a month, for example "Swiggy, ₹3,000". Save.</li>
<li>Home warns you at 80% and when it is over.</li>
</ol>
<h3>Value your gold by weight</h3>
<ol>
<li>Tap <strong>Add gold</strong>, type a name and the weight in grams, choose the purity (24K, 22K, 18K or 14K) and save.</li>
<li>Type today's rate for 1 gram of 24K and tap <strong>Value my gold</strong>.</li>
</ol>
<p>Tax saving is for the old tax regime only, so check with your tax filer. Gold of 22K is valued at 22/24 of the 24K rate. Making charges are not counted.</p>

<h2 id="recurring-more">More about recurring entries</h2>
<p>Extra ways to make and manage recurring entries.</p>
<h3>Make an entry you already have recurring</h3>
<ol>
<li>Open any spending, income or transfer in <strong>Entries</strong>.</li>
<li>Tap <strong>Make this recurring</strong>. Its details are filled in for you, starting next month.</li>
<li>Check the details and tap <strong>Save</strong>.</li>
</ol>
<h3>Skip or pause</h3>
<ol>
<li>Open <strong>More › Recurring entries</strong> and find the entry.</li>
<li>Tap <strong>Skip next</strong> to leave out only the next date.</li>
<li>Or tap <strong>Pause</strong>, choose the two dates, and tap <strong>Pause</strong> again. Every date between them is left out, and it starts again by itself after. <strong>Resume</strong> ends a pause early.</li>
</ol>
<h3>A rise every year</h3>
<ol>
<li>Open the salary or school fees entry with <strong>Edit</strong>.</li>
<li>Under <strong>Increase</strong>, choose the increase.</li>
<li>Under <strong>When</strong>, choose <em>Every April</em> (or any month), and save.</li>
</ol>
<h3>Goal check for a SIP</h3>
<ol>
<li>Open the SIP with <strong>Edit</strong> and find <strong>Goal check (optional)</strong>.</li>
<li>Type the goal and the return you expect, and save.</li>
<li>The list shows about when the fund reaches the goal. Returns are not certain.</li>
</ol>
<h3>Subscriptions found in your spending</h3>
<ol>
<li>Open <strong>More › Recurring entries</strong> and look at <strong>Found in your spending</strong>. It lists charges that came back at a steady gap in the last 13 months (streaming, a gym, a recharge, insurance), with what they cost a year and a note when the price went up.</li>
<li>Tap <strong>Track it</strong> to fill in a recurring entry from the last charge, then check it and save.</li>
<li>Tap <strong>Not a subscription</strong> to hide one on this device.</li>
</ol>
<p>Nothing is added until you save. For <strong>EPF or NPS from your employer</strong>, your employer's share is added every month. <strong>EPF interest</strong> is added on 31 March on each month's closing balance, at the rate you type.</p>

<h2 id="gullu">Gullu</h2>
<p>Gullu is the little clay gullak in the corner of Home and the main lists. It gives tips and suggestions worked out on your device from your own budget.</p>
<ol>
<li>Tap Gullu for a tip or the most useful suggestion.</li>
<li>If the speech bubble has a button, tap it to act on the suggestion. Tap Gullu again to close the bubble.</li>
<li>To hear small sounds, open <strong>Settings › Your helper</strong> and turn on <strong>Helper's sounds</strong>.</li>
<li>To hide Gullu, open <strong>Settings › Your helper</strong> and turn off <strong>Show my helper</strong>.</li>
</ol>
<p>Now and then Gullu speaks up by itself: at most once each time you open NSBudget and three times a day, never while you are typing an entry, and never the same suggestion twice in a day. Nothing is sent anywhere.</p>
<p>Gullu reacts to what you do. It hops in and waves when you open Home, the coin jingles when money comes in, it gives a thumbs up after a spend, looks worried when a spending rule goes over, wears a party hat on a streak milestone, points at + when you have nothing recorded yet, and moves its mouth while it talks. Now and then it hops a few steps along the bottom and comes back. It rests when nothing happens, and stays still when <strong>Show animations</strong> is off in <strong>Settings › Movement and touch</strong>. Its sounds are made on your phone, and nothing is downloaded or sent.</p>

<h2 id="pay">Payment details and Receive money</h2>
<ol>
<li>Open a bank, wallet or savings account and choose <strong>Add payment details</strong>. Type what you have: the name on the account, the bank, the account number, the IFSC (on your cheque book or passbook), the branch and your UPI ID (in your UPI app under your profile). Save.</li>
<li><strong>Share details</strong> sends them as one message, for example on WhatsApp. Each line also has a copy button.</li>
<li><strong>Receive money</strong> shows a UPI QR. Type an amount and a note if you like; the person paying scans it with any UPI app and sees them filled in. <strong>Share the QR</strong> sends it as a picture. You can also open it from More › Receive money, or by long-pressing the NSBudget icon.</li>
</ol>
<p>NSBudget does not see or check payments. When the money arrives, check it in your bank or UPI app, then press <strong>Got it? Add as income</strong>. Payment details stay on your device and in your backups; lock your backups with a password if you keep account numbers in NSBudget.</p>

<h2 id="offers">Offers and Support NSBudget</h2>
<p>NSBudget is free. A few offers and our other free products help keep it that way.</p>
<ol>
<li>Open <strong>More</strong> and scroll to the bottom to see our other free products (NSBiz, website designs, DeskOrg) and <strong>Support NSBudget</strong>.</li>
<li>To say thanks, tap <strong>Support NSBudget</strong>. It opens our UPI page, where you pay any amount you like.</li>
<li>To see every offer in one place, open <strong>More › Offers</strong>. It shows them even when offers are turned off, because you opened it.</li>
<li>Tap <strong>See the offer</strong> to read what you get, the fees and the points to check. Only the last button there leaves NSBudget.</li>
<li>To stop seeing offers, tap <strong>Hide offers</strong> on an offer card, then <strong>Hide offers</strong> again in the question that opens.</li>
<li>Or open <strong>Settings › Movement and touch</strong> and turn off <strong>Show offers</strong>.</li>
</ol>
<p>There is one card labelled <strong>Sponsored</strong> (on More and after you save a backup) and a small <strong>partner tip</strong> on Receive money and Bills. They are referral offers that fit a money app. NSBudget may earn if you sign up. They are part of the app: showing one sends nothing anywhere and uses nothing about you or your budget.</p>

<h2 id="nidhi">Nidhi, the other helper</h2>
<p>You can have Nidhi as your helper instead of Gullu.</p>
<ol>
<li>Open <strong>Settings › Your helper</strong>.</li>
<li>Choose <strong>Nidhi</strong>. Choose <strong>Gullu</strong> (the clay gullak) to go back.</li>
<li>Go to Home: your new helper is in the corner.</li>
</ol>
<p>Nidhi is a small figure in the style of Goddess Lakshmi, seated on a lotus with a lotus in her hand. Gold coins fall from her other hand into a kalash, and the kalash fills as your savings goals fill. She gives the same tips, answers the same questions and understands Hindi and Hinglish the same way. She moves in her own calm way: she sways a little on her lotus, her jhumkas swing, she nods and raises her hand in blessing, and a coin drops into the kalash whenever money comes in. Out of respect she keeps calm: no party hats or jokes. Your choice is kept on this device only.</p>

<h2 id="tell">Tell Gullu</h2>
<p>Tell Gullu about an entry, or ask it a question about your money, in your own words.</p>
<h3>Add an entry by telling Gullu</h3>
<ol>
<li>Tap Gullu, then <strong>Tell me…</strong>.</li>
<li>Type or say the entry, for example "spent 450 on groceries from SBI", "got salary 52,000 in HDFC" or "moved 5,000 from HDFC to savings".</li>
<li>The new entry opens filled in. Check it and tap <strong>Save</strong>. Gullu never saves anything by itself.</li>
</ol>
<h3>Ask Gullu a question</h3>
<ol>
<li>Tap Gullu, then <strong>Tell me…</strong>.</li>
<li>Type or say a question, for example "How much did I spend on food this month?", "What is my cash balance?", "When is rent due?", "Can I afford 3,000?" or "Where did I spend the most this month?".</li>
<li>Gullu answers from your budget, with a button to see the entries.</li>
</ol>
<h3>Use Hindi or Hinglish</h3>
<ol>
<li>Type it as you would say it, for example "chai pe 50", "kal petrol 500 diya", "is mahine khane pe kitna gaya" or "mera cash kitna hai". Gullu answers in the same way.</li>
<li>For the microphone to listen for Hindi, open <strong>Settings › Your helper</strong> and turn on <strong>Speak in Hindi</strong>.</li>
</ol>
<p>Other questions Gullu knows include "How much did I earn last month?" and "What do I owe on my card?".</p>
<p>Gullu understands these kinds of sentences, not free conversation. It works it all out on your device. When you speak instead of typing, your phone's speech recognition turns it into text. In Chrome this is done by Google's speech service.</p>

<h2 id="gullu-more">Gullu's guesses, notes and report card</h2>
<p>Gullu also helps while you add entries, watches for things worth a look, and grades your month.</p>
<h3>Use Gullu's guess</h3>
<ol>
<li>Start a new spend with <strong>+</strong>.</li>
<li>A button may show the category and account you usually use at this time of day (seen at least 4 times in the last 90 days).</li>
<li>Tap it to use them, or ignore it and choose your own.</li>
</ol>
<h3>See your report card</h3>
<ol>
<li>Open <strong>More › Month summary</strong>.</li>
<li>Read the grade, from what you saved out of what came in (A+ for 30% or more), one thing that went well and one tip.</li>
<li>Tap <strong>Share as a picture</strong> to make an image you can send.</li>
</ol>
<h3>Make Gullu your own</h3>
<ol>
<li>Open <strong>Settings › Your helper</strong>.</li>
<li>Type a name for Gullu to call you (it stays on this device).</li>
<li>Turn on <strong>Festival looks</strong>, <strong>Read aloud</strong> (with your device's voice) or <strong>Speak in Hindi</strong> (Hindi for the microphone) if you want them.</li>
</ol>
<p><strong>Notes:</strong> Gullu mentions a spend you seem to have added twice, a bill due within 3 days, a category at more than twice its usual level, or a spend far bigger than your usual ones. Nothing changes by itself. <strong>Goals:</strong> on the Goals screen, Gullu fills with gold as each goal fills, with about how much a month reaches it by its date.</p>
<p>All of this is worked out on your device from your own entries. It is not financial advice.</p>

<h2 id="streak">Streak and badges</h2>
<p>The small flame beside Gullu counts the days in a row you used NSBudget. Opening it counts, and so does adding something.</p>
<ol>
<li>Open NSBudget each day, or add an entry, to keep the flame going.</li>
<li>Open <strong>More › Streak and badges</strong> to see the last five weeks and the badges you have.</li>
<li>To hide the flame, open <strong>Settings › Your helper</strong> and turn off <strong>Show my streak</strong>.</li>
</ol>
<p>Missed a day? A <strong>rest day</strong> keeps it going (2 each month), and today never counts as missed until it is over. Entries NSBudget adds by itself do not count. Gullu celebrates at 3, 7, 14, 30, 100 days and more. Opening is remembered only as the date, on this device.</p>
<p>Badges are for days in a row (one week, two weeks, one month, fifty, a hundred, half a year, a whole year), for days used in all (a hundred, three hundred), for full months of recording (one, three, twelve), for entries (a hundred, a thousand), and for goals and savings challenges (one and three). There are no points and no comparing with others. It stays on your device.</p>

<h2 id="helper-tab">Your helper's own tab</h2>
<p>Your helper has its own tab, where you can chat with it, add entries and ask how to use NSBudget.</p>
<h3>Add an entry in the chat</h3>
<ol>
<li>Tap <strong>Gullu</strong> (or <strong>Nidhi</strong>) in the bottom bar, or in the side menu on a computer.</li>
<li>Type or say an entry such as "200 on tea, cash", "got 52000 salary in HDFC" or "moved 5000 from HDFC to savings".</li>
<li>Your helper shows it as a card. Choose anything that was not said, such as the account.</li>
<li>Tap <strong>Save</strong>.</li>
</ol>
<h3>Ask a question or for help</h3>
<ol>
<li>In the helper's tab, tap a question such as "How much did I spend this month?", or type your own.</li>
<li>To learn how to use NSBudget or the Companion, ask for example "How do I make a backup?" or "How do I use it on my laptop?".</li>
<li>The answer comes from this Help, on your device. Tap <strong>Read the full help</strong> to open the full part.</li>
</ol>
<h3>Change your accounts and categories</h3>
<ol>
<li>Type what you want, for example "add HDFC bank account with 20000", "add a credit card ICICI Amazon", "add category Pets", "rename Cash to Cash in hand" or "delete my Paytm account".</li>
<li>Your helper shows what it will do first. Tap the button to do it.</li>
<li>If it was a mistake, tap <strong>Undo</strong>, which appears after every change.</li>
</ol>
<p>Removed accounts go to Trash. Your helper never deletes anything for good and never changes settings or backups. What your helper tells you on Home is also kept here, so you can read it again. The <strong>⋮</strong> menu at the top has <strong>Helper settings</strong> (who helps you, the name it calls you, read aloud, sounds, Hindi, festival looks and the streak), <strong>Choose your helper</strong>, <strong>Wardrobe and streak</strong> and <strong>Clear the chat</strong>. The chat stays on this device.</p>

<h2 id="wardrobe">Outfits and places</h2>
<p>Keep using NSBudget day after day to unlock outfits for Gullu and Nidhi and places behind them.</p>
<ol>
<li>Open <strong>More › Streak and badges</strong> and scroll to your helper's wardrobe (for example <strong>Gullu's wardrobe</strong>).</li>
<li>The line under your helper says how many more days unlock the next item.</li>
<li>Under <strong>Outfits</strong>, tap an unlocked outfit to dress your helper in it.</li>
<li>Under <strong>Places</strong>, tap an unlocked place to show it behind your helper.</li>
</ol>
<p>Something new opens every one to four weeks of days in a row during the first year, and after a year one more about every month of days you use NSBudget in all (in a row or not). Your best run counts, so nothing is taken away after a missed day.</p>
<p><strong>Bundles</strong> are a matching set: an outfit for Gullu, one for Nidhi and a place. They are earned and free, never sold. The <strong>Monsoon</strong> bundle opens while you use NSBudget in the monsoon (June to September), the <strong>Lohri</strong> bundle in Lohri week (10 to 16 January), and <strong>Saver's crown</strong> at a best run of 60 days in a row. A bundle stays yours once it opens. If an outfit in a bundle also has its own number of days, it opens by whichever comes first.</p>
<p>At the end of the wardrobe, <strong>Coming soon</strong> shows the outfits, places and bundles that are still being drawn, and how each will open. They join the wardrobe by themselves when they are ready.</p>

<h2 id="ahead">Look ahead</h2>
<p>Look ahead shows how your money will move in the coming days, and points out spends worth checking.</p>
<ol>
<li>Open <strong>More › Look ahead</strong>.</li>
<li>Under <strong>Money ahead</strong>, choose <strong>30 days</strong>, <strong>60 days</strong> or <strong>90 days</strong>. You see bills, EMIs, SIPs, salary and recurring entries on their days, and how your ready money would move.</li>
<li>If your money could go below zero, the first such day is shown in red. Move money in, or move a payment, before that day.</li>
<li>Under <strong>Worth a second look</strong>, tap <strong>Open the entry</strong> to check a spend. Tap the cross to hide one that is fine.</li>
<li>Under <strong>Emergency fund</strong>, see how many months your ready money would cover your usual spending (aim: 6).</li>
<li>Under <strong>What if</strong>, try spending less or earning more each month and see how much sooner a goal is reached.</li>
</ol>
<p>Spending that is not set up anywhere (food, travel) is not in Money ahead. Worth a second look lists a spend added twice, a spend far above usual, a category running high this week and new repeat charges.</p>

<h2 id="search">Search in plain words</h2>
<p>You can search your entries the way you would say it.</p>
<ol>
<li>Open <strong>Entries</strong> and tap the search box.</li>
<li>Type for example "food last month", "petrol over 500", "swiggy this week" or "income in November".</li>
<li>NSBudget turns the dates, amounts and category into filters and shows what it understood.</li>
<li>If you wanted the words searched as they are, tap <strong>Search the words as typed</strong>.</li>
</ol>

<h2 id="shopping">Shopping list and envelopes</h2>
<p>Keep a list of what to buy, and turn what you bought into one spending entry.</p>
<h3>Use the shopping list</h3>
<ol>
<li>Open <strong>More › Shopping list</strong>.</li>
<li>Type an item under <strong>Item</strong>, and a rough price under <strong>About how much (optional)</strong> if you like.</li>
<li>Tap <strong>Add to list</strong>. Add every item you need the same way.</li>
<li>In the shop, tick each item as you put it in your bag.</li>
<li>Tap <strong>Add bought items as a spend</strong>. One spending entry opens with the total. Check it and tap <strong>Save</strong>. The ticked items leave the list.</li>
</ol>
<h3>See budgets as envelopes</h3>
<ol>
<li>Open <strong>More › Budgets</strong>.</li>
<li>Above your spending budgets, choose <strong>Envelopes</strong> instead of <strong>List</strong>.</li>
<li>Each spending budget shows as an envelope of money, with what is left in it this month.</li>
</ol>
<p>The shopping list stays on this device. <strong>Clear bought items</strong> takes ticked items off the list without adding a spend. A trash button removes one item.</p>

<h2 id="taxyear">Tax year summary</h2>
<p>The tax year summary puts one financial year's income, tax paid and deductions on one page for whoever files your return.</p>
<ol>
<li>Open <strong>More › Planning</strong> and, under <strong>Tax saving</strong>, tap <strong>Tax year summary</strong>.</li>
<li>Choose the <strong>Financial year</strong>.</li>
<li>Check <strong>Income</strong> (by kind), <strong>Tax already paid</strong> (categories such as Income tax, Advance tax or TDS) and <strong>Deductions (old tax regime)</strong> (the ones you chose in Tax saving).</li>
<li>Under <strong>Compare with Form 16</strong>, type the <strong>Gross salary in Form 16</strong> and the <strong>Tax deducted (TDS) in Form 16</strong> to check them against your entries.</li>
<li>Tap <strong>Print or save as PDF</strong> to keep it or send it.</li>
</ol>
<p>It is information, not tax advice.</p>

<h2 id="optional">Optional features</h2>
<p>Extra tools that only some people need. They stay out of the way until you turn them on.</p>
<ol>
<li>Open <strong>Settings › Optional features</strong>.</li>
<li>Turn on the tools you want: <strong>Notes</strong>, <strong>Daily register</strong>, <strong>Cash counter</strong>, <strong>Insurance register</strong>, <strong>Wishlist</strong>, <strong>Shagun register</strong>, <strong>Warranty register</strong>, <strong>House help</strong>, <strong>Rent register</strong>, <strong>Vehicle log</strong>, <strong>Pocket money</strong>, <strong>Committee</strong>, <strong>Gas cylinder</strong>, <strong>Meter readings</strong>, <strong>Lent things</strong>, <strong>Function planner</strong> or <strong>Medicine refills</strong>.</li>
<li>They then show under <strong>More › My tools</strong>. Home shows one <strong>My tools</strong> card only when something needs doing, such as a bill ready to pay, a salary or rent due, a warranty ending, gas to book or a medicine running out.</li>
</ol>
<figure class="shot"><img src="https://budget.niveshsahayak.in/app/help-shots/opt-settings.webp" alt="Settings, Optional features: each tool with its switch" width="360" height="779" loading="lazy"></figure>
<p>Turning a tool off only hides it. What you saved in it stays and comes back when you turn it on again. A tool never adds an entry by itself: its buttons only open a new entry already filled in, for you to check and save.</p>

<h2 id="notes">Notes</h2>
<ol>
<li>Open <strong>More › Notes</strong> and tap <strong>New note</strong>.</li>
<li>Type a title and the note, or add a checklist (press Enter for the next item).</li>
<li>If you like, choose a colour, pin it to the top, set a reminder date, or link it to an account or an entry.</li>
<li>Tap <strong>Save</strong>. Tick checklist items straight from the list.</li>
</ol>
<figure class="shot"><img src="https://budget.niveshsahayak.in/app/help-shots/opt-notes.webp" alt="The Notes screen with a pinned checklist and a note" width="360" height="779" loading="lazy"></figure>
<p>A note linked to an account or entry also shows on that account or entry. On the reminder date, the note shows on Home and your helper mentions it while NSBudget is open. Notes are kept with your budget and go into your backups.</p>

<h2 id="register">Daily register</h2>
<p>For things that come every day or on set days, such as milk, the newspaper, a tiffin or a water can.</p>
<ol>
<li>Open <strong>More › Daily register</strong> and add one: name, unit, usual quantity, price of one, and the days it comes.</li>
<li>On the calendar, tap a day to change how much came, or mark <strong>Did not come</strong>.</li>
<li>At the end of the month, the bill is worked out for you, and Home shows it until it is paid. Tap <strong>Add as spending and mark paid</strong>, or <strong>Already paid</strong> if you added it yourself.</li>
</ol>
<figure class="shot"><img src="https://budget.niveshsahayak.in/app/help-shots/opt-register.webp" alt="The Daily register for milk: the month with one day changed" width="360" height="779" loading="lazy"></figure>

<h2 id="cash">Cash counter</h2>
<ol>
<li>Open <strong>More › Cash counter</strong>.</li>
<li>Type how many of each note and coin you have. The total adds up as you type.</li>
<li>Under <strong>Check against NSBudget</strong>, see whether your cash account matches, has more or has less than the cash in hand.</li>
</ol>
<figure class="shot"><img src="https://budget.niveshsahayak.in/app/help-shots/opt-cash.webp" alt="The Cash counter with notes and coins counted and the total on top" width="360" height="779" loading="lazy"></figure>
<p>The count is kept on this device only and is not in backups. Tap <strong>Clear</strong> to start again.</p>

<h2 id="insurance">Insurance register</h2>
<ol>
<li>Open <strong>More › Insurance</strong> and tap <strong>Add a policy</strong>.</li>
<li>Type what you know: name, insurer, policy number, type, cover, premium, how often it is paid, next due date, end date and nominee.</li>
<li>When a premium is paid, open the policy and tap <strong>Paid it: add as spending</strong>. The next due date moves on by itself.</li>
</ol>
<figure class="shot"><img src="https://budget.niveshsahayak.in/app/help-shots/opt-insurance.webp" alt="The Insurance register with one policy and its next premium" width="360" height="779" loading="lazy"></figure>
<p>Due premiums show on Home. This is only a list for your own records: NSBudget does not check, compare or suggest any policy.</p>

<h2 id="wishlist">Wishlist</h2>
<ol>
<li>Open <strong>More › Wishlist</strong>, type what you want and its price, and choose how long to think it over.</li>
<li>When the wait is over, it shows on Home. Tap <strong>Yes, buy it</strong> to add the spending, or <strong>Don't need it</strong>.</li>
</ol>
<figure class="shot"><img src="https://budget.niveshsahayak.in/app/help-shots/opt-wishlist.webp" alt="The Wishlist with a thing waiting for its days to pass" width="360" height="779" loading="lazy"></figure>
<p>The wishlist shows how much you kept by not buying the things you dropped.</p>

<h2 id="shagun">Shagun register</h2>
<ol>
<li>Open <strong>More › Shagun register</strong>.</li>
<li>Choose <strong>I gave</strong> or <strong>I received</strong>, type the person's name and the amount, or the gift if it was not money. Tap an occasion, such as <strong>Wedding</strong>.</li>
<li>Tap <strong>Save</strong>. When you gave money, the spending entry opens already filled in; check it and save it, or go back.</li>
</ol>
<figure class="shot"><img src="https://budget.niveshsahayak.in/app/help-shots/opt-shagun.webp" alt="The Shagun register form with I gave and I received" width="360" height="779" loading="lazy"></figure>
<p>Before the next function, type a name in <strong>Find a person</strong> to see what you gave them and what they gave you.</p>

<h2 id="warranty">Warranty register</h2>
<ol>
<li>Open <strong>More › Warranty register</strong> and tap <strong>Add</strong>.</li>
<li>Type what it is and the date you bought it. Tap the warranty length, such as <strong>1 year</strong>, or type the end date.</li>
<li>If you like, add the shop, price, serial number and service number, and choose the <strong>Purchase entry</strong> so its bill photo is one tap away. Tap <strong>Save</strong>.</li>
</ol>
<figure class="shot"><img src="https://budget.niveshsahayak.in/app/help-shots/opt-warranty.webp" alt="The Warranty register with a fridge and the days left" width="360" height="779" loading="lazy"></figure>
<p>A month before a warranty ends, Home shows it, so a fault can be fixed while it is free.</p>

<h2 id="staff">House help</h2>
<ol>
<li>Open <strong>More › House help</strong> and tap <strong>Add</strong>.</li>
<li>Type the name, monthly pay, pay day and the days off allowed in a month. Tap <strong>Save</strong>.</li>
<li>On the calendar, tap a day to mark a leave; tap it again if they came. Give an advance under <strong>Give an advance</strong>.</li>
<li>On pay day, Home shows what to pay. Tap <strong>Pay salary: add as spending</strong>, or <strong>Already paid</strong>.</li>
</ol>
<figure class="shot"><img src="https://budget.niveshsahayak.in/app/help-shots/opt-staff.webp" alt="House help: a leave marked in the month and the salary below" width="360" height="779" loading="lazy"></figure>
<p>Leaves above the days off allowed are cut at the monthly pay divided by the days in the month, rounded to the rupee. Advances are taken off that month's pay.</p>

<h2 id="rent">Rent register</h2>
<ol>
<li>Open <strong>More › Rent register</strong> and tap <strong>Add a tenant</strong>.</li>
<li>Type the tenant's name, the monthly rent, the rent day and the deposit. Tap <strong>Save</strong>.</li>
<li>When the rent comes, tap <strong>Received: add as income</strong> beside the month, or <strong>Already added</strong> if you added it yourself.</li>
</ol>
<figure class="shot"><img src="https://budget.niveshsahayak.in/app/help-shots/opt-rent.webp" alt="The Rent register with one month due" width="360" height="779" loading="lazy"></figure>
<p>Home shows rent that is due and not marked as received.</p>

<h2 id="vehicle">Vehicle log</h2>
<ol>
<li>Open <strong>More › Vehicle log</strong> and tap <strong>Add a vehicle</strong>. Set the service every so many km or months.</li>
<li>Each time you fill fuel, choose <strong>Fuel</strong>, type the km reading, the litres and the amount, and tap <strong>Save</strong>. Fill the tank full each time for the right mileage.</li>
<li>After a service, choose <strong>Service</strong> and save it the same way.</li>
</ol>
<figure class="shot"><img src="https://budget.niveshsahayak.in/app/help-shots/opt-vehicle.webp" alt="The Vehicle log with mileage, spending and the next service" width="360" height="779" loading="lazy"></figure>
<p>Mileage shows after two fuel fills. Home tells you when a service is near.</p>

<h2 id="pocket">Pocket money</h2>
<ol>
<li>Open <strong>More › Pocket money</strong> and tap <strong>Add a child</strong>. Type the pocket money and how often it is given.</li>
<li>On pocket money day, tap <strong>Give pocket money</strong>.</li>
<li>When they spend some, choose <strong>Spent</strong>, type the amount and what it was on, and tap <strong>Save</strong>.</li>
</ol>
<figure class="shot"><img src="https://budget.niveshsahayak.in/app/help-shots/opt-pocket.webp" alt="Pocket money: what the child has and the form to add" width="360" height="779" loading="lazy"></figure>
<p>Pocket money is a little account kept only inside this tool. It never changes your own accounts.</p>

<h2 id="committee">Committee</h2>
<ol>
<li>Open <strong>More › Committee</strong> and tap <strong>Add</strong>.</li>
<li>Type a name, the number of members, the share each month and the first month. It runs for one month a member. If your turn is already fixed, choose it under <strong>Your turn</strong>. Tap <strong>Save</strong>.</li>
<li>Each month, tap <strong>Pay: add as spending</strong> beside the month, or <strong>Already paid</strong> if you added it yourself.</li>
<li>Under <strong>Who took the pot</strong>, write down who got it each month.</li>
<li>In your month, tap <strong>Got the pot: add as income</strong>, or <strong>Already added</strong>.</li>
</ol>
<figure class="shot"><img src="https://budget.niveshsahayak.in/app/help-shots/opt-committee.webp" alt="A committee with its months and the turn for the pot" width="360" height="779" loading="lazy"></figure>
<p>Home shows this month's share until it is marked paid, and tells you when it is your turn for the pot.</p>

<h2 id="gas">Gas cylinder</h2>
<ol>
<li>Open <strong>More › Gas cylinder</strong> and tap <strong>Add</strong>. Type the price of a cylinder and the days a delivery usually takes. Tap <strong>Save</strong>.</li>
<li>Each time a cylinder comes, choose the date under <strong>Cylinder delivered</strong> and tap <strong>Save</strong>.</li>
<li>When you book the next one, tap <strong>Booked today</strong>.</li>
</ol>
<figure class="shot"><img src="https://budget.niveshsahayak.in/app/help-shots/opt-gas.webp" alt="The Gas cylinder screen with the day to book by" width="360" height="779" loading="lazy"></figure>
<p>After two deliveries it knows how long one lasts. Home then tells you to book a few days before it is expected to run out.</p>

<h2 id="meter">Meter readings</h2>
<ol>
<li>Open <strong>More › Meter readings</strong> and tap <strong>Add</strong>. Tap <strong>Electricity</strong>, <strong>Water</strong> or <strong>Piped gas</strong>, and choose the day of the month you will read it. Tap <strong>Save</strong>.</li>
<li>On that day, type the number on the meter and tap <strong>Save</strong>.</li>
</ol>
<figure class="shot"><img src="https://budget.niveshsahayak.in/app/help-shots/opt-meter.webp" alt="Meter readings with the units used each month" width="360" height="779" loading="lazy"></figure>
<p>From two readings you see the units used and the units a day. If the last month used a lot more than the months before, it says so, so a leak or a faulty appliance can be found before the bill comes.</p>

<h2 id="lent">Lent things</h2>
<ol>
<li>Open <strong>More › Lent things</strong> and tap <strong>Add</strong>.</li>
<li>Choose <strong>I lent it</strong> or <strong>I borrowed it</strong>, type what it is and the person, and if you like a date it should come back by. Tap <strong>Save</strong>.</li>
<li>When it comes back, tap <strong>Came back</strong> (or <strong>Returned</strong>).</li>
</ol>
<figure class="shot"><img src="https://budget.niveshsahayak.in/app/help-shots/opt-lent.webp" alt="Lent things with a ladder that is late" width="360" height="779" loading="lazy"></figure>
<p>Home shows it when it is due back. Money you lend or borrow goes in <strong>Loans and lending</strong>, not here.</p>

<h2 id="event">Function planner</h2>
<ol>
<li>Open <strong>More › Function planner</strong> and tap <strong>Add</strong>. Type the name, the date, your budget and the guests. Tap <strong>Save</strong>.</li>
<li>Under <strong>Add a vendor</strong>, type each vendor with the total cost, the advance paid and when the rest is due, and tap <strong>Add</strong>.</li>
<li>When you pay the rest, tap <strong>Pay the rest</strong>, or <strong>Already paid</strong> if you added it yourself.</li>
</ol>
<figure class="shot"><img src="https://budget.niveshsahayak.in/app/help-shots/opt-event.webp" alt="The Function planner for a wedding with its costs and vendors" width="360" height="779" loading="lazy"></figure>
<p>It shows the total cost against your budget, what is still to pay and the cost a guest. Home shows payments due within a week.</p>

<h2 id="medicine">Medicine refills</h2>
<ol>
<li>Open <strong>More › Medicine refills</strong> and tap <strong>Add</strong>.</li>
<li>Type the medicine, who it is for, the tablets left now and how many are taken a day. Tap <strong>Save</strong>.</li>
<li>When you buy more, type the tablets bought under <strong>Bought more</strong> and tap <strong>Save</strong>.</li>
</ol>
<figure class="shot"><img src="https://budget.niveshsahayak.in/app/help-shots/opt-medicine.webp" alt="Medicine refills with the tablets left and the day they run out" width="360" height="779" loading="lazy"></figure>
<p>Home tells you a few days before it runs out. It is only a reminder to buy: follow your doctor for how to take a medicine.</p>

<h2 id="reminders">Bill reminders</h2>
<p>Bill reminders tell you on the day a bill, EMI or SIP is due, even when NSBudget is closed.</p>
<ol>
<li>Open <strong>Settings › Bill reminders</strong>.</li>
<li>Tap <strong>Turn reminders on</strong>.</li>
<li>When your phone asks, allow notifications for NSBudget.</li>
<li>On the day a bill, EMI or SIP is due, your phone shows a reminder.</li>
</ol>
<p>This works in the NSBudget app installed with Chrome on Android. Chrome may allow it only after you have used the app for a few days. Open NSBudget now and then so the list stays up to date.</p>

<h2 id="family">Family view</h2>
<p>Family view shows how much each person in the family spends.</p>
<ol>
<li>On an entry, open <strong>More details</strong>.</li>
<li>Under <strong>Who paid or received it?</strong>, type the person's name. Next time, the family members you have used appear as buttons, so you just tap one.</li>
<li>Save the entry.</li>
<li>Open <strong>Reports</strong> and, in the row of choices that says what to show the totals by, choose <strong>Family member</strong> to see each person's spending.</li>
</ol>

<h2 id="voice">Say it</h2>
<p>Say an entry out loud instead of typing it.</p>
<ol>
<li>Tap <strong>+</strong> to open a new entry.</li>
<li>Tap <strong>Say it</strong>. Allow the microphone if your phone asks.</li>
<li>Say the amount, what it was for and the account, for example "200 on tea, cash" or "got salary 52,000 in HDFC".</li>
<li>The entry fills in. Check it and tap <strong>Save</strong>.</li>
</ol>
<p>Your phone's speech recognition turns the words into text. In Chrome this is done by Google's speech service. <strong>Say it</strong> shows only where the browser can listen.</p>

<h2 id="photo">Read a bill photo or a payment screenshot</h2>
<ol>
<li>Open a new entry and press <strong>Bill photo</strong>. Take a picture of the bill, or choose a photo or screenshot.</li>
<li>NSBudget reads the total, the shop and the date and fills them in. The photo is attached to the entry. Check, choose the category and save.</li>
</ol>
<p>The photo is read on your phone. The first time, NSBudget downloads its reading files (about 7 MB) from its own website and keeps them for next time. A sharp, straight photo in good light reads best; long or crumpled bills may need the amount typed.</p>
<p><strong>A payment screenshot:</strong> after paying with PhonePe, Google Pay, Paytm or your bank app, take a screenshot and share it to NSBudget (Share › NSBudget), or choose it with the button above. NSBudget reads the amount, who you paid (or who paid you), the date and the reference, and fills the entry; the screenshot is attached. Check and save.</p>

<h2 id="message">Fill an entry from a bank message</h2>
<ol>
<li>In your Messages or UPI app, copy the message about the payment.</li>
<li>In NSBudget, open a new entry and press <strong>Bank message</strong> (or long-press the NSBudget icon and choose <strong>Add from a bank message</strong>).</li>
<li>Paste the message and press <strong>Fill the entry</strong>. The amount, money in or out, the shop or person, the date and the account (from its last numbers) are filled in. Check them, choose the category if needed, and save.</li>
</ol>
<p>The message is read on your phone only and is not kept. A web app cannot read your SMS by itself, so the message has to be copied.</p>

<h2 id="summary">Month summary</h2>
<p>Month summary shows one month of your money on one page.</p>
<ol>
<li>Open <strong>More › Month summary</strong>.</li>
<li>Use the arrows beside the month name to go to the month before or after. Tap <strong>Year</strong> to see a whole year instead.</li>
<li>Read where the money went, your biggest spends, your budgets and your report card.</li>
<li>Tap <strong>Print or save as PDF</strong> to keep it, or <strong>Share</strong> to send it as text, for example on WhatsApp.</li>
</ol>

<h2 id="budgets">5. Budgets, bills and goals</h2>
<p>Budgets set how much to spend, Bills remember what is due, and Goals track what you are saving for.</p>
<h3>Add a budget</h3>
<ol>
<li>Open <strong>More › Budgets</strong> and tap <strong>Add budget</strong>.</li>
<li>Under <strong>What is it for?</strong>, choose a category or <strong>All spending</strong>.</li>
<li>Type the <strong>Amount for each month</strong>.</li>
<li>If you like, open <strong>More options</strong> to set the month it starts, what happens at the end of the month (start fresh or carry over) and when to warn you.</li>
<li>Tap <strong>Save</strong>. Home shows what is left.</li>
</ol>
<h3>Add a bill</h3>
<ol>
<li>Open <strong>More › Bills</strong> and tap <strong>Add bill</strong>.</li>
<li>Type its <strong>Name</strong>, choose spending, income or transfer, and type the usual amount with its category and account.</li>
<li>Choose <strong>How often?</strong> it comes, and the <strong>First date</strong>.</li>
<li>Tap <strong>Save</strong>.</li>
<li>When you pay it, tap <strong>Add payment</strong> beside it in Bills, check the entry and save.</li>
</ol>
<h3>Add a goal</h3>
<ol>
<li>Open <strong>More › Goals</strong> and tap <strong>Add goal</strong>.</li>
<li>Type its <strong>Name</strong> and the <strong>Goal amount</strong>, and a date if you have one.</li>
<li>Under <strong>Linked savings and investments</strong>, choose the savings that count towards it.</li>
<li>Tap <strong>Save</strong>.</li>
</ol>
<p>On the Bills screen, <strong>Add dates to your phone's calendar</strong> puts your bill dates in your calendar.</p>

<h2 id="letter">Your monthly letter and price changes</h2>
<p>Each month your helper writes you a short letter about the month before, and Home tells you when a repeat charge costs more.</p>
<h3>Read your monthly letter</h3>
<ol>
<li>In the first ten days of each month, look on Home for <strong>Your (month) letter is ready</strong>.</li>
<li>Tap it to read what your helper wrote about the month before.</li>
<li>To read the letter for any past month, open <strong>More › Month summary</strong> and go to that month. The letter is at the top.</li>
</ol>
<h3>See prices that went up</h3>
<ol>
<li>When a repeat charge costs more than last time, Home shows it under <strong>Prices that went up</strong>.</li>
<li>Tap <strong>See all repeat charges</strong> to look at them all.</li>
<li>Tap ✕ beside one to hide it.</li>
</ol>

<h2 id="family-phone">Use the budget on a family member's phone</h2>
<ol>
<li>On their phone, open <strong>pc.niveshsahayak.in</strong> in Chrome and choose <strong>Connect to my phone</strong>. Both phones must use the same Wi-Fi.</li>
<li>On your phone, open <strong>More › Companion</strong> and scan the code on their phone, or type its six digits.</li>
<li>Choose <strong>View only</strong> or <strong>View and edit</strong>. What they add is saved on your phone.</li>
</ol>
<p>Your phone keeps the only budget, so it must have NSBudget open while they use it. Remove their phone at any time in More › Companion.</p>

<h2 id="loans">6. Loans and lending</h2>
<p>Loans and lending keeps track of loans, money you lent or borrowed, and bills you split with friends.</p>
<h3>Add a loan or a person</h3>
<ol>
<li>Open <strong>More › Loans and lending</strong>.</li>
<li>Under <strong>Add a loan or person</strong>, tap <strong>Add a loan</strong>, <strong>Add someone I lent to</strong> or <strong>Add someone I borrowed from</strong>.</li>
<li>Type the <strong>Name</strong>, then the amount under <strong>How much do you owe</strong> (for a loan or someone you borrowed from) or <strong>How much is owed to you</strong> (for someone you lent to), and save.</li>
</ol>
<h3>Split a bill with friends</h3>
<ol>
<li>Add the spending as usual with the full amount you paid.</li>
<li>Open <strong>More details</strong> and tick <strong>Split with friends</strong>.</li>
<li>Type each friend's name, or tap <strong>Add a friend</strong> for more. Tick <strong>Split equally between everyone, you too</strong> for equal shares.</li>
<li>Tap <strong>Save</strong>. Your share stays spending, and each friend's share is added in Loans and lending as money they owe you.</li>
</ol>
<h3>Settle up with friends</h3>
<ol>
<li>Open <strong>More › Loans and lending</strong> and find <strong>Settle up with friends</strong>. It adds up, for each person, their shares of split bills less what you owe them.</li>
<li>Tap <strong>Ask on WhatsApp</strong> beside a friend. WhatsApp opens with a polite message and, if you saved your UPI ID on a bank account, a payment link.</li>
<li>Send the message yourself in WhatsApp.</li>
</ol>
<h3>Plan to clear your debts</h3>
<ol>
<li>On <strong>Loans and lending</strong>, find <strong>Plan to clear your debts</strong>.</li>
<li>Type each loan's or card's interest rate and the least you pay every month.</li>
<li>Type how much you can pay in all each month.</li>
<li>Choose <strong>Highest interest first</strong> (the least interest) or <strong>Smallest first</strong> (a debt gone sooner). NSBudget shows the order and when you are free of debt.</li>
</ol>
<p>Money you lend or borrow is never spending or income. For a loan payment, only the interest and fees count as spending. Each loan or person keeps a history of every payment. The debt plan numbers stay on this device and add nothing to your budget. The plan is an estimate.</p>

<h2 id="reports">7. Reports</h2>
<p>Reports show where your money went and where it came from.</p>
<ol>
<li>Open <strong>Reports</strong>.</li>
<li>Choose <strong>Spending</strong> or <strong>Income</strong>.</li>
<li>Choose the time: <strong>Week</strong>, <strong>Month</strong>, <strong>Year</strong>, or <strong>Dates</strong> to type your own From and To dates.</li>
<li>Choose what to group the totals by: <strong>Category</strong>, <strong>Shop or person</strong>, <strong>Family member</strong>, <strong>Tag or place</strong> or <strong>Account</strong>.</li>
<li>Tap a total to see the entries behind it.</li>
<li>Under a chart, tap <strong>Show the numbers</strong> for a table of the same figures.</li>
</ol>

<h2 id="backup">8. Backups and moving to a new phone</h2>
<p>Your budget is kept in NSBudget on your device, so keep a backup. The Backup page gives two ways to do it.</p>
<h3>Save a backup file</h3>
<ol>
<li>Open <strong>More › Backup</strong>.</li>
<li>Tap <strong>Save a copy</strong>. One backup file is saved on the device, in Downloads (on iPhone, choose <strong>Save to Files</strong>).</li>
<li>Keep the file somewhere other than the phone too, such as a computer.</li>
</ol>
<h3>Back up to Google Drive by itself</h3>
<ol>
<li>Open <strong>More › Backup</strong> and tap <strong>Start online backup</strong>.</li>
<li>Sign in with Google once.</li>
<li>From then on, while NSBudget is open, it keeps your latest backup in the folder <em>NSBudget backups</em> in your own Google Drive, when something changed, at most every six hours.</li>
</ol>
<h3>Lock your backups with a password</h3>
<ol>
<li>On the Backup page, tap <strong>Add a password</strong>.</li>
<li>Type the password and tap <strong>Lock my backups</strong>.</li>
<li>Write down the recovery code it shows and keep it away from the phone. NSBudget will not show it again.</li>
<li>Tick <strong>I saved the recovery code</strong> and tap <strong>Finish</strong>.</li>
</ol>
<h3>Save copies on a computer by themselves</h3>
<ol>
<li>On the Backup page, under <em>Save copies by themselves</em>, tap <strong>Choose a folder</strong>.</li>
<li>Pick a place such as Documents. NSBudget makes its own <strong>NSBudget</strong> folder there.</li>
<li>While NSBudget is open, it saves a copy there after each change.</li>
</ol>
<h3>Move to a new phone</h3>
<ol>
<li>Install NSBudget on the new phone.</li>
<li>From a backup file: choose <strong>Restore a backup</strong> and pick the file.</li>
<li>From Google Drive: open <strong>More › Backup</strong>, tap <strong>Start online backup</strong>, then <strong>Bring back from Drive</strong>.</li>
</ol>
<p>If nothing was backed up for a week, Home reminds you on a phone. NSBudget can see only the file it makes in your Drive, and on a computer only its own NSBudget folder: the browser does not let it see or change anything outside it.</p>
<p>A backup without a password can be opened by anyone who gets the file, so add a password before keeping backups in online storage. <strong>If you lose the password, the recovery code and the key file, nobody can open a locked backup, including us.</strong></p>

<h2 id="computer">9. Use NSBudget on a computer</h2>
<ol>
<li>On the computer, open <strong>budget.niveshsahayak.in</strong> in Chrome or Edge and install NSBudget.</li>
<li>Choose <strong>Use my phone's budget on this computer</strong>, then <strong>Connect to my phone</strong>.</li>
<li>On the phone, open <strong>More</strong>, then <strong>Companion</strong>, and choose <strong>Scan the computer's code</strong>, or type the six digits.</li>
<li>When you are done, tap <strong>Disconnect</strong> on the bar at the top of any screen on the phone, or on the <strong>Connection</strong> page on the computer.</li>
</ol>
<p>The phone and the computer must be on the same Wi-Fi. The budget stays on the phone. On a computer you can also use <a href="../keyboard-shortcuts/">keyboard shortcuts</a>.</p>
<p>Once connected, the Companion has every screen NSBudget has, including your helper, Look ahead, Month summary, Planning, the shopping list, Tax year summary, Receive money, bank statement import and reading bill photos. Only the phone's own parts stay on the phone: backups, the budget's settings, the PIN and History.</p>

<h2 id="look">10. Look and safety</h2>
<p>Make NSBudget look the way you like, and keep your budget away from other eyes.</p>
<h3>Change the look</h3>
<ol>
<li>Open <strong>Settings › Look</strong>.</li>
<li>Choose a <strong>Colour theme</strong> and a <strong>Font style</strong>.</li>
<li>Choose <strong>Light or dark</strong>. For bigger text, use your phone's own text size setting.</li>
</ol>
<h3>Lock NSBudget with a PIN</h3>
<ol>
<li>Open <strong>Settings › Screen lock (PIN)</strong> and tap <strong>Set a PIN</strong>.</li>
<li>Type the <strong>New PIN</strong> (4 to 12 numbers) and type it again.</li>
<li>Under <strong>Lock the app</strong>, choose when it locks again: at once when you leave it, or after 1, 5 or 15 minutes.</li>
<li>Tap <strong>Save PIN</strong>.</li>
<li>NSBudget shows a <strong>recovery code</strong> once. Write it down, keep it away from the phone, and tap <strong>I have written it down</strong>.</li>
<li>On a phone or computer with a fingerprint reader, face unlock or Windows Hello, tick <em>Unlock with fingerprint or face</em> if you want it.</li>
</ol>
<h3>If you forget your PIN</h3>
<ol>
<li>On the locked screen, tap <em>Forgot your PIN?</em>.</li>
<li>Type your recovery code and tap <strong>Open</strong>. The app opens and the PIN is removed.</li>
<li>Set a new PIN in <strong>Settings › Screen lock (PIN)</strong>.</li>
</ol>
<h3>Hide amounts on screen</h3>
<ol>
<li>On Home, tap the eye button <strong>Hide amounts</strong> when others can see your screen.</li>
<li>Tap it again to show them.</li>
</ol>
<p>With a PIN, other people cannot open NSBudget on this device without it: not when the app starts, and not after you leave it. The locked screen has a number pad, and NSBudget opens as soon as the whole PIN is typed. To press <em>Open</em> yourself instead, turn off <em>Open as soon as the PIN is typed</em> under Screen lock (PIN). If fingerprint or face does not work, the PIN still does. <em>New recovery code</em> in Settings makes a new code (the old one stops working). After 5 wrong tries the app makes you wait, longer each time. The PIN does not lock the saved data itself, so also keep a screen lock on your phone.</p>
<p><strong>Hide NSBudget when you switch apps</strong> (Settings, on unless you turn it off): while another app is in front, and in the list of open apps, NSBudget shows only its logo, even without a PIN.</p>
<p>Your <strong>NSBudget ID</strong> is in <strong>Settings › Your budget</strong>. If you ask us for help, you can share it so we know which budget you mean. Never send us your entries or backups.</p>

<h2>Still need help?</h2>
<p>Tell us on the <a href="''' + CONTACT + '''">Nivesh Sahayak contact page</a>. Never send us your entries, codes, passphrase, recovery code or backups.</p>
'''),
    'whats-new': ("What's new", 'The latest changes to NSBudget and NSBudget Companion, newest first: new features, fixes and what each version changed for your budget.', '''
<p class="lead">The latest changes to NSBudget and NSBudget Companion, newest first. The app updates itself when it is online. If an update is ready, the app tells you, so you can save what you are typing first.</p>

<h2>Version 1.25.6, 2 January 2027</h2>
<ul>
<li><strong>A tidier More screen:</strong> every screen is now an icon in a named group, such as Plan, Bills and money, and Backup and devices. Settings is at the top.</li>
<li><strong>Made for tablets and computers too:</strong> the groups sit two or three side by side, so more fits on one screen.</li>
</ul>

<h2>Version 1.25.5, 2 January 2027</h2>
<ul>
<li><strong>Money and dates:</strong> many sums and dates are now right in unusual cases, such as your own month start, short months, paused or stopped automatic entries, and money coming in through a recurring bill.</li>
<li><strong>Import and backup:</strong> bank statements with money in and out columns, other date styles and repeated lines are read better, and several faults in backup, online backup and updating are fixed.</li>
<li><strong>Safer entry:</strong> an amount that cannot be read now stops the save and says so, and a section with only hidden accounts still shows its total.</li>
<li><strong>Your helper:</strong> it understands questions about a named month and about savings better, and no longer acts on part of a word.</li>
</ul>

<h2>Version 1.25.4, 2 January 2027</h2>
<ul>
<li><strong>Clearer settings:</strong> on/off choices are now switches, every group has its own colour, and More is easier to scan.</li>
<li><strong>Optional features in one short list:</strong> tap What it does to read about a tool, and use its switch to turn it on.</li>
<li><strong>More offers, kept up to date:</strong> More › Offers now has UPI apps, savings accounts, and mobile and Wi-Fi offers. Each one opens inside NSBudget with its fees and conditions. Still no loans or credit cards, and nothing about you is used.</li>
<li><strong>Try before you install:</strong> the NSBudget website now has a button that opens a trial with made-up entries.</li>
</ul>

<h2>Version 1.25.3, 2 January 2027</h2>
<ul>
<li><strong>Chart key fixed:</strong> in Reports, the two large rings beside Income and Spending are small colour squares again.</li>
</ul>

<h2>Version 1.25.2, 31 December 2026</h2>
<ul>
<li><strong>Recurring entries no longer repeat the past:</strong> changing the date or account of a recurring entry, pausing it again or using Skip next no longer adds old entries a second time. A monthly item adds at most once a month.</li>
<li><strong>Safer online backup:</strong> NSBudget no longer replaces a Google Drive backup that this device did not make. Press Bring back from Drive first.</li>
<li><strong>Money sums:</strong> fixes for catching up loan payments and depreciation, deposit interest at the end of a term, and yearly rises after restoring a backup.</li>
<li><strong>Reading what you type, say or import:</strong> better with bank statements, payment messages, amounts in lakh and crore, and month names.</li>
<li><strong>Many smaller fixes</strong> to backups with photos, the Companion and trips named in Hindi or Punjabi. Update NSBudget and NSBudget Companion together.</li>
<li><strong>NSBudget ID:</strong> its last letter may have changed, so that a mistyped letter is always noticed. Your budget is the same.</li>
</ul>

<h2>Version 1.25.1, 24 December 2026</h2>
<ul>
<li><strong>Tidier meter readings:</strong> the Units used table now lines up its dates and numbers, with a little space before the list of readings.</li>
</ul>

<h2>Version 1.25, 23 December 2026</h2>
<ul>
<li><strong>Six more optional tools:</strong> Committee (BC or kitty), Gas cylinder, Meter readings, Lent things, Function planner and Medicine refills. Each one stays off until you turn it on in <strong>Settings › Optional features</strong>.</li>
<li><strong>Update both apps:</strong> NSBudget Companion needs this version too to show the new tools. Open each app once while you are online.</li>
</ul>

<h2>Version 1.24, 23 December 2026</h2>
<ul>
<li><strong>Six more optional tools:</strong> Shagun register, Warranty register, House help, Rent register, Vehicle log and Pocket money. Each one stays off until you turn it on in <strong>Settings › Optional features</strong>.</li>
<li><strong>Calmer Home:</strong> the Daily register now shows on Home only when a month's bill is ready, not every day. The <strong>My tools</strong> card shows only when something needs doing.</li>
<li><strong>Lighter app:</strong> the screens of the optional tools load only when you open one, so NSBudget stays as quick as before if you never use them.</li>
<li><strong>Update both apps:</strong> NSBudget Companion needs this version too to show the new tools. Open each app once while you are online.</li>
</ul>

<h2>Version 1.23, 23 December 2026</h2>
<ul>
<li><strong>Optional features:</strong> turn on extra tools in <strong>Settings › Optional features</strong>. They show under <strong>More › My tools</strong> and stay hidden until you want them.</li>
<li><strong>Notes:</strong> notes and checklists beside your money, with colours, pins, reminder dates and links to an account or an entry.</li>
<li><strong>Daily register:</strong> milk, newspaper, tiffin and water can by the day, with the month's bill worked out for you.</li>
<li><strong>Cash counter:</strong> count your notes and coins and check them against your cash account.</li>
<li><strong>Insurance register:</strong> your policies, premiums and due dates in one place.</li>
<li><strong>Wishlist:</strong> wait a few days before buying, and see how much you kept by not buying.</li>
<li><strong>A calmer helper on Home:</strong> your helper's card keeps one size and no longer types word by word, so Home stays still while it talks. <strong>Tell me</strong> opens from the button in the card's corner.</li>
<li><strong>Update both apps:</strong> NSBudget Companion needs this version too to show these tools. Open each app once while you are online.</li>
</ul>

<h2>Version 1.22, 22 December 2026</h2>
<ul>
<li><strong>Gullu's coin is plain again:</strong> in 11 of Gullu's moving clips (astronaut, beach, crown, Diwali, farmer, graduate, Holi and yoga outfits) the coin on his head showed a dollar sign. It is now plain gold, as in his pictures. His resting moves in the astronaut, farmer and yoga outfits are calmer too.</li>
</ul>

<h2>Version 1.21, 19 December 2026</h2>
<ul>
<li><strong>Your own logo, photo or icon:</strong> any account or category can have your own picture, which you can zoom and move, or one of 294 icons in 24 sectors, with a search box. Tap <strong>Change</strong> beside <strong>Logo or icon</strong>.</li>
<li><strong>Neat logos:</strong> company logos now show only the symbol, and every account has a logo box of the same size. All 28 insurers, fund houses and brokers in the quick choices have their logo.</li>
<li><strong>Gullu and Nidhi move in every outfit:</strong> the 30 newer outfits now move too. Your helper rests, talks, waves and cheers in them, as in the first outfits.</li>
<li><strong>Update both apps:</strong> NSBudget and NSBudget Companion can connect only when both have this version. Open each one once while you are online.</li>
</ul>

<h2>Version 1.20, 19 December 2026</h2>
<ul>
<li><strong>Savings and investments by kind:</strong> tapping Savings or Investment now asks what kind it is, such as an LIC or endowment policy, mutual fund, shares, NPS, FD, PPF, EPF or Sukanya Samriddhi. Each kind offers quick picks (your insurer, fund house, broker or bank) and one tip on how to record it.</li>
<li><strong>Add from the list, like a phone app:</strong> tabs you slide sideways, a round tick on each choice, and a Continue button above the menu once you tick something.</li>
<li><strong>Company logos:</strong> insurers, fund houses and brokers such as LIC, SBI Life and Upstox now show their own logo. A company whose logo we do not have shows its letters, never the logo of its bank.</li>
</ul>

<h2>Version 1.19, 17 December 2026</h2>
<ul>
<li><strong>Try it before installing:</strong> the install page has a demo with a made-up budget. Nothing in the demo is saved, and it is gone when you close the tab. Install NSBudget to keep your own budget.</li>
<li><strong>Our website in Hindi and Punjabi:</strong> the home page, privacy policy, terms, disclaimer, What's new and keyboard shortcuts can now be read in हिन्दी and ਪੰਜਾਬੀ. The app itself stays in English.</li>
<li><strong>Everyday words find categories:</strong> typing doodh, kirana, bijli or दूध in a category list finds Groceries or Electricity.</li>
<li><strong>Clearer offline messages:</strong> if the app files cannot be kept on the device, NSBudget now says why (no internet, the device is full or a private window) and what to do.</li>
<li><strong>Common questions on the home page,</strong> and the note about how the website is hosted now sits under How privacy works.</li>
</ul>

<h2>Version 1.18, 13 December 2026</h2>
<ul>
<li><strong>Your helper, drawn a new way:</strong> Gullu and Nidhi are now drawn as one picture that changes smoothly from resting to talking, waving or cheering. They never blink out, show two figures or a dark outline, and the app plays at most two of their short clips at a time.</li>
<li><strong>Open-source licences, easier to read:</strong> each part NSBudget is built with now has its own card saying what it does, its version and licence, with the full licence text a tap away.</li>
</ul>

<h2>Version 1.17.6, 13 December 2026</h2>
<ul>
<li><strong>Lighter, steadier helper:</strong> Gullu and Nidhi move with fewer video clips, each downloaded only when first needed. Home opens faster and uses less data and battery, and the helper never shows two figures at once.</li>
<li><strong>Report card picture fixed:</strong> the shared picture shows your helper, and there is no empty grade before anything is recorded.</li>
</ul>

<h2>Version 1.17.5, 13 December 2026</h2>
<ul>
<li><strong>Save always in reach on a computer:</strong> in the side panel, Save and Save and new stay above the status bar, so you no longer scroll to reach them.</li>
</ul>

<h2>Version 1.17.4, 13 December 2026</h2>
<ul>
<li><strong>NS emblem on the helper's tab:</strong> the bottom menu shows the NS emblem with your helper's name, so the helper appears only once on Home.</li>
</ul>

<h2>Version 1.17.3, 13 December 2026</h2>
<ul>
<li><strong>Cleaner helper on Home:</strong> in dark mode, a dark shadow around Gullu or Nidhi on the Home stage looked like a second figure behind them. Now only a soft shadow shows under them.</li>
</ul>

<h2>Version 1.17.2, 13 December 2026</h2>
<ul>
<li><strong>Check for updates:</strong> Settings, About NSBudget shows your version and a Check for updates button. It looks for a new version straight away; if one is ready, Use it now switches to it and keeps what you were typing. NSBudget still updates by itself as before.</li>
<li><strong>Clearer online backup:</strong> Back up now and Bring back from Drive are the two main buttons, and bringing back a Drive backup is one clear step.</li>
</ul>

<h2>Version 1.17.1, 13 December 2026</h2>
<ul>
<li><strong>The + button is back where it was:</strong> on phones it floats above the bottom menu again, and the menu has its six tabs evenly spaced.</li>
<li><strong>Follow Nivesh Sahayak:</strong> Settings, About NSBudget has buttons for our Facebook, Instagram, LinkedIn, X and YouTube pages.</li>
<li><strong>Install videos on the website:</strong> the NSBudget home page shows a short video of Gullu installing NSBudget in the browser you are using. It loads from YouTube only when you tap it.</li>
</ul>

<h2>Version 1.17, 12 December 2026</h2>
<ul>
<li><strong>Your helper's own stage:</strong> on Home, Gullu or Nidhi stands bigger on the place you chose in the wardrobe, with their name underneath, and says one useful thing each time: a bill coming up, a limit nearly used, or a tip. Tap it to go straight there.</li>
<li><strong>Streak and Wardrobe, each on its own page:</strong> Streak shows your days in a row, what unlocks next, this month's calendar and your badges. In the Wardrobe, tap any outfit or place to try it on before you choose it.</li>
<li><strong>Feels more like an app:</strong> a lighter bottom bar with the + inside it, lighter cards, one row of filters on Entries, and a short line under each item in Plan.</li>
<li><strong>Quicker messages:</strong> after moving something to Trash, one small bar with Undo shows for a few seconds. Anything in Trash can still be brought back from Trash.</li>
<li><strong>Updates wait for you:</strong> the "new version" bar can be closed, and More offers the update instead.</li>
<li><strong>Easier entries:</strong> a round button swaps From and To on a transfer, categories get icons from their names, and Help is written as steps.</li>
<li><strong>One font everywhere,</strong> and the Text size choice is gone: for bigger text, use your phone's own text size setting.</li>
<li><strong>Problem log after an update:</strong> problems noted before an update are set aside as "may already be fixed". They are not sent with a report and go by themselves 30 days later; if one happens again, it is noted as new.</li>
<li><strong>Esc goes back:</strong> on a computer, Esc closes what is open on top, or else goes back to the screen before. What you typed is kept.</li>
<li><strong>Clearer fingerprint set-up:</strong> if the fingerprint or face prompt is cancelled or times out, NSBudget now says so in plain words and how to try again.</li>
<li><strong>Plan holds the planning screens:</strong> Look ahead, Month summary, Recurring entries, Planning and Shopping list now sit under Plan on More.</li>
</ul>

<h2>Version 1.16.9, 12 December 2026</h2>
<ul>
<li><strong>Online backup to Google Drive:</strong> on the Backup page, <strong>Start online backup</strong> keeps a copy of your budget in a folder called <em>NSBudget backups</em> on your own Google Drive, refreshed while the app is open. NSBudget can see only the files it makes there. You can bring it back on any phone or computer, or stop it at any time.</li>
<li><strong>Simpler backups on phones:</strong> two choices, <strong>Save a copy</strong> or <strong>Start online backup</strong>. Phones no longer ask the browser for a folder, so the browser's "edit files" question is gone. Computers keep their folder copies as before.</li>
<li><strong>The whole wardrobe is in:</strong> 30 more outfits and places, including three bundles you earn: <strong>Monsoon</strong> (June to September), <strong>Lohri</strong> (Lohri week) and <strong>Saver's crown</strong> (60 days in a row). Once opened, a bundle stays yours.</li>
<li><strong>Helpers are their pictures only:</strong> the old drawn Gullu and Nidhi are gone, and the helper no longer flickers when he starts talking.</li>
<li><strong>Faster to install:</strong> a new phone downloads less to start with; outfits and places arrive the first time you see them.</li>
<li><strong>Small fixes:</strong> a new budget no longer says changes are not backed up before you have typed anything, the install page shows today's app, and Help search results line up neatly.</li>
</ul>

<h2>Version 1.16.8, 11 December 2026</h2>
<ul>
<li><strong>Easier entry screens:</strong> spending, income and transfers each have their own colour. Adding an account takes two simple steps, and the entry and budget screens are shorter: the extras are one tap away under <strong>More</strong>, which remembers if you keep it open.</li>
<li><strong>Settings in groups:</strong> Settings is now a short list of groups, each on its own screen (on a computer the list stays beside the open group). Spend, Income and Transfer left Home: the <strong>+</strong> button does them.</li>
<li><strong>Opening counts for your streak:</strong> a day you open NSBudget now counts, not only a day you add something. Only the date is remembered, on this device.</li>
<li><strong>11 new badges:</strong> two weeks, fifty days, a hundred days and half a year in a row, 300 days used, three and twelve full months, 100 and 1,000 entries, three goals and three challenges.</li>
<li><strong>A wardrobe for two years:</strong> new outfits and places now come every one to four weeks, and after the first year every day you use NSBudget counts, in a row or not. New this time: Gullu's monsoon raincoat, Nidhi's Kerala kasavu saree and Goa beach at sunset. Anything you already unlocked stays yours.</li>
<li><strong>Every place moves:</strong> the Himalayas, the desert, the seaside at night, the tea gardens and the mountain lake now have gentle moving water, clouds and mist, like Kerala.</li>
<li><strong>Sharper helpers:</strong> Gullu and Nidhi's videos are twice as sharp, and Nidhi now moves in her own calmer way.</li>
<li><strong>A help centre with pictures:</strong> Help is now a set of short topics and step-by-step guides with screenshots, with a search box.</li>
<li><strong>Older phones and browsers:</strong> NSBudget now also works on older Android phones and older versions of Chrome, Firefox, Edge, Samsung Internet, Opera and Safari.</li>
<li><strong>Companion reconnects by itself:</strong> when the phone's screen was off and the connection dropped, a trusted computer picks it up again on its own when the phone wakes.</li>
</ul>

<h2>Version 1.16.7, 11 December 2026</h2>
<ul>
<li><strong>Smoother on slow connections:</strong> your helper's resting video now comes first, and the other moments load one after another, so the helper moves sooner on a slow mobile line. On a very slow line a moment loads only the first time it is needed; until then a picture shows.</li>
<li><strong>Gullu and Nidhi move on iPhone and iPad:</strong> on iPhone, iPad and Safari the helpers now play their videos too, instead of still pictures. With data saver on, or movement turned off, they stay as pictures.</li>
</ul>

<h2>Version 1.16.6, 10 December 2026</h2>
<ul>
<li><strong>More moments in motion:</strong> in their everyday look, Gullu now looks proud, gets surprised and gives a thumbs up in motion, and Nidhi looks proud, gets surprised and gives her blessing. Yawns still show a picture.</li>
</ul>

<h2>Version 1.16.5, 10 December 2026</h2>
<ul>
<li><strong>More moods for your helper:</strong> Gullu and Nidhi now cheer when something good happens, in every outfit. In their everyday look they also think, worry and doze off in motion.</li>
<li><strong>Cleaner helpers:</strong> no pink glow round Gullu's feet and bat, and his kurta and cricket outfits no longer show a see-through patch.</li>
</ul>

<h2>Version 1.16.4, 10 December 2026</h2>
<ul>
<li><strong>Gullu and Nidhi come alive:</strong> while your helper rests on Home, in its tab and in the wardrobe, it now moves gently, in every outfit. It talks while it answers you and waves to say hello, in every outfit too. On iPhone and iPad, and when data saver is on, the helpers show still pictures as before.</li>
<li><strong>Gullu's coin is plain gold:</strong> the currency sign drawn on it is gone.</li>
</ul>

<h2>Version 1.16.3, 10 December 2026</h2>
<ul>
<li><strong>The Companion does everything NSBudget does:</strong> once connected, the computer has your helper (its tab and the corner on Home), Look ahead, Month summary, Planning, the shopping list, Tax year summary, Streak and badges, Receive money, bank statement import and reading bill photos. A long statement is sent to the phone in parts.</li>
<li><strong>Your helper's tab on a computer stays still:</strong> only the chat scrolls, and the typing box is always in sight.</li>
<li><strong>Fixed:</strong> "add a bank account HDFC Bank" made an account named only "Bank".</li>
</ul>

<h2>Version 1.16.2, 9 December 2026</h2>
<ul>
<li><strong>Payment screenshots in dark mode:</strong> Google Pay and other screenshots with light text on a dark background now read correctly, including the large amount, and "From" at the top is recorded as money received.</li>
<li><strong>Gullu and Nidhi:</strong> both helpers are now the same size, and a little bigger everywhere.</li>
<li><strong>Your helper's tab is tidier:</strong> the chat fills the screen, and settings, choosing your helper, the wardrobe and clearing the chat are in the ⋮ menu at the top. On a computer the chat fills the left and your helper sits in a panel on the right with questions to ask.</li>
<li><strong>Your helper does things for you:</strong> tell Gullu or Nidhi "200 on tea, cash", "moved 5000 from HDFC to savings", "add HDFC bank account with 20000", "rename Cash to Cash in hand" or "delete my Paytm account". The helper shows what it will do and does it when you tap the button, with Undo.</li>
<li><strong>Ask your helper about NSBudget:</strong> questions such as "How do I make a backup?" are answered from Help, on your device.</li>
<li><strong>Livelier helpers:</strong> when Gullu or Nidhi blink or talk, only the eyes or the mouth move now, and changes of pose fade smoothly.</li>
<li><strong>Gullu and Nidhi come alive:</strong> now and then both helpers gently turn their heads, look around and smile.</li>
<li><strong>One-scan reconnect:</strong> the phone now waits a moment if the computer is still getting ready, instead of giving up.</li>
<li><strong>Fixed:</strong> the Delete forever button in Trash was hard to read in dark mode.</li>
<li><strong>Fixed:</strong> the currency sign is back on Gullu's coin.</li>
</ul>

<h2>Version 1.16.1, 9 December 2026</h2>
<ul>
<li><strong>Reconnecting a trusted computer with one scan works again:</strong> it often failed because the computer's firewall stopped the phone reaching in. Now the phone also passes its address to the computer through the pairing helper, locked so the helper cannot read it, and the computer reaches out to the phone. Update both NSBudget and the Companion.</li>
<li><strong>Recurring entries in the Companion:</strong> see, add, change and stop recurring entries on the computer; your phone adds the entries that are due.</li>
<li><strong>Fixed:</strong> two quick ticks on the shopping list could lose one on a slow phone.</li>
</ul>

<h2>Version 1.16, 9 December 2026</h2>
<ul>
<li><strong>Tell the developer about a problem:</strong> when NSBudget notes a real problem on your device, your helper tells you (at most once a day) and offers to send the details on WhatsApp or by email. You see exactly what is sent: never your entries or amounts. Turn it off in Settings › Data on this device › Problems on this device.</li>
<li><strong>Your helper has its own tab:</strong> a Helper tab sits in the bottom bar, between Accounts and More. The first time, it asks you to choose Gullu or Nidhi; then it shows your helper's face and name. In Settings, the chosen helper is now clearly marked. Open it to chat: tap a question, type or say what you spent, and read again what your helper told you. Bank account details typed there are no longer taken for an amount.</li>
<li><strong>Look ahead:</strong> a new page (More › Look ahead) shows the next 30, 60 or 90 days: bills, EMIs, SIPs and salary on their days, and the first day your money could go below zero. Home shows the next 60 days in one line.</li>
<li><strong>Worth a second look:</strong> NSBudget lists a spend added twice, a spend far above usual, a category running high this week and new repeat charges, so you can check them.</li>
<li><strong>Emergency fund and what if:</strong> see how many months your money would last if income stopped, and try how spending a little less or earning a little more brings your goals closer.</li>
<li><strong>Search in plain words:</strong> type "food last month over 500" or "swiggy this week" in Entries.</li>
<li><strong>Settle up with friends:</strong> Loans and lending adds up split bills for each person, with a message and UPI link to send on WhatsApp.</li>
<li><strong>Envelopes and a shopping list:</strong> see spending budgets as envelopes of money, and keep a shopping list that turns what you bought into one spend.</li>
<li><strong>Tax year summary:</strong> income, tax already paid and deductions for one financial year, with a check against Form 16 and a printable page. Information only, not tax advice.</li>
<li><strong>Bill reminders</strong> on the day a payment is due, even when NSBudget is closed (installed app on Android; turn on in Settings).</li>
<li><strong>Year at a glance</strong> on Reports: each day of the last year, darker for more spending.</li>
<li><strong>Outfits and places:</strong> keep recording day after day to unlock outfits for Gullu and Nidhi and places behind them, on the Streak page.</li>
<li><strong>Bigger helpers</strong> that are easier to notice; their lips now move with the words when they read aloud.</li>
<li><strong>Bank and branch from the IFSC:</strong> type a full IFSC in an account's payment details and the bank and branch fill in by themselves.</li>
<li><strong>Clearer messages:</strong> payment details, recurring entries, renewals, spending rules and Planning now say exactly what to fix (such as "An IFSC has 11 characters") instead of "That did not work". The IFSC box also accepts spaces and a letter O typed for the zero.</li>
<li><strong>Tidier Receive money</strong> screen, and the Month summary grade is readable in dark mode.</li>
</ul>

<h2>Version 1.15, 9 December 2026</h2>
<ul>
<li><strong>Gullu and Nidhi, all new:</strong> both helpers have a fresh look, with twelve poses each. They wave, cheer, look surprised at a big spend, feel proud when you save, yawn late at night and talk while they speak to you.</li>
<li><strong>A more helpful helper:</strong> on payday they suggest putting some into savings first, welcome you back after a few days away, warn you when a limit is nearly used, and point to Month summary in the last days of the month. On Sundays they tell you what the week cost.</li>
<li><strong>New questions to ask:</strong> "How much did I save this month?", "How much do I usually spend on food?" and a month by name, such as "petrol in March".</li>
<li><strong>Opens faster:</strong> Import, Month summary, Settings and the QR maker now load only when you open them.</li>
</ul>

<h2>Version 1.14, 8 December 2026</h2>
<ul>
<li><strong>All offers in one place:</strong> More › Offers lists every partner offer and our own free products, with a way for businesses to advertise with us and to support NSBudget by UPI.</li>
<li><strong>A tidier partner tip:</strong> the tip on Receive money and Bills is now easy to read, and Hide offers no longer looks like a raised button in dark mode.</li>
</ul>

<h2>Version 1.13, 7 December 2026</h2>
<ul>
<li><strong>A monthly money letter:</strong> in the first days of each month, Gullu or Nidhi writes a short letter about the month before: what came in and went out, what you saved, where most of it went, and how it compares. Home shows it until you read it; it is also at the top of Month summary.</li>
<li><strong>Prices that went up:</strong> Home tells you when a repeat charge (such as a streaming plan or a recharge) cost more than last time, and how much more that is in a year.</li>
<li><strong>Payment screenshots:</strong> share a screenshot from PhonePe, Google Pay, Paytm or your bank app to NSBudget, or pick it with <em>Bill photo</em>: the amount, who you paid, the date and the reference are filled in.</li>
<li><strong>Where you spent it:</strong> tap Home, Office, Travel or Online under More details on an entry; Reports can show spending by tag or place.</li>
<li><strong>A budget for the family:</strong> a family member's phone can use your budget through the Companion (pc.niveshsahayak.in), with View only or View and edit. Your phone keeps the only budget.</li>
<li><strong>Easier for everyone:</strong> every screen was checked at the largest text size and for screen readers.</li>
</ul>

<h2>Version 1.12.2, 7 December 2026</h2>
<ul>
<li><strong>A different offer each time:</strong> the sponsor card changes every time you open NSBudget, and never shows the one you saw last time. <strong>Hide offers</strong> now asks once, so a tap by mistake does not hide them.</li>
<li><strong>Small fixes:</strong> in dark mode, the Trash button behind a swiped entry and the Undo button were hard to read, and the report card grade was invisible; Safe to spend today on Home now reads as one line; months with no spending no longer show a tiny bar in Year in review.</li>
</ul>

<h2>Version 1.12.1, 7 December 2026</h2>
<ul>
<li><strong>A shorter update message:</strong> the note after an update is now one short line, and your helper steps out of the way while a longer message shows, so nothing covers its words.</li>
</ul>

<h2>Version 1.12, 7 December 2026</h2>
<ul>
<li><strong>From Nivesh Sahayak, and offers:</strong> the More screen shows our other free products and a Support NSBudget link. To keep NSBudget free, there is one labelled sponsor card (on More and after a backup) and a partner tip on Receive money and Bills. They use nothing about you, send nothing anywhere, and Settings › Show offers turns them off.</li>
<li><strong>Safe to spend today:</strong> under Ready to spend on Home, about how much a day is free until the month ends, after the bills, rent, EMIs and SIPs still due. Tap it to see what is kept back.</li>
<li><strong>Subscriptions found for you:</strong> Recurring entries now lists charges that repeat in your spending, such as streaming, a gym or a recharge, with their cost a year and any price rise. Track one in a tap, or hide it.</li>
<li><strong>Plan to clear your debts:</strong> on Loans and lending, see when you are free of debt by paying the highest interest first or the smallest first, and which one to clear first.</li>
<li><strong>PhonePe, Google Pay and Paytm statements:</strong> More › Import entries now reads the statements these apps give you, as Excel, CSV or PDF, with each payment's name taken from the app. If the app paid from more than one bank account (or UPI Circle), choose which payments to bring in, so nothing is counted twice with your bank statement.</li>
<li><strong>Fingerprint unlock stays open:</strong> after you came back to NSBudget and opened it with your fingerprint or face, it could lock again a few seconds later and ask once more. Now an unlock starts the lock time again, and the phone's fingerprint window no longer counts as leaving the app.</li>
<li><strong>Switching helpers works at once:</strong> after you choose Nidhi (or Gullu) in Settings, the corner shows them straight away and they greet you with their own name. Both give the same help; only their looks, voice and movements differ.</li>
</ul>

<h2>Version 1.11, 7 December 2026</h2>
<ul>
<li><strong>Meet Nidhi:</strong> choose a second helper in Settings › Your helper. Nidhi is a calm little figure in the style of Goddess Lakshmi, seated on a lotus, with gold coins falling from her hand into a kalash that fills as your savings goals fill. She does everything Gullu does, with a woman's voice when your device has one.</li>
<li><strong>Talk to Gullu in Hindi or Hinglish:</strong> type or say "chai pe 50", "kal petrol 500 diya" or "is mahine khane pe kitna gaya". Gullu answers the way you ask. Turn on <em>Speak in Hindi</em> in Settings for the microphone.</li>
<li><strong>Gullu notices things:</strong> the same spend twice in a few minutes, a bill due in the next 3 days, a category much higher than usual, or a spend far bigger than your usual ones. Just a friendly word; nothing changes by itself.</li>
<li><strong>New questions:</strong> "Can I afford 3,000?" and "Where did I spend the most this month?"</li>
<li><strong>Gullu's guess:</strong> when you add a spend, Gullu suggests the category and account you usually use at this time of day. One tap to use it; nothing is filled in by itself.</li>
<li><strong>Goals fill Gullu's pot:</strong> each goal shows Gullu filling up with gold as you save, and about how much a month gets you there.</li>
<li><strong>Monthly report card:</strong> Month summary now has Gullu's grade for the month, one thing that went well and one friendly tip. Share it as a picture.</li>
<li><strong>Gullu calls you by name</strong> (Settings › Your helper, optional), <strong>festival looks</strong> (a diya at Diwali, colours at Holi, a kite at Sankranti), and he can <strong>read his words aloud</strong> (off until you turn it on).</li>
<li><strong>Safer from other sites and apps:</strong> NSBudget and the Companion now refuse to open inside another website's page, so nobody can hide them in a frame and trick your taps. The Companion opens inside NSBudget only after NSBudget proves where it comes from, and its messages go only to NSBudget. Photos and text shared from other apps are checked for type and size.</li>
<li><strong>Hide NSBudget when you switch apps:</strong> a new setting, on unless you turn it off. In the list of open apps NSBudget shows only its logo, even without a PIN.</li>
<li><strong>Plain words:</strong> screens and Help now say "entry" or "screen" everywhere.</li>
<li><strong>Gullu's words are easier to read:</strong> a speech bubble no longer flashes its whole text before typing it out, and his short remarks stay clear while he ducks.</li>
</ul>

<h2>Version 1.10, 7 December 2026</h2>
<ul>
<li><strong>Gullu comes alive:</strong> it breathes, sways and blinks, squashes when it lands, swings its arms, and its coin wobbles. It hops in and waves, talks while its words type out, jingles its coin when money comes in, gives a thumbs up after a spend, worries when a spending rule goes over, wears a party hat on a streak milestone, points at + for your first entry, and takes a little walk now and then.</li>
<li><strong>Your currency on Gullu's coin:</strong> the coin shows your budget's own sign, for every currency NSBudget offers (₹, $, €, £, ¥, रू, د.إ, ৳ and the rest). Currencies no longer in use are no longer offered for a new budget.</li>
<li><strong>First steps:</strong> a new budget shows a short list on Home (your first entry, a budget, something that repeats, a backup). Each step ticks itself when done, and the list goes away when all are done. Hide it any time with the cross.</li>
<li><strong>Save stays in reach on phones:</strong> while you type, the bottom menu steps aside and the Save button stays just above the keyboard.</li>
<li><strong>Streak calendar:</strong> the days now sit under their weekdays, and today is outlined.</li>
<li><strong>New tax names:</strong> Planning › Tax saving shows the section numbers of the Income-tax Act, 2025 (section 123, earlier 80C; section 126, earlier 80D), and the interest reminder names Form 121, which replaced Forms 15G and 15H. Savings account interest no longer counts towards the TDS reminder.</li>
<li><strong>Clearer legal pages:</strong> the privacy policy, terms and disclaimer now cover the camera, shared photos, payment details and Receive money, the logos, calculations and tax estimates, what we receive when you contact us, and a grievance contact.</li>
<li><strong>Gullu's sounds:</strong> small sounds made on your phone, off until you turn them on in Settings.</li>
</ul>

<h2>Version 1.9, 6 December 2026</h2>
<ul>
<li><strong>Payment details:</strong> keep the name, bank, account number, IFSC, branch and UPI ID on a bank, wallet or savings account, and share them in one message with one tap. The account number shows only its last 4 digits until you press the eye.</li>
<li><strong>Receive money:</strong> a UPI QR made from your UPI ID, with an amount and note if you like. Anyone pays you by scanning it with any UPI app. Share the QR as a picture, or long-press the NSBudget icon and choose Receive money.</li>
<li><strong>A livelier Gullu:</strong> it keeps blinking and looking around while Home is open, looks towards where you tap, says a word after you save, giggles when tapped three times, ducks while you scroll, and opens Tell me when you hold it down. Say "show my QR" to open Receive money.</li>
<li><strong>Tidier sizes.</strong> Text, titles and buttons are smaller and more compact, like other money apps on a phone and like everyday programs on a computer. Need bigger text? Use your phone's own text size setting.</li>
<li><strong>New entries open the entry screen first.</strong> The number pad no longer opens by itself; press the calculator beside the amount to use it. Want the pad first? Turn on <em>Settings › Open the number pad first for a new entry</em>.</li>
<li><strong>Fixed:</strong> the choices on the Import page were stretched on phones; shop names ending in Pvt Ltd or Limited now match the same shop; gold can be kept only on an investment account, as the screen now says.</li>
</ul>

<h2>Version 1.8, 6 December 2026</h2>
<ul>
<li><strong>Recurring entries.</strong> More › Recurring entries: add, change, skip, pause or delete entries that repeat, and turn any entry into one with <em>Make this recurring</em>.</li>
<li><strong>Top-up SIP</strong> by a percentage or an amount, and a yearly rise in a chosen month for salary or school fees. A goal check shows about when a SIP reaches its goal.</li>
<li><strong>EPF and NPS:</strong> the employer's share every month, and EPF interest every 31 March.</li>
<li><strong>Documents and renewals</strong> with a photo and a reminder, <strong>spending rules</strong> with a warning on Home, and <strong>gold by weight</strong>.</li>
<li><strong>Family view:</strong> mark who spent it, and see each person in Reports.</li>
<li><strong>Tell Gullu:</strong> type or say an entry and it opens filled in to check and save, or ask how much you spent on something, a balance or when a bill is due.</li>
<li><strong>A gentle streak:</strong> a flame beside Gullu counts the days in a row you recorded something, with 2 rest days a month and badges. No points, nothing shared.</li>
<li><strong>Meet Gullu,</strong> a little clay gullak in the corner of the main screens. Tap it for a tip, or it speaks up now and then with a question or a suggestion from your budget (a bill date that passed, a backup, a spending rule), with a button that takes you there. It hops when you save and cheers when you reach a goal. Turn it off in Settings › Show Gullu; movement stops with Settings › Show animations off.</li>
<li><strong>Its own folder:</strong> backup copies now go into a folder called NSBudget, and NSBudget keeps access to that folder only. A folder chosen earlier gets an NSBudget folder inside it at the next copy.</li>
<li><strong>Faster search</strong> in very large budgets, and a short note after each update.</li>
</ul>

<h2>Version 1.7, 6 December 2026</h2>
<ul>
<li><strong>Recurring entries.</strong> More › Recurring entries: add, change or delete entries that repeat, such as rent, fees, subscriptions, salary or a regular transfer, every week, month, quarter, half year or year. <strong>Top-up SIP</strong>: a SIP can go up by a percentage or an amount every year or 6 months, up to a highest amount. Type an interest rate and NSBudget adds the interest on savings accounts, FDs, RDs and PPF by itself. Also SIPs and monthly savings, loan EMIs split into interest and principal, things that lose value each year, bills that rise every year, and reminders for credit card bills, salary day and FDs maturing. Each entry it adds is tagged <em>auto</em>, added once only, and can be changed or deleted.</li>
<li><strong>Planning.</strong> More › Planning: a budget for a trip or event, savings challenges (₹100 more each week), and tax saving for 80C and 80D (old tax regime).</li>
<li><strong>By the end of the month.</strong> Home shows what your ready money should be at the month end, from the bills still due and your recurring entries.</li>
<li><strong>Year in review.</strong> Month summary now also shows a whole year: its months side by side and where the money went.</li>
<li><strong>Say it.</strong> On a new entry, press <em>Say it</em> and say, for example, "200 on tea, cash".</li>
<li><strong>Share into NSBudget.</strong> In your Messages app or gallery, choose Share › NSBudget on a bank message or a bill photo, and a new entry opens already filled.</li>
<li><strong>Open a backup file directly</strong> from the Files app or your computer: NSBudget opens Backup with it chosen.</li>
<li><strong>Daily copy on Android.</strong> With a backup folder chosen, NSBudget saves the day's copy on your first tap of the day.</li>
<li><strong>Problems on this device.</strong> Settings keeps a short log of anything that went wrong, never your entries, that you can send to us on WhatsApp. After an update, problems from the older version are shown apart as "may already be fixed", are not sent, and go 30 days later.</li>
<li><strong>Read a bill photo.</strong> On a new entry, press <em>Read a bill photo</em> and take a picture of the bill: the total, the shop and the date are read on your phone and filled in, and the photo is attached to the entry.</li>
<li><strong>Unlock with fingerprint or face.</strong> Turn it on in Settings › Screen lock (PIN). The PIN still works.</li>
<li><strong>Split a bill with friends.</strong> On a spending entry, tick <em>Split with friends</em> and type their names. Your share is spending; each friend's share is money they owe you, in Loans and lending, until they pay you back.</li>
<li><strong>Net worth over time.</strong> In Reports, <em>What you own minus what you owe</em> can now go back 6 months, 1, 2 or 5 years, with the change over that time.</li>
<li><strong>Month summary.</strong> More › Month summary shows a month on one page: income, spending, what you saved, where the money went, budgets and the biggest spends. Print it or save it as a PDF, or share it as text on WhatsApp.</li>
<li><strong>Fill from a bank message.</strong> On a new entry, paste a bank SMS or UPI app message and the amount, shop, date and account are filled in for you to check. Long-press the NSBudget icon for <em>Add from a bank message</em>.</li>
<li><strong>Import your own sheet.</strong> More › Import entries now also takes any Excel or CSV with one entry a row, NSBudget's own template, or an export from another budget app such as Money Manager. You check the columns, the names and every line before anything is added.</li>
</ul>

<h2>Version 1.6, 6 December 2026</h2>
<ul>
<li><strong>A new lock screen.</strong> Big number keys and dots for the numbers typed, like a bank app. It opens as soon as the whole PIN is typed (turn this off in Settings › Screen lock (PIN) to press Open yourself). A PIN set earlier learns this after you open the app with it once.</li>
</ul>

<h2>Version 1.5, 6 December 2026</h2>
<ul>
<li><strong>Screen lock for everyone.</strong> Set a PIN in Settings › Screen lock (PIN), no backup password needed any more. It stops other people from opening NSBudget; it does not lock the saved data, so also keep a screen lock on your phone. You get a recovery code once, for the day you forget the PIN.</li>
</ul>

<h2>Version 1.4, 5 December 2026</h2>
<ul>
<li><strong>A safer NSBudget ID.</strong> The last letter of your NSBudget ID is now a check letter, so a mistyped or made-up ID is found at once. Your ID changes once with this update. We never ask for your password, backups or money.</li>
</ul>

<h2>Version 1.3, 4 December 2026</h2>
<ul>
<li><strong>Attach bill photos and receipts.</strong> Any entry can have up to 5 supporting files: photos or PDFs. Tap <em>Attach a photo or PDF</em> in the entry. Photos are made smaller to save space. Entries with files show a paperclip, and the files are in your backups. They stay on your phone; the Companion does not show them.</li>
<li><strong>Add a category while you type an entry.</strong> In the Category list, and in <em>What was it for?</em> for income, choose <em>Add a new category</em>. Rename or hide categories later under Accounts › Categories.</li>
<li><strong>Disconnect from any screen.</strong> While a computer is connected, the bar at the top of every screen has a Disconnect button.</li>
<li><strong>Your NSBudget ID.</strong> Settings shows a short ID for your budget, such as NSBG-7K3P-9QXM-4D2F. It stays the same when you restore a backup on a new phone. It is never sent anywhere; share it with us only if you ask for help.</li>
</ul>

<h2>Version 1.2, 4 December 2026</h2>
<ul>
<li><strong>Print your reports.</strong> Reports has a Print button. Printed and PDF reports, and downloaded statement files, end with a small line saying they were made with NSBudget.</li>
<li><strong>A livelier logo.</strong> The NS logo draws itself once when you open NSBudget, and it is lined up properly on every screen size.</li>
<li><strong>Fixes on phones.</strong> The logo on the phone Home screen is the right size again, and pulling down at the top of a page no longer reloads the app by mistake.</li>
</ul>

<h2>Version 1.1, 3 December 2026</h2>
<ul>
<li><strong>Simpler backups.</strong> One button, <em>Save a backup</em>, saves the file at once. A password is now optional: add one on the Backup page if you want your backups locked. Backups you saved earlier with a password still open with it.</li>
<li><strong>Sizes like normal software on a computer.</strong> Smaller text, headings and rows when you use a mouse, so more fits on the screen. Phones keep the larger touch sizes.</li>
<li><strong>Fixes.</strong> The colour themes and font samples in Settings show properly, choice buttons no longer split words, and the key labels in the status bar follow the font you choose.</li>
</ul>

<h2>Version 1.0, 2 December 2026</h2>
<ul>
<li><strong>Import a bank statement.</strong> Add a month of entries at once from a CSV, Excel or PDF statement, read on your device only. NSBudget suggests a category for each line, remembers your choices for next time, keeps money moved between your own accounts (such as ATM cash) apart from spending, and shows lines that may already be in your budget. Undo takes the whole import back out.</li>
<li><strong>Ready for everyday use.</strong> NSBudget 1.0 is no longer a test version. Every new version is tested to open your budget and backups from version 1.0 on.</li>
<li><strong>A new look.</strong> NSBudget now uses the colours of the NS logo: dark teal menus, warm pages and gold buttons, in light and dark mode.</li>
<li><strong>Choose your look.</strong> In Settings, under Look, choose a colour theme (Teal and gold, Royal blue, Plum or Graphite), a font style (Classic, Modern, Friendly, Clear or your device's own) and a text size.</li>
<li><strong>Bank and company logos.</strong> Accounts at 28 banks and 15 payment apps show the bank's or app's logo, and card networks show theirs. Shops such as Swiggy, Zomato, Netflix, Airtel and Jio show their logos too. When you add an account, tap your bank instead of typing its name.</li>
<li><strong>One app on your computer.</strong> Install NSBudget on your computer and choose <em>Use my phone's budget on this computer</em>. The Companion then opens inside NSBudget.</li>
<li><strong>Keyboard shortcuts, like Microsoft Office.</strong> Press and let go of <kbd>Alt</kbd> to see a letter on every button. <kbd>Ctrl</kbd> + <kbd>S</kbd> saves, and <kbd>F1</kbd> shows every shortcut. <a href="../keyboard-shortcuts/">See all keyboard shortcuts</a>.</li>
<li><strong>Feels like a program on a computer.</strong> A status bar, the app's own title bar when installed, and new fonts and buttons.</li>
<li><strong>The Companion has its own icon</strong>, and an Install button so it opens from the desktop and taskbar.</li>
<li><strong>Privacy policy, terms of use and disclaimer</strong>, and this page. They open inside the app.</li>
</ul>

<h2>1 December 2026</h2>
<ul>
<li><strong>Connect a computer more easily.</strong> Scan one QR code, or type six digits on your phone.</li>
<li><strong>NSBudget Companion</strong> shows your phone's budget on a computer. If the phone pauses, changes made on the computer wait and are saved on the phone later.</li>
<li><strong>Everyday money:</strong> ready-made lists, salary, lending, loans and debt threads, bills, budgets, goals and a calendar.</li>
<li><strong>Reports and charts</strong>, a calculator in money boxes, quick filters, copies of entries, and hiding amounts on screen.</li>
<li><strong>A layout for computers</strong>, with tables, lists beside the details, running balances and daily totals.</li>
<li><strong>Smoother screens</strong>, Undo, your own start of the month and week, and a choice of what Home shows.</li>
<li><strong>The NSBudget logo</strong> and app icons.</li>
</ul>

<h2>30 November 2026</h2>
<ul>
<li><strong>The first version of NSBudget:</strong> accounts, entries, locked backups, an optional PIN and works offline.</li>
</ul>
'''),
    'keyboard-shortcuts': ('Keyboard shortcuts', 'Every keyboard shortcut of NSBudget and NSBudget Companion on a computer, including Office-style Alt key letters.', '''
<p class="lead">On a computer with a keyboard, you can use NSBudget and NSBudget Companion without the mouse, like a desktop program. These keys work in both apps. In the app, press <kbd>F1</kbd> to see this list.</p>

<h2>1. Alt key letters, like Microsoft Office</h2>
<ol>
<li>Press and let go of <kbd>Alt</kbd>. A small letter appears on every button and menu item on the screen.</li>
<li>Type the letter to use that button. Some buttons have two letters: type both.</li>
<li>Press <kbd>Esc</kbd>, or <kbd>Alt</kbd> again, to hide the letters.</li>
</ol>
<p>When a list or a question is open, the letters show only on that list or question.</p>

<h2>2. Go straight to a screen</h2>
<p>Hold <kbd>Alt</kbd> and press the letter. These letters never change.</p>
<table>
<thead><tr><th>Keys</th><th>Opens</th></tr></thead>
<tbody>
<tr><td><kbd>Alt</kbd> + <kbd>H</kbd></td><td>Home</td></tr>
<tr><td><kbd>Alt</kbd> + <kbd>E</kbd></td><td>Entries</td></tr>
<tr><td><kbd>Alt</kbd> + <kbd>A</kbd></td><td>Accounts</td></tr>
<tr><td><kbd>Alt</kbd> + <kbd>R</kbd></td><td>Reports</td></tr>
<tr><td><kbd>Alt</kbd> + <kbd>C</kbd></td><td>Calendar</td></tr>
<tr><td><kbd>Alt</kbd> + <kbd>B</kbd></td><td>Budgets</td></tr>
<tr><td><kbd>Alt</kbd> + <kbd>L</kbd></td><td>Bills</td></tr>
<tr><td><kbd>Alt</kbd> + <kbd>G</kbd></td><td>Goals</td></tr>
<tr><td><kbd>Alt</kbd> + <kbd>D</kbd></td><td>Loans and lending</td></tr>
<tr><td><kbd>Alt</kbd> + <kbd>T</kbd></td><td>Categories</td></tr>
<tr><td><kbd>Alt</kbd> + <kbd>P</kbd></td><td>Shops and people</td></tr>
<tr><td><kbd>Alt</kbd> + <kbd>K</kbd></td><td>Backup (NSBudget)</td></tr>
<tr><td><kbd>Alt</kbd> + <kbd>M</kbd></td><td>Companion (NSBudget)</td></tr>
<tr><td><kbd>Alt</kbd> + <kbd>O</kbd></td><td>Connection (Companion)</td></tr>
<tr><td><kbd>Alt</kbd> + <kbd>Y</kbd></td><td>History (NSBudget)</td></tr>
<tr><td><kbd>Alt</kbd> + <kbd>U</kbd></td><td>Import entries: a bank statement or your own sheet (NSBudget)</td></tr>
<tr><td><kbd>Alt</kbd> + <kbd>S</kbd></td><td>Month summary (NSBudget)</td></tr>
<tr><td><kbd>Alt</kbd> + <kbd>W</kbd></td><td>Recurring entries (NSBudget)</td></tr>
<tr><td><kbd>Alt</kbd> + <kbd>J</kbd></td><td>Planning (NSBudget)</td></tr>
<tr><td><kbd>Alt</kbd> + <kbd>V</kbd></td><td>Streak and badges (NSBudget)</td></tr>
<tr><td><kbd>Alt</kbd> + <kbd>X</kbd></td><td>Trash</td></tr>
<tr><td><kbd>Alt</kbd> + <kbd>I</kbd></td><td>Settings</td></tr>
</tbody>
</table>

<h2>3. Other keys</h2>
<table>
<thead><tr><th>Keys</th><th>What it does</th></tr></thead>
<tbody>
<tr><td><kbd>Alt</kbd> + <kbd>N</kbd></td><td>New entry</td></tr>
<tr><td><kbd>Ctrl</kbd> + <kbd>S</kbd></td><td>Save what is open, such as an entry, account, bill or budget</td></tr>
<tr><td><kbd>Ctrl</kbd> + <kbd>K</kbd></td><td>Search entries</td></tr>
<tr><td><kbd>F1</kbd></td><td>This list of keyboard shortcuts</td></tr>
<tr><td><kbd>Esc</kbd></td><td>Close what is open on top (a list, question, menu or the helper's bubble), otherwise go back to the screen before, like the Back button. Typed text is kept</td></tr>
<tr><td><kbd>Tab</kbd> and <kbd>Shift</kbd> + <kbd>Tab</kbd></td><td>Move to the next or the previous box or button</td></tr>
<tr><td><kbd>Enter</kbd></td><td>Use the selected button, or save from the last box</td></tr>
<tr><td><kbd>Space</kbd></td><td>Tick a box, or choose the selected option</td></tr>
</tbody>
</table>
<p>On a Mac, use <kbd>Option</kbd> for <kbd>Alt</kbd> and <kbd>Cmd</kbd> for <kbd>Ctrl</kbd>. The browser or the computer may use a few of these keys for itself. If a key does not work, use the Alt letters instead.</p>
<p>On a phone or tablet without a keyboard, tap the buttons as usual.</p>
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
table{border-collapse:collapse;width:100%;margin:10px 0 6px}th,td{text-align:left;padding:8px 10px;border-bottom:1px solid var(--thin);vertical-align:top}thead th{font-size:.9rem;color:var(--soft)}td:first-child{white-space:nowrap}
kbd{display:inline-block;font:600 .85rem "Plus Jakarta Sans Variable",system-ui,sans-serif;padding:1px 7px;border:1px solid var(--thin);border-bottom-width:2px;border-radius:6px;background:var(--card)}
.toc{display:flex;flex-wrap:wrap;gap:6px 16px;margin:14px 0 6px}.toc a{min-height:36px;display:inline-flex;align-items:center}ol li,ul li{margin:6px 0}
footer{padding:12px 0 36px;color:var(--soft);font-size:.95rem}footer p{margin:6px 0}
'''

LINKS = [('../', 'NSBudget home'), ('../help/', 'Help'), ('../whats-new/', "What's new"), ('../keyboard-shortcuts/', 'Keyboard shortcuts'), ('../privacy-policy/', 'Privacy policy'), ('../terms-of-use/', 'Terms of use'), ('../disclaimer/', 'Disclaimer')]

# Help moved to help.niveshsahayak.in (owner 8 Dec 2026: every project's help and guides on help. / guides.). The page stays here with its
# text, because NSBudget and the Companion show it inside the app (they read only its <main>); a visitor opening the address goes there.
MOVED = {'help': 'https://help.niveshsahayak.in/nsbudget/help/'}

for slug, (title, desc, body) in PAGES.items():
    here = ' aria-current="page"'
    nav = ''.join('<a href="%s"%s>%s</a>' % (h, here if h == '../' + slug + '/' else '', t) for h, t in LINKS)
    html = f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src 'self' https://budget.niveshsahayak.in; font-src 'self'; script-src 'self' https://static.cloudflareinsights.com; connect-src https://cloudflareinsights.com; base-uri 'none'; form-action 'none'">
<meta name="color-scheme" content="light dark">
<meta name="theme-color" content="#05302b">
<title>{title} | NSBudget</title>
<meta name="description" content="{desc}">
{MOVED.get(slug) and "<meta http-equiv=\"refresh\" content=\"0;url=" + MOVED[slug] + "\"><meta name=\"robots\" content=\"noindex,follow\">" or ""}<link rel="canonical" href="{MOVED.get(slug) or SITE + "/" + slug + "/"}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="NSBudget">
<meta property="og:title" content="{title} | NSBudget">
<meta property="og:description" content="{desc}">
<meta property="og:url" content="{SITE}/{slug}/">
<meta property="og:image" content="{SITE}/app/shots/share.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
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
<script src="/cf.js" defer></script>
</body>
</html>
'''
    os.makedirs(os.path.join(OUT, slug), exist_ok=True)
    with open(os.path.join(OUT, slug, 'index.html'), 'w', encoding='utf-8', newline='\n') as f:
        f.write(html)
    # The Companion keeps its own copy, so both apps can show these pages inside the app. Pictures and fonts come from NSBudget's site.
    pc = (html.replace('../app/licences.txt', '../licences.txt').replace('../app/', SITE + '/app/')   # the Companion lists its own libraries.replace("img-src 'self'; font-src 'self'", f"img-src {SITE}; font-src {SITE}")
          .replace('aria-label="NSBudget home"', 'aria-label="NSBudget Companion"').replace('>NSBudget home<', '>NSBudget Companion<'))
    os.makedirs(os.path.join(PC_OUT, slug), exist_ok=True)
    with open(os.path.join(PC_OUT, slug, 'index.html'), 'w', encoding='utf-8', newline='\n') as f:
        f.write(pc)
print('wrote', len(PAGES), 'pages for each app')

# The helper's knowledge (owner 9 Dec 2026: "the helper should answer all NSBudget and Companion questions"): every part of Help and of
# the privacy policy as plain text, so the helper can answer how-to questions on the device. Written into src/data/helpknow.json.
import html as _h, json as _j, re as _re
def _plain(x):
    x = _re.sub(r'<(li)[^>]*>', '\n• ', x)
    x = _re.sub(r'</(p|li|ol|ul|tr|table|h3)>', '\n', x)
    x = _re.sub(r'<[^>]+>', '', x)
    x = _h.unescape(x)
    return '\n'.join(_re.sub(r'\s+', ' ', l).strip() for l in x.split('\n') if l.strip())
_know = []
for _slug in ('help', 'privacy-policy'):
    _body = PAGES[_slug][2]
    for _m in _re.finditer(r'<h2(?: id="([^"]+)")?>(.*?)</h2>(.*?)(?=<h2|\Z)', _body, _re.S):
        _id, _title, _text = _m.group(1) or '', _plain(_m.group(2)), _plain(_m.group(3))
        _title = _re.sub(r'^\d+\.\s*', '', _title)
        if _text:
            _know.append({'page': _slug, 'id': _id, 'title': _title, 'text': _text[:2400]})
with open(os.path.join(HERE, '..', 'src', 'data', 'helpknow.json'), 'w', encoding='utf-8', newline='\n') as f:
    _j.dump(_know, f, ensure_ascii=False, indent=0)
print('helper knowledge:', len(_know), 'parts')

# The Help topics and guides (src/data/helptopics.json, also what the app's help centre uses) go next to the Help page, so
# help.niveshsahayak.in can build its NSBudget pages in the same order (ns-docs scripts/pull_external.py, 11 Dec 2026).
import shutil as _sh
_sh.copyfile(os.path.join(HERE, '..', 'src', 'data', 'helptopics.json'), os.path.join(OUT, 'help', 'topics.json'))
print('help topics: public/help/topics.json')

# The Hindi and Punjabi website pages, hreflang and the sitemap (17 Dec 2026)
import runpy as _rp
_rp.run_path(os.path.join(HERE, 'make_lang.py'), run_name='__main__')
