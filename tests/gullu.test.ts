import { writeFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Gullu, type Mood } from '../src/ui/Gullu';

const MOODS: Mood[] = ['wave', 'happy', 'think', 'cheer', 'worry', 'sleep'];
describe('Gullu, the NSBudget character', () => {
  it('draws every mood, hidden from screen readers unless it has a label', () => {
    for (const mood of MOODS) {
      const svg = renderToStaticMarkup(createElement(Gullu, { mood }));
      expect(svg).toContain('g-' + mood);
      expect(svg).toContain('aria-hidden="true"');
    }
    expect(renderToStaticMarkup(createElement(Gullu, { mood: 'happy', label: 'Gullu' }))).toContain('aria-label="Gullu"');
    /* NSB_GULLU=<file> writes a page with every mood, to look at */
    if (process.env.NSB_GULLU) writeFileSync(process.env.NSB_GULLU, `<!doctype html><meta charset=utf-8><body style="margin:0;padding:16px;background:#f7f4ec;font:14px system-ui;display:flex;flex-wrap:wrap;gap:18px">${MOODS.map((m) => `<figure style="margin:0;text-align:center">${renderToStaticMarkup(createElement(Gullu, { mood: m, size: 150 }))}<figcaption>${m}</figcaption></figure>`).join('')}<div style="width:100%;background:#0a1513;color:#e9f1ee;padding:16px;display:flex;gap:18px;flex-wrap:wrap">${MOODS.map((m) => renderToStaticMarkup(createElement(Gullu, { mood: m, size: 110 }))).join('')}</div>`);
  });
});
