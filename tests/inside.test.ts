import { describe, expect, it } from 'vitest';
import { sendCardDue } from '../src/backup/inside';

const DAY = 864e5;
const now = Date.parse('2026-12-12T10:00:00Z');

/* Phones keep nothing but the budget (owner, 12 Dec 2026). Once a week a card asks to back up when nothing left the phone. */
describe('the weekly card on a phone', () => {
  it('waits a week from when the device started counting', () => {
    expect(sendCardDue({ lastOut: null, since: null, snoozeUntil: null, now })).toBe(false);
    expect(sendCardDue({ lastOut: null, since: new Date(now - 6 * DAY).toISOString(), snoozeUntil: null, now })).toBe(false);
    expect(sendCardDue({ lastOut: null, since: new Date(now - 7 * DAY).toISOString(), snoozeUntil: null, now })).toBe(true);
  });
  it('stays away for 7 days after a backup, and while put off', () => {
    const since = new Date(now - 60 * DAY).toISOString();
    expect(sendCardDue({ lastOut: new Date(now - 3 * DAY).toISOString(), since, snoozeUntil: null, now })).toBe(false);
    expect(sendCardDue({ lastOut: new Date(now - 8 * DAY).toISOString(), since, snoozeUntil: null, now })).toBe(true);
    expect(sendCardDue({ lastOut: null, since, snoozeUntil: new Date(now + DAY).toISOString(), now })).toBe(false);
    expect(sendCardDue({ lastOut: null, since, snoozeUntil: new Date(now - 1).toISOString(), now })).toBe(true);
  });
});
