/* Nidhi (owner 7 Dec 2026: "an optional assistant Nidhi like Gullu, a small female figure like Goddess Lakshmi", chosen in Settings;
   then "livelier and friendly", with a photo for the look, then "give it more attention"). A friendly cartoon, not a portrait:
   - long wavy black hair, parted in the middle with a thin line of sindoor, a small red bindi, a nose stud and gold jhumkas;
   - a pink-red silk saree with a gold border and small gold motifs, a coral blouse, the pallu over her left shoulder;
   - a red-bead necklace and a mangalsutra with a round gold pendant, red and gold bangles;
   - a gold crown resting on her head with the coin as its centre stone; seated on a pink lotus, a lotus in her right hand,
     her left hand raised in blessing, gold coins falling into a kalash that fills as the savings goals fill.
   She shares Gullu's motion engine: the same data-p parts, with her own turning points (data-pivot), so her arms move at the
   shoulders. Kept respectful: no party hat, no Santa hat, no sneezing, no snoring Zs; at festivals a diya, a kite or colours. */
import { useId } from 'react';
import type { Look } from '../core/festival';
import { useLife, coinSign, type Cue, type Mood } from './Gullu';

const C = {
  ink: '#2a160e', hair: '#1c120d', hairHi: '#4a3226', skin: '#ecb68e', skinHi: '#f6cfac', skinShade: '#d4956b',
  gold: '#e6b23a', goldHi: '#fbe08a', goldDark: '#966810', saree: '#d3245a', sareeHi: '#e8457a', sareeDeep: '#a3123d',
  blouse: '#e2574c', lips: '#b5173b', lipsHi: '#d94a62', sindoor: '#f0531c', lotus: '#f7a9c6', lotusDeep: '#e06a9a', lotusHi: '#fde0ec',
};
const KALASH = 'M101 96q-1-3 3-4h6q4 1 3 4q5 3 5 8.4q0 7.6-11 7.6t-11-7.6q0-5.4 5-8.4z';
/* where her arms turn: her shoulders */
const SHOULDER_L = '42 75';
const SHOULDER_R = '78 75';

