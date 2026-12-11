/* Outfits and places earned with the streak (9 Dec 2026): the best run counts, free things are never announced, only items
   whose pictures are in the app show. */
import { describe, expect, it } from 'vitest';
import { earnedBefore, isOpen, newlyOpen, nextUp, outfitsFor, placesReady, OUTFITS, PLACES } from '../src/core/wardrobe';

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
    const a = newlyOpen(14, [], ALL).map((x) => x.key);
    expect(a).toContain('gullu-kurta');
    expect(a).toContain('place-himalaya');
    expect(a).not.toContain('gullu-cricket');
    expect(a).not.toContain('place-kerala');
    expect(newlyOpen(14, a, ALL)).toEqual([]);
  });
  it('says what comes next', () => {
    expect(nextUp(4, 'gullu', ALL)).toEqual({ name: 'Kurta and jacket', days: 7, left: 3, total: false });
    expect(nextUp(7, 'gullu', ALL)).toEqual({ name: 'Himalayan valley', days: 14, left: 7, total: false });
    expect(nextUp(120, 'gullu', ALL)).toEqual({ name: 'Monsoon raincoat', days: 135, left: 15, total: false });
    /* after a year: days used in all */
    expect(nextUp(365, 'gullu', ALL, [], 380)).toEqual({ name: 'Bhangra day', days: 395, left: 15, total: true });
    expect(nextUp(365, 'gullu', ALL, [], 730)).toBeNull();
    /* something kept from before is not "next" */
    expect(nextUp(4, 'gullu', ALL, ['gullu-kurta'])).toEqual({ name: 'Himalayan valley', days: 14, left: 10, total: false });
    expect(nextUp(0, 'gullu', new Set())).toBeNull();
  });
  it('the longer days come in steps of about two to four weeks, an outfit and a place in turn', () => {
    expect(OUTFITS.filter((o) => o.who === 'gullu').map((o) => o.days)).toEqual([7, 21, 45, 75, 100, 135, 165, 195, 225, 255, 285, 315, 345, 395, 455, 515, 575, 635, 695]);
    expect(OUTFITS.filter((o) => o.who === 'nidhi').map((o) => o.days)).toEqual([7, 21, 45, 75, 100, 135, 165, 195, 225, 255, 285, 315, 345, 395, 455, 515, 575, 635, 695]);
    expect(PLACES.map((p) => p.days)).toEqual([0, 14, 30, 60, 90, 120, 150, 210, 270, 330, 365, 425, 485, 545, 605, 665, 730]);
    /* above a year it is the days used in all, not in a row */
    expect(isOpen(395, 20, 395)).toBe(true);
    expect(isOpen(395, 395, 100)).toBe(false);
    expect(isOpen(345, 345, 900)).toBe(true);
    expect(isOpen(345, 100, 900)).toBe(false);
    /* nothing new shows before its pictures are in the app */
    expect(outfitsFor('gullu').map((o) => o.id)).not.toContain('graduate');
    expect(placesReady().map((p) => p.id)).not.toContain('hampi');
    expect(outfitsFor('gullu').map((o) => o.id)).toContain('raincoat');
    expect(placesReady().map((p) => p.id)).toContain('goa');
  });
  it('keeps what was earned under the shorter days (owner 11 Dec 2026)', () => {
    /* a best run of 10 had kurta (3), cricket (7), Himalaya (5) and the desert (10) before */
    const kept = earnedBefore(10);
    expect(kept.sort()).toEqual(['gullu-cricket', 'gullu-kurta', 'nidhi-blue', 'nidhi-green', 'place-desert', 'place-himalaya'].sort());
    expect(earnedBefore(0)).toEqual([]);
    /* they are not announced again */
    expect(newlyOpen(10, kept, ALL).map((x) => x.key)).toEqual(['gullu-kurta', 'nidhi-blue'].filter((k) => !kept.includes(k)));
  });
});
