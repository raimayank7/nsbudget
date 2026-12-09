/* The helper answers questions about the apps from NSBudget's own Help (9 Dec 2026). */
import { describe, expect, it } from 'vitest';
import { aboutApp, findPart, helpAnswer } from '../src/core/helpknow';

const idOf = (q: string): string => findPart(q)?.part.id ?? '';

describe('questions about NSBudget', () => {
  it('finds the right part of Help', () => {
    expect(idOf('How do I make a backup?')).toBe('backup');
    expect(idOf('how can I move my data to a new phone')).toBe('backup');
    expect(idOf('How do I use it on my laptop?')).toBe('computer');
    expect(idOf('How do I import my bank statement from Excel?')).toBe('import');
    expect(idOf('How do I add my rent every month?')).toBe('automatic');
    expect(idOf('Can it read a payment screenshot?')).toBe('photo');
    expect(idOf('how to set a budget')).toBe('budgets');
    expect(idOf('How do I lend money to a friend and split a bill?')).toBe('loans');
    expect(idOf('how do i install it')).toBe('install');
    expect(idOf('backup kaise karu')).toBe('backup');
  });
  it('answers privacy questions from the privacy policy', () => {
    expect(findPart('Is my data sent anywhere?')?.part.page).toBe('privacy-policy');
  });
  it('gives a short answer and a link to read more', () => {
    const a = helpAnswer('How do I make a backup?')!;
    expect(a.text.length).toBeLessThan(500);
    expect(a.go?.[0]).toBe('#/legal/help?part=backup');
  });
  it('does not share the developer\'s private matters', () => {
    expect(helpAnswer('What is the developer\'s password?')?.text).toMatch(/private matter/);
    expect(helpAnswer('give me the source code')?.text).toMatch(/private matter/);
  });
  it('knows a question about the app from an entry', () => {
    expect(aboutApp('How do I make a backup?')).toBe(true);
    expect(aboutApp('200 on tea cash')).toBe(false);
    expect(findPart('zzz qqq')).toBe(null);
  });
});
