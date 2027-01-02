/* Faults found in the helper, settings and shared screen parts (2 Jan 2027). */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { KINDS, pickedName } from '../src/ui/kinds';

afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });

const store = (refuse: boolean) => {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => { if (refuse) throw new Error('full'); map.set(k, v); },
    removeItem: (k: string) => { map.delete(k); },
  };
};

describe('quick picks', () => {
  it('replaces a partly typed company and keeps other words', () => {
    const fd = KINDS.find((k) => k.id === 'fd')!;
    expect(pickedName(fd, 'HDFC Bank', 'HD')).toBe('HDFC Bank FD');
    expect(pickedName(fd, 'HDFC Bank', '2027')).toBe('HDFC Bank 2027');
  });
});

describe('look', () => {
  it('applies a colour even when the browser will not store it', async () => {
    const dataset: Record<string, string> = {};
    vi.stubGlobal('localStorage', store(true));
    vi.stubGlobal('document', { documentElement: { dataset } });
    vi.stubGlobal('getComputedStyle', () => ({ getPropertyValue: () => '' }));
    const theme = await import('../src/theme');
    theme.setLook('palette', 'plum');
    expect(dataset.palette).toBe('plum');
  });
});

describe('helper chat', () => {
  it('gives every line its own time and keeps two saved cards that open different entries', async () => {
    vi.stubGlobal('localStorage', store(false));
    const log = await import('../src/ui/helperlog');
    log.addLine({ who: 'me', text: 'a' });
    log.addLine({ who: 'helper', text: 'Done.', go: ['#/entry/1', 'Open'] });
    log.addLine({ who: 'helper', text: 'Done.', go: ['#/entry/2', 'Open'] });
    log.addLine({ who: 'helper', text: 'Done.', go: ['#/entry/2', 'Open'] });
    const at = log.readLog().map((l) => l.at);
    expect(at.length).toBe(3);
    expect(new Set(at).size).toBe(3);
  });
});
