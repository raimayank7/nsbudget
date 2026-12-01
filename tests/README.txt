NSBudget tests (made-up data only)

npm ci --ignore-scripts
npm run check      types
npm test           core tests: money rules, forms, budgets, bills, goals, debt threads, lists, database, Trash, History, backups, PIN, and the Companion's shared part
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

The Companion still works with the early test app. Its part will be joined to this budget in a later stage.
Its browser tests are on the main branch. The shared/ folder must stay exactly the same in both projects.
