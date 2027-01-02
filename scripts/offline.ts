import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import type { Plugin } from 'vite';

/* Every library packed into the app. Their licences must be given to people with the app. */
const LIBRARIES = ['react', 'react-dom', 'scheduler', 'dexie', 'lucide-react', 'qr', 'fake-indexeddb', 'hucre', 'pdfjs-dist', 'tesseract.js', 'tesseract.js-core', '@fontsource-variable/plus-jakarta-sans', '@fontsource-variable/fraunces', '@fontsource-variable/inter', '@fontsource-variable/figtree', '@fontsource-variable/manrope'];

/* what each part does in the app, in plain words, for the licences page (owner 13 Dec 2026: "should be written properly") */
const USE: Record<string, [string, string]> = {
  react: ['code', 'Draws every screen of the app.'],
  'react-dom': ['code', 'Puts those screens into the browser window.'],
  scheduler: ['code', 'Keeps the screens quick while the app works.'],
  dexie: ['code', "Keeps your budget safely in this device's storage."],
  'lucide-react': ['code', 'The small line icons on buttons and menus.'],
  qr: ['code', 'Makes and reads QR codes (Receive money, connecting the Companion).'],
  'fake-indexeddb': ['code', 'Holds the working copy of a budget on a computer while the Companion is connected.'],
  hucre: ['code', 'Reads and writes Excel files (importing entries, reports).'],
  'pdfjs-dist': ['code', 'Reads bank statements saved as PDF.'],
  'tesseract.js': ['code', 'Reads the text on a bill photo, on this device.'],
  'tesseract.js-core': ['code', 'The text-reading engine used for bill photos.'],
  '@fontsource-variable/plus-jakarta-sans': ['font', "Plus Jakarta Sans, the app's main text font."],
  '@fontsource-variable/fraunces': ['font', 'Fraunces, used for headings.'],
  '@fontsource-variable/inter': ['font', 'Inter, the "Modern" font choice.'],
  '@fontsource-variable/figtree': ['font', 'Figtree, the "Friendly" font choice.'],
  '@fontsource-variable/manrope': ['font', 'Manrope, the "Clear" font choice.'],
};
type Lic = { name: string; kind: string; use: string; version: string; licence: string; url: string; text: string };

/* the same parts as licences.txt, as data for the app's licences page */
function licenceList(): Lic[] {
  const list: Lic[] = [];
  for (const name of LIBRARIES) {
    const dir = resolve('node_modules', name);
    const pk = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as { version: string; license: string; homepage?: string; repository?: string | { url?: string } };
    const repo = typeof pk.repository === 'string' ? pk.repository : pk.repository?.url ?? '';
    const url = (pk.homepage || repo).replace(/^git\+/, '').replace(/\.git$/, '').replace(/^git:\/\//, 'https://');
    const text = ['LICENSE', 'LICENSE.md', 'LICENSE-MIT', 'NOTICE'].map((f) => join(dir, f)).filter((f) => existsSync(f)).map((f) => readFileSync(f, 'utf8').replace(/\r\n/g, '\n').trim()).join('\n\n');
    const [kind, use] = USE[name] ?? ['code', ''];
    /* a font is listed by its name ('Inter'), what it is used for after the comma */
    const font = kind === 'font' ? /^([^,]+), (.)(.*)$/.exec(use) : null;
    list.push({ name: font ? font[1]! : name, kind, use: font ? font[2]!.toUpperCase() + font[3]! : use, version: pk.version, licence: pk.license.replace(/^\((.*)\)$/, '$1'), url: url.startsWith('http') ? url : '', text });
  }
  const extra = resolve('scripts', 'licences');
  if (existsSync(extra)) for (const f of readdirSync(extra).filter((x) => x.endsWith('.txt')).sort()) {
    const m = /^(.*) \((.*)\)\.txt$/.exec(f);
    const text = readFileSync(join(extra, f), 'utf8').replace(/\r\n/g, '\n').trim();
    const url = /https?:\/\/[^\s)]+/.exec(text)?.[0] ?? '';
    const use = /finassets/i.test(f) ? 'Logos of banks, payment apps and card networks, shown beside account names.' : /simple icons/i.test(f) ? 'Logos of shops and services, shown beside names.' : /tesseract/i.test(f) ? 'The English language data used to read bill photos.' : '';
    list.push({ name: m?.[1] ?? f.replace(/\.txt$/, ''), kind: 'data', use, version: '', licence: m?.[2] ?? '', url, text });
  }
  return list;
}

