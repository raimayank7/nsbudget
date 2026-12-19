import { describe, expect, it } from 'vitest';
import { isLook, MAX_LOOK, readLook } from '../src/core/look';
import { isAccountFields } from '../src/core/model';
import { LOOK_ICONS } from '../src/ui/icons';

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
    for (const k of Object.keys(LOOK_ICONS)) expect(isLook(`i:${k}:1`), k).toBe(true);
  });
});
