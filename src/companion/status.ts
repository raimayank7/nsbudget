/* A short status for the other screens. The rest of the Companion part loads only when someone opens it. */
let peer = '';
const listeners = new Set<() => void>();
export const connectedTo = (): string => peer;
export function onStatus(f: () => void): () => void {
  listeners.add(f);
  return () => listeners.delete(f);
}
export function setConnected(name: string): void {
  peer = name;
  listeners.forEach((f) => f());
}
