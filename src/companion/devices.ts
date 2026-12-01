/* Trusted Companions, kept only on this device. They are in their own database, so they are never in the budget or its backups. */
import Dexie, { type EntityTable } from 'dexie';
import type { Access } from '../../shared/protocol';

export type Device = {
  pairId: string; name: string; access: Access; secret: CryptoKey; certificate: RTCCertificate; peerFingerprint: string;
  made: number; used: number; expires: number;
};

class DeviceDb extends Dexie {
  devices!: EntityTable<Device, 'pairId'>;

  constructor() {
    super('nsbudget-devices', { chromeTransactionDurability: 'strict' });
    this.version(1).stores({ devices: 'pairId' });
  }
}
const db = new DeviceDb();

const usable = (d: Device | undefined): d is Device => !!d && d.expires > Date.now();

export async function listDevices(): Promise<Device[]> {
  const all = await db.devices.toArray();
  await db.devices.bulkDelete(all.filter((d) => d.expires <= Date.now()).map((d) => d.pairId));
  return all.filter(usable).sort((a, b) => b.used - a.used);
}

export async function getDevice(pairId: string): Promise<Device | null> {
  const d = await db.devices.get(pairId);
  return usable(d) ? d : null;
}

export const addDevice = async (d: Device): Promise<void> => void (await db.devices.put(d));
export const removeDevice = (pairId: string): Promise<void> => db.devices.delete(pairId);
export const removeAllDevices = (): Promise<void> => db.devices.clear();

/* Never use update() or modify() here. Dexie then copies the record and turns its RTCCertificate into a plain object,
   so one scan stops working. Read the whole record and put it back. */
export async function changeDevice(pairId: string, p: Partial<Pick<Device, 'name' | 'access' | 'used'>>): Promise<void> {
  await db.transaction('rw', db.devices, async () => {
    const d = await db.devices.get(pairId);
    if (d) await db.devices.put({ ...d, ...p });
  });
}
