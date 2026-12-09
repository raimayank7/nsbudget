/* Odd-charge alerts (E3). Amounts in paise. */
import { describe, expect, it } from 'vitest';
import { alertsOf } from '../src/core/alerts';
import { addDays } from '../src/core/extras';

let n = 0;
const spend = (date: string, cat: string, amount: number, payee = '') => ({ id: 'e' + String(++n).padStart(4, '0'), date, kind: 'expense', payee, lines: [{ account: cat, value: amount }, { account: 'bank', value: -amount }] });
const isExpense = (id: string) => id !== 'bank';
const isMoney = (id: string) => id === 'bank';
const names: Record<string, string> = { food: 'Food', fun: 'Fun', tv: 'TV' };
const run = (list: ReturnType<typeof spend>[], today: string) => alertsOf(list, today, (id) => names[id] ?? id, (x) => '₹' + x / 100, isExpense, isMoney, addDays);

describe('odd-charge alerts', () => {
  it('the same spend twice on one day', () => {
    const a = run([spend('2026-12-08', 'food', 450_00, 'Cafe'), spend('2026-12-08', 'food', 450_00, 'Cafe'), spend('2026-12-08', 'food', 90_00, 'Tea')], '2026-12-09');
    expect(a.filter((x) => x.kind === 'twice').map((x) => x.text)).toEqual(['Two spends of ₹450 at Cafe on the same day. If one was a mistake, move it to Trash.']);
  });
  it('one spend much bigger than usual', () => {
    const list = ['2026-10-01', '2026-10-08', '2026-10-15', '2026-10-22', '2026-11-01', '2026-11-08'].map((d) => spend(d, 'fun', 500_00));
    const a = run([...list, spend('2026-12-05', 'fun', 4_000_00, 'Concert')], '2026-12-09');
    expect(a.find((x) => x.kind === 'big')).toMatchObject({ title: 'Much bigger than usual', amount: 4_000_00 });
  });
  it('a new subscription, but not an old one', () => {
    const fresh = ['2026-10-03', '2026-11-03', '2026-12-03'].map((d) => spend(d, 'tv', 199_00, 'StreamBox'));
    const old = ['2025-12-02', '2026-01-02', '2026-02-02', '2026-03-02', '2026-04-02', '2026-05-02', '2026-06-02', '2026-07-02', '2026-08-02', '2026-09-02', '2026-10-02', '2026-11-02', '2026-12-02'].map((d) => spend(d, 'tv', 99_00, 'OldMusic'));
    const a = run([...fresh, ...old], '2026-12-09').filter((x) => x.kind === 'new');
    expect(a.map((x) => x.text.split(':')[0])).toEqual(['StreamBox']);
  });
  it('nothing odd, nothing shown', () => {
    expect(run([spend('2026-12-01', 'food', 100_00), spend('2026-12-02', 'food', 120_00)], '2026-12-09')).toEqual([]);
  });
});
