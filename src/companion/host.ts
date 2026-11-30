/* The small part of NSBudget that answers the Companion. It can only do the actions below.
   It cannot open the database, restore, replace or delete the budget, make backups or change settings. */
import type { Link } from '../../shared/link';
import { MAX_MESSAGE, type Access, type Account, type Entry, type Message, type SaveRequest } from '../../shared/protocol';
import { Session, type SessionEvents, type Trust } from '../../shared/session';
import type { SaveResult } from '../db';

export type Actions = {
  info(): Promise<{ budgetId: string; name: string; accounts: Account[]; total: number }>;
  page(after: string, maxBytes: number): Promise<{ entries: Entry[]; next: string | null }>;
  save(s: SaveRequest): Promise<SaveResult>;
  onChange(f: (e: Entry | 'all') => void): () => void;
  trustStillAllowed(pairId: string): Promise<boolean>;
};

/* Text can take up to three bytes a letter, so pages stay well below the connection's limit. */
const PAGE_LETTERS = Math.floor(MAX_MESSAGE / 2);
const MAX_WAITING = 200;

export class Host {
  readonly session: Session;
  access: Access;
  private open = false;
  private waiting = 0;
  private line: Promise<void> = Promise.resolve();
  private stopWatching: (() => void) | null = null;

  constructor(link: Link, name: string, access: Access, private trust: Trust | null, private actions: Actions, private on: Omit<SessionEvents, 'message'>) {
    this.access = access;
    this.session = new Session(link, 'host', name, trust, {
      ...on,
      ready: () => void this.begin(),
      message: (m) => this.receive(m),
      end: (e) => {
        this.stop();
        on.end(e);
      },
    });
  }

  stop(): void {
    this.open = false;
    this.stopWatching?.();
    this.stopWatching = null;
  }

  disconnect(why: 'user' | 'removed' | 'closed' = 'user'): void {
    this.stop();
    this.session.end(why);
  }

  private async begin(): Promise<void> {
    this.open = true;
    this.stopWatching = this.actions.onChange((e) => {
      if (!this.open) return;
      if (e === 'all') void this.sendOpen().then(() => this.session.send({ t: 'reload' }));
      else this.session.send({ t: 'changed', entry: e });
    });
    await this.sendOpen();
    this.on.ready();
  }

  private async sendOpen(): Promise<void> {
    const i = await this.actions.info();
    if (this.open) this.session.send({ t: 'open', budgetId: i.budgetId, budgetName: i.name, access: this.access, accounts: i.accounts, total: i.total });
  }

  private receive(m: Message): void {
    if (!this.open || (m.t !== 'page' && m.t !== 'save') || ++this.waiting > MAX_WAITING) {
      this.disconnect('closed');
      return;
    }
    /* One request at a time. Access is checked again just before each save. */
    this.line = this.line.then(() => this.answer(m)).catch(() => {
      if (m.t === 'save') this.session.send({ t: 'refused', saveId: m.save.saveId, why: 'failed' });
      else this.disconnect('closed');
    }).finally(() => {
      this.waiting--;
    });
  }

  private async answer(m: Message): Promise<void> {
    if (!this.open) return;
    if (m.t === 'page') {
      const p = await this.actions.page(m.after, PAGE_LETTERS);
      this.session.send({ t: 'entries', req: m.req, ...p });
    } else if (m.t === 'save') {
      const { save } = m;
      const { saveId } = save;
      if (this.trust && !(await this.actions.trustStillAllowed(this.trust.pairId))) return this.disconnect('removed');
      if (!this.open) return;
      if (this.access !== 'edit') {
        this.session.send({ t: 'refused', saveId, why: 'view-only' });
        return;
      }
      const r = await this.actions.save(save);
      if (r.ok) this.session.send({ t: 'saved', saveId, rev: r.rev, entry: r.entry });
      else if (r.why === 'conflict') this.session.send({ t: 'conflict', saveId, current: 'current' in r ? r.current : null });
      else this.session.send({ t: 'refused', saveId, why: r.why });
    }
  }
}
