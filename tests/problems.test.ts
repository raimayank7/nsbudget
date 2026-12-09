/* Problem log: noise left out, new problems, once a day, WhatsApp and email (9 Dec 2026). */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { emailLink, isNoise, markTold, newProblems, note, problems, reportText, setAskAboutProblems, shouldMention, whatsappLink } from '../src/core/problems';

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  (globalThis as unknown as { localStorage: Storage }).localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) } as Storage;
  (globalThis as unknown as { location: { hash: string } }).location = { hash: '#/settings' };
});

afterEach(() => vi.useRealTimers());

describe('problem log', () => {
  it('leaves out what is not NSBudget\'s fault', () => {
    for (const t of ['Failed to fetch', 'ResizeObserver loop completed with undelivered notifications.', 'Script error.', 'AbortError: The user aborted a request.', 'Error at chrome-extension://abc/x.js']) expect(isNoise(t)).toBe(true);
    expect(isNoise("Cannot read properties of undefined (reading 'lines')")).toBe(false);
    note('Failed to fetch');
    note("Cannot read properties of undefined (reading 'lines')");
    expect(problems().map((p) => p.what)).toEqual(["Cannot read properties of undefined (reading 'lines')"]);
  });
  it('mentions only new problems, at most once a day, unless turned off', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-09T10:00:00Z'));
    expect(shouldMention()).toBe(false);
    note('Something broke');
    expect(shouldMention()).toBe(true);
    markTold();
    expect(newProblems()).toEqual([]);
    expect(shouldMention()).toBe(false);
    vi.setSystemTime(new Date('2026-12-09T11:00:00Z'));
    note('Something else broke');
    expect(newProblems().length).toBe(1);
    expect(shouldMention()).toBe(false);   /* told less than a day ago */
    expect(shouldMention(new Date(Date.now() + 21 * 3600 * 1000))).toBe(true);
    setAskAboutProblems(false);
    expect(shouldMention(new Date(Date.now() + 21 * 3600 * 1000))).toBe(false);
  });
  it('WhatsApp and email carry the same message to the developer', () => {
    note('Something broke');
    const t = reportText();
    expect(t).toContain('Something broke');
    expect(whatsappLink(t)).toMatch(/^https:\/\/wa\.me\/918054009300\?text=Hello%2C/);
    expect(emailLink(t, '1.16')).toMatch(/^mailto:loveraimfd@gmail\.com\?subject=NSBudget%20problem%20report%20\(version%201\.16\)&body=Hello/);
  });
});
