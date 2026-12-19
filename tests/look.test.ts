import { describe, expect, it } from 'vitest';
import { isLook, MAX_LOOK, readLook } from '../src/core/look';
import { isAccountFields } from '../src/core/model';
import { findIcons, SECTORS } from '../src/ui/lookIcons';

const base = { name: 'Rent', type: 'expense', currency: 'INR', from: '', locked: false, hidden: false, note: '' };
const png = 'data:image/png;base64,iVBORw0KGgo=';

describe("a person's own logo or icon", () => {
  it('reads icons and pictures', () => {
    expect(readLook('i:home:3')).toEqual({ icon: 'home', colour: 3 });
    expect(readLook('p:w:' + png)).toEqual({ shape: 'w', src: png });
  });
  it('refuses anything else, such as SVG, web addresses and oversized pictures', () => {
    for (const v of ['', 'i:home:9', 'i:Home:1', 'p:x:' + png, 'p:l:https://example.com/a.png', 'p:l:data:image/svg+xml;base64,PHN2Zz4=', 'p:l:data:text/html;base64,PGI+', 'p:l:' + png + '" onerror="x',
      'p:l:data:image/png;base64,' + 'A'.repeat(MAX_LOOK)]) expect(isLook(v), v.slice(0, 40)).toBe(false);
  });
  it('an account works with and without one', () => {
    expect(isAccountFields(base)).toBe(true);
    expect(isAccountFields({ ...base, look: 'i:home:1' })).toBe(true);
    expect(isAccountFields({ ...base, look: 'p:l:javascript:alert(1)' })).toBe(false);
  });
  it('every icon has a key that can be saved', () => {
    const rows = SECTORS.flatMap(([, r]) => r);
    for (const [k] of rows) expect(isLook(`i:${k}:1`), k).toBe(true);
    expect(new Set(rows.map((r) => r[0])).size).toBe(rows.length);
    expect(rows.length).toBeGreaterThan(280);
  });
  it('search finds icons by everyday words, English and Hindi', () => {
    const first = (t: string): string[] => findIcons(t).flatMap(([, r]) => r.map((x) => x[2]));
    for (const [t, l] of [['petrol', 'Petrol'], ['doodh', 'Milk'], ['bijli', 'Electricity'], ['dawai', 'Medicine'], ['school fees', 'School'], ['kirana', 'Groceries'], ['lic', 'Insurance']]) expect(first(t!), t).toContain(l);
    expect(findIcons('zzzz')).toEqual([]);
  });
});
