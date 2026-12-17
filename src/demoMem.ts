/* The demo with made-up entries (review 17 Dec 2026, owner: "Build the demo mode too"). This file must load first on the demo
   page: it points the budget's database and the browser storage the app uses at this page's memory, so nothing of the demo is
   written to the device. Closing or reloading the tab forgets it. */
import Dexie from 'dexie';
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';

const idb = new IDBFactory();
Dexie.dependencies = { indexedDB: idb, IDBKeyRange } as unknown as typeof Dexie.dependencies;

class MemoryStorage {
  private map = new Map<string, string>();
  get length(): number { return this.map.size; }
  key(i: number): string | null { return [...this.map.keys()][i] ?? null; }
  getItem(k: string): string | null { return this.map.get(String(k)) ?? null; }
  setItem(k: string, v: string): void { this.map.set(String(k), String(v)); }
  removeItem(k: string): void { this.map.delete(String(k)); }
  clear(): void { this.map.clear(); }
}
const keep = (name: string, value: unknown): void => { Object.defineProperty(window, name, { value, configurable: true }); };
keep('localStorage', new MemoryStorage());
keep('indexedDB', idb);
(globalThis as { NSB_DEMO?: boolean }).NSB_DEMO = true;
