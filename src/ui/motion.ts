/* Movement, vibration and swiping. Everything also works without them. */
import { useEffect, useRef, type RefObject } from 'react';
import { flushSync } from 'react-dom';

/* ---- Choices kept on this device ---- */

export type Feel = 'motion' | 'vibration' | 'keypad';
const read = (name: Feel): boolean => {
  try {
    return localStorage.getItem('nsbudget-no-' + name) !== 'yes';
  } catch {
    return true;
  }
};
const on: Record<Feel, boolean> = { motion: read('motion'), vibration: read('vibration'), keypad: read('keypad') };
const mark = (): void => {
  if (on.motion) delete document.documentElement.dataset.still;
  else document.documentElement.dataset.still = '';
};
mark();
export const feel = (name: Feel): boolean => on[name];
export function setFeel(name: Feel, yes: boolean): void {
  on[name] = yes;
  mark();
  try {
    if (yes) localStorage.removeItem('nsbudget-no-' + name);
    else localStorage.setItem('nsbudget-no-' + name, 'yes');
  } catch {
    /* The choice still works until the app closes. */
  }
}

const less = matchMedia('(prefers-reduced-motion: reduce)');
export const still = (): boolean => !on.motion || less.matches;
const touch = matchMedia('(pointer: coarse)');
export const isTouch = (): boolean => touch.matches;

/* A very short vibration. iPhones do not support this. */
export function buzz(ms = 8): void {
  if (on.vibration && touch.matches && navigator.userActivation?.hasBeenActive) navigator.vibrate?.(ms);
}

/* ---- Waiting for a screen's data ---- */

let loading = 0;
export function loads(job: Promise<unknown>): void {
  loading++;
  const end = (): void => void loading--;
  job.then(end, end);
}
const pause = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
/* Slow data never holds up a screen for more than 0.3 seconds. */
async function settled(): Promise<void> {
  const end = performance.now() + 300;
  let calm = 0;
  while (calm < 3 && performance.now() < end) {
    await pause();
    calm = loading ? 0 : calm + 1;
  }
}

/* ---- Moving between screens ---- */

export type Move = 'open' | 'back' | 'tab' | 'up' | 'down' | 'next' | 'before';
let turn = 0;
let after: (() => void) | null = null;
/* Runs once the new screen has its data, and before it is shown. */
export function onceReady(f: () => void): void {
  after = f;
}
const finish = (): void => {
  const f = after;
  after = null;
  f?.();
};

/* The old screen stays until the new one has its data, so nothing flashes. Browsers without this feature change at once. */
export function change(move: Move, update: () => void): void {
  const mine = ++turn;
  after = null;
  if (typeof document.startViewTransition !== 'function' || document.hidden) {
    update();
    void settled().then(() => mine === turn && finish());
    return;
  }
  const root = document.documentElement;
  root.dataset.move = move;
  const t = document.startViewTransition(async () => {
    flushSync(update);
    await settled();
    if (mine === turn) finish();
  });
  const end = (): void => {
    if (mine === turn) delete root.dataset.move;
  };
  /* A newer move can stop this one early. That is fine, because its change has already been made. */
  t.ready.catch(() => undefined);
  t.updateCallbackDone.catch(() => undefined);
  t.finished.then(end, end);
}

/* The month buttons and swipes say which way to move. */
let wanted: Move | null = null;
export function steer(move: Move): void {
  wanted = move;
}
export function takeMove(otherwise: Move): Move {
  const m = wanted ?? otherwise;
  wanted = null;
  return m;
}

/* ---- Swiping ---- */

/* Left goes to the next month and right goes back, the same as the arrow buttons. */
export function useSwipe<T extends HTMLElement>(move: (by: 1 | -1) => void): RefObject<T | null> {
  const ref = useRef<T>(null);
  const run = useRef(move);
  run.current = move;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let x = 0;
    let y = 0;
    let way: '' | 'x' | 'no' = 'no';
    const start = (e: TouchEvent): void => {
      const p = e.touches[0]!;
      /* The edges belong to the phone's own Back gesture. */
      const skip = e.touches.length > 1 || p.clientX < 28 || p.clientX > innerWidth - 28 || (e.target as Element).closest('.scroll-x, .swipe, input, select, textarea, dialog');
      way = skip ? 'no' : '';
      x = p.clientX;
      y = p.clientY;
    };
    const drag = (e: TouchEvent): void => {
      if (way === 'no') return;
      const dx = e.touches[0]!.clientX - x;
      const dy = e.touches[0]!.clientY - y;
      if (!way && Math.hypot(dx, dy) > 10) way = Math.abs(dx) > Math.abs(dy) * 1.5 ? 'x' : 'no';
      if (way !== 'x') return;
      if (e.cancelable) e.preventDefault();
      if (!still()) el.style.transform = `translateX(${Math.max(-60, Math.min(60, dx * 0.35))}px)`;
    };
    const end = (e: TouchEvent): void => {
      const dx = (e.changedTouches[0]?.clientX ?? x) - x;
      const go = way === 'x' && e.type === 'touchend' && Math.abs(dx) > 60;
      way = 'no';
      el.style.transform = '';
      if (!go) return;
      buzz();
      run.current(dx < 0 ? 1 : -1);
    };
    el.addEventListener('touchstart', start, { passive: true });
    el.addEventListener('touchmove', drag, { passive: false });
    el.addEventListener('touchend', end);
    el.addEventListener('touchcancel', end);
    return () => {
      el.style.transform = '';
      el.removeEventListener('touchstart', start);
      el.removeEventListener('touchmove', drag);
      el.removeEventListener('touchend', end);
      el.removeEventListener('touchcancel', end);
    };
  }, []);
  return ref;
}

/* Makes a removed row close up before the list is drawn again. */
export async function closeRow(row: HTMLElement | null): Promise<void> {
  if (!row || still() || document.hidden) return;
  row.style.overflow = 'hidden';
  row.animate([{ height: row.offsetHeight + 'px', opacity: 1 }, { height: '0px', opacity: 0 }], { duration: 170, easing: 'ease-in', fill: 'forwards' });
  await new Promise((r) => setTimeout(r, 170));
}
