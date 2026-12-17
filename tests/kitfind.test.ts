/* everyday Hindi and Hinglish words lead to the right category in pick lists (review 17 Dec 2026) */
import { describe, expect, it } from 'vitest';
import { everyday } from '../src/core/hinglish';

const pick = (words: string, names: string[]): string[] => {
  const w = words.trim().toLowerCase();
  const alts = everyday(w).split(' ').filter((x) => x.length > 3 && !w.includes(x));
  return names.filter((n) => n.toLowerCase().includes(w) || alts.some((x) => n.toLowerCase().includes(x)));
};
const NAMES = ['Groceries', 'Rent', 'Electricity', 'Travel', 'Eating out', 'Health', 'Education', 'Shopping'];

describe('category search with everyday words', () => {
  it('doodh and kirana find Groceries', () => { expect(pick('doodh', NAMES)).toEqual(['Groceries']); expect(pick('kirana', NAMES)).toEqual(['Groceries']); });
  it('Hindi letters work too', () => { expect(pick('दूध', NAMES)).toEqual(['Groceries']); expect(pick('बिजली', NAMES)).toEqual(['Electricity']); });
  it('bijli, kiraya, dawai, petrol', () => {
    expect(pick('bijli', NAMES)).toEqual(['Electricity']);
    expect(pick('kiraya', NAMES)).toEqual(['Rent']);
    expect(pick('dawai', NAMES)).toEqual(['Health']);
    expect(pick('petrol', NAMES)).toEqual(['Travel']);
  });
  it('ordinary English still works', () => { expect(pick('groc', NAMES)).toEqual(['Groceries']); });
});
