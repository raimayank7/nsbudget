/* Unlock with fingerprint or face (owner 6 Dec 2026), using the device's own screen lock through the browser (a passkey made only for
   this device). Nothing leaves the device: no server, no account. The PIN stays as the way in when the fingerprint does not work.
   The passkey's answer is checked here: the device said the person was verified, the signature fits the key saved when it was set up,
   and it signed this unlock's own random challenge. */
import { fromB64, random, toB64, toB64Url } from '../../shared/bytes';
import { getPin, type PinRow } from './pin';
import { setDevice } from './db';

export type Bio = { id: string; key: string; alg: number };

export async function bioAvailable(): Promise<boolean> {
  try {
    return !!window.PublicKeyCredential && (await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable());
  } catch {
    return false;
  }
}

const RP = (): { id: string; name: string } => ({ id: location.hostname, name: 'NSBudget' });

/* Makes the device passkey and keeps its id and public key with the PIN. */
export async function bioSetUp(): Promise<void> {
  const pin = await getPin();
  if (!pin) throw new Error('Set a PIN first.');
  const cred = (await navigator.credentials.create({
    publicKey: {
      rp: RP(), user: { id: random(16), name: 'NSBudget on this device', displayName: 'NSBudget' }, challenge: random(32),
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' },
      timeout: 60_000, attestation: 'none',
    },
  })) as PublicKeyCredential | null;
  if (!cred) throw new Error('No fingerprint or face was set up.');
  const r = cred.response as AuthenticatorAttestationResponse;
  const key = r.getPublicKey?.();
  const alg = r.getPublicKeyAlgorithm?.();
  if (!key || (alg !== -7 && alg !== -257)) throw new Error('This device cannot be used for fingerprint unlock here.');
  await setDevice('pin', { ...pin, bio: { id: toB64(new Uint8Array(cred.rawId)), key: toB64(new Uint8Array(key)), alg } } satisfies PinRow);
}

/* Plain words for what the device answered when setting up did not work (problem log of 12 Dec 2026: a cancelled or timed-out
   fingerprint prompt was shown as "That did not work" and kept as an app fault). Null = an unexpected fault, kept in the log. */
export function bioWords(e: unknown): string | null {
  const n = (e as { name?: string })?.name ?? '';
  if (n === 'NotAllowedError' || n === 'AbortError') return 'Fingerprint or face was not set up: it was cancelled, or the phone did not get an answer in time. Try again and touch the sensor (or look at the screen) when your phone asks. If the phone does not ask, check that a fingerprint, face or screen lock is set up in its settings.';
  if (n === 'InvalidStateError') return 'This phone already has a fingerprint key for NSBudget. Turn fingerprint unlock off, then on again.';
  if (n === 'NotSupportedError' || n === 'SecurityError') return 'This browser cannot use fingerprint or face unlock for NSBudget. Your PIN still works.';
  return null;
}

export async function bioOff(): Promise<void> {
  const pin = await getPin();
  if (pin?.bio) {
    const { bio: _, ...rest } = pin;
    await setDevice('pin', rest);
  }
}

/* A P-256 signature from a passkey is DER encoded; WebCrypto wants the two 32-byte numbers side by side. */
function derToRaw(der: Uint8Array): Uint8Array<ArrayBuffer> {
  let i = 2;
  const part = (): Uint8Array => {
    if (der[i] !== 2) throw new Error('bad signature');
    const len = der[i + 1]!;
    let v = der.slice(i + 2, i + 2 + len);
    i += 2 + len;
    while (v.length > 32 && v[0] === 0) v = v.slice(1);
    const out = new Uint8Array(32);
    out.set(v, 32 - v.length);
    return out;
  };
  const r = part(), t = part();
  const raw = new Uint8Array(new ArrayBuffer(64));
  raw.set(r);
  raw.set(t, 32);
  return raw;
}

/* Asks the device for the fingerprint or face. True only when the answer checks out. */
export async function bioCheck(): Promise<boolean> {
  const pin = await getPin();
  if (!pin?.bio) return false;
  const challenge = random(32);
  const got = (await navigator.credentials.get({
    publicKey: { challenge, rpId: RP().id, allowCredentials: [{ type: 'public-key', id: fromB64(pin.bio.id) }], userVerification: 'required', timeout: 60_000 },
  })) as PublicKeyCredential | null;
  if (!got) return false;
  const r = got.response as AuthenticatorAssertionResponse;
  const data = new Uint8Array(r.authenticatorData), client = new Uint8Array(r.clientDataJSON), sig = new Uint8Array(r.signature);
  const c = JSON.parse(new TextDecoder().decode(client)) as { type: string; challenge: string; origin: string };
  if (c.type !== 'webauthn.get' || c.challenge !== toB64Url(challenge) || c.origin !== location.origin) return false;
  if (!(data[32]! & 0x04)) return false;   /* the device verified the person (fingerprint, face or the phone's own lock) */
  const signed = new Uint8Array(data.length + 32);
  signed.set(data);
  signed.set(new Uint8Array(await crypto.subtle.digest('SHA-256', client)), data.length);
  const spki = fromB64(pin.bio.key);
  if (pin.bio.alg === -7) {
    const k = await crypto.subtle.importKey('spki', spki, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
    return crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, k, derToRaw(sig), signed);
  }
  const k = await crypto.subtle.importKey('spki', spki, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  return crypto.subtle.verify('RSASSA-PKCS1-v1_5', k, sig, signed);
}
