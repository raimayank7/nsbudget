/* Third set of optional tools (23 Dec 2026): the sums behind Committee, Gas cylinder, Meter readings, Lent things, Function
   planner and Medicine refills, and the data rules of the six new kinds. */
import { describe, expect, it } from 'vitest';
import { isExtraFields, usesOf, type Committee, type Cylinder, type FunctionPlan, type Lent, type Medicine, type Meter } from '../src/core/extras';
import {
  committeeDue, committeeMonths, committeeMyTurn, committeePot, cylinderBookNow, cylinderDays, cylinderNext, eventDue, eventTotals, lentLeft, medicineDays,
  medicineLeft, meterDue, meterHigh, meterUse,
} from '../src/ui/toolsHome';

const bc = (o: Partial<Committee> = {}): Committee => ({ name: 'Office BC', members: 10, share: 200000, start: '2026-06', turns: [], paid: [], mine: '', got: '', note: '', ...o });
const gas = (o: Partial<Cylinder> = {}): Cylinder => ({ name: 'Gas', price: 85000, lead: 3, booked: '', deliveries: [], ...o });
const meter = (o: Partial<Meter> = {}): Meter => ({ name: 'Electricity', unit: 'units', day: 1, readings: [], ...o });
const lent = (o: Partial<Lent> = {}): Lent => ({ thing: 'Ladder', person: 'Ravi', dir: 'lent', on: '2026-12-01', by: '', back: '', note: '', ...o });
const fn = (o: Partial<FunctionPlan> = {}): FunctionPlan => ({ name: 'Wedding', date: '2027-02-10', plan: 0, guests: 0, vendors: [], ...o });
const med = (o: Partial<Medicine> = {}): Medicine => ({ name: 'Metformin', forWho: 'Papa', left: 30, perDay: '2', counted: '2026-12-20', warn: 5, price: 0, note: '', ...o });

describe('Committee', () => {
  it('runs one month a member and the pot is every share', () => {
    const ms = committeeMonths(bc());
    expect(ms.length).toBe(10);
    expect(ms[0]).toBe('2026-06');
    expect(ms[9]).toBe('2027-03');
    expect(committeePot(bc())).toBe(2000000);
  });
  it('the share is due this month until marked paid, and not before or after the committee', () => {
    expect(committeeDue(bc(), '2026-12-05')).toBe('2026-12');
    expect(committeeDue(bc({ paid: ['2026-12'] }), '2026-12-05')).toBeNull();
    expect(committeeDue(bc(), '2026-05-20')).toBeNull();
    expect(committeeDue(bc(), '2027-04-01')).toBeNull();
  });
  it('my turn shows in my month until the pot is received', () => {
    expect(committeeMyTurn(bc({ mine: '2026-12' }), '2026-12-10')).toBe(true);
    expect(committeeMyTurn(bc({ mine: '2026-12', got: '2026-12' }), '2026-12-10')).toBe(false);
    expect(committeeMyTurn(bc({ mine: '2027-01' }), '2026-12-10')).toBe(false);
  });
});

describe('Gas cylinder', () => {
  const g = gas({ deliveries: [{ d: '2026-09-01', amt: 85000 }, { d: '2026-10-11', amt: 85000 }, { d: '2026-11-20', amt: 85000 }] });
  it('learns how long one lasts from the gaps between deliveries', () => {
    expect(cylinderDays(gas({ deliveries: [{ d: '2026-09-01', amt: 0 }] }))).toBeNull();
    expect(cylinderDays(g)).toBe(40);
  });
  it('tells when to book: lead days before it runs out, until it is booked', () => {
    expect(cylinderNext(g)).toEqual({ empty: '2026-12-30', bookBy: '2026-12-27', booked: false });
    expect(cylinderBookNow(g, '2026-12-26')).toBe(false);
    expect(cylinderBookNow(g, '2026-12-27')).toBe(true);
    expect(cylinderBookNow({ ...g, booked: '2026-12-27' }, '2026-12-28')).toBe(false);
  });
  it('a booking from before the last delivery does not count', () => {
    expect(cylinderNext({ ...g, booked: '2026-11-15' })!.booked).toBe(false);
  });
});

