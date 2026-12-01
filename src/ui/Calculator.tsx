/* A calculator for amount boxes. A sum can also be typed straight into the box, such as 500+50. */
import { Calculator as Icon, Delete, X } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { isSum, sumText, workOut } from '../core/calc';
import { plainMoney, symbol } from '../core/money';

const KEYS = ['7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '−', '.', '0', '00', '+'];
const NAMES: Record<string, string> = { '÷': 'Divide', '×': 'Multiply', '−': 'Minus', '+': 'Plus', '.': 'Decimal point' };

export function CalculatorButton({ value, set, currency, label }: { value: string; set: (v: string) => void; currency: string; label: string }) {
  const id = useId();
  const sheet = useRef<HTMLDialogElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  useEffect(() => {
    if (open && !sheet.current!.open) sheet.current!.showModal();
  }, [open]);
  const answer = workOut(text, currency);
  const add = (k: string): void => setText((t) => {
    if (/[+−×÷]/.test(k)) return !t ? '' : /[+−×÷]$/.test(t) ? t.slice(0, -1) + k : t + k;
    if (k === '.' && /\.\d*$/.test(t)) return t;
    if (k === '.' && !/\d$/.test(t)) return t + '0.';
    return t.length < 50 ? t + k : t;
  });
  const use = (): void => {
    const done = sumText(text, currency);
    if (done === null) return;
    set(done);
    sheet.current?.close();
  };
  return (
    <>
      <button type="button" ref={button} className="icon plain-button" data-calculator onClick={() => {
        setText(value.trim().replace(/[₹\s,]/g, '').replace(/^0+(\.0+)?$/, ''));
        setOpen(true);
      }}><Icon size={22} aria-hidden="true" /><span className="sr">Calculator for {label}</span></button>
      {open ? (
        <dialog ref={sheet} className="sheet calculator" aria-labelledby={id} onClose={() => {
          setOpen(false);
          button.current?.focus({ preventScroll: true });
        }} onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()} onKeyDown={(e) => {
          const k = ({ '/': '÷', '*': '×', x: '×', '-': '−' } as Record<string, string>)[e.key] ?? e.key;
          if (e.ctrlKey || e.metaKey || e.altKey) return;
          if (/^[\d.+−×÷]$/.test(k)) {
            e.preventDefault();
            add(k);
          } else if (k === 'Backspace') setText((t) => t.slice(0, -1));
          else if (k === '=' || (k === 'Enter' && !(e.target as Element).closest('button'))) {
            e.preventDefault();
            use();
          }
        }}>
          <div className="sheet-in">
            <div className="sheet-head"><h2 id={id}>Calculator</h2><button type="button" className="icon plain-button" onClick={() => sheet.current?.close()}><X size={22} aria-hidden="true" /><span className="sr">Close</span></button></div>
            <div className="sum" role="status"><span data-sum-text>{text || '0'}</span><strong>{answer !== null && isSum(text) ? `= ${symbol(currency)}${plainMoney(answer, currency)}` : ''}</strong></div>
            <div className="keys">
              <button type="button" className="wide-key" onClick={() => setText('')}>Clear</button>
              <button type="button" className="wide-key" onClick={() => setText((t) => t.slice(0, -1))}><Delete size={22} aria-hidden="true" /><span className="sr">Delete one</span></button>
              {KEYS.map((k) => <button key={k} type="button" data-key={k} className={/[+−×÷]/.test(k) ? 'sign' : ''} aria-label={NAMES[k]} onClick={() => add(k)}>{k}</button>)}
            </div>
            <button type="button" className="main" data-use disabled={answer === null || answer === 0} onClick={use}>Use this amount</button>
          </div>
        </dialog>
      ) : null}
    </>
  );
}
