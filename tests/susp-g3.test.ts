/* Checks for faults fixed in the optional tools' sums (2 January 2027). */
import { describe, expect, it } from 'vitest';
import type { FunctionPlan, Medicine, Meter, Staff, Tenant, Vehicle } from '../src/core/extras';
import { eventTotals, medicineDays, meterHigh, mileage, rentDue, serviceDue, staffDue, staffMonth } from '../src/ui/toolsHome';

const staff = (o: Partial<Staff> = {}): Staff => ({ name: 'Sunita', role: '', pay: 600000, payDay: 1, offs: 31, start: '2026-01-01', left: '', leaves: [], advances: [], paid: [], account: '', ...o });
const log = (d: string, what: 'fuel' | 'service', km: number, litres = ''): Vehicle['logs'][number] => ({ d, what, km, litres, amt: 0, note: '' });
const car = (logs: Vehicle['logs'], o: Partial<Vehicle> = {}): Vehicle => ({ name: 'Car', kind: 'car', number: '', serviceKm: 3000, serviceMonths: 6, account: '', logs, ...o });

describe('house help', () => {
  it('takes the rest of a large advance off later months', () => {
    const s = staff({ advances: [{ d: '2026-10-05', amt: 1500000, note: '' }] });
    expect(staffMonth(s, '2026-10').owed).toBe(0);
    expect(staffMonth(s, '2026-11')).toMatchObject({ carried: 900000, owed: 0 });
    expect(staffMonth(s, '2026-12')).toMatchObject({ carried: 300000, owed: 300000 });
    expect(staffMonth(s, '2027-01').carried).toBe(0);
  });
  it('rounds the leave cut to a whole unit of the currency', () => {
    const s = staff({ pay: 100000, offs: 0, leaves: ['2026-11-02'] });
    expect(staffMonth(s, '2026-11', 'JPY').cut).toBe(3333);
    expect(staffMonth(s, '2026-11', 'KWD').cut).toBe(3000);
    expect(staffMonth(s, '2026-11').cut).toBe(3300);
  });
  it('does not ask for pay before the first working day', () => {
    const s = staff({ start: '2026-11-20', payDay: 5 });
    expect(staffDue(s, '2026-11-25')).toBeNull();
    expect(staffDue(s, '2026-11-30')?.month).toBe('2026-11');
  });
});

describe('rent', () => {
  const t: Tenant = { name: 'A', place: '', rent: 100, deposit: 0, dueDay: 5, start: '2026-09-10', end: '2026-11-02', paid: [], account: '', note: '' };
  it('lists nothing before the start, or for a rent day after the tenant left', () => {
    expect(rentDue(t, '2026-09-08')).toEqual([]);
    expect(rentDue(t, '2026-12-20')).toEqual(['2026-09', '2026-10']);
  });
});

describe('vehicle', () => {
  it('counts fuel written without km', () => {
    expect(mileage(car([log('2026-10-01', 'fuel', 1000, '10'), log('2026-10-05', 'fuel', 0, '5'), log('2026-10-09', 'fuel', 1300, '10')]))).toBe(20);
  });
  it('starts again after a fill without litres', () => {
    expect(mileage(car([log('2026-10-01', 'fuel', 1000, '10'), log('2026-10-05', 'fuel', 1200), log('2026-10-09', 'fuel', 1300, '10')]))).toBeNull();
  });
  it('does not fall back to an older service when the latest has no km', () => {
    const v = car([log('2026-01-01', 'service', 1000), log('2026-10-01', 'service', 0), log('2026-10-09', 'fuel', 9000, '5')]);
    expect(serviceDue(v, '2026-10-10')).toMatchObject({ km: null });
    expect(serviceDue({ ...v, serviceMonths: 0 })).toBeNull();
  });
});

describe('medicine, meter and function', () => {
  it('keeps a whole day with a dose such as 0.1', () => {
    const m: Medicine = { name: 'x', forWho: '', left: 1, perDay: '0.1', counted: '2026-12-01', warn: 5, price: 0, note: '' };
    expect(medicineDays(m, '2026-12-04')).toBe(7);
  });
  it('says nothing about high use after a new meter', () => {
    const m: Meter = { name: 'E', unit: 'u', day: 1, readings: [{ d: '2026-08-01', r: 0 }, { d: '2026-09-01', r: 100 }, { d: '2026-10-01', r: 200 }, { d: '2026-11-01', r: 600 }, { d: '2026-12-01', r: 5 }] };
    expect(meterHigh(m)).toBeNull();
  });
  it('does not let an overpaid vendor hide another', () => {
    const e: FunctionPlan = { name: 'w', date: '', plan: 0, guests: 0, vendors: [{ name: 'a', what: '', cost: 0, paid: 500, due: '' }, { name: 'b', what: '', cost: 800, paid: 0, due: '' }] };
    expect(eventTotals(e).left).toBe(800);
  });
});
