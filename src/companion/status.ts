/* A short status for the other screens. The rest of the Companion part loads only when someone opens it. */
let peer = '';
const listeners = new Set<() => void>();
export const connectedTo = (): string => peer;
export function onStatus(f: () => void): () => void {
  listeners.add(f);
  return () => listeners.delete(f);
}
/* The Disconnect button on every screen calls the service's stop, which registers itself here. */
let stopper: (() => void) | null = null;
export const setStopper = (f: () => void): void => void (stopper = f);
export const disconnect = (): void => stopper?.();
export function setConnected(name: string): void {
  peer = name;
  listeners.forEach((f) => f());
}
