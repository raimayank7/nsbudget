import { describe, expect, it } from 'vitest';
import { fromB64Url, toB64Url, toHex } from '../shared/bytes';
import { encodeCode, type PairCode } from '../shared/code';
import { closeBox, decodeScan, encodeScan, newSeed, openBox, pairKeys, readAnswer, readOffer, SCAN } from '../shared/pairing';

const code = (kind: 'offer' | 'answer', port = 5000): PairCode => ({ kind, ufrag: 'abcd', pwd: 'p'.repeat(22), fingerprint: 'ab'.repeat(32), candidates: [{ address: '192.168.1.5', port }] });
const OFFER = encodeCode(code('offer'));
const ANSWER = encodeCode(code('answer'));

describe('the scanned code and its encrypted reply', () => {
  it('keeps the code short, and reads it back the same', () => {
    const seed = newSeed();
    const text = encodeScan(seed, OFFER);
    expect(text.length).toBeLessThan(OFFER.length + 30);
    const back = decodeScan(`  ${text.slice(0, 30)}\n${text.slice(30)} `);
    expect(toHex(back.seed)).toBe(toHex(seed));
    expect(back.offer).toBe(OFFER);
  });

  it('gives both devices the same room and keys, so the reply opens', async () => {
    const seed = newSeed();
    const a = await pairKeys(seed, OFFER);
    const b = await pairKeys(decodeScan(encodeScan(seed, OFFER)).seed, OFFER);
    expect(a.room).toMatch(/^[0-9a-f]{32}$/);
    expect(a.room).toBe(b.room);
    const box = await closeBox(b, ANSWER);
    expect(box).not.toContain(ANSWER.slice(5, 25));
    expect(await openBox(a, box)).toEqual(code('answer'));
    expect(await closeBox(b, ANSWER)).not.toBe(box);
    expect([a.box.extractable, a.proof.extractable]).toEqual([false, false]);
    const sign = async (k: CryptoKey): Promise<string> => toHex(new Uint8Array(await crypto.subtle.sign('HMAC', k, new Uint8Array(4))));
    expect(await sign(a.proof)).toBe(await sign(b.proof));
  });

  it('gives different keys when the seed or the computer details are different', async () => {
    const seed = newSeed();
    const a = await pairKeys(seed, OFFER);
    const box = await closeBox(a, ANSWER);
    for (const other of [await pairKeys(newSeed(), OFFER), await pairKeys(seed, encodeCode(code('offer', 5001)))]) {
      expect(other.room).not.toBe(a.room);
      await expect(openBox(other, box)).rejects.toThrow('changed or damaged');
    }
  });

  it('refuses a reply that was changed in any place, cut short, or is not an answer', async () => {
    const keys = await pairKeys(newSeed(), OFFER);
    const box = fromB64Url(await closeBox(keys, ANSWER));
    for (let i = 0; i < box.length; i++) {
      const bad = box.slice();
      bad[i]! ^= 1;
      await expect(openBox(keys, toB64Url(bad))).rejects.toThrow('changed or damaged');
    }
    for (const n of [0, 5, 12, 20, box.length - 1]) await expect(openBox(keys, toB64Url(box.slice(0, n)))).rejects.toThrow();
    await expect(openBox(keys, '!!!')).rejects.toThrow();
    await expect(openBox(keys, await closeBox(keys, OFFER))).rejects.toThrow('not a phone');
  });

  it('refuses damaged, wrong or very long codes', () => {
    const good = encodeScan(newSeed(), OFFER);
    const body = OFFER.slice(5);
    for (const bad of ['', 'hello', OFFER, SCAN, SCAN + body, SCAN + 'AAAA.' + body, good + '.x', good + 'A', good.slice(0, -3), SCAN + '%%%.' + body, good + 'A'.repeat(2000), encodeScan(newSeed(), ANSWER)]) {
      expect(() => decodeScan(bad), bad.slice(0, 40)).toThrow();
    }
    expect(() => readOffer(ANSWER)).toThrow();
    expect(() => readAnswer(OFFER)).toThrow();
  });
});
