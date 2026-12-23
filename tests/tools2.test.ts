/* More optional tools (23 Dec 2026): the sums behind House help, Rent register, Vehicle log, Pocket money and the Daily register's
   bill line on Home, and the data rules of the six new kinds. */
import { describe, expect, it } from 'vitest';
import { isExtraFields, usesOf, type Pocket, type Register, type Staff, type Tenant, type Vehicle } from '../src/core/extras';
import { mileage, pocketBalance, pocketDue, registerBillDue, rentDue, serviceDue, staffDue, staffMonth, warrantyLeft } from '../src/ui/toolsHome';

const staff = (o: Partial<Staff> = {}): Staff => ({ name: 'Sunita', role: 'Maid', pay: 600000, payDay: 1, offs: 2, start: '2026-01-01', left: '', leaves: [], advances: [], paid: [], account: '', ...o });

describe('House help', () => {
  it('cuts only leaves above the days off allowed, and takes off advances', () => {
    const m = staffMonth(staff({ leaves: ['2026-11-03', '2026-11-10', '2026-11-11', '2026-11-20'], advances: [{ d: '2026-11-15', amt: 100000, note: '' }] }), '2026-11');
    expect(m.leaves).toBe(4);
    expect(m.extra).toBe(2);
    expect(m.cut).toBe(40000);   // 6000 × 2 / 30 days
    expect(m.owed).toBe(600000 - 40000 - 100000);
  });
  it('never owes less than nothing', () => {
    expect(staffMonth(staff({ advances: [{ d: '2026-11-02', amt: 900000, note: '' }] }), '2026-11').owed).toBe(0);
  });
  it('the salary is due from pay day until it is marked paid', () => {
    const s = staff({ payDay: 7 });
    expect(staffDue(s, '2026-12-06')?.month).toBe('2026-11');
    expect(staffDue({ ...s, paid: [{ m: '2026-11', amt: 1 }] }, '2026-12-06')).toBeNull();
    expect(staffDue({ ...s, paid: [{ m: '2026-11', amt: 1 }] }, '2026-12-07')?.month).toBe('2026-12');
  });
  it('a pay day of 31 falls on the last day of a short month, and nothing is due after they left', () => {
    expect(staffDue(staff({ payDay: 31, paid: [{ m: '2026-10', amt: 1 }] }), '2026-11-30')?.month).toBe('2026-11');
    expect(staffDue(staff({ left: '2026-09-30' }), '2026-11-30')).toBeNull();
  });
});

describe('Rent register', () => {
  const t: Tenant = { name: 'Mr Rao', place: 'Flat 2', rent: 1500000, deposit: 3000000, dueDay: 5, start: '2026-09-01', end: '', paid: [{ m: '2026-09', amt: 1500000, d: '2026-09-05' }], account: '', note: '' };
  it('lists months whose rent day has come and that are not received', () => {
    expect(rentDue(t, '2026-11-04')).toEqual(['2026-10']);
    expect(rentDue(t, '2026-11-05')).toEqual(['2026-10', '2026-11']);
  });
  it('stops after the tenancy ends', () => {
    expect(rentDue({ ...t, end: '2026-10-31' }, '2026-12-20')).toEqual(['2026-10']);
  });
});

describe('Vehicle log', () => {
  const log = (d: string, what: 'fuel' | 'service', km: number, litres = ''): Vehicle['logs'][number] => ({ d, what, km, litres, amt: 0, note: '' });
  const v: Vehicle = { name: 'Activa', kind: 'scooter', number: '', serviceKm: 3000, serviceMonths: 6, account: '',
    logs: [log('2026-10-01', 'fuel', 10000, '5'), log('2026-10-10', 'fuel', 10250, '5'), log('2026-10-20', 'fuel', 10500, '5'), log('2026-09-01', 'service', 9000)] };
  it('works out km a litre from full fills', () => {
    expect(mileage(v)).toBe(50);
    expect(mileage({ ...v, logs: [v.logs[0]!] })).toBeNull();
  });
  it('counts the next service from the last one, by km and by months', () => {
    const s = serviceDue(v, '2026-12-01')!;
    expect(s.km).toBe(9000 + 3000 - 10500);
    expect(s.days).toBe(90);   // 1 March 2027
    expect(serviceDue({ ...v, serviceKm: 0, serviceMonths: 0 })).toBeNull();
  });
});

