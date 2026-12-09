/* Size budget (work list C3, 9 Dec 2026): stops a release when the files a phone downloads first grow past the limit, so NSBudget
   stays quick on cheap phones. Sizes are gzip, as sent over the network. Raise a limit only on purpose. Use: node scripts/size.mjs */
import { readFileSync, readdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';

const dir = 'dist/app/assets';
const LIMITS = { first: 360_000, oneFile: 190_000 };
const html = readFileSync('dist/app/index.html', 'utf8');
const size = (f) => gzipSync(readFileSync(join(dir, f))).length;
const files = readdirSync(dir).filter((f) => f.endsWith('.js') || f.endsWith('.css'));
/* what the first screen needs: the entry, the files it imports at once, the App screens and the styles */
const entry = [...html.matchAll(/assets\/([^"']+\.(?:js|css))/g)].map((m) => m[1]);
const seen = new Set();
const walk = (f) => {
  if (seen.has(f) || !files.includes(f)) return;
  seen.add(f);
  if (f.endsWith('.js')) for (const m of readFileSync(join(dir, f), 'utf8').matchAll(/from"\.\/([^"]+\.js)"/g)) walk(m[1]);
};
entry.forEach(walk);
for (const f of files) if (/^App-.*\.js$/.test(f)) walk(f);
const first = [...seen].reduce((n, f) => n + size(f), 0);
const big = files.map((f) => [f, size(f)]).filter(([f]) => !/^(pdf|hucre|decode)-/.test(f)).sort((a, b) => b[1] - a[1])[0];
console.log(`first screen: ${(first / 1024).toFixed(0)} KB gzip (limit ${LIMITS.first / 1024 | 0} KB) in ${seen.size} files; largest other file ${big[0]} ${(big[1] / 1024).toFixed(0)} KB`);
if (first > LIMITS.first || big[1] > LIMITS.oneFile) { console.error('Size budget exceeded: check what made NSBudget bigger.'); process.exit(1); }
