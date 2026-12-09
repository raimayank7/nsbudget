/* Outfits and places earned with the streak (9 Dec 2026): the best run counts, free things are never announced, only items
   whose pictures are in the app show. */
import { describe, expect, it } from 'vitest';
import { isOpen, newlyOpen, nextUp, outfitsFor, placesReady, OUTFITS, PLACES } from '../src/core/wardrobe';

const ALL = new Set([...OUTFITS.map((o) => `${o.who}-${o.id}`), ...PLACES.map((p) => `place-${p.id}`)]);

describe('wardrobe', () => {
  it('nothing shows until its pictures are in the app', () => {
    expect(outfitsFor('gullu', new Set())).toEqual([]);
    expect(placesReady(new Set())).toEqual([]);
    expect(outfitsFor('gullu', new Set(['gullu-cricket'])).map((o) => o.id)).toEqual(['cricket']);
    expect(outfitsFor('nidhi', ALL).every((o) => o.who === 'nidhi')).toBe(true);
  });
  it('opens at the best run of days in a row', () => {
    expect(isOpen(7, 6)).toBe(false);
    expect(isOpen(7, 7)).toBe(true);
    expect(isOpen(0, 0)).toBe(true);
  });
  it('announces each new thing once, never the free place', () => {
    const a = newlyOpen(7, [], ALL).map((x) => x.key);
    expect(a).toContain('gullu-kurta');
    expect(a).toContain('gullu-cricket');
    expect(a).toContain('place-himalaya');
    expect(a).not.toContain('place-kerala');
    expect(a).not.toContain('gullu-wedding');
    expect(newlyOpen(7, a, ALL)).toEqual([]);
  });
  it('says what comes next', () => {
    expect(nextUp(4, 'gullu', ALL)).toEqual({ name: 'Himalayan valley', days: 5, left: 1 });
    expect(nextUp(100, 'gullu', ALL)).toBeNull();
    expect(nextUp(0, 'gullu', new Set())).toBeNull();
  });
});
