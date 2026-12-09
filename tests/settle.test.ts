/* Settle up (E7). Amounts in paise. */
import { describe, expect, it } from 'vitest';
import { askText, settleUp } from '../src/core/settle';

const m = (n: number) => '₹' + (n / 100).toFixed(2);

describe('settle up', () => {
  it('one figure per person, lent less borrowed, biggest first; settled people left out', () => {
    const p = settleUp([
      { id: 'a', name: 'Ravi', type: 'lent', left: 1_200_00 }, { id: 'b', name: 'Ravi (borrowed)', type: 'borrowed', left: 200_00 },
      { id: 'c', name: 'Asha', type: 'lent', left: 300_00 }, { id: 'd', name: 'Meena', type: 'borrowed', left: 2_000_00 }, { id: 'e', name: 'Old friend', type: 'lent', left: 0 },
    ]);
    expect(p.map((x) => [x.name, x.net])).toEqual([['Meena', -2_000_00], ['Ravi', 1_000_00], ['Asha', 300_00]]);
    expect(p[1]!.accounts).toEqual(['a', 'b']);
  });
  it('the message has the amount and a UPI link with it', () => {
    const [ravi] = settleUp([{ id: 'a', name: 'Ravi', type: 'lent', left: 1_200_00 }, { id: 'b', name: 'Ravi', type: 'borrowed', left: 200_00 }]);
    const t = askText(ravi!, { name: 'Asha Rai', upi: 'asha.rai@oksbi' }, m);
    expect(t).toContain('₹1000.00 is pending');
    expect(t).toContain('less ₹200.00 I owe you');
    expect(t).toContain('upi://pay?pa=asha.rai%40oksbi&pn=Asha%20Rai&cu=INR&am=1000.00&tn=Shared%20bills');
    expect(askText(ravi!, null, m)).not.toContain('upi://');
  });
});
