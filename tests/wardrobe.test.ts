/* Outfits and places earned with the streak (9 Dec 2026): the best run counts, free things are never announced, only items
   whose pictures are in the app show. */
import { describe, expect, it } from 'vitest';
import { BUNDLES, READY, comingSoon, earnedBefore, inSeason, isOpen, lockWords, newlyOpen, nextUp, opens, outfitsFor, placesReady, ruleOf, seasonKeysOn, OUTFITS, PLACES } from '../src/core/wardrobe';

const ALL = new Set([...OUTFITS.map((o) => `${o.who}-${o.id}`), ...PLACES.map((p) => `place-${p.id}`)]);

/* the pictures that were in the app before 12 Dec 2026, when the last 30 arrived: the rules below are checked against that
   list, so they keep testing 'nothing shows before its pictures are in' now that every picture is in */
const ARRIVED_12_DEC = new Set<string>(['gullu-diwali','gullu-graduate','gullu-bhangra','gullu-trekker','gullu-beach','gullu-yoga','gullu-pilot','gullu-astronaut','gullu-crown','nidhi-kanjeevaram','nidhi-bridal','nidhi-mekhela','nidhi-phulkari','nidhi-sambalpuri','nidhi-chikankari','nidhi-mysoresilk','nidhi-silver','nidhi-monsoon','nidhi-crown','place-hampi','place-mysore','place-andaman','place-sundarbans','place-jaipur','place-darjeeling','place-spiti','place-kanyakumari','place-monsoon','place-lohri','place-treasure']);
const BEFORE = new Set([...READY].filter((k) => !ARRIVED_12_DEC.has(k)));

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
    expect(nextUp(4, 'gullu', ALL)).toMatchObject({ name: 'Kurta and jacket', days: 7, left: 3, total: false });
    expect(nextUp(7, 'gullu', ALL)).toMatchObject({ name: 'Himalayan valley', days: 14, left: 7, total: false });
    expect(nextUp(120, 'gullu', ALL)).toMatchObject({ name: 'Monsoon raincoat', days: 135, left: 15, total: false });
    /* after a year: days used in all */
    expect(nextUp(365, 'gullu', ALL, [], 380)).toMatchObject({ name: 'Bhangra day', days: 395, left: 15, total: true });
    expect(nextUp(365, 'gullu', ALL, [], 730)).toBeNull();
    /* something kept from before is not "next" */
    expect(nextUp(4, 'gullu', ALL, ['gullu-kurta'])).toMatchObject({ name: 'Himalayan valley', days: 14, left: 10, total: false });
    expect(nextUp(0, 'gullu', new Set())).toBeNull();
  });
  it('the longer days come in steps of about two to four weeks, an outfit and a place in turn', () => {
    expect(OUTFITS.filter((o) => o.who === 'gullu' && o.days !== undefined).map((o) => o.days)).toEqual([7, 21, 45, 75, 100, 135, 165, 195, 225, 255, 285, 315, 345, 395, 455, 515, 575, 635, 695]);
    expect(OUTFITS.filter((o) => o.who === 'nidhi' && o.days !== undefined).map((o) => o.days)).toEqual([7, 21, 45, 75, 100, 135, 165, 195, 225, 255, 285, 315, 345, 395, 455, 515, 575, 635, 695]);
    expect(PLACES.filter((p) => p.days !== undefined).map((p) => p.days)).toEqual([0, 14, 30, 60, 90, 120, 150, 210, 270, 330, 365, 425, 485, 545, 605, 665, 730]);
    /* above a year it is the days used in all, not in a row */
    expect(isOpen(395, 20, 395)).toBe(true);
    expect(isOpen(395, 395, 100)).toBe(false);
    expect(isOpen(345, 345, 900)).toBe(true);
    expect(isOpen(345, 100, 900)).toBe(false);
    /* nothing new shows before its pictures are in the app */
    expect(outfitsFor('gullu', BEFORE).map((o) => o.id)).not.toContain('graduate');
    expect(placesReady(BEFORE).map((p) => p.id)).not.toContain('hampi');
    expect(outfitsFor('gullu', BEFORE).map((o) => o.id)).toContain('raincoat');
    expect(placesReady(BEFORE).map((p) => p.id)).toContain('goa');
  });
  it('keeps what was earned under the shorter days (owner 11 Dec 2026)', () => {
    /* a best run of 10 had kurta (3), cricket (7), Himalaya (5) and the desert (10) before */
    const kept = earnedBefore(10);
    expect(kept.sort()).toEqual(['gullu-cricket', 'gullu-kurta', 'nidhi-blue', 'nidhi-green', 'place-desert', 'place-himalaya'].sort());
    expect(earnedBefore(0)).toEqual([]);
    /* they are not announced again */
    expect(newlyOpen(10, kept, ALL).map((x) => x.key)).toEqual(['gullu-kurta', 'nidhi-blue'].filter((k) => !kept.includes(k)));
  });

  it('bundles: a Gullu outfit, a Nidhi outfit and a place each (owner 11 Dec 2026)', () => {
    for (const b of BUNDLES) {
      expect(OUTFITS.some((o) => o.who === 'gullu' && o.id === b.gullu)).toBe(true);
      expect(OUTFITS.some((o) => o.who === 'nidhi' && o.id === b.nidhi)).toBe(true);
      expect(PLACES.some((p) => p.id === b.place)).toBe(true);
    }
    expect(BUNDLES.map((b) => b.id)).toEqual(['monsoon', 'lohri', 'crown']);
  });
  it('seasons by month and day, both ends included', () => {
    expect(inSeason('monsoon', '2027-05-31')).toBe(false);
    expect(inSeason('monsoon', '2027-06-01')).toBe(true);
    expect(inSeason('monsoon', '2027-09-30')).toBe(true);
    expect(inSeason('monsoon', '2027-10-01')).toBe(false);
    expect(inSeason('lohri', '2027-01-09')).toBe(false);
    expect(inSeason('lohri', '2027-01-10')).toBe(true);
    expect(inSeason('lohri', '2027-01-16')).toBe(true);
    expect(inSeason('lohri', '2027-01-17')).toBe(false);
    expect(seasonKeysOn('2027-07-15').sort()).toEqual(['gullu-raincoat', 'nidhi-monsoon', 'place-monsoon']);
    expect(seasonKeysOn('2027-01-13').sort()).toEqual(['gullu-bhangra', 'nidhi-phulkari', 'place-lohri']);
    expect(seasonKeysOn('2026-12-11')).toEqual([]);
  });
  it('a bundle item opens by either rule, whichever comes first, and stays once kept', () => {
    /* the raincoat has its own 135 days and the monsoon */
    expect(ruleOf('gullu-raincoat')).toEqual({ days: 135, season: 'monsoon' });
    expect(opens('gullu-raincoat', { best: 3, today: '2027-07-01' })).toBe(true);
    expect(opens('gullu-raincoat', { best: 3, today: '2027-11-01' })).toBe(false);
    expect(opens('gullu-raincoat', { best: 135, today: '2027-11-01' })).toBe(true);
    expect(opens('gullu-raincoat', { best: 3, today: '2027-11-01', kept: ['gullu-raincoat'] })).toBe(true);
    /* Nidhi's monsoon saree and the rainy street: only the season */
    expect(ruleOf('nidhi-monsoon')).toEqual({ days: undefined, season: 'monsoon' });
    expect(opens('nidhi-monsoon', { best: 900, total: 900, today: '2027-11-01' })).toBe(false);
    expect(opens('place-monsoon', { best: 0, today: '2027-08-20' })).toBe(true);
    /* Lohri: year-two outfits by days used in all, or Lohri week */
    expect(opens('gullu-bhangra', { best: 5, total: 395, today: '2027-03-01' })).toBe(true);
    expect(opens('nidhi-phulkari', { best: 5, total: 20, today: '2027-01-12' })).toBe(true);
    expect(opens('place-lohri', { best: 5, total: 20, today: '2027-01-18' })).toBe(false);
    /* Saver's crown: a best run of 60 days */
    expect(ruleOf('gullu-crown')).toEqual({ days: 60, season: undefined });
    expect(opens('nidhi-crown', { best: 59 })).toBe(false);
    expect(opens('place-treasure', { best: 60 })).toBe(true);
  });
  it('words under a locked item', () => {
    expect(lockWords('nidhi-monsoon')).toBe('Opens in the monsoon (June to September)');
    expect(lockWords('place-lohri')).toBe('Opens in Lohri week');
    expect(lockWords('gullu-crown')).toBe('At 60 days in a row');
    expect(lockWords('gullu-raincoat')).toBe('At 135 days in a row, or in the monsoon');
    expect(lockWords('nidhi-phulkari')).toBe('At 455 days used in all, or in Lohri week');
    expect(lockWords('gullu-kurta')).toBe('At 7 days in a row');
  });
  it('announces a bundle when it opens, naming the bundle', () => {
    const ready = new Set([...ALL]);
    const a = newlyOpen(3, [], ready, 3, '2027-07-01');
    expect(a.slice(0, 3).map((x) => x.key).sort()).toEqual(['gullu-raincoat', 'nidhi-monsoon', 'place-monsoon']);
    expect(a[0]!.bundle).toBe('Monsoon');
    /* after the season, a kept one is still open, and is not announced twice */
    const b = newlyOpen(3, [], ready, 3, '2027-11-01', ['nidhi-monsoon']).map((x) => x.key);
    expect(b).toContain('nidhi-monsoon');
    expect(b).not.toContain('place-monsoon');
    expect(newlyOpen(3, a.map((x) => x.key), ready, 3, '2027-07-01')).toEqual([]);
    /* outside the season, only pictures in the app count */
    expect(newlyOpen(60, [], new Set(['gullu-crown']), 60).map((x) => x.key)).toEqual(['gullu-crown']);
  });
  it('next: a run bundle counts, a season-only one does not', () => {
    expect(nextUp(45, 'gullu', new Set(['gullu-crown', 'nidhi-monsoon', 'place-monsoon']))).toMatchObject({ name: 'Gold-edged pot', days: 60, left: 15, total: false });
    expect(nextUp(45, 'nidhi', new Set(['nidhi-monsoon', 'place-monsoon']))).toBeNull();
  });
  it('coming soon lists what has no pictures yet, the bundles first', () => {
    const c = comingSoon('gullu', BEFORE);
    expect(c.bundles.map((b) => b.id)).toEqual(['monsoon', 'lohri', 'crown']);
    /* the raincoat is in the app already: it shows in the wardrobe, not here */
    expect(c.bundles[0]!.items.map((x) => x.key)).toEqual(['nidhi-monsoon', 'place-monsoon']);
    expect(c.bundles[1]!.items.map((x) => x.key)).toEqual(['gullu-bhangra', 'nidhi-phulkari', 'place-lohri']);
    expect(c.outfits.every((x) => x.who === 'gullu')).toBe(true);
    expect(c.outfits.map((x) => x.key)).toContain('gullu-diwali');
    expect(c.outfits.map((x) => x.key)).not.toContain('gullu-bhangra');
    expect(c.places.map((x) => x.key)).toContain('place-hampi');
    expect(c.places.map((x) => x.key)).not.toContain('place-goa');
    /* every picture is in the app now (12 Dec 2026): nothing is coming for either helper */
    expect(Object.values(comingSoon('gullu')).flat()).toEqual([]);
    expect(Object.values(comingSoon('nidhi')).flat()).toEqual([]);
    const all = comingSoon('nidhi', ALL);
    expect([...all.bundles, ...all.outfits, ...all.places]).toEqual([]);
  });
});