function licences(): string {
  const parts = ['This app uses these open-source libraries. Thank you to the people who make them.'];
  for (const name of LIBRARIES) {
    const dir = resolve('node_modules', name);
    const { version, license } = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as { version: string; license: string };
    const texts = ['LICENSE', 'LICENSE.md', 'LICENSE-MIT', 'NOTICE'].map((f) => join(dir, f)).filter((f) => existsSync(f)).map((f) => readFileSync(f, 'utf8').replace(/\r\n/g, '\n').trim());
    if (!texts.length) throw new Error('No licence text found for ' + name);
    parts.push(`${'='.repeat(60)}\n${name} ${version} (${license})\n${'='.repeat(60)}\n\n${texts.join('\n\n')}`);
  }
  /* parts that are not libraries: the logos and the bill-reading data (scripts/licences, legal review 6 Dec 2026) */
  const extra = resolve('scripts', 'licences');
  if (existsSync(extra)) for (const f of readdirSync(extra).filter((x) => x.endsWith('.txt')).sort()) {
    parts.push(`${'='.repeat(60)}\n${f.replace(/\.txt$/, '')}\n${'='.repeat(60)}\n\n${readFileSync(join(extra, f), 'utf8').replace(/\r\n/g, '\n').trim()}`);
  }
  return parts.join('\n\n') + '\n';
}

/* Writes licences.txt, then sw.js with the list of every app file and its SHA-256. */
export function offline(folder: string, name: string): Plugin {
  let out = '';
  return {
    name: 'offline-files',
    apply: 'build',
    configResolved(c) {
      out = resolve(c.root, c.build.outDir, folder);
    },
    closeBundle() {
      writeFileSync(join(out, 'licences.txt'), licences());
      writeFileSync(join(out, 'licences.json'), JSON.stringify(licenceList()));
      /* bill photos (NSBudget): Tesseract's worker, engine and English data under ocr/, fetched only when a photo is read */
      if (existsSync(resolve('node_modules', 'tesseract.js'))) {
        mkdirSync(join(out, 'ocr'), { recursive: true });
        for (const [from, to] of [['tesseract.js/dist/worker.min.js', 'worker.min.js'], ['tesseract.js-core/tesseract-core-lstm.wasm.js', 'tesseract-core-lstm.wasm.js'],
          ['tesseract.js-core/tesseract-core-simd-lstm.wasm.js', 'tesseract-core-simd-lstm.wasm.js'], ['@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz', 'eng.traineddata.gz']] as const) copyFileSync(resolve('node_modules', from), join(out, 'ocr', to));
      }
      /* outfit and place pictures (helpers/<who>-<outfit>-<pose>.webp, helpers/place-<id>.webp) are not part of the app download
         (12 Dec 2026: 111 new pictures made a new phone's first download 15.7 MB); each is kept the first time it is shown,
         like the videos (sw.js). The everyday poses and the free Kerala place stay in. */
      const WARDROBE = /(^|\/)(helpers\/((gullu|nidhi)-[a-z]+-[a-z]+|place-(?!kerala\.)[a-z]+)|help-shots\/opt-[a-z]+)\.webp$/;   /* help-shots/opt-: Help's pictures of the optional features */
      const files: [string, string][] = [];
      /* not downloaded with the app, but a redrawn one must still make a new version */
      const later: string[] = [];
      const walk = (dir: string): void => {
        for (const f of readdirSync(dir).sort()) {
          const path = join(dir, f);
          if (statSync(path).isDirectory()) { const r = relative(out, path).split('\\').join('/'); if (r !== 'ocr' && r !== 'share' && !r.endsWith('helpers/video')) walk(path);   /* share/: the 30-second videos, fetched only when shared */ }
          else if (f !== 'sw.js') {
            const r = relative(out, path).split('\\').join('/');
            const sum = createHash('sha256').update(readFileSync(path)).digest('hex');
            if (WARDROBE.test(r)) later.push(r + ' ' + sum);
            else files.push([r, sum]);
          }
        }
      };
      walk(out);
      const source = readFileSync(new URL('./sw.js', import.meta.url), 'utf8');
      /* the worker itself counts too: a new one must never install into the running one's cache */
      const version = createHash('sha256').update(JSON.stringify([files, later, source])).digest('hex').slice(0, 12);
      /* the photo reader's own files: a newer reader must not run with the old ones kept on the device */
      const ocr = createHash('sha256');
      if (existsSync(join(out, 'ocr'))) for (const f of readdirSync(join(out, 'ocr')).sort()) ocr.update(f).update(readFileSync(join(out, 'ocr', f)));
      const sw = source
        .replace('__NAME__', () => name).replace('__VERSION__', () => version).replace('__OCR__', () => ocr.digest('hex').slice(0, 12)).replace('/*FILES*/[]', () => JSON.stringify(files));
      writeFileSync(join(out, 'sw.js'), sw);
    },
  };
}
