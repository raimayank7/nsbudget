/* Only one NSBudget window can make changes at a time. The browser frees the lock when that window closes. */
let held = false;

export function holdLock(onLost: () => void): Promise<boolean> {
  if (held) return Promise.resolve(true);
  if (!navigator.locks) return Promise.resolve(false);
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