export function Nidhi({ mood = 'happy', size = 96, label, poke = 0, lively = false, look, cue, talking = false, walker, fill = 0, deco }: { mood?: Mood; size?: number; label?: string; poke?: number; lively?: boolean; look?: { x: number; y: number } | null; cue?: Cue | null; talking?: boolean; hat?: boolean; walker?: React.RefObject<HTMLElement | null>; fill?: number; deco?: Look | null }) {
  const { ref, tap } = useLife(mood, poke, lively, cue, talking, walker);
  const id = 'n' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const f = Math.max(0, Math.min(1, fill));
  const level = 112 - f * 19;
  const u = (x: string): string => `url(#${id}${x})`;

  /* eyes: almond whites, brown irises that glance with Gullu's "look", a dark upper lid with a small wing; they blink at y 51 */
  const eye = (cx: number, flip: 1 | -1) => (
    <g key={cx}>
      <path d={`M${cx - 4.3} 51.2Q${cx} 46.4 ${cx + 4.3} 51.2Q${cx} 54.8 ${cx - 4.3} 51.2z`} fill="#fffaf5" />
      <g className="g-look"><circle cx={cx} cy="51.1" r="2.7" fill="#5b3420" /><circle cx={cx} cy="51.1" r="1.35" fill="#160b06" />
        <circle cx={cx + 0.9} cy="50.1" r="0.95" fill="#fff" /><circle cx={cx - 0.8} cy="52" r="0.45" fill="#fff" opacity=".8" /></g>
      <path d={`M${cx - 4.6} 51.4Q${cx} 46 ${cx + 4.6} 51l1-.8`} transform={flip < 0 ? `translate(${2 * cx} 0) scale(-1 1)` : undefined} stroke={C.ink} strokeWidth="1.1" fill="none" strokeLinecap="round" />
    </g>
  );
  const eyes = mood === 'sleep'
    ? <g stroke={C.ink} strokeWidth="1.4" strokeLinecap="round" fill="none"><path d="M49.4 51.6q4.1 2.6 8.2 0" /><path d="M62.4 51.6q4.1 2.6 8.2 0" /><path d="M49.6 52.4l-.8 1.4M70.4 52.4l.8 1.4" /></g>
    : mood === 'cheer'
      ? <g stroke={C.ink} strokeWidth="1.6" strokeLinecap="round" fill="none"><path d="M49.4 52q4.1-4.6 8.2 0" /><path d="M62.4 52q4.1-4.6 8.2 0" /></g>
      : <g className="g-eyes" data-p="eyes" data-pivot="60 51">{eye(53.5, -1)}{eye(66.5, 1)}</g>;
  const brows = mood === 'worry'
    ? <g stroke={C.hair} strokeWidth="1.2" strokeLinecap="round" fill="none"><path d="M49.4 45.2q3-1.8 7.2-2.6" /><path d="M70.6 45.2q-3-1.8-7.2-2.6" /></g>
    : mood === 'think'
      ? <g stroke={C.hair} strokeWidth="1.1" strokeLinecap="round" fill="none"><path d="M49.4 45.4q4-2.6 8 -.4" /><path d="M62.6 44q4-3.2 8 -.6" /></g>
      : <g stroke={C.hair} strokeWidth="1.1" strokeLinecap="round" fill="none"><path d="M49.4 45.6q4-2.8 8-.6" /><path d="M62.6 45q4-2.2 8 .6" /></g>;
  const mouth = {
    wave: <><path d="M55.4 59.4q4.6 4 9.2 0q-4.6 1.4-9.2 0z" fill={C.lips} /><path d="M56.4 59.6q3.6-.6 7.2 0" stroke={C.lipsHi} strokeWidth=".6" fill="none" /></>,
    happy: <><path d="M55.4 59.4q4.6 4 9.2 0q-4.6 1.4-9.2 0z" fill={C.lips} /><path d="M56.4 59.6q3.6-.6 7.2 0" stroke={C.lipsHi} strokeWidth=".6" fill="none" /></>,
    think: <path d="M57.4 60.4q2.6.6 5.2-.4" stroke={C.lips} strokeWidth="1.5" strokeLinecap="round" fill="none" />,
    cheer: <><path d="M55.4 58.8q4.6 6.4 9.2 0z" fill={C.lips} /><path d="M56.6 59.2h6.8l-.6 1.1h-5.6z" fill="#fff" /></>,
    worry: <path d="M56.6 61.6q3.4-2.2 6.8 0" stroke={C.lips} strokeWidth="1.5" strokeLinecap="round" fill="none" />,
    sleep: <path d="M57.8 60.4q2.2 1.2 4.4 0" stroke={C.lips} strokeWidth="1.4" strokeLinecap="round" fill="none" />,
  }[mood];

  return (
    <svg ref={ref} onPointerDown={tap} data-who="nidhi" style={look ? ({ '--lx': `${(look.x * 1.3).toFixed(2)}px`, '--ly': `${(look.y * 0.8).toFixed(2)}px` } as React.CSSProperties) : undefined} className={'gullu nidhi g-' + mood + (look ? ' g-looking' : '')} width={size} height={size} viewBox="0 0 120 120" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <defs>
        <radialGradient id={id + 'glow'} cx="50%" cy="50%" r="50%"><stop offset="0" stopColor="#fff1b8" stopOpacity={mood === 'cheer' ? '.95' : '.7'} /><stop offset=".6" stopColor="#ffd56b" stopOpacity=".28" /><stop offset="1" stopColor="#ffd56b" stopOpacity="0" /></radialGradient>
        <linearGradient id={id + 'sari'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={C.sareeHi} /><stop offset=".55" stopColor={C.saree} /><stop offset="1" stopColor={C.sareeDeep} /></linearGradient>
        <linearGradient id={id + 'gold'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={C.goldHi} /><stop offset=".5" stopColor={C.gold} /><stop offset="1" stopColor="#c48e1e" /></linearGradient>
        <radialGradient id={id + 'face'} cx="45%" cy="38%" r="70%"><stop offset="0" stopColor={C.skinHi} /><stop offset=".7" stopColor={C.skin} /><stop offset="1" stopColor={C.skinShade} /></radialGradient>
        <linearGradient id={id + 'lotus'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={C.lotusHi} /><stop offset="1" stopColor={C.lotusDeep} /></linearGradient>
        <clipPath id={id + 'k'}><path d={KALASH} /></clipPath>
      </defs>
      <ellipse cx="60" cy="114" rx="36" ry="4.2" fill="#000" opacity=".13" className="g-shadow" data-p="shadow" />
      {/* a soft golden glow behind her head */}
      <circle cx="60" cy="47" r="33" fill={u('glow')} />
      <g className="g-hop" data-p="hop"><g className="g-body" data-p="body">
        {/* long wavy hair behind her shoulders */}
        <path d="M40 46q-2-17 20-18q22 1 20 18q2 10 4 18q3 9 0 15q-2 5 1 10q-6 3-11-1q-2 4-6 2l-7-14h-2l-7 14q-4 2-6-2q-5 4-11 1q3-5 1-10q-3-6 0-15q2-8 4-18z" fill={C.hair} />
        <path d="M44 62q-3 10 1 19M76 62q3 10-1 19M41 72q-1 8 2 13M79 72q1 8-2 13" stroke={C.hairHi} strokeWidth=".9" fill="none" strokeLinecap="round" opacity=".8" />

        {/* the lotus she sits on: back petals, then the front row */}
        <g stroke={C.lotusDeep} strokeWidth=".7">
          <path d="M14 104q2-13 15-13q-2 9-15 13z" fill={u('lotus')} /><path d="M106 104q-2-13-15-13q2 9 15 13z" fill={u('lotus')} />
          <path d="M22 106q4-14 18-12q-4 10-18 12z" fill={u('lotus')} /><path d="M98 106q-4-14-18-12q4 10 18 12z" fill={u('lotus')} />
        </g>

        {/* the saree over her lap, with pleats and a gold border */}
        <path d="M45 82q-14 6-21 20q-1 4 3 5q33 7 66 0q4-1 3-5q-7-14-21-20z" fill={u('sari')} />
        <path d="M60 86l-4 20M60 86l0 21M60 86l4 20M60 86l8 19" stroke={C.sareeDeep} strokeWidth=".8" opacity=".55" fill="none" />
        <path d="M25 104q35 8 70 0" stroke={u('gold')} strokeWidth="3.2" fill="none" strokeLinecap="round" />
        <path d="M25 104q35 8 70 0" stroke={C.goldDark} strokeWidth=".5" strokeDasharray=".8 1.8" fill="none" />
        <g fill={C.gold}>{[[34, 97], [44, 101], [76, 101], [86, 97], [52, 94], [70, 95]].map(([x, y]) => <path key={x} d={`M${x} ${y! - 1.4}l.9 1.4-.9 1.4-.9-1.4z`} />)}</g>
        {/* feet peeping out, with alta and toe rings */}
        <g data-p="footL"><path d="M47 106q4-3 8 0q-4 2-8 0z" fill={C.skin} /><path d="M47 106q4 2 8 0" stroke="#c4324a" strokeWidth=".7" fill="none" /><circle cx="49" cy="105.2" r=".6" fill={C.gold} /></g>
        <g data-p="footR"><path d="M65 106q4-3 8 0q-4 2-8 0z" fill={C.skin} /><path d="M65 106q4 2 8 0" stroke="#c4324a" strokeWidth=".7" fill="none" /><circle cx="71" cy="105.2" r=".6" fill={C.gold} /></g>
        {/* front lotus petals */}
        <g stroke={C.lotusDeep} strokeWidth=".7">
          <path d="M30 112q-2-8 8-9q4 6-8 9z" fill={u('lotus')} /><path d="M90 112q2-8-8-9q-4 6 8 9z" fill={u('lotus')} />
          <path d="M44 113q-1-8 8-8q3 7-8 8z" fill={u('lotus')} /><path d="M76 113q1-8-8-8q-3 7 8 8z" fill={u('lotus')} />
          <path d="M60 114q-6-4-4-10q4-1 4 0q0-1 4 0q2 6-4 10z" fill={u('lotus')} />
        </g>

        {/* the kalash, filling with gold as the savings goals fill, and coins falling into it */}
        <g data-fill={f > 0.01 ? Math.round(f * 100) : undefined}>
          <path d={KALASH} fill="#c8663a" stroke="#7e3818" strokeWidth=".8" />
          {f > 0.01 ? <g clipPath={u('k')}><rect x="90" y={level} width="30" height="30" fill="#f2c94c" opacity=".9" /><path d={`M90 ${level}h30`} stroke="#fff3c4" strokeWidth=".8" /></g> : null}
          <path d="M100 99q7 3 14 0" stroke={u('gold')} strokeWidth="1.8" fill="none" />
          <path d="M104.6 92q-4-6 0-9q3 4 0 9zM109.4 92q4-6 0-9q-3 4 0 9zM107 91q0-7 0-9" fill="#2f9e44" stroke="#2f9e44" strokeWidth=".4" />
        </g>
        <g fill={u('gold')} stroke={C.goldDark} strokeWidth=".5"><ellipse cx="96" cy="76" rx="2.3" ry="1.2" /><ellipse cx="100.4" cy="82.4" rx="2.2" ry="1.15" transform="rotate(20 100.4 82.4)" /><ellipse cx="104.2" cy="88" rx="2" ry="1.1" /></g>
        <path d="M93 79.4l.7 1.6.7-1.6-.7-1.6zM103.6 80l.5 1.2.5-1.2-.5-1.2z" fill="#fff3c4" />

        {/* neck and shoulders, the coral blouse */}
        <path d="M55.4 62h9.2l.8 9q-5.4 3-10.8 0z" fill={C.skin} />
        <path d="M55.6 66q4.4 2.4 8.8 0" stroke={C.skinShade} strokeWidth=".8" fill="none" opacity=".7" />
        <path d="M43 75q4-5 12-5q5 3 10 0q8 0 12 5l-1 10q-16 4-32 0z" fill={C.blouse} />
        <path d="M43.4 84q16.6 4 33.2 0" stroke={C.sareeDeep} strokeWidth=".8" opacity=".5" fill="none" />
        {/* the pallu over her left shoulder, with its gold border and motifs */}
        <path d="M70 71q8 1 9 6q-12 8-27 13q-4-2-3-6q12-4 21-13z" fill={u('sari')} />
        <path d="M70.6 71.4q-9 9-21.6 13.4" stroke={u('gold')} strokeWidth="2.4" fill="none" strokeLinecap="round" />
        <path d="M78.6 77.2q-12 8-26.4 12.8" stroke={u('gold')} strokeWidth="2.4" fill="none" strokeLinecap="round" />
        <g fill={C.gold}><circle cx="64" cy="81" r=".9" /><circle cx="70" cy="78" r=".9" /><circle cx="58" cy="84" r=".9" /></g>
        {/* necklace and mangalsutra */}
        <path d="M54.6 70.4q5.4 4.4 10.8 0" stroke="#a3142c" strokeWidth="1.5" fill="none" strokeDasharray=".9 .7" strokeLinecap="round" />
        <path d="M52.6 71.6q2.6 7 7.4 9.2q4.8-2.2 7.4-9.2" stroke={C.ink} strokeWidth="1" fill="none" strokeDasharray=".9 .9" />
        <circle cx="60" cy="82.6" r="2.8" fill={u('gold')} stroke={C.goldDark} strokeWidth=".6" />
        <circle cx="60" cy="82.6" r="1.2" fill="none" stroke={C.goldDark} strokeWidth=".5" />

        {/* her right arm (our left) holds a lotus; her left arm (our right) is raised in blessing. Both turn at the shoulder. */}
        <g className="g-arm-l" data-p="armL" data-pivot={SHOULDER_L}>
          <path d="M39.4 80q-3 5-3.2 9.4q-3.6-6.8-7.6-16.4" stroke={C.skin} strokeWidth="4.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <path d="M44.4 75.4q-5.2.4-6.8 2.6l-2.4 9.4q2.8 1.6 5.6 1.2l3.6-7z" fill={C.blouse} /><path d="M35.4 87.2q2.6 1.6 5.4 1.2" stroke={u('gold')} strokeWidth="1.6" fill="none" strokeLinecap="round" />
          <g strokeLinecap="round" strokeWidth="1.5"><path d="M29.4 76.8l3.4-1.6" stroke="#b3123a" /><path d="M30.2 78.4l3.4-1.6" stroke={C.gold} /><path d="M31 80l3.4-1.6" stroke="#b3123a" /></g>
          <ellipse cx="28.4" cy="72" rx="2.6" ry="3" fill={C.skin} />
          <path d="M28.4 70.4v-6" stroke="#2f9e44" strokeWidth="1" />
          <g transform="translate(28.4 62)">
            <path d="M0 2q-5-4-1-11q5 6 1 11z" fill={u('lotus')} stroke={C.lotusDeep} strokeWidth=".6" />
            <path d="M0 2q-7-1-8-7q6-1 8 7zM0 2q7-1 8-7q-6-1-8 7z" fill={u('lotus')} stroke={C.lotusDeep} strokeWidth=".6" />
            <circle cx="0" cy="-1.4" r="1.2" fill={C.gold} />
          </g>
        </g>
        <g className="g-arm-r" data-p="armR" data-pivot={SHOULDER_R}>
          {mood === 'think'
            ? <path d="M80.6 80q3 5 3.2 9q-6 1-14-4" stroke={C.skin} strokeWidth="4.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
            : <>
              <path d="M80.6 80q3 5 3.2 9.4q3.6-6.8 7.6-16.4" stroke={C.skin} strokeWidth="4.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
              <g strokeLinecap="round" strokeWidth="1.5"><path d="M90.6 76.8l-3.4-1.6" stroke="#b3123a" /><path d="M89.8 78.4l-3.4-1.6" stroke={C.gold} /><path d="M89 80l-3.4-1.6" stroke="#b3123a" /></g>
              {/* an open palm, fingers up, with a red alta dot */}
              <path d="M89.4 72.6q-.4-4 .6-7.6q.8-.8 1.4.2l.2 2.4q.2-4 .9-5q1-.6 1.4.4l.1 4.4q.5-3.8 1.3-4.4q1-.4 1.3.6l-.2 4.4q.8-2.4 1.6-2.4q.9.2.8 1.2l-.8 5.4q-.6 3-3.6 3.4q-3.4.4-5-2z" fill={C.skin} stroke={C.skinShade} strokeWidth=".5" />
              <circle cx="92.8" cy="70.4" r="1" fill="#d6453a" opacity=".75" />
            </>}
          <path d="M75.6 75.4q5.2.4 6.8 2.6l2.4 9.4q-2.8 1.6-5.6 1.2l-3.6-7z" fill={C.blouse} /><path d="M84.6 87.2q-2.6 1.6-5.4 1.2" stroke={u('gold')} strokeWidth="1.6" fill="none" strokeLinecap="round" />
        </g>

        {/* her face */}
        <path d="M44.6 48q0-17 15.4-17t15.4 17q0 9-5 14q-4.4 4.4-10.4 4.4t-10.4-4.4q-5-5-5-14z" fill={u('face')} />
        <circle cx="48.4" cy="57" r="3.4" fill="#f27a6e" opacity=".32" /><circle cx="71.6" cy="57" r="3.4" fill="#f27a6e" opacity=".32" />
        {/* hair over the forehead, parted in the middle, softly framing her face down past her ears */}
        <path d="M60 30.4q-13.6 0-16.2 13.6q-1.2 7 0 15q1.4 4 3 4.6q-1.8-8-.6-14.6q1.6-7.4 8.2-10.6q3.6-1.6 5.6-4.4q2 2.8 5.6 4.4q6.6 3.2 8.2 10.6q1.2 6.6-.6 14.6q1.6-.6 3-4.6q1.2-8 0-15q-2.6-13.6-16.2-13.6z" fill={C.hair} />
        <path d="M51 37q-4 3-5.4 9M69 37q4 3 5.4 9" stroke={C.hairHi} strokeWidth=".8" fill="none" strokeLinecap="round" />
        {/* a thin line of sindoor in the parting, a small bindi */}
        <path d="M60 31.4v5.4" stroke={C.sindoor} strokeWidth="1.3" strokeLinecap="round" />
        <circle cx="60" cy="42.4" r="1.15" fill="#9e1022" />
        {/* jhumkas */}
        {[45.4, 74.6].map((x) => <g key={x}><circle cx={x} cy="57.2" r="1" fill={C.gold} /><path d={`M${x - 2.2} 62.4q2.2-4.6 4.4 0z`} fill={u('gold')} stroke={C.goldDark} strokeWidth=".4" /><g fill={C.gold}><circle cx={x - 1.6} cy="63.4" r=".45" /><circle cx={x} cy="63.8" r=".45" /><circle cx={x + 1.6} cy="63.4" r=".45" /></g></g>)}
        {eyes}{brows}
        {/* nose and a gold nose stud */}
        <path d="M60.6 53.8q.9 2-.4 2.6q-.8.3-1.4-.1" stroke={C.skinShade} strokeWidth=".9" strokeLinecap="round" fill="none" />
        <circle cx="62" cy="55.4" r=".65" fill={C.goldHi} stroke={C.goldDark} strokeWidth=".2" />
        <g data-p="mouth">{mouth}</g>
        <ellipse data-p="talk" cx="60" cy="60.2" rx="3.4" ry="1" fill="#7a1026" style={{ opacity: 0 }} />

        {/* the crown resting on her head, its centre stone the coin (it jingles like Gullu's) */}
        <path d="M45.6 34.6q14.4-4.6 28.8 0l1.2-9.4-5.4 3.6-3.4-8.2-3.2 5.4L60 16.6l-3.6 9.4-3.2-5.4-3.4 8.2-5.4-3.6z" fill={u('gold')} stroke={C.goldDark} strokeWidth=".8" strokeLinejoin="round" />
        <path d="M46 33.4q14-4 28 0" stroke={C.goldDark} strokeWidth=".6" fill="none" />
        <g fill="#c8102e"><circle cx="50.6" cy="31" r=".9" /><circle cx="69.4" cy="31" r=".9" /></g>
        <g fill="#2f9e44"><circle cx="53.2" cy="25.4" r=".7" /><circle cx="66.8" cy="25.4" r=".7" /></g>
        <circle cx="60" cy="16.4" r="1.2" fill={C.goldHi} stroke={C.goldDark} strokeWidth=".4" />
        <g className="g-coin" data-p="coin" data-pivot="60 30"><g transform="translate(60 27) scale(.5) translate(-60 -15)"><circle cx="60" cy="15" r="7.5" fill="#f6d985" stroke={C.goldDark} strokeWidth="1.8" />{coinSign()}</g></g>

        {/* festival looks, kept small and respectful */}
        {deco === 'diya' ? <g data-deco="diya"><ellipse cx="12" cy="106" rx="12" ry="8" fill="#ffb020" opacity=".18" /><path d="M3 107q9 7 18 0z" fill="#c8663a" stroke="#8a3d1c" strokeWidth=".8" /><path d="M12 106q-3.4-5-0-11q3.4 6 0 11z" fill="#ffb020" /><path d="M12 105q-1.4-2.4 0-5q1.4 2.6 0 5z" fill="#fff3c4" /></g> : null}
        {deco === 'colours' ? <g data-deco="colours" opacity=".55"><circle cx="24" cy="90" r="3.6" fill="#ff4fa3" /><circle cx="98" cy="64" r="3.2" fill="#2ecc71" /><circle cx="88" cy="34" r="2.8" fill="#ffd43b" /><circle cx="30" cy="40" r="2.8" fill="#4dabf7" /></g> : null}
        {deco === 'tricolour' ? <g data-deco="tricolour"><rect x="6" y="94" width="11" height="2.8" rx="1" fill="#ff9933" /><rect x="6" y="96.8" width="11" height="2.8" fill="#fff" /><rect x="6" y="99.6" width="11" height="2.8" rx="1" fill="#138808" /><circle cx="11.5" cy="98.2" r=".9" fill="#000080" /></g> : null}
        {deco === 'kite' ? <g data-deco="kite" transform="translate(-92 2)"><path d="M106 6l8 10-8 12-8-12z" fill="#ff7a1a" stroke="#c2410c" strokeWidth=".8" /><path d="M106 6v22M98 16h16" stroke="#c2410c" strokeWidth=".6" /></g> : null}
      </g></g>
      {mood === 'think' ? <g className="g-dots" data-p="extra" fill="#0e7c6f"><circle cx="86" cy="34" r="2.2" /><circle cx="93" cy="27" r="3" /><circle cx="101" cy="18" r="4" /></g> : null}
      {mood === 'cheer' ? <g className="g-spark" stroke="#d9a520" strokeWidth="2.2" strokeLinecap="round"><path d="M14 30l5 3M16 18l3 7M28 11l2 8" /><path d="M106 36l-5 3M102 22l-3 6" /></g> : null}
      {mood === 'worry' ? <path className="g-drop" d="M78 40q3 4.4 0 7q-3-2.6 0-7z" fill="#5aa9e6" /> : null}
    </svg>
  );
}
