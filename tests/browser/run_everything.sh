#!/bin/bash
# Runs every NSBudget and Companion test on this PC, one after another (owner 9 Dec 2026: "test every feature so no room is left for errors").
# Build both first (NSBudget into $NSB_DIST or dist/, the Companion into ../nsbudget-companion-work/dist). Never rebuild while it runs.
# Use: bash run_everything.sh <folder for the log and pictures> <big backup file>
OUT=${1:?folder}; BIG=${2:?big backup}
AXE=../../node_modules/axe-core/axe.min.js
mkdir -p "$OUT/shots" "$OUT/cshots"
cd "$(dirname "$0")"
pass=0; fail=0; failed=()
run() {
  echo "== $*" >> "$OUT/all.log"
  if timeout 2400 python -X utf8 "$@" >> "$OUT/all.log" 2>&1; then pass=$((pass+1)); echo "PASS $*" >> "$OUT/summary.txt"
  else fail=$((fail+1)); failed+=("$*"); echo "FAIL $*" >> "$OUT/summary.txt"; fi
}
: > "$OUT/summary.txt"; : > "$OUT/all.log"
(cd ../.. && npx vitest run >> "$OUT/all.log" 2>&1 && echo "PASS NSBudget unit tests" >> "$OUT/summary.txt" || echo "FAIL NSBudget unit tests" >> "$OUT/summary.txt")
(cd ../../../nsbudget-companion-work && npx vitest run >> "$OUT/all.log" 2>&1 && echo "PASS Companion unit tests" >> "$OUT/summary.txt" || echo "FAIL Companion unit tests" >> "$OUT/summary.txt")
for b in chrome msedge; do
  for t in app_test settings_test report_test motion_test plan_test files_test pin_test; do run $t.py $b; done
  run safe_test.py $b "$BIG"
done
for t in import_test sheet_test paste_test summary_test split_test bio_test bill_test payshot_test tech_test auto_test planning_test recurring_test keep_test tell_test pay_test gullu_test firststeps_test security_test gullu2_test helper_test offers_test upi_import_test subs_payoff_test update_note_test letter_test ahead_test extras2_test taxremind_test helper_tab_test helper_do_test words_test problem_report_test choice_rows_test statusbar_test settings_groups_test webkit_screens_test easy_forms_test look_test helper_flash_test ux1212_test stage_test esc_test; do run $t.py; done
run _wardrobe_check.py "$OUT/shots"
run plus_account_test.py chrome
run speed_test.py "$BIG"
run screen_test.py "$OUT/shots" "$AXE"
run a11y_test.py "$AXE"
NSB_PALETTES=teal,royal,plum,graphite run contrast_check.py
run companion_test.py chrome msedge "$BIG"
run companion_test.py msedge chrome "$BIG"
run companion_more_test.py chrome msedge
run companion_screen_test.py "$OUT/cshots" "$AXE"
run pair_test.py chrome msedge
run pair_test.py msedge chrome
run scan_test.py
echo "DONE: $pass passed, $fail failed" >> "$OUT/summary.txt"
