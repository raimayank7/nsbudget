import { describe, expect, it } from 'vitest';
import { random, toHex } from '../shared/bytes';
import { BadCode, decodeCode, encodeCode, ip6Bytes, usable, type Code } from '../shared/code';
import { BadMessage, isEntry, isSave, newId, readMessage, realDate } from '../shared/protocol';
import { checkCode } from '../shared/session';
import { newRev } from '../src/core/db';

/* The Companion's shared part. It is kept unchanged until the Companion is joined to the new budget rules. */

const fp = 'ab'.repeat(32);
const offer: Code = {
  kind: 'offer', ufrag: 'aB3+', pwd: 'abcdefghijklmnopqrstuv12', fingerprint: fp,
  candidates: [{ address: '192.168.1.20', port: 50123 }, { address: '0f3b1c2d-1111-4222-8333-abcdefabcdef.local', port: 9 }, { address: '2001:db8::1', port: 65535 }],
};

describe('codes', () => {
  it('come back the same', () => {
    const r = decodeCode(encodeCode(offer));
    expect(r).toEqual({ ...offer, candidates: [offer.candidates[0], offer.candidates[1], { address: '2001:0db8:0000:0000:0000:0000:0000:0001', port: 65535 }] });
    const t: Code = { kind: 'trusted', ufrag: 'abcd', pwd: 'x'.repeat(24), pairId: '0123456789abcdef', candidates: [offer.candidates[0]!] };
    expect(decodeCode(' ' + encodeCode(t).replace(/(.{20})/g, '$1\n'))).toEqual(t);
  });
  it('find every single changed letter', () => {
    const c = encodeCode(offer);
    for (let i = 0; i < c.length; i++) {
      const x = c[i] === 'A' ? 'B' : 'A';
      const changed = c.slice(0, i) + x + c.slice(i + 1);
      let same = false;
      try {
        same = JSON.stringify(decodeCode(changed)) === JSON.stringify(decodeCode(c));
      } catch (e) {
        expect(e).toBeInstanceOf(BadCode);
        continue;
      }
      expect(same).toBe(true); /* only spare bits in the last letter may change nothing */
      expect(i).toBe(c.length - 1);
    }
  });
  it('refuse cut, long and unsafe codes', () => {
    const c = encodeCode(offer);
    for (let n = 0; n < c.length - 1; n++) expect(() => decodeCode(c.slice(0, n))).toThrow(BadCode);
    expect(() => decodeCode('NSB1.' + 'A'.repeat(2000))).toThrow(BadCode);
    expect(() => encodeCode({ ...offer, ufrag: 'a\r\na=x:1' } as Code)).toThrow();
    expect(() => encodeCode({ ...offer, pwd: 'has space has space has' } as Code)).toThrow();
  });
  it('keep only addresses we can use', () => {
    expect(usable([{ address: 'fe80::1%eth0', port: 5 }, { address: '1.2.3.4', port: 0 }, { address: '1.2.3.400', port: 5 }, { address: 'evil.example', port: 5 }, { address: '10.0.0.1', port: 5 }, { address: '10.0.0.1', port: 5 }])).toEqual([{ address: '10.0.0.1', port: 5 }]);
    expect(ip6Bytes('1:2:3')).toBeNull();
    expect(ip6Bytes('1::2::3')).toBeNull();
    expect(toHex(ip6Bytes('::')!)).toBe('0'.repeat(32));
  });
});

describe('check code', () => {
  it('changes if any part changes', async () => {
    const a = random(32), b = random(32);
    const base = await checkCode(a, b, fp, 'cd'.repeat(32));
    expect(base).toMatch(/^\d{3} \d{3}$/);
    expect(await checkCode(a, b, fp, 'cd'.repeat(32))).toBe(base);
    const others = await Promise.all([checkCode(b, a, fp, 'cd'.repeat(32)), checkCode(a, random(32), fp, 'cd'.repeat(32)), checkCode(a, b, 'cd'.repeat(32), fp)]);
    expect(others.filter((x) => x === base).length).toBeLessThan(2);
  });
});

describe('messages', () => {
  const entry = { id: newId(), rev: newRev(), date: '2026-11-30', from: 'cash', to: 'groceries', paise: 100, note: 'ok', deleted: false };
  it('accept only the exact allowed details', () => {
    expect(readMessage(JSON.stringify({ t: 'changed', entry }))).toEqual({ t: 'changed', entry });
    for (const bad of [null, 1, 'x', '{}', '[]', '{"t":"restore"}', '{"t":"__proto__"}', '{"t":"constructor"}', '{"t":"ping","n":-1}', '{"t":"ping","n":1,"x":1}', '{"t":"ping","n":"1"}', 'x'.repeat(200_000),
      JSON.stringify({ t: 'changed', entry: { ...entry, paise: 1.5 } }), JSON.stringify({ t: 'changed', entry: { ...entry, to: 'cash' } }), JSON.stringify({ t: 'changed', entry: { ...entry, date: '2026-02-30' } })]) {
      expect(() => readMessage(bad)).toThrow(BadMessage);
    }
  });
  it('check dates, amounts and saves', () => {
    expect([realDate('2028-02-29'), realDate('2027-02-29'), realDate('1899-12-31'), realDate('2026-1-1')]).toEqual([true, false, false, false]);
    expect(isEntry({ ...entry, paise: 0 })).toBe(false);
    expect(isEntry({ ...entry, note: 'x'.repeat(501) })).toBe(false);
    expect(isSave({ op: 'wipe', saveId: 'a', id: 'b' })).toBe(false);
    expect(isSave({ op: 'toString' })).toBe(false);
  });
});
