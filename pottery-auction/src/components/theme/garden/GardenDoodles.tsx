// Black-ink line doodles for the garden look: pottery, sprigs, a little
// poppy. One warm accent (poppy), glaze green for fills, nothing else.
import type { CSSProperties } from 'react';

const INK = '#1f1c17';
const GLAZE = '#4e7457';
const RIM = '#9b6b3c';
const POPPY = '#e0592f';
const BUTTER = '#f8dc7a';
const PINK = '#f6b9c4';

type DoodleProps = { className?: string; style?: CSSProperties };

const base = {
  fill: 'none',
  stroke: INK,
  strokeWidth: 2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
};

/** Bud vase with two poppies, glazed green with a toasted rim. */
export function VaseDoodle(p: DoodleProps) {
  return (
    <svg viewBox="0 0 90 130" {...base} {...p}>
      <path d="M45 60 C40 40 34 26 26 14 M46 60 C50 42 58 30 66 22 M45 60 C45 46 46 36 47 26" />
      <path d="M33 30 q-9 -2 -10 -9 q8 -1 10 9z M57 38 q5 -8 12 -6 q-3 8 -12 6z" fill={GLAZE} fillOpacity={0.4} />
      <g fill={POPPY}>
        <path d="M26 14 m-7 0 a7 6 0 1 0 14 0 a7 6 0 1 0 -14 0" />
        <path d="M66 22 m-6 0 a6 6 0 1 0 12 0 a6 6 0 1 0 -12 0" />
      </g>
      <circle cx="26" cy="14" r="1.8" fill={INK} />
      <circle cx="66" cy="22" r="1.6" fill={INK} />
      <path d="M36 62 q9 -3 18 0 l-1 6 q16 10 16 30 q0 24 -24 24 q-24 0 -24 -24 q0 -20 16 -30z" fill={GLAZE} fillOpacity={0.85} />
      <path d="M36 62 q9 -3 18 0" stroke={RIM} strokeWidth={4} />
      <path d="M30 96 q4 10 12 13" stroke="#fffbec" strokeOpacity={0.6} />
    </svg>
  );
}

/** Two stacked bowls, slightly crooked, like they came off the wheel that way. */
export function BowlsDoodle(p: DoodleProps) {
  return (
    <svg viewBox="0 0 110 80" {...base} {...p}>
      <path d="M14 46 q42 34 82 0 z" fill={PINK} />
      <path d="M12 46 q44 -6 86 0" stroke={RIM} strokeWidth={3} />
      <path d="M42 70 h26" />
      <path d="M24 30 q32 26 62 -2 z" fill="#fffbec" />
      <path d="M22 30 q33 -5 66 -2" stroke={RIM} strokeWidth={3} />
      <path d="M50 8 q-6 6 0 12 M60 6 q-6 7 0 13" strokeWidth={1.6} />
    </svg>
  );
}

/** A mug with a wonky handle and a steam curl. */
export function MugDoodle(p: DoodleProps) {
  return (
    <svg viewBox="0 0 90 90" {...base} {...p}>
      <path d="M18 30 l46 0 l-4 50 q-19 6 -38 0 z" fill={BUTTER} />
      <path d="M17 30 q24 -5 48 0" stroke={RIM} strokeWidth={3} />
      <path d="M63 40 q20 0 18 16 q-2 14 -20 12" />
      <path d="M34 22 q-6 -7 0 -13 q5 -5 0 -10 M46 22 q-5 -6 0 -11" strokeWidth={1.6} />
      <path d="M30 56 q5 -6 10 0 q5 6 10 0" stroke={POPPY} />
    </svg>
  );
}

/** Olive sprig, used as a divider flourish. */
export function SprigDoodle(p: DoodleProps) {
  return (
    <svg viewBox="0 0 120 40" {...base} {...p}>
      <path d="M4 30 C30 26 60 18 116 8" />
      <path d="M28 27 q-6 -10 2 -16 q4 8 -2 16z M50 22 q-2 -12 8 -14 q0 10 -8 14z M74 17 q-4 -10 4 -14 q2 9 -4 14z M40 25 q6 8 14 6 q-4 -8 -14 -6z M64 20 q8 6 14 2 q-6 -6 -14 -2z M90 13 q8 4 13 -1 q-6 -5 -13 1z" fill={GLAZE} fillOpacity={0.45} strokeWidth={1.5} />
      <circle cx="104" cy="16" r="3.5" fill={POPPY} stroke="none" />
    </svg>
  );
}

/** Hand-drawn underline swash. */
export function Swash(p: DoodleProps) {
  return (
    <svg viewBox="0 0 300 20" fill="none" stroke="currentColor" strokeWidth={5} strokeLinecap="round" aria-hidden {...p}>
      <path d="M5 12 C60 2 110 18 160 9 S260 4 295 11" />
    </svg>
  );
}
