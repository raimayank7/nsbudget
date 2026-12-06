/* Reads the text on a bill photo with Tesseract (Apache-2.0), on this device only. The library, its engine and the English data are
   NSBudget's own files under ocr/ (about 7 MB), fetched the first time a photo is read and kept for next time. */
import type { Ocr } from '../core/hooks';

type W = { recognize(img: Blob): Promise<{ data: { text: string } }>; terminate(): Promise<unknown> };
let ready: Promise<W> | null = null;
let report: (p: number) => void = () => undefined;

function start(): Promise<W> {
  ready ??= (async () => {
    const { createWorker } = await import('tesseract.js');
    const base = new URL('./ocr/', location.href).href;
    return (await createWorker('eng', 1, {
      workerPath: base + 'worker.min.js', corePath: base, langPath: base, workerBlobURL: false, gzip: true, cacheMethod: 'write',
      logger: (m: { status: string; progress: number }) => { if (m.status === 'recognizing text') report(m.progress); },
    })) as unknown as W;
  })().catch((e) => { ready = null; throw e; });
  return ready;
}

export const ocr: Ocr = {
  async readPhoto(photo, progress) {
    report = progress;
    const w = await start();
    return (await w.recognize(photo)).data.text;
  },
};
