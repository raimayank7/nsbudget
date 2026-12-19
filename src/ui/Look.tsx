/* Choose your own logo, photo or icon for an account or category (owner, 19 Dec 2026). The picture is made small on this
   device and saved inside the account, so backups and Undo include it. */
import { Check, ImagePlus, RotateCcw, Search } from 'lucide-react';
import { useRef, useState } from 'react';
import { MAX_LOOK, readLook } from '../core/look';
import { RuleError, type AccountType } from '../core/model';
import { Mark } from './icons';
import { findIcons, SECTORS } from './lookIcons';
import { Busy, Problem, useJob } from './kit';
import { Sheet, shut } from './Sheet';

const canvas = (w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] => {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return [c, c.getContext('2d', { willReadFrequently: true })!];
};

/* Makes a chosen picture small. A logo (see-through, or one plain colour round the edge) loses its empty border and is shown
   whole; a photo is cut to a square that fills the tile. */
export async function makeLook(file: File): Promise<string> {
  const bad = new RuleError('This picture could not be read. Choose a PNG, JPEG, WebP or SVG picture.');
  if (file.size > 25 * 1024 * 1024) throw new RuleError('This picture is larger than 25 MB. Choose a smaller one.');
  const url = URL.createObjectURL(file);
  try {
    const pic = new Image();
    pic.src = url;
    await pic.decode().catch(() => { throw bad; });
    const [pw, ph] = [pic.naturalWidth || 512, pic.naturalHeight || 512];
    const s = Math.min(file.type === 'image/svg+xml' ? 4 : 1, 640 / Math.max(pw, ph));
    const [c, g] = canvas(pw * s, ph * s);
    g.drawImage(pic, 0, 0, c.width, c.height);
    const { data: d } = g.getImageData(0, 0, c.width, c.height);
    const at = (x: number, y: number): number => (y * c.width + x) * 4;
    const corners = [at(0, 0), at(c.width - 1, 0), at(0, c.height - 1), at(c.width - 1, c.height - 1)];
    const clear = corners.some((i) => d[i + 3]! < 128);
    const near = (i: number, j: number): boolean => Math.abs(d[i]! - d[j]!) + Math.abs(d[i + 1]! - d[j + 1]!) + Math.abs(d[i + 2]! - d[j + 2]!) < 48;
    const plain = clear || corners.every((i) => near(i, corners[0]!));
    let [left, top, right, bottom] = [c.width, c.height, -1, -1];
    let [light, seen] = [0, 0];
    if (plain) for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
      const i = at(x, y);
      if (d[i + 3]! < 40 || (!clear && near(i, corners[0]!))) continue;
      left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y);
      seen++;
      if (d[i]! + d[i + 1]! + d[i + 2]! > 690) light++;
    }
    if (right < 0) [left, top, right, bottom] = [0, 0, c.width - 1, c.height - 1];
    let [w, h] = [right - left + 1, bottom - top + 1];
    const wide = w / h > 1.5;
    const photo = !plain && !wide;
    if (photo) {
      const side = Math.min(w, h);
      left += (w - side) / 2; top += (h - side) / 2;
      w = h = side;
    }
    /* a white logo would disappear on the white tile, so it gets a dark background; a coloured background is kept */
    const dark = clear && seen > 0 && light / seen > 0.85;
    const colour = !clear && plain ? `rgb(${d[0]} ${d[1]} ${d[2]})` : dark ? '#05302b' : '';
    const pad = colour && !(d[0]! + d[1]! + d[2]! > 690 && !clear) ? Math.round(Math.max(w, h) * 0.08) : 0;
    let [mw, mh] = wide ? [240, 120] : [144, 144];
    for (let i = 0; i < 6; i++) {
      const k = Math.min(1, mw / (w + 2 * pad), mh / (h + 2 * pad));
      const [o, og] = canvas((w + 2 * pad) * k, (h + 2 * pad) * k);
      if (colour) { og.fillStyle = colour; og.fillRect(0, 0, o.width, o.height); }
      og.imageSmoothingQuality = 'high';
      og.drawImage(c, left, top, w, h, pad * k, pad * k, w * k, h * k);
      const look = `p:${photo ? 'f' : wide ? 'w' : 'l'}:${photo ? o.toDataURL('image/jpeg', 0.85) : o.toDataURL('image/webp', 0.9)}`;
      if (look.length <= MAX_LOOK && readLook(look)) return look;
      mw *= 0.75; mh *= 0.75;
    }
    throw bad;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function LookField({ name, from, type, value, set }: { name: string; from: string; type: AccountType; value: string | undefined; set: (look: string | undefined) => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDialogElement>(null);
  const pick = useRef<HTMLInputElement>(null);
  const job = useJob();
  const [find, setFind] = useState('');
  const [sector, setSector] = useState('');
  const found = findIcons(find).filter(([n]) => find.trim() || !sector || n === sector);
  const now = readLook(value);
  const [colour, setColour] = useState(now && 'colour' in now ? now.colour : 1);
  const icon = now && 'icon' in now ? now.icon : '';
  const mark = <Mark name={name} from={from} type={type} look={value} />;
  return (
    <>
      <div className="look-row" data-look>
        {mark}
        <span className="text"><span>Logo or icon</span><small>{now ? 'Chosen by you' : 'Chosen from the name'}</small></span>
        <button type="button" data-look-open aria-haspopup="dialog" aria-label="Change the logo or icon" onClick={() => {
          setFind('');
          setSector('');
          setOpen(true);
        }}>Change</button>
      </div>
      {open ? (
        <Sheet title="Logo or icon" className="look-sheet" box={box} onClose={() => setOpen(false)}>
          <div className="look-scroll">
          <div className="look-now">{mark}<strong>{name.trim() || 'Your choice'}</strong></div>
          <div className="look-picture">
            <button type="button" data-look-picture disabled={!!job.busy} onClick={() => pick.current?.click()}><ImagePlus size={18} aria-hidden="true" /> Use your own picture</button>
            {now ? <button type="button" data-look-reset onClick={() => set(undefined)}><RotateCcw size={17} aria-hidden="true" /> Choose from the name</button> : null}
            <input ref={pick} type="file" accept="image/*" hidden data-look-file onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) void job.run('Preparing the picture…', async () => set(await makeLook(file)));
            }} />
          </div>
          <p className="help">A logo or photo from this device. It is made small and stays in your budget and its backups.</p>
          <Busy text={job.busy} /><Problem text={job.problem} />
          <h3 id="look-c">Icon colour</h3>
          <div className="look-colours" role="group" aria-labelledby="look-c">{[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
            <button key={n} type="button" aria-pressed={colour === n} aria-label={`Colour ${n}`} onClick={() => {
              setColour(n);
              if (icon) set(`i:${icon}:${n}`);
            }}><span className={'badge c' + n}><Check size={18} aria-hidden="true" /></span></button>))}</div>
          <div className="look-find"><Search size={18} aria-hidden="true" /><input type="search" data-look-find aria-label="Search icons" placeholder="Search icons, such as petrol or doodh" autoComplete="off" value={find}
            onChange={(e) => setFind(e.target.value)} onKeyDown={(e) => {
              if (e.key === 'Enter') e.preventDefault();
            }} /></div>
          {find.trim() ? null : <div className="look-sectors scroll-x" role="group" aria-label="Sectors">{['', ...SECTORS.map(([n]) => n)].map((n) => (
            <button key={n} type="button" data-look-sector={n} aria-pressed={sector === n} onClick={() => setSector(n)}>{n || 'All'}</button>))}</div>}
          {found.map(([n, rows]) => (
            <section key={n} className="bare" data-look-group={n}><h3>{n}</h3>
              <div className="look-icons" role="group" aria-label={n}>{rows.map(([key, Icon, label]) => (
                <button key={key} type="button" data-look-icon={key} aria-pressed={icon === key} onClick={() => set(`i:${key}:${colour}`)}>
                  <span className={'badge c' + colour}><Icon size={20} aria-hidden="true" /></span><small>{label}</small></button>))}</div></section>))}
          {found.length ? null : <p role="status">No icon fits. Try another word, or use your own picture.</p>}
          </div>
          <div className="look-done"><button type="button" className="main" data-look-done onClick={() => shut(box.current)}>Done</button></div>
        </Sheet>
      ) : null}
    </>
  );
}