describe('Meter readings', () => {
  const m = meter({ readings: [{ d: '2026-09-01', r: 1000 }, { d: '2026-10-01', r: 1150 }, { d: '2026-11-01', r: 1305 }, { d: '2026-12-01', r: 1600 }] });
  it('works out units between readings', () => {
    const u = meterUse(m);
    expect(u.map((x) => x.units)).toEqual([150, 155, 295]);
    expect(u[0]!.perDay).toBe(5);
  });
  it('a lower reading (new meter) starts afresh', () => {
    expect(meterUse(meter({ readings: [{ d: '2026-09-01', r: 5000 }, { d: '2026-10-01', r: 20 }, { d: '2026-11-01', r: 170 }] })).map((x) => x.units)).toEqual([150]);
  });
  it('warns when use goes up a lot', () => {
    expect(meterHigh(m)).toBe(97);   // 295 units in 30 days against 5 a day
    expect(meterHigh(meter({ readings: m.readings.slice(0, 3) }))).toBeNull();
  });
  it('reading day comes once a month until a reading is saved', () => {
    expect(meterDue(m, '2026-12-15')).toBe(false);
    expect(meterDue(m, '2027-01-01')).toBe(true);
    expect(meterDue(meter({ day: 20 }), '2027-01-10')).toBe(false);
    expect(meterDue(meter({ day: 31 }), '2027-02-28')).toBe(true);
  });
});

describe('Lent things', () => {
  it('days until it should come back, nothing once it is back', () => {
    expect(lentLeft(lent({ by: '2026-12-10' }), '2026-12-08')).toBe(2);
    expect(lentLeft(lent({ by: '2026-12-10' }), '2026-12-12')).toBe(-2);
    expect(lentLeft(lent({ by: '2026-12-10', back: '2026-12-09' }), '2026-12-12')).toBeNull();
    expect(lentLeft(lent(), '2026-12-12')).toBeNull();
  });
});

describe('Function planner', () => {
  const f = fn({ vendors: [{ name: 'Caterer', what: '', cost: 20000000, paid: 5000000, due: '2027-02-05' }, { name: 'Tent', what: '', cost: 6000000, paid: 6000000, due: '' }] });
  it('adds up cost, paid and still to pay', () => {
    expect(eventTotals(f)).toEqual({ cost: 26000000, paid: 11000000, left: 15000000 });
  });
  it('shows a vendor a week before the rest is due', () => {
    expect(eventDue(f, '2027-01-28').length).toBe(0);
    expect(eventDue(f, '2027-01-29').map((v) => v.name)).toEqual(['Caterer']);
  });
});

describe('Medicine refills', () => {
  it('counts tablets down by the dose each day', () => {
    expect(medicineLeft(med(), '2026-12-25')).toBe(20);
    expect(medicineDays(med(), '2026-12-25')).toBe(10);
    expect(medicineDays(med({ perDay: '0.5', left: 10 }), '2026-12-20')).toBe(20);
    expect(medicineLeft(med(), '2027-02-01')).toBe(0);
  });
});

describe('data rules', () => {
  const ok = (kind: string, data: unknown) => isExtraFields({ kind, data } as never);
  it('accepts good records and refuses bad ones', () => {
    expect(ok('committee', bc())).toBe(true);
    expect(ok('committee', bc({ members: 1 }))).toBe(false);
    expect(ok('committee', bc({ mine: '2026-13' }))).toBe(false);
    expect(ok('cylinder', gas())).toBe(true);
    expect(ok('meter', meter({ readings: [{ d: '2026-12-01', r: 120 }] }))).toBe(true);
    expect(ok('meter', meter({ day: 32 }))).toBe(false);
    expect(ok('lent', lent())).toBe(true);
    expect(ok('lent', lent({ by: '2026-11-01' }))).toBe(false);
    expect(ok('lent', lent({ dir: 'given' as never }))).toBe(false);
    expect(ok('event', fn())).toBe(true);
    expect(ok('event', fn({ vendors: [{ name: 'Band', what: '', cost: 100, paid: 200, due: '' }] }))).toBe(false);
    expect(ok('medicine', med())).toBe(true);
    expect(ok('medicine', med({ perDay: '0' }))).toBe(false);
  });
  it('never stop an account from going to Trash', () => {
    expect(usesOf({ kind: 'committee', data: bc() } as never)).toEqual([]);
    expect(usesOf({ kind: 'medicine', data: med() } as never)).toEqual([]);
  });
});
