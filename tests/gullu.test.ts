import { writeFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { OFFERED, SIGNS } from '../src/core/currency';
import { coinSymbol, Gullu, setCoinCurrency, type Mood } from '../src/ui/Gullu';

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
  it('has no text inside the drawing (a button name must match its text)', () => {
    for (const c of ['INR', 'AED', 'NPR']) { setCoinCurrency(c); for (const mood of MOODS) expect(renderToStaticMarkup(createElement(Gullu, { mood }))).not.toMatch(/<text/); }
    setCoinCurrency('INR');
  });
  it('shows the budget currency on its coin', () => {
    const coin = (code: string): string => { setCoinCurrency(code); const svg = renderToStaticMarkup(createElement(Gullu, { mood: 'happy' })); return svg.slice(svg.indexOf('g-coin')); };
    expect(coin('INR')).toContain('M56.6 11.4h6.8');
    expect(coin('USD')).toContain('M62.6 12.2');
    expect(coin('EUR')).toContain('M63.2 11.6');
    expect(coin('GBP')).toContain('M62.8 11.8');
    expect(coin('JPY')).toContain('M56.8 10.6');
    expect(coinSymbol('AED')).not.toBe('');
    /* the sign drawn as a small picture (data: address); the helper's own art pictures are separate files */
    expect(coin('AED')).toContain('data:image/svg');
    expect(coin('INR')).not.toContain('data:image/svg');
    expect(coin('INR')).toContain('data-coinpose');   /* the sign sits on each picture's own coin */
    expect(coin('NPR')).toContain(encodeURIComponent('रू'));
    setCoinCurrency('INR');
  });
  it('has a sign for every currency a budget can choose, and offers no currency that is out of use', () => {
    expect(OFFERED.length).toBe(154);
    for (const c of OFFERED) expect(SIGNS[c], c).toBeTruthy();
    for (const old of ['HRK', 'SLL', 'ZWL', 'CUC', 'ANG', 'SVC', 'XDR', 'XSU']) expect(OFFERED).not.toContain(old);
    expect(OFFERED[0]).toBe('INR');
  });
});

describe('Nidhi, the other helper', () => {
  it('draws every mood with her own moving parts, and never a party or Santa hat', async () => {
    const { Nidhi } = await import('../src/ui/Nidhi');
    for (const mood of MOODS) {
      const svg = renderToStaticMarkup(createElement(Nidhi, { mood, hat: true, deco: 'santa' }));
      /* her own engine's parts (nidhiLife.ts), none of Gullu's; no coin on her head, coins from her hand */
      for (const part of ['float', 'upper', 'head', 'armL', 'armR', 'lotusHand', 'jhL', 'jhR', 'kalash', 'talk', 'mouth', 'shadow', 'glow', 'coin0', 'restCoins']) expect(svg).toContain(`data-n="${part}"`);
      expect(svg).not.toContain('data-p=');
      expect(svg).not.toContain('g-hat');
      expect(svg).not.toContain('data-deco="santa"');
      expect(svg).not.toContain('g-z');
    }
  });
  it('can write a preview page (NSB_NIDHI=<file>)', async () => {
    const { Nidhi } = await import('../src/ui/Nidhi');
    const fig = (m: Mood, sz: number, extra = {}): string => renderToStaticMarkup(createElement(Nidhi, { mood: m, size: sz, ...extra }));
    if (process.env.NSB_NIDHI) writeFileSync(process.env.NSB_NIDHI, `<!doctype html><meta charset=utf-8><body style="margin:0;padding:16px;background:#f7f4ec;font:14px system-ui"><div style="display:flex;gap:10px;align-items:flex-end">${fig('happy', 420, { fill: 0.6 })}<div style="display:flex;flex-wrap:wrap;gap:8px;width:380px">${MOODS.map((m) => `<figure style="margin:0;text-align:center">${fig(m, 120, m === 'cheer' ? { deco: 'diya' } : {})}<figcaption>${m}</figcaption></figure>`).join('')}</div></div><div style="background:#0a1513;padding:12px;display:flex;gap:14px;flex-wrap:wrap">${MOODS.map((m) => fig(m, 96)).join('')}${fig('happy', 62)}${fig('happy', 34)}</div>`);
    expect(true).toBe(true);
  });
  it('her kalash fills with the savings goals', async () => {
    const { Nidhi } = await import('../src/ui/Nidhi');
    expect(renderToStaticMarkup(createElement(Nidhi, { fill: 0.5 }))).toContain('data-fill="50"');
  });
});
