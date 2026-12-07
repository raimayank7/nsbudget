/* Nidhi (owner 7 Dec 2026: "an optional assistant Nidhi like Gullu, a small female figure like Goddess Lakshmi", chosen in Settings;
   then "make her livelier and friendly", with a photo for the look). A friendly cartoon, not a portrait: long wavy black hair,
   sindoor in the parting, a small bindi, a nose pin and gold jhumkas; a pink-red saree with a gold border and gold motifs, a
   mangalsutra with a round gold pendant, red and gold bangles; a small gold crown with the coin, seated on a pink lotus with a
   lotus in her left hand and her right hand raised in blessing, gold coins falling into a kalash that fills with the savings goals.
   She shares Gullu's motion engine (the same data-p parts), but kept respectful: no party hat, no Santa hat, no sneezing,
   no snoring Zs; at festivals only a diya, a kite or colours. */
import { useId } from 'react';
import type { Look } from '../core/festival';
import { useLife, coinSign, type Cue, type Mood } from './Gullu';

const ink = '#2b1810';
const hair = '#1f1410';
const skin = '#f0bf97';
const skinShade = '#e2a67c';
const gold = '#e9b73d';
const goldDark = '#9c7012';
const saree = '#d81b4f';
const sareeDeep = '#b0123d';
const lips = '#b3123a';
const sindoor = '#f2541b';
const KALASH = 'M100 95q-1-3 3-4h6q4 1 3 4q5 3 5 8q0 8-11 8t-11-8q0-5 5-8z';

