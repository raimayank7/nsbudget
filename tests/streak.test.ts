import { describe, expect, it } from 'vitest';
import { addDays } from '../src/core/extras';
import { badgesOf, monthsTracked, streakOf } from '../src/core/streak';

const run = (from: string, n: number): string[] => Array.from({ length: n }, (_, i) => addDays(from, i));
describe('the gentle streak', () => {
  it('counts days in a row, and today is not missed until it is over', () => {
    expect(streakOf(run('2026-12-01', 5), '2026-12-05')).toMatchObject({ current: 5, best: 5 });
    expect(streakOf(run('2026-12-01', 5), '2026-12-06')).toMatchObject({ current: 5, best: 5 });
  });
  it('a missed day uses a rest day (2 a month) instead of ending it', () => {
    const d = [...run('2026-12-01', 3), ...run('2026-12-05', 3), ...run('2026-12-09', 3)];
    const s = streakOf(d, '2026-12-11');
    expect([s.current, s.restLeft]).toEqual([9, 0]);
    expect(s.days.filter((x) => x.state === 'rest').map((x) => x.date)).toEqual(['2026-12-04', '2026-12-08']);
  });
  it('a third missed day in the month ends it; a new month has new rest days', () => {
    const d = [...run('2026-12-01', 2), ...run('2026-12-04', 2), ...run('2026-12-07', 2), ...run('2026-12-10', 2)];
    expect(streakOf(d, '2026-12-11')).toMatchObject({ current: 2, best: 6 });
    expect(streakOf([...run('2026-11-25', 5), ...run('2026-12-01', 2)], '2026-12-02').restLeft).toBe(2);
  });
  it('nothing recorded: no streak', () => expect(streakOf([], '2026-12-06')).toMatchObject({ current: 0, best: 0, total: 0 }));
  it('badges and full months', () => {
    const d = run('2026-10-01', 40);
    expect(monthsTracked(d, '2026-12-06')).toBe(1);
    const b = badgesOf(streakOf(d, '2026-11-09'), 1, ['goal:x']);
    expect(b.filter((x) => x.got).map((x) => x.id)).toEqual(['first', 'week', 'fortnight', 'month', 'tracked', 'goal']);
  });
  it('more badges: longer runs, days used, entries, three goals (owner 11 Dec 2026)', () => {
    const run = (n: number) => Array.from({ length: n }, (_, i) => { const d = new Date(2026, 0, 1 + i); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; });
    const days = run(120), s = streakOf(days, days[days.length - 1]!);
    const got = badgesOf(s, 3, ['goal:a', 'goal:b', 'goal:c'], 150).filter((x) => x.got).map((x) => x.id);
    for (const id of ['fortnight', 'fifty', 'century', 'hundred', 'quarter', 'entries100', 'goals3']) expect(got).toContain(id);
    for (const id of ['halfyear', 'year', 'regular', 'fullyear', 'entries1000', 'challenge']) expect(got).not.toContain(id);
  });
});
