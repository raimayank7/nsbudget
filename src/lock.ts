/* Only one NSBudget window can make changes at a time. The browser frees the lock when that window closes.
   Browsers without Web Locks (Firefox before 96, Safari before 15.4: older Android and iPhone; owner 11 Dec 2026: "every browser
   in the world") use a note in this site's storage instead: the window that holds it renews it every 2 seconds, and a note not
   renewed for 6 seconds (window closed or frozen) can be taken over. */
let held = false;

const KEY = 'nsbudget-window';
const RENEW_MS = 2000;
const STALE_MS = 6000;
type Note = { id: string; at: number };

function readNote(): Note | null {
  try {
    const n = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Note | null;
    return n && typeof n.id === 'string' && typeof n.at === 'number' ? n : null;
  } catch {
    return null;
  }
}

function noteLock(onLost: () => void): Promise<boolean> {
  const id = Math.random().toString(36).slice(2) + Date.now().toString(36);
  const now = Date.now();
  const other = readNote();
  if (other && now - other.at < STALE_MS) return Promise.resolve(false);
  try {
    localStorage.setItem(KEY, JSON.stringify({ id, at: now }));
  } catch {
    /* no storage at all (private mode on some old browsers): nothing can be kept to one window, so let it open */
    held = true;
    return Promise.resolve(true);
  }
  /* two windows opening at the same moment: the last one to write wins, the other one steps back */
  return new Promise((done) => {
    setTimeout(() => {
      if (readNote()?.id !== id) return done(false);
      held = true;
      const renew = setInterval(() => {
        const n = readNote();
        if (n && n.id !== id) {
          clearInterval(renew);
          held = false;
          onLost();
          return;
        }
        try { localStorage.setItem(KEY, JSON.stringify({ id, at: Date.now() })); } catch { /* keep going */ }
      }, RENEW_MS);
      addEventListener('pagehide', () => {
        if (readNote()?.id === id) localStorage.removeItem(KEY);
      });
      done(true);
    }, 300);
  });
}

export function holdLock(onLost: () => void): Promise<boolean> {
  if (held) return Promise.resolve(true);
  if (!navigator.locks) return noteLock(onLost);
  return new Promise((done) => {
    navigator.locks.request('nsbudget-window', { ifAvailable: true }, (lock) => {
      if (!lock) return done(false);
      held = true;
      done(true);
      return new Promise<void>(() => undefined);
    }).catch(() => {
      if (held) onLost();
      else done(false);
      held = false;
    });
  });
}
