/* The demo page (/app/demo.html, review 17 Dec 2026): NSBudget with made-up entries in this browser tab, before installing.
   demoMem.ts runs first, so the budget lives in this page's memory and nothing is saved on the device. Everything else loads
   only after it (demoBoot.tsx, a separate step), because the build puts shared code, such as the budget database, in files that
   would otherwise run before this page's own code. */
import './polyfills';
import './demoMem';

void import('./demoBoot');
