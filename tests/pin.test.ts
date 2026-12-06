import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { db, setDevice } from '../src/core/db';
import { getPin, newRecovery, newRecoveryCode, setPin, setPinManual, tryPin, tryRecovery, waitLeft } from '../src/core/pin';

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

  it('remembers the PIN length, learns it for an older PIN at the next unlock, and keeps the Open-yourself choice', async () => {
    await setPin('482613', 5);
    expect((await getPin())!.len).toBe(6);
    const { len, ...old } = (await getPin())!;   /* a PIN set before the length was kept */
    expect(len).toBe(6);
    await setDevice('pin', old);
    await tryPin('111111');
    expect((await getPin())!.len).toBeUndefined();
    await tryPin('482613');
    expect((await getPin())!.len).toBe(6);
    await setPinManual(true);
    await setPin('9172', 5);
    expect((await getPin())!.manual).toBe(true);
    await setPinManual(false);
    expect((await getPin())!.manual).toBe(false);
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
