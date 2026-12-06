import { describe, expect, it } from 'vitest';
import { amountHelp } from '../src/ui/entry';

describe('the amount message follows the currency', () => {
  it('shows paise for rupees, none for yen, three decimals for dinars', () => {
    expect(amountHelp('amount', 'INR')).toContain('1,250.50');
    expect(amountHelp('amount', 'JPY')).toContain('whole number');
    expect(amountHelp('amount', 'JPY')).not.toContain('.50');
    expect(amountHelp('amount', 'KWD')).toContain('1,250.500');
  });
});
