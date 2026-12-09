/* Answers one connected Companion, one request at a time. */
import type { Link } from '../../shared/link';
import { MAX_MESSAGE, type Access, type Message } from '../../shared/protocol';
import { Session, type SessionEvents, type Trust } from '../../shared/session';
import type { Changed } from '../core/db';
import type { Actions } from './actions';

/* Text can take up to three bytes a letter, so pages stay well below the connection's limit. */
const PAGE_LETTERS = 60_000;
const MAX_WAITING = 200;
/* What a Companion can ask for. */
const ASKS: Message['t'][] = ['page', 'save', 'fidx', 'fget', 'fput', 'fdel'];
type Ask = Message & { t: 'page' | 'save' | 'fidx' | 'fget' | 'fput' | 'fdel' };

export class Host {
  readonly session: Session;
  private open = false;
  private waiting = 0;
  private saving = '';
  private line: Promise<void> = Promise.resolve();
  private stopWatching: (() => void) | null = null;
  private stopFiles: (() => void) | null = null;
  private filesTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(link: Link, name: string, public access: Access, private trust: Trust | null, private actions: Actions, private on: Omit<SessionEvents, 'message'>, once: CryptoKey | null = null) {
    this.session = new Session(link, 'host', name, trust, {
      ...on,
      ready: () => void this.begin().catch(() => this.disconnect('closed')),
      message: (m) => this.receive(m),
      end: (e) => {
        this.stop();
        on.end(e);
      },
    }, once);
  }

  private stop(): void {
    this.open = false;
    this.stopWatching?.();
    this.stopWatching = null;
    this.stopFiles?.();
    this.stopFiles = null;
    clearTimeout(this.filesTimer);
  }

  disconnect(why: 'user' | 'removed' | 'closed' = 'user'): void {
    this.stop();
    this.session.end(why);
  }

  /* The Companion is told straight away. */
  async setAccess(access: Access): Promise<void> {
    this.access = access;
    if (this.open) await this.sendOpen();
  }

  private async begin(): Promise<void> {
    this.open = true;
    this.stopWatching = this.actions.onChange((c) => this.add(() => this.changed(c)));
    /* Files added or taken off here (or by the Companion): it reads the list again, once for several changes. */
    this.stopFiles = this.actions.onFiles(() => {
      clearTimeout(this.filesTimer);
      this.filesTimer = setTimeout(() => { if (this.open) this.session.send({ t: 'fchanged' }); }, 300);
    });
    await this.sendOpen();
    this.on.ready();
  }

  private async sendOpen(): Promise<void> {
    const i = await this.actions.info();
    if (!i) return this.disconnect('closed');
    if (this.open) this.session.send({ t: 'open', budgetId: i.budgetId, budgetName: i.name, access: this.access, total: i.total });
  }

  private async changed(c: Changed): Promise<void> {
    /* The answer to the Companion's own save already has its items. */
    if (!this.open || (c !== 'all' && c.save.saveId === this.saving)) return;
    const items = c === 'all' ? null : await this.actions.read(c.items);
    if (c === 'all' || c.items.some(([kind]) => kind === 'settings')) await this.sendOpen();
    this.send(items ? { t: 'changed', items } : { t: 'reload' });
  }

  /* If the items do not fit in one message, the Companion loads everything again. */
  private send(m: Message): void {
    if (JSON.stringify(m).length <= MAX_MESSAGE) this.session.send(m);
    else this.session.send(m.t === 'saved' || m.t === 'refused' ? { ...m, items: null } : { t: 'reload' });
  }

  private add(job: () => Promise<void>): void {
    this.line = this.line.then(job).catch(() => this.disconnect('closed'));
  }

  private receive(m: Message): void {
    if (!this.open || !ASKS.includes(m.t) || ++this.waiting > MAX_WAITING) return this.disconnect('closed');
    this.add(async () => {
      try {
        if (this.open) await this.answer(m as Ask);
      } finally {
        this.waiting--;
      }
    });
  }

  /* Trust and access are checked again just before each answer. */
  private async answer(m: Ask): Promise<void> {
    if (this.trust && !(await this.actions.stillTrusted(this.trust.pairId))) return this.disconnect('removed');
    if (!this.open) return;
    if (m.t === 'page') {
      this.session.send({ t: 'items', req: m.req, table: m.table, ...await this.actions.page(m.table, m.after, PAGE_LETTERS) });
      return;
    }
    if (m.t === 'fidx') return void this.session.send({ t: 'fidxs', req: m.req, ...await this.actions.fileIndex(m.after) });
    if (m.t === 'fget') {
      const p = await this.actions.filePart(m.id, m.part);
      return void this.session.send(p ? { t: 'fpart', req: m.req, id: m.id, part: m.part, ...p } : { t: 'fdone', req: m.req, ok: false, text: 'This file is no longer on the phone.' });
    }
    if (m.t === 'fput' || m.t === 'fdel') {
      if (this.access !== 'edit') return void this.session.send({ t: 'fdone', req: m.req, ok: false, text: 'This computer can only view the budget.' });
      try {
        const text = m.t === 'fput' ? await this.actions.filePut(m.file, m.part, m.data, m.last) : await this.actions.fileDel(m.ids);
        this.session.send({ t: 'fdone', req: m.req, ok: !text, text });
      } catch {
        this.session.send({ t: 'fdone', req: m.req, ok: false, text: 'The phone could not save the file. Check its free storage, then try again.' });
      }
      return;
    }
    const { saveId } = m.save;
    if (this.access !== 'edit') return this.send({ t: 'refused', saveId, why: 'view-only', text: 'This computer can only view the budget.', items: null });
    this.saving = saveId;
    try {
      const r = await this.actions.save(m.save);
      this.send(r.ok ? { t: 'saved', saveId, items: r.items } : { t: 'refused', saveId, why: r.why, text: r.text.slice(0, 300), items: r.items });
    } catch {
      this.send({ t: 'refused', saveId, why: 'failed', text: 'The phone could not save this. Check its free storage, then try again.', items: null });
    }
  }
}
