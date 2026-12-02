import { describe, expect, it } from 'vitest';
import { brandOf, findBrands } from '../src/data/brands';

describe('bank and app names', () => {
  it('finds the bank in an account name', () => {
    expect(brandOf('HDFC Bank savings')?.name).toBe('HDFC Bank');
    expect(brandOf('My SBI salary account')?.name).toBe('State Bank of India');
    expect(brandOf('J&K Bank current')?.name).toBe('Jammu & Kashmir Bank');
    expect(brandOf('Punjab and Sind Bank FD')?.name).toBe('Punjab & Sind Bank');
  });
  it('never mixes up banks with similar names', () => {
    expect(brandOf('Central Bank of India')?.name).toBe('Central Bank of India');
    expect(brandOf('State Bank of India')?.name).toBe('State Bank of India');
    expect(brandOf('Bank of India savings')?.name).toBe('Bank of India');
    expect(brandOf('South Indian Bank')?.name).toBe('South Indian Bank');
    expect(brandOf('Indian Overseas Bank')?.name).toBe('Indian Overseas Bank');
    expect(brandOf('Indian Bank')?.name).toBe('Indian Bank');
  });
  it('matches whole words only', () => {
    expect(brandOf('Savings')).toBeUndefined();
    expect(brandOf('Cash')).toBeUndefined();
    expect(brandOf('Sbin')).toBeUndefined();
    expect(brandOf('Axisbank')).toBeUndefined();
  });
  it('finds cards and everyday companies', () => {
    expect(brandOf('HDFC Bank Visa card')?.name).toBe('HDFC Bank');
    expect(brandOf('RuPay card')?.name).toBe('RuPay');
    expect(brandOf('Swiggy')?.name).toBe('Swiggy');
    expect(brandOf("McDonald's Sector 17")?.name).toBe("McDonald's");
    expect(brandOf('Google Pay wallet')?.name).toBe('Google Pay');
    expect(brandOf('Airtel Payments Bank')?.name).toBe('Airtel Payments Bank');
    expect(brandOf('Airtel broadband')?.name).toBe('Airtel');
    expect(brandOf('Apple orchard')).toBeUndefined();
  });
  it('suggests only banks, apps and cards for accounts', () => {
    expect(findBrands('swi')).toEqual([]);
  });
  it('suggests banks from a few letters', () => {
    expect(findBrands('ax')[0]?.name).toBe('Axis Bank');
    expect(findBrands('pay').map((x) => x.name)).toContain('Paytm');
    expect(findBrands('a')).toEqual([]);
  });
});
