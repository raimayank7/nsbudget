NSBudget tests (made-up data only)

npm ci --ignore-scripts
npm run check      types
npm test           core tests
npm run build      build into dist/

Browser tests need Python with Playwright, and Chrome and Edge. Build NSBudget and the Companion first.
The Companion must be beside this folder in a folder called nsbudget-companion-work.

cd tests/browser
python -X utf8 app_test.py chrome            (or msedge)
python -X utf8 companion_test.py chrome msedge
python -X utf8 companion_test.py msedge chrome cam
python -X utf8 screen_test.py <folder for pictures> <path to axe.min.js>
python -X utf8 scan_test.py                  (also needs ffmpeg and Pillow)
python -X utf8 live_test.py                  (checks the two live pages; build the published versions first)

Both browsers run on one PC, so these tests do not cover real phones, Wi-Fi or real cameras.
The shared/ folder must be exactly the same in both projects.
