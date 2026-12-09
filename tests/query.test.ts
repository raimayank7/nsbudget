/* Search in plain words (E10). */
import { describe, expect, it } from 'vitest';
import { readSearch } from '../src/core/query';

const cats = [{ id: 'food', name: 'Food' }, { id: 'eat', name: 'Eating out' }, { id: 'fuel', name: 'Petrol' }, { id: 'sal', name: 'Salary' }];
const r = (t: string) => readSearch(t, '2026-12-09', cats);

describe('search in plain words', () => {
  it('a category and a period', () => {
    expect(r('food last month')).toMatchObject({ account: 'food', from: '2026-11-01', to: '2026-11-30', words: '', shown: ['Food', 'last month'] });
  });
  it('the longest category name wins, and amounts', () => {
    expect(r('eating out over 500')).toMatchObject({ account: 'eat', least: 500_00, words: '' });
    expect(r('petrol under 2k')).toMatchObject({ account: 'fuel', most: 2000_00 });
    expect(r('between 1,000 and 1.5 lakh')).toMatchObject({ least: 1000_00, most: 150000_00 });
  });
  it('a shop name stays as words; kinds and month names', () => {
    expect(r('swiggy this week')).toMatchObject({ words: 'swiggy', from: '2026-12-03', to: '2026-12-09' });
    expect(r('income in november')).toMatchObject({ kinds: ['income'], from: '2026-11-01', to: '2026-11-30', words: '' });
  });
  it('plain words alone are an ordinary search', () => {
    expect(r('swiggy')).toBeNull();
    expect(r('birthday cake')).toBeNull();
  });
});
