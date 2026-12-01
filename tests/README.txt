NSBudget tests (made-up data only)

npm ci --ignore-scripts
npm run check      types
npm test           core tests: money rules, forms, budgets, bills, goals, debt threads, lists, database, Trash, History, backups, PIN, and what a Companion can ask for
npm run build      build into dist/

The browser tests need Python with Playwright, and Chrome and Edge. Build NSBudget first.
Run one at a time, because they also measure time. Do not run them across midnight.

cd tests/browser
python -X utf8 app_test.py chrome                            (or msedge)
python -X utf8 report_test.py chrome                         (or msedge) reports, calculator, quick start, hidden amounts and colours
python -X utf8 settings_test.py chrome                       (or msedge) months, weeks, Home, start page, accounts and other choices
python -X utf8 motion_test.py chrome                         (or msedge) screen changes, swiping, the first keypad, Undo and returning to the same place
python -X utf8 plan_test.py chrome [folder for pictures]     (or msedge)
python -X utf8 screen_test.py <folder for pictures> <path to axe.min.js>

The safety test needs a big made-up backup. Make it first from the main folder. This is for Git Bash or a similar shell:
NSB_BIG=<full file name> npx vitest run tests/big.test.ts
Then, in tests/browser:
python -X utf8 safe_test.py chrome <full file name>          (or msedge)

These tests run on one PC, so they do not cover real phones. The folder test uses the browser's own private folder,
so choosing a real folder must be tested by hand.

NSBudget and the Companion together. Build both projects first. The big backup is the one used by the safety test.
python -X utf8 companion_test.py chrome msedge <full file name>        (the first browser acts as the phone)
python -X utf8 companion_screen_test.py <folder for pictures> <path to axe.min.js>
python -X utf8 pair_test.py chrome msedge                                (one scan and six digits, see below; then swap the browsers)
python -X utf8 live_test.py                                            (checks the live apps and helper, with made-up data only)
python -X utf8 scan_test.py                                            (reads a code with a made-up camera picture, needs ffmpeg and Pillow)
pair_test.py, scan_test.py and companion_screen_test.py also start the pairing helper (helper/) on this PC, with Wrangler's local
mode (npm install -g wrangler). Nothing is put online. Their browsers send the helper's address to this PC, so they test the same
builds that would be published. Do not use Playwright's route.fetch() there: it would use the real internet address.

These use two browsers on one PC. They do not test real phones, Wi-Fi, firewalls or real cameras.

The Companion uses exact copies of src/ (without NSBudget's own parts) and shared/. After changing NSBudget, run
"npm run copy" in the Companion project, test both, and build both. Raise PROTOCOL in shared/protocol.ts when a message changes.
