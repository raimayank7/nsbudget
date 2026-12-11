/* Season bundles stay once opened, through the same kept list as the things earned under the shorter days (11 Dec 2026). */
import { beforeEach, describe, expect, it } from 'vitest';
import { keepEarned, keepSeason, keptEarned, keptOld } from '../src/ui/wardrobe';

const box = new Map<string, string>();
(globalThis as { localStorage?: unknown }).localStorage = {
  getItem: (k: string) => (box.has(k) ? box.get(k)! : null), setItem: (k: string, v: string) => void box.set(k, String(v)),
  removeItem: (k: string) => void box.delete(k),
};

describe('kept wardrobe items', () => {
  beforeEach(() => box.clear());
  it('a season opened today is kept, and nothing outside a season', () => {
    keepSeason('2026-12-11');
    expect(box.has('nsbudget-wardrobe-kept')).toBe(false);
    keepSeason('2027-07-04');
    expect(keptEarned().sort()).toEqual(['gullu-raincoat', 'nidhi-monsoon', 'place-monsoon']);
    keepSeason('2027-11-04');
    expect(keptEarned()).toHaveLength(3);
  });
  it('the old-days list is still added once when the season came first', () => {
    keepSeason('2027-01-12');
    keepEarned(10);
    expect(keptEarned()).toContain('place-desert');
    expect(keptEarned()).toContain('place-lohri');
    expect(keptOld()).not.toContain('place-lohri');
    /* worked out once only */
    keepEarned(40);
    expect(keptEarned()).not.toContain('place-tea');
  });
  it('the old way still works: old-days list first, then a season', () => {
    keepEarned(10);
    keepSeason('2027-07-04');
    keepEarned(40);
    expect(keptEarned()).toContain('place-desert');
    expect(keptEarned()).toContain('nidhi-monsoon');
    expect(keptEarned()).not.toContain('place-tea');
  });
});
