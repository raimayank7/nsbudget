/* Reads a bank statement file on this device: CSV, Excel (.xlsx, .xls, .ods) or a PDF with text. Nothing is uploaded.
   The PDF and Excel readers are loaded only when such a file is chosen. A scanned PDF (a picture) has no text and cannot be read. */
import { PlainError } from '../core/model';
import { readRows } from './plan';
import { Statement } from './statement';

/* A PDF with a password. again = the password typed was wrong. The password is used only to open the file and is never saved. */
export class NeedPassword extends Error {
  constructor(readonly again: boolean) {
    super('password');
  }
}

export class CannotRead extends PlainError {}

type Item = { str: string; transform: number[]; width: number; height: number };

async function pdfRows(file: File, password?: string): Promise<unknown[][]> {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).href;
  const data = new Uint8Array(await file.arrayBuffer());
  /* PDF.js 6 no longer turns font data into code (the CVE-2024-4367 problem), and the app's rules block that too. */
  const task = pdfjs.getDocument({ data, ...(password !== undefined && { password }) });
  let doc;
  try {
    doc = await task.promise;
  } catch (e) {
    const err = e as { name?: string; code?: number };
    if (err?.name === 'PasswordException') throw new NeedPassword(err.code === 2);
    throw new CannotRead('This PDF could not be opened. It may be damaged.');
  }
  const pages: unknown[] = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const text = await (await doc.getPage(n)).getTextContent();
    pages.push(Statement.pdfLines(text.items.filter((x): x is typeof x & Item => 'str' in x)));
  }
  await task.destroy();
  const rows = Statement.pdfTable(pages) as unknown[][];
  if (!rows.some((r) => r.some((c) => String(c ?? '').trim()))) throw new CannotRead('This PDF has no text that can be read. It may be a scanned picture. Download the statement as CSV or Excel from your bank instead.');
  return rows;
}

async function sheetRows(file: File): Promise<unknown[][]> {
  const { read } = await import('hucre');
  let book;
  try {
    book = await read(new Uint8Array(await file.arrayBuffer()));
  } catch {
    throw new CannotRead('This spreadsheet could not be opened. If it has a password, open it in Excel, save a copy without one, and try again.');
  }
  /* The sheet with the most statement lines. */
  let best: unknown[][] = [];
  let most = -1;
  for (const sheet of book.sheets) {
    const rows = sheet.rows as unknown[][];
    const n = readRows(rows).lines.length;
    if (n > most) {
      most = n;
      best = rows;
    }
  }
  return best;
}

export async function rowsOf(file: File, password?: string): Promise<unknown[][]> {
  const name = file.name.toLowerCase();
  if (name.endsWith('.pdf') || file.type === 'application/pdf') return pdfRows(file, password);
  if (/\.(xlsx|xls|xlsm|ods)$/.test(name)) return sheetRows(file);
  if (/\.(csv|txt|tsv)$/.test(name) || file.type.startsWith('text/')) return Statement.csvRows(await file.text()) as unknown[][];
  throw new CannotRead('Choose a CSV, Excel or PDF statement.');
}

/* Every sheet of a workbook, for importing your own sheet (a CSV is one sheet). */
export async function sheetsOf(file: File): Promise<{ name: string; rows: unknown[][] }[]> {
  const name = file.name.toLowerCase();
  if (/\.(csv|txt|tsv)$/.test(name) || file.type.startsWith('text/')) return [{ name: file.name, rows: Statement.csvRows(await file.text()) as unknown[][] }];
  if (!/\.(xlsx|xls|xlsm|ods)$/.test(name)) throw new CannotRead('Choose an Excel or CSV file.');
  const { read } = await import('hucre');
  let book;
  try {
    book = await read(new Uint8Array(await file.arrayBuffer()));
  } catch {
    throw new CannotRead('This spreadsheet could not be opened. If it has a password, open it in Excel, save a copy without one, and try again.');
  }
  return book.sheets.map((s: { name?: string; rows: unknown }, i: number) => ({ name: s.name || 'Sheet ' + (i + 1), rows: s.rows as unknown[][] })).filter((s: { rows: unknown[][] }) => s.rows.length);
}