export function Nidhi({ mood = 'happy', size = 96, label, poke = 0, lively = false, look, cue, talking = false, walker, fill = 0, deco }: { mood?: Mood; size?: number; label?: string; poke?: number; lively?: boolean; look?: { x: number; y: number } | null; cue?: Cue | null; talking?: boolean; hat?: boolean; walker?: React.RefObject<HTMLElement | null>; fill?: number; deco?: Look | null }) {
  const { ref, tap } = useLife(mood, poke, lively, cue, talking, walker);
  const clip = 'nk' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const f = Math.max(0, Math.min(1, fill));
  const level = 111 - f * 20;
  /* big, bright eyes with lashes (they blink with the motion engine around y 59) */
  const eyes = mood === 'sleep'
    ? <g stroke={ink} strokeWidth="2" strokeLinecap="round" fill="none"><path d="M48 60q4 3 8 0" /><path d="M64 60q4 3 8 0" /></g>
    : mood === 'cheer'
      ? <g stroke={ink} strokeWidth="2.4" strokeLinecap="round" fill="none"><path d="M48 61q4-5.4 8 0" /><path d="M64 61q4-5.4 8 0" /></g>
      : <g className="g-look"><g className="g-eyes" data-p="eyes">
        <ellipse cx="52" cy="59.5" rx="3.6" ry="4.4" fill={ink} /><ellipse cx="68" cy="59.5" rx="3.6" ry="4.4" fill={ink} />
        <circle cx="53.4" cy="57.6" r="1.4" fill="#fff" /><circle cx="69.4" cy="57.6" r="1.4" fill="#fff" />
        <circle cx="51" cy="61.4" r=".6" fill="#fff" opacity=".8" /><circle cx="67" cy="61.4" r=".6" fill="#fff" opacity=".8" />
        <path d="M48.2 57.4l-2.2-1.6M48.8 56.2l-1.4-2M71.8 57.4l2.2-1.6M71.2 56.2l1.4-2" stroke={ink} strokeWidth="1.1" strokeLinecap="round" />
      </g></g>;
  const mouth = {
    wave: <path d="M55 67.2q5 4.6 10 0" />, happy: <path d="M55 67.2q5 4.6 10 0" />, think: <path d="M57 68.4q3 .8 6-.4" />,
    cheer: <path d="M54 66.4q6 7.4 12 0z" fill={lips} />, worry: <path d="M55.5 69.6q4.5-3 9 0" />, sleep: <path d="M57.5 68q2.5 1.6 5 0" />,
  }[mood];
  const brows = mood === 'worry' ? <g stroke={hair} strokeWidth="1.5" strokeLinecap="round" fill="none"><path d="M47 52.6l7-2.4" /><path d="M73 52.6l-7-2.4" /></g>
    : mood === 'think' ? <g stroke={hair} strokeWidth="1.4" strokeLinecap="round" fill="none"><path d="M47.5 53q4.5-2.6 9 0" /><path d="M63.5 51.6q4.5-3.4 9-.4" /></g>
      : <g stroke={hair} strokeWidth="1.4" strokeLinecap="round" fill="none"><path d="M47.5 53.2q4.5-2.8 9 0" /><path d="M63.5 53.2q4.5-2.8 9 0" /></g>;
  return (
    <svg ref={ref} onPointerDown={tap} data-who="nidhi" style={look ? ({ '--lx': `${(look.x * 2).toFixed(2)}px`, '--ly': `${(look.y * 1.4).toFixed(2)}px` } as React.CSSProperties) : undefined} className={'gullu nidhi g-' + mood + (look ? ' g-looking' : '')} width={size} height={size} viewBox="0 0 120 120" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <ellipse cx="60" cy="113" rx="34" ry="4.5" fill="#000" opacity=".12" className="g-shadow" data-p="shadow" />
      {/* a soft golden glow behind her; brighter when she cheers */}
      <circle cx="60" cy="56" r="30" fill="#ffd77a" opacity={mood === 'cheer' ? '.3' : '.14'} />
      <g className="g-hop" data-p="hop"><g className="g-body" data-p="body">
        {/* long wavy hair behind, down past the shoulders */}
        <path d="M37 54q-2-20 23-21q25 1 23 21q2 12 3 20q2 8-1 13q-3 4-2 10q-5 1-8-3V66H47v28q-3 4-8 3q1-6-2-10q-3-5-1-13q1-8 1-20z" fill={hair} />
        {/* the lotus she sits on */}
        <path d="M18 107q6-16 20-11q4-11 14-12q8 0 8 9q0-9 8-9q10 1 14 12q14-5 20 11z" fill="#f6a5c5" stroke="#d9558a" strokeWidth="1" />
        {/* feet, peeping out under the saree, with toe rings */}
        <g data-p="footL"><ellipse cx="50" cy="105" rx="6" ry="3" fill={skin} /><circle cx="46" cy="104.6" r=".9" fill={gold} /></g>
        <g data-p="footR"><ellipse cx="70" cy="105" rx="6" ry="3" fill={skin} /><circle cx="74" cy="104.6" r=".9" fill={gold} /></g>
        {/* the saree: pink-red with gold motifs, a gold border, and the pallu over her shoulder */}
        <path d="M39 80q21-9 42 0l15 22q-36 9-72 0z" fill={saree} />
        <path d="M44 79l-3 9M76 79l3 9" stroke={sareeDeep} strokeWidth="2" opacity=".6" />
        <g fill={gold} opacity=".85"><circle cx="44" cy="95" r="1.3" /><circle cx="52" cy="99" r="1.3" /><circle cx="66" cy="98" r="1.3" /><circle cx="38" cy="99" r="1.1" /><circle cx="84" cy="99" r="1.2" /><circle cx="48" cy="88" r="1.1" /></g>
        <path d="M26 102q34 8.6 68 0" stroke={gold} strokeWidth="3.4" fill="none" strokeLinecap="round" />
        <path d="M26 102q34 8.6 68 0" stroke="#fff1b8" strokeWidth=".9" strokeDasharray="1.4 2.2" fill="none" />
        <path d="M71 79q-12 6-24 23" stroke={gold} strokeWidth="5" fill="none" strokeLinecap="round" />
        <path d="M71 79q-12 6-24 23" stroke="#fff1b8" strokeWidth="1" strokeDasharray="1.4 2.2" fill="none" />
        {/* neck, a short red-bead necklace and the mangalsutra with its round gold pendant */}
        <path d="M55 70h10v9q-5 3-10 0z" fill={skin} />
        <path d="M55 74.5q5 3.4 10 0" stroke={skinShade} strokeWidth="1" fill="none" opacity=".7" />
        <path d="M53 78q7 5.4 14 0" stroke="#a3142c" strokeWidth="1.6" fill="none" strokeDasharray="1.2 .8" />
        <path d="M50 79q3 8 9 11M70 79q-3 8-9 11" stroke={ink} strokeWidth="1.2" fill="none" strokeDasharray="1 1.1" />
        <circle cx="60" cy="92.6" r="3.6" fill={gold} stroke={goldDark} strokeWidth=".8" />
        <circle cx="60" cy="92.6" r="1.5" fill="none" stroke={goldDark} strokeWidth=".6" />
        {/* the kalash, filling with gold as the savings goals fill */}
        <g data-fill={f > 0.01 ? Math.round(f * 100) : undefined}>
          <path d={KALASH} fill="#c8663a" stroke="#8a3d1c" strokeWidth=".9" />
          {f > 0.01 ? <><clipPath id={clip}><path d={KALASH} /></clipPath>
            <g clipPath={`url(#${clip})`}><rect x="90" y={level} width="30" height="30" fill="#f2c94c" opacity=".85" /></g></> : null}
          <path d="M99 98q7 3 14 0" stroke={gold} strokeWidth="1.6" fill="none" />
          <path d="M103 91q-3-6 1-8q2 4-1 8zM109 91q3-6-1-8q-2 4 1 8z" fill="#2f9e44" />
        </g>
        {/* gold coins falling from her hand */}
        <g fill={gold} stroke={goldDark} strokeWidth=".7"><ellipse cx="107" cy="79" rx="2.6" ry="1.4" /><ellipse cx="105" cy="85.5" rx="2.4" ry="1.3" /></g>
        {/* left arm with a lotus, right arm raised in blessing; red and gold bangles on both wrists */}
        <g className="g-arm-l" data-p="armL">
          <path d="M40 84q-14 1-22-10" stroke={skin} strokeWidth="5.6" strokeLinecap="round" fill="none" />
          <path d="M42 83.4q-4-2-7 1" stroke={saree} strokeWidth="6" strokeLinecap="round" fill="none" />
          <path d="M22.6 79.6l-2.4 2.4M21 78l-2.4 2.4" stroke="#b3123a" strokeWidth="2" strokeLinecap="round" /><path d="M24.2 81.2l-2.4 2.4" stroke={gold} strokeWidth="1.6" strokeLinecap="round" />
          <g transform="translate(13 65)"><path d="M0 6q-6-6 0-13q6 7 0 13z" fill="#f6a5c5" stroke="#d9558a" strokeWidth=".7" /><path d="M0 6q-8-1-8-8q6 0 8 8zM0 6q8-1 8-8q-6 0-8 8z" fill="#f48cb5" stroke="#d9558a" strokeWidth=".7" /><circle cx="0" cy="1" r="1.4" fill={gold} /></g>
        </g>
        <g className="g-arm-r" data-p="armR">
          <path d={mood === 'think' ? 'M80 84q4 8-12 6' : 'M80 84q14 1 22-10'} stroke={skin} strokeWidth="5.6" strokeLinecap="round" fill="none" />
          <path d="M78 83.4q4-2 7 1" stroke={saree} strokeWidth="6" strokeLinecap="round" fill="none" />
          {mood === 'think' ? null : <><path d="M97.4 79.6l2.4 2.4M99 78l2.4 2.4" stroke="#b3123a" strokeWidth="2" strokeLinecap="round" /><path d="M95.8 81.2l2.4 2.4" stroke={gold} strokeWidth="1.6" strokeLinecap="round" />
            <ellipse cx="105.6" cy="69.6" rx="3.8" ry="4.8" fill={skin} /><circle cx="105.6" cy="69.8" r="1" fill="#e0533d" opacity=".7" /></>}
        </g>
        {/* face: big and round, rosy cheeks */}
        <ellipse cx="60" cy="57" rx="17" ry="17.6" fill={skin} />
        <circle cx="47.6" cy="66" r="3.6" fill="#f2786c" opacity=".38" /><circle cx="72.4" cy="66" r="3.6" fill="#f2786c" opacity=".38" />
        {/* hair over the forehead, parted in the middle, with sindoor in the parting */}
        <path d="M42.6 55q0-17 17.4-17.6q17.4.6 17.4 17.6q-3-9-9.4-11.4q-4 2-8 2.4q-4-.4-8-2.4q-6.4 2.4-9.4 11.4z" fill={hair} />
        <path d="M60 38.4v8.4" stroke={sindoor} strokeWidth="2.4" strokeLinecap="round" />
        <circle cx="60" cy="49.6" r="1.4" fill="#7a0f1f" />
        {/* jhumkas */}
        <g fill={gold} stroke={goldDark} strokeWidth=".5"><circle cx="42.6" cy="63.4" r="1.3" /><path d="M40.4 68.6q2.2-4.6 4.4 0z" /><circle cx="77.4" cy="63.4" r="1.3" /><path d="M75.2 68.6q2.2-4.6 4.4 0z" /></g>
        {eyes}{brows}
        {/* nose and nose pin */}
        <path d="M60.4 61.6q1 2.4-.8 3" stroke={skinShade} strokeWidth="1.1" strokeLinecap="round" fill="none" />
        <circle cx="62.4" cy="64" r=".85" fill={gold} />
        <g data-p="mouth" stroke={lips} strokeWidth="2.2" strokeLinecap="round" fill="none">{mouth}</g>
        <ellipse data-p="talk" cx="60" cy="68.4" rx="3.8" ry="1" fill={lips} style={{ opacity: 0 }} />
        {/* a small gold crown, with the coin at its centre (the coin jingles like Gullu's) */}
        <path d="M47 41l2-8.6 5 4.4 6-8 6 8 5-4.4 2 8.6q-13-3.4-26 0z" fill={gold} stroke={goldDark} strokeWidth=".9" strokeLinejoin="round" />
        <circle cx="51.6" cy="38.6" r="1" fill="#c8102e" /><circle cx="68.4" cy="38.6" r="1" fill="#c8102e" />
        <g className="g-coin" data-p="coin"><g transform="translate(60 23) scale(.56) translate(-60 -15)"><circle cx="60" cy="15" r="7.5" fill="#f2d27a" stroke={goldDark} strokeWidth="2" />{coinSign()}</g></g>
        {/* festival looks, kept small and respectful */}
        {deco === 'diya' ? <g data-deco="diya"><ellipse cx="14" cy="104" rx="13" ry="9" fill="#ffb020" opacity=".18" /><path d="M4 105q10 8 20 0z" fill="#c8663a" stroke="#8a3d1c" strokeWidth=".8" /><path d="M14 104q-3.6-5.4 0-12q3.6 6.6 0 12z" fill="#ffb020" /><path d="M14 103q-1.6-2.6 0-5.4q1.6 2.8 0 5.4z" fill="#fff3c4" /></g> : null}
        {deco === 'colours' ? <g data-deco="colours" opacity=".55"><circle cx="30" cy="92" r="4" fill="#ff4fa3" /><circle cx="90" cy="92" r="3.6" fill="#2ecc71" /><circle cx="88" cy="40" r="3" fill="#ffd43b" /><circle cx="32" cy="40" r="3" fill="#4dabf7" /></g> : null}
        {deco === 'tricolour' ? <g data-deco="tricolour"><rect x="6" y="97" width="12" height="3" rx="1" fill="#ff9933" /><rect x="6" y="100" width="12" height="3" fill="#fff" /><rect x="6" y="103" width="12" height="3" rx="1" fill="#138808" /><circle cx="12" cy="101.5" r="1" fill="#000080" /></g> : null}
        {deco === 'kite' ? <g data-deco="kite" transform="translate(-90 0)"><path d="M106 6l8 10-8 12-8-12z" fill="#ff7a1a" stroke="#c2410c" strokeWidth=".8" /><path d="M106 6v22M98 16h16" stroke="#c2410c" strokeWidth=".6" /></g> : null}
      </g></g>
      {mood === 'think' ? <g className="g-dots" data-p="extra" fill="#0e7c6f"><circle cx="92" cy="40" r="2.6" /><circle cx="100" cy="32" r="3.4" /><circle cx="109" cy="22" r="4.4" /></g> : null}
      {mood === 'cheer' ? <g className="g-spark" stroke="#c4952f" strokeWidth="2.6" strokeLinecap="round"><path d="M12 30l5 3M14 18l3 7M26 12l2 8" /><path d="M108 36l-5 3M104 24l-3 6" /></g> : null}
      {mood === 'worry' ? <path className="g-drop" d="M86 46q3.4 5 0 8q-3.4-3 0-8z" fill="#5aa9e6" /> : null}
    </svg>
  );
}
