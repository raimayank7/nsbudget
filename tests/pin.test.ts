import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../src/core/db';
import { getPin, newRecovery, newRecoveryCode, setPin, tryPin, tryRecovery, waitLeft } from '../src/core/pin';

beforeEach(async () => { await Promise.all(db.tables.map((t) => t.clear())); });

describe('screen lock (PIN) and its recovery code', () => {
  it('makes a recovery code of 16 letters in 4 groups', () => {
    const c = newRecoveryCode();
    expect(c).toMatch(/^[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/);
    expect(newRecoveryCode()).not.toBe(c);
  });

  it('works without any backup password: the PIN opens, a wrong one does not', async () => {
    await setPin('4826', 5, newRecoveryCode());
    expect((await tryPin('1111')).ok).toBe(false);
    expect((await tryPin('4826')).ok).toBe(true);
  });

  it('the recovery code removes the PIN; typed in small letters or without dashes it still counts', async () => {
    const code = newRecoveryCode();
    await setPin('4826', 5, code);
    expect((await tryRecovery('AAAA-AAAA-AAAA-AAAA')).ok).toBe(false);
    expect(await getPin()).not.toBeNull();
    expect((await tryRecovery(' ' + code.toLowerCase().replace(/-/g, '') + ' ')).ok).toBe(true);
    expect(await getPin()).toBeNull();
  });

  it('changing the PIN keeps the code; a new code replaces the old one', async () => {
    const first = newRecoveryCode();
    await setPin('4826', 5, first);
    await setPin('7391', 5);
    expect((await tryPin('7391')).ok).toBe(true);
    const second = newRecoveryCode();
    await newRecovery(second);
    expect((await tryRecovery(first)).ok).toBe(false);
    expect((await tryRecovery(second)).ok).toBe(true);
  });

  it('wrong recovery codes count like wrong PINs: after 5 the app makes you wait', async () => {
    await setPin('4826', 5, newRecoveryCode());
    for (let i = 0; i < 5; i++) await tryRecovery('BBBB-BBBB-BBBB-BBBB');
    expect(await waitLeft()).toBeGreaterThan(0);
    expect((await tryPin('4826')).ok).toBe(false);
  }, 30000);
});