describe('Pocket money', () => {
  const p: Pocket = { name: 'Riya', allowance: 5000, every: 'week', start: '2026-12-01', moves: [] };
  it('is due on its day until it is given', () => {
    expect(pocketDue(p, '2026-12-09')).toBe('2026-12-08');
    expect(pocketDue({ ...p, moves: [{ d: '2026-12-08', amt: 5000, note: 'Pocket money' }] }, '2026-12-09')).toBeNull();
    expect(pocketDue({ ...p, allowance: 0 }, '2026-12-09')).toBeNull();
  });
  it('the balance is what was given less what was spent', () => {
    expect(pocketBalance({ ...p, moves: [{ d: '2026-12-01', amt: 5000, note: '' }, { d: '2026-12-02', amt: -1200, note: 'toy' }] })).toBe(3800);
  });
});

describe('Daily register on Home', () => {
  const r: Register = { name: 'Milk', unit: 'litre', qty: '1', rate: 6000, start: '2026-11-01', days: '0123456', account: '', marks: [], paid: [] };
  it('shows last month\'s bill until it is paid, and this month\'s on its last day', () => {
    expect(registerBillDue(r, '2026-11-15')).toBeNull();
    expect(registerBillDue(r, '2026-11-30')).toEqual({ month: '2026-11', amount: 30 * 6000 });
    expect(registerBillDue(r, '2026-12-05')).toEqual({ month: '2026-11', amount: 30 * 6000 });
    expect(registerBillDue({ ...r, paid: ['2026-11'] }, '2026-12-05')).toBeNull();
  });
});

describe('Data rules of the new kinds', () => {
  it('accepts good records and refuses broken ones', () => {
    expect(isExtraFields({ kind: 'shagun', data: { person: 'Mehta ji', side: 'gave', amount: 110000, gift: '', occasion: 'Wedding', date: '2026-12-01', note: '' } })).toBe(true);
    expect(isExtraFields({ kind: 'shagun', data: { person: 'Mehta ji', side: 'gave', amount: 0, gift: '', occasion: '', date: '2026-12-01', note: '' } })).toBe(false);
    expect(isExtraFields({ kind: 'warranty', data: { name: 'Fridge', bought: '2026-01-01', until: '2025-01-01', shop: '', price: 0, serial: '', service: '', note: '', entry: '' } })).toBe(false);
    expect(isExtraFields({ kind: 'staff', data: staff() })).toBe(true);
    expect(isExtraFields({ kind: 'staff', data: staff({ leaves: ['2026-11-03', '2026-11-03'] }) })).toBe(false);
    expect(isExtraFields({ kind: 'pocket', data: { name: 'Riya', allowance: 0, every: 'week', start: '2026-12-01', moves: [{ d: '2026-12-01', amt: 0, note: '' }] } })).toBe(false);
    expect(isExtraFields({ kind: 'vehicle', data: { name: 'Swift', kind: 'car', number: '', serviceKm: 0, serviceMonths: 0, logs: [{ d: '2026-12-01', what: 'fuel', km: 100, litres: 'x', amt: 0, note: '' }], account: '' } })).toBe(false);
  });
  it('never blocks an account from going to Trash', () => {
    expect(usesOf({ kind: 'staff', data: staff({ account: 'acc-1' }) })).toEqual([]);
  });
  it('a warranty counts its days left', () => {
    expect(warrantyLeft({ name: 'TV', bought: '2026-01-01', until: '2026-12-31', shop: '', price: 0, serial: '', service: '', note: '', entry: '' }, '2026-12-01')).toBe(30);
  });
});
