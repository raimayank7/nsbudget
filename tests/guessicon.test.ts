import { describe, expect, it } from 'vitest';
import { guessFrom } from '../src/ui/icons';

/* Categories a person adds get an icon from their name (owner, 12 Dec 2026: "Household Expenses" and "Bike repair" got a bag). */
describe('icons for categories a person adds', () => {
  it('picks the closest group from the words', () => {
    expect(guessFrom('Bike repair')).toBe('K1');
    expect(guessFrom('Household Expenses')).toBe('K3');
    expect(guessFrom('Car service')).toBe('H10');
    expect(guessFrom('Home loan EMI')).toBe('C1');
    expect(guessFrom('Kids school fees')).toBe('G10');
    expect(guessFrom('Doctor')).toBe('H11');
    expect(guessFrom('Swiggy')).toBe('H3');
    expect(guessFrom('Petrol')).toBe('H7');
    expect(guessFrom('AC repair')).toBe('K2');
    expect(guessFrom('Haircut')).toBe('K4');
  });
  it('matches whole short words only, and gives nothing for unknown names', () => {
    expect(guessFrom('Teacher gift')).toBe('H6');
    expect(guessFrom('Carpet')).toBe('');
    expect(guessFrom('Misc')).toBe('');
    expect(guessFrom('')).toBe('');
  });
});
