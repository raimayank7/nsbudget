import { describe, expect, it } from 'vitest';
import { brandOf } from '../src/data/brands';
import { KIND_GROUPS, kindOf, KINDS, pickedName } from '../src/ui/kinds';

describe('kinds of savings and investments', () => {
  it('every kind in the lists exists once, with a tip and a title', () => {
    for (const type of ['savings', 'investment'] as const) {
      const ids = KIND_GROUPS[type].flatMap((g) => g.ids);
      expect(new Set(ids).size).toBe(ids.length);
      for (const id of ids) {
        const k = kindOf(id, type)!;
        expect(k, id).toBeTruthy();
        expect(k.tip.length).toBeGreaterThan(20);
        expect(k.title).toBeTruthy();
      }
    }
    expect(KINDS.length).toBe(KIND_GROUPS.savings.flatMap((g) => g.ids).length + KIND_GROUPS.investment.flatMap((g) => g.ids).length);
    expect(kindOf('other', 'investment')).toBeUndefined();
  });

  it('a pick makes a clear name and keeps what was typed', () => {
    const lic = kindOf('lic', 'investment')!;
    expect(pickedName(lic, 'LIC', '')).toBe('LIC policy');
    expect(pickedName(lic, 'LIC', 'Jeevan Anand 123')).toBe('LIC Jeevan Anand 123');
    expect(pickedName(kindOf('fd', 'savings')!, 'State Bank of India', '')).toBe('State Bank of India FD');
    expect(pickedName(kindOf('nps', 'investment')!, 'NPS Tier I', 'whatever')).toBe('NPS Tier I');
  });

  it('locks long-term savings and policies, not funds or shares', () => {
    expect(kindOf('ppf', 'savings')!.locked).toBe(true);
    expect(kindOf('lic', 'investment')!.locked).toBe(true);
    expect(kindOf('mf', 'investment')!.locked).toBe(false);
    expect(kindOf('shares', 'investment')!.locked).toBe(false);
  });
});

describe('a group company never gets the bank logo', () => {
  it('insurers, fund houses and brokers of a bank group show no logo', () => {
    for (const n of ['SBI Life policy', 'HDFC Life ULIP', 'ICICI Prudential Life', 'Axis Max Life', 'Kotak Life', 'PNB MetLife', 'Tata AIA',
      'SBI Mutual Fund SIP', 'HDFC Securities shares', 'ICICI Direct', 'Kotak Securities']) expect(brandOf(n), n).toBeUndefined();
  });
  it('the banks themselves still get theirs', () => {
    expect(brandOf('SBI FD')?.name).toBe('State Bank of India');
    expect(brandOf('HDFC Bank RD')?.name).toBe('HDFC Bank');
    expect(brandOf('Kotak Mahindra Bank PPF')?.name).toBe('Kotak Mahindra Bank');
    expect(brandOf('Zerodha shares')?.name).toBe('Zerodha');
  });
});
