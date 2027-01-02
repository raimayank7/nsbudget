import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import list from '../src/data/offers.json';
import info from '../src/data/offerinfo.json';

/* The offers made by scripts/sync_offers.py (2 Jan 2027). They change by themselves, so the rules are checked here every time. */
describe('offers', () => {
  it('only offers that fit a money app, each with its fees, points to check and picture inside the app', () => {
    expect(list.length).toBeGreaterThanOrEqual(3);
    expect(new Set(list.map((o) => o.id)).size).toBe(list.length);
    for (const o of list) {
      expect(['upi', 'bank', 'airtel']).toContain(o.kind);
      expect(o.href).toMatch(/^https:\/\/[a-z0-9.-]+\//);
      const d = (info as Record<string, { what: string[]; fees: string[]; check: string[]; checked: string }>)[o.id]!;
      expect(d.what.length && d.fees.length && d.check.length && d.checked).toBeTruthy();
      expect(JSON.stringify(d)).not.toMatch(/<[a-z]/i);
      expect(`${o.title} ${o.line} ${o.small}`).not.toMatch(/\bloans?\b|lending|credit card|betting|casino/i);
      expect(o.title && o.line && o.cta && o.w > 0 && o.h > 0).toBeTruthy();
      expect(existsSync(`public/app/offers/${o.id}.webp`)).toBe(true);
    }
  });
  it('loans, lending, credit cards, pay later, betting and anything that is not about money stay out', () => {
    const py = process.platform === 'win32' ? 'python' : 'python3';
    try { execFileSync(py, ['-c', 'import PIL']); } catch { return; }   /* no Pillow here: the daily job has it */
    const t = `import sys,json
sys.path.insert(0,'scripts')
from sync_offers import fits
def c(i,t,l): return {'href':'https://promo.niveshsahayak.in/offers/'+i+'/','imgs':['x'],'title':t,'line':l}
print(json.dumps([fits(c('a-loan','Need a quick loan?','Pay by UPI')),fits(c('b-card','Kiwi UPI RuPay credit card','UPI')),fits(c('lend','Cashback','Lend to many people by UPI')),fits(c('pay3','Pay in 3','UPI')),fits(c('bet','Betting tips','UPI')),fits(c('tv','Free short dramas','Hindi episodes')),fits({**c('x','Pay by UPI','UPI'),'href':'https://example.com/'}),fits(c('new-upi','New UPI app','Pay anyone')),fits(c('new-bank','New savings account','Open it')),fits(c('airtel-new','Airtel new','Fast'))]))`;
    expect(JSON.parse(execFileSync(py, ['-X', 'utf8', '-c', t]).toString())).toEqual(['', '', '', '', '', '', '', 'upi', 'bank', 'airtel']);
  });
});
