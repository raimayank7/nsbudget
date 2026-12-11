import { describe, expect, it } from 'vitest';
import { ALL_WRONG, ANSWER_MS, LIMIT, Lobby, newDigits, ROOM_MS, type ToComputer } from '../helper/lobby';

/* The pairing helper's rules, without a network. */

const OFFER = 'NSB1.' + 'a'.repeat(100);
const ANSWER = 'NSB1.' + 'b'.repeat(100);
const BOX = 'c'.repeat(200);
const roomId = (n: number): string => n.toString(16).padStart(32, '0');

function make(list: string[] = []) {
  let t = 1000;
  const digits = [...list];
  const lobby = new Lobby(() => t, () => digits.shift() ?? newDigits());
  const computer = (n = 1, ip = 'pc') => {
    const got: ToComputer[] = [];
    const state = { closed: 0 };
    const r = lobby.open(ip, { room: roomId(n), offer: OFFER }, (m) => void got.push(m), () => void state.closed++);
    return { got, state, r, digits: (got[0] as { digits?: string } | undefined)?.digits ?? '' };
  };
  return { lobby, computer, wait: (ms: number) => void (t += ms) };
}

describe('the pairing helper', () => {
  it('passes one reply from the phone that typed the digits, then forgets everything', () => {
    const { lobby, computer, wait } = make();
    const pc = computer();
    expect(pc.digits).toMatch(/^\d{6}$/);
    const j = lobby.join('phone', { digits: pc.digits });
    expect(j).toMatchObject({ ok: true, offer: OFFER });
    expect(lobby.answer('phone', { ticket: roomId(9), answer: ANSWER })).toEqual({ ok: false, why: 'gone' });
    expect(lobby.answer('phone', { ticket: (j as { ticket: string }).ticket, answer: ANSWER })).toEqual({ ok: true });
    expect(pc.got.slice(1)).toEqual([{ t: 'joined' }, { t: 'answer', answer: ANSWER }]);
    expect(pc.state.closed).toBe(1);
    expect(lobby.answer('phone', { ticket: (j as { ticket: string }).ticket, answer: ANSWER })).toEqual({ ok: false, why: 'gone' });
    expect(lobby.scan('phone', { room: roomId(1), box: BOX })).toEqual({ ok: false, why: 'gone' });
    wait(600_001);
    lobby.tidy();
    expect(lobby.busy).toBe(false);
  });

  it('gives the digits to only one phone, but a scan of the same code still works', () => {
    const { lobby, computer } = make();
    const pc = computer();
    expect(lobby.join('a', { digits: pc.digits }).ok).toBe(true);
    expect(lobby.join('b', { digits: pc.digits })).toEqual({ ok: false, why: 'code' });
    expect(lobby.scan('b', { room: roomId(1), box: BOX })).toEqual({ ok: true });
    expect(pc.got.at(-1)).toEqual({ t: 'scan', box: BOX });
  });

  it('ends a code after its time, and sooner once its digits are used', () => {
    const { lobby, computer, wait } = make();
    const a = computer(1);
    const b = computer(2);
    const ticket = (lobby.join('phone', { digits: b.digits }) as { ticket: string }).ticket;
    wait(ANSWER_MS);
    expect(lobby.answer('phone', { ticket, answer: ANSWER })).toEqual({ ok: false, why: 'gone' });
    expect([a.state.closed, b.state.closed]).toEqual([0, 1]);
    wait(ROOM_MS - ANSWER_MS);
    expect(lobby.join('phone', { digits: a.digits })).toEqual({ ok: false, why: 'code' });
    expect(a.state.closed).toBe(1);
  });

  it('never gives two computers the same digits, or uses one room twice', () => {
    const { lobby, computer } = make(['123456', '123456', '654321']);
    expect([computer(1).digits, computer(2).digits]).toEqual(['123456', '654321']);
    expect(computer(1).r).toEqual({ ok: false, why: 'bad' });
    expect(lobby.join('x', { digits: '123456' }).ok).toBe(true);
  });

  it('stops at once when the computer leaves', () => {
    const { lobby, computer } = make();
    const pc = computer();
    if (pc.r.ok) pc.r.stop();
    expect(lobby.join('x', { digits: pc.digits })).toEqual({ ok: false, why: 'code' });
    expect(pc.state.closed).toBe(0);
  });

  it('limits guesses for one address and for everyone, while a scan still works', () => {
    const { lobby, computer, wait } = make(['999999']);
    const pc = computer();
    for (let i = 0; i < LIMIT.wrong; i++) expect(lobby.join('bad', { digits: '00000' + (i % 10) })).toEqual({ ok: false, why: 'code' });
    /* Even the right number is refused now, so more guesses are no use. */
    expect(lobby.join('bad', { digits: pc.digits })).toEqual({ ok: false, why: 'busy' });
    expect(lobby.join('good', { digits: '111111' })).toEqual({ ok: false, why: 'code' });
    for (let i = LIMIT.wrong + 1; i < ALL_WRONG; i++) lobby.join('bot' + i, { digits: '222222' });
    expect(lobby.join('new', { digits: pc.digits })).toEqual({ ok: false, why: 'busy' });
    expect(lobby.scan('new', { room: roomId(1), box: BOX })).toEqual({ ok: true });
    wait(600_001);
    expect(lobby.join('bad', { digits: '111111' })).toEqual({ ok: false, why: 'code' });
  });

  it('limits how many codes and replies one address can send', () => {
    const { lobby, computer } = make();
    for (let i = 0; i < LIMIT.open; i++) expect(computer(i + 1).r.ok).toBe(true);
    expect(computer(999).r).toEqual({ ok: false, why: 'busy' });
    expect(computer(999, 'other').r.ok).toBe(true);
    for (let i = 0; i < LIMIT.other; i++) lobby.scan('x', { room: roomId(5000 + i), box: BOX });
    expect(lobby.scan('x', { room: roomId(1), box: BOX })).toEqual({ ok: false, why: 'busy' });
  });

  it('refuses anything that does not look like connection details', () => {
    const { lobby } = make();
    const open = (m: object) => lobby.open('a', m, () => undefined, () => undefined);
    for (const offer of ['', 'hello', 'NSB1.' + 'a'.repeat(896), 'NSB1.' + '<'.repeat(50), { x: 1 }, null, undefined, ['NSB1.' + 'a'.repeat(50)]]) expect(open({ room: roomId(1), offer })).toEqual({ ok: false, why: 'bad' });
    for (const room of ['', 'x'.repeat(32), roomId(1) + '0', 5, null]) expect(open({ room, offer: OFFER })).toEqual({ ok: false, why: 'bad' });
    for (const digits of ['', '12345', '1234567', 123456, null, '12 456', '١٢٣٤٥٦']) expect(lobby.join('b', { digits })).toEqual({ ok: false, why: 'bad' });
    expect(lobby.answer('b', { ticket: 'x', answer: ANSWER })).toEqual({ ok: false, why: 'bad' });
    expect(lobby.scan('b', { room: roomId(1), box: 'c'.repeat(1301) })).toEqual({ ok: false, why: 'bad' });
  });

  it('chooses numbers evenly, with leading zeros', () => {
    const first = new Array<number>(10).fill(0);
    for (let i = 0; i < 20_000; i++) {
      const d = newDigits();
      if (!/^\d{6}$/.test(d)) throw new Error(d);
      first[+d[0]!]!++;
    }
    expect(Math.min(...first)).toBeGreaterThan(1750);
    expect(Math.max(...first)).toBeLessThan(2250);
  });
  it('keeps a come-back note for a trusted phone: readable by its room only, no digits, no reply, gone after two minutes', () => {
    const { lobby, wait } = make();
    const got: ToComputer[] = [];
    let closed = 0;
    const r = lobby.open('pc', { room: roomId(7), back: BOX }, (m) => void got.push(m), () => void closed++);
    expect(r.ok).toBe(true);
    expect(got).toEqual([{ t: 'back', seconds: ROOM_MS / 1000 }]);
    expect(lobby.back('phone', { room: roomId(8) })).toEqual({ ok: false, why: 'gone' });
    expect(lobby.back('phone', { room: roomId(7) })).toEqual({ ok: true, box: BOX });
    expect(lobby.back('phone', { room: roomId(7) })).toEqual({ ok: true, box: BOX });
    /* a scan reply never reaches a note, and the note never answers to digits */
    expect(lobby.scan('phone', { room: roomId(7), box: BOX })).toEqual({ ok: false, why: 'gone' });
    expect(lobby.back('phone', { room: 'x' })).toEqual({ ok: false, why: 'bad' });
    expect(lobby.open('pc', { room: roomId(7), back: BOX }, () => undefined, () => undefined)).toEqual({ ok: false, why: 'bad' });
    expect(lobby.open('pc', { room: roomId(9), back: 'short' }, () => undefined, () => undefined)).toEqual({ ok: false, why: 'bad' });
    wait(ROOM_MS + 1);
    expect(lobby.back('phone', { room: roomId(7) })).toEqual({ ok: false, why: 'gone' });
    expect(closed).toBe(1);
  });
});
