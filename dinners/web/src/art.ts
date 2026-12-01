// Hand-drawn-ish SVG doodles. Lines wobble a little, seeded so they stay stable per item.
function rng(seed: number): () => number {
  let s = seed * 9301 + 49297;
  return () => (s = (s * 9301 + 49297) % 233280) / 233280;
}

function wobblyCircle(cx: number, cy: number, r: number, rand: () => number, loops = 1.08): string {
  const pts: string[] = [], steps = 28, start = rand() * Math.PI * 2;
  for (let i = 0; i <= steps * loops; i++) {
    const a = start + (i / steps) * Math.PI * 2;
    const rr = r * (1 + (rand() - 0.5) * 0.05);
    pts.push(`${(cx + Math.cos(a) * rr).toFixed(1)} ${(cy + Math.sin(a) * rr).toFixed(1)}`);
  }
  return 'M' + pts.join(' L');
}


/** A little line-art daisy; every other one gets the warm accent. */
export function flower(x: number, y: number, size: number, seed: number): string {
  const r = rng(seed + 11), n = 5 + (seed % 2), accent = seed % 2 === 1;
  const petals = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 + r() * 0.3;
    const px = x + Math.cos(a) * size * 0.55, py = y + Math.sin(a) * size * 0.55;
    return `<ellipse cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" rx="${(size * 0.32).toFixed(1)}" ry="${(size * 0.2).toFixed(1)}" transform="rotate(${((a * 180) / Math.PI).toFixed(0)} ${px.toFixed(1)} ${py.toFixed(1)})" fill="${accent ? POPPY : CREME}"/>`;
  }).join('');
  return `<g stroke-width="1.5"><path d="M${x} ${y + size * 0.4} Q${x - size * 0.4} ${y + size * 1.3} ${x - size * 0.1} ${y + size * 2}"/><path d="M${x - size * 0.25} ${y + size * 1.3} q-${size * 0.6} -${size * 0.1} -${size * 0.7} -${size * 0.5} q${size * 0.5} -${size * 0.1} ${size * 0.7} ${size * 0.5}z" fill="${SAGE}"/>${petals}<circle cx="${x}" cy="${y}" r="${(size * 0.2).toFixed(1)}" fill="${accent ? INK : POPPY}"/></g>`;
}

// Flat palette (matches styles.css): ink line art, forest glaze, brown rim, gold cutlery, vermilion accent.
const INK = '#1f1c17', GLAZE = '#4e7457', RIM = '#9b6b3c', GOLD = '#efe3c8', POPPY = '#e0592f', CREME = '#fffdf7', SAGE = '#cfe3c1', BLUSH = '#f7d774'

/** An organic, slightly lopsided closed shape (handmade, not compass-drawn). */
function blob(cx: number, cy: number, rx: number, ry: number, rand: () => number, lumpiness = 0.06): string {
  const n = 14, phase = rand() * Math.PI * 2, a1 = rand() * lumpiness, a2 = rand() * lumpiness;
  const pts = Array.from({ length: n }, (_, i) => {
    const t = (i / n) * Math.PI * 2;
    const k = 1 + a1 * Math.sin(2 * t + phase) + a2 * Math.sin(3 * t - phase) + (rand() - 0.5) * lumpiness * 0.5;
    return [cx + Math.cos(t) * rx * k, cy + Math.sin(t) * ry * k];
  });
  // smooth closed Catmull-Rom -> cubic Bezier
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d + 'Z';
}

function speckles(cx: number, cy: number, rx: number, ry: number, n: number, rand: () => number, color = '#5a4632'): string {
  return Array.from({ length: n }, () => {
    const t = rand() * Math.PI * 2, d = Math.sqrt(rand());
    return `<circle cx="${(cx + Math.cos(t) * rx * d).toFixed(1)}" cy="${(cy + Math.sin(t) * ry * d).toFixed(1)}" r="${(0.5 + rand() * 0.9).toFixed(1)}" fill="${color}" opacity="${(0.25 + rand() * 0.35).toFixed(2)}"/>`;
  }).join('');
}

/**
 * A place setting in flat colour: an organic stoneware plate (brown rim, forest glaze),
 * oat-glazed ceramic fork, knife and spoon, a cup of red and a flower.
 * filled=false draws an empty dashed spot.
 */
export function placeSetting(seed = 1, { filled = true } = {}): string {
  const r = rng(seed + 3);
  if (!filled) {
    const dash = 'stroke-dasharray="5 6"';
    return `<svg viewBox="0 0 200 150" aria-hidden="true" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round" ${dash}>
      <path d="${blob(100, 82, 46, 43, r)}"/><path d="${blob(100, 82, 36, 33, r)}"/>
      <path d="M36 52 L36 118 M30 52 L30 70 M42 52 L42 70"/><path d="M164 52 Q172 70 166 86 L166 118"/>
      <path d="M182 118 L182 82 M182 66 m-6 0 a6 9 0 1 0 12 0 a6 9 0 1 0 -12 0"/><path d="M150 14 L170 14 L168 42 L152 42 Z"/>
    </svg>`;
  }
  // Flat colours only: an organic oval plate (brown rim, forest glaze), gold cutlery, a cup of red.
  const plateOuter = blob(100, 82, 48, 42, r, 0.05);
  const glaze = blob(100, 82, 39, 33, r, 0.05);
  return `<svg viewBox="0 0 200 150" aria-hidden="true" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M18 40 L52 38 L54 124 L20 126 Z" fill="${BLUSH}"/>
    <path d="M23 44 L49 42.5 L50.5 120 L24.5 121.5 Z" stroke-width="1.1" stroke-dasharray="3 3"/>
    <path d="${plateOuter}" fill="${RIM}"/>
    <path d="${glaze}" fill="${GLAZE}" stroke="none"/>
    <path d="${blob(100, 82, 22, 19, r, 0.04)}" stroke="${SAGE}" stroke-width="1.6"/>
    <path d="M74 66 q6 -6 14 -8 M126 98 q-5 5 -12 7" stroke="${SAGE}" stroke-width="1.6"/>
    <path d="M29 44 L29 61 Q29 70 34 72.5 L34 118 Q36 122 38 118 L38 72.5 Q43 70 43 61 L43 44 L40.2 44 L40.2 58 L37.4 58 L37.4 44 L34.6 44 L34.6 58 L31.8 58 L31.8 44 Z" fill="${GOLD}"/>
    <path d="M163 44 Q178 56 172.5 86 L171.5 118 Q168 122 164.5 118 L164 86 Q162 64 163 44 Z" fill="${GOLD}"/>
    <ellipse cx="186" cy="62" rx="7.5" ry="10.5" fill="${GOLD}"/>
    <ellipse cx="186" cy="61" rx="4" ry="6.5" stroke-width="1.1"/>
    <path d="M166 50 Q173 62 170 82" stroke-width="1.1"/>
    <path d="M184.6 72.4 L184.2 118 Q186 121.5 187.8 118 L187.4 72.4" fill="${GOLD}"/>
    <path d="M150 12 L170 12 L167 42 L153 42 Z" fill="${CREME}"/>
    <path d="M151.4 24 L168.6 24 L167 42 L153 42 Z" fill="${POPPY}"/>
    <path d="M150 12 L170 12 L167 42 L153 42 Z"/>
    <path d="M151.4 24 Q160 27 168.6 24" stroke-width="1.2"/>
    <path d="M154 30 l1 8" stroke="${CREME}" stroke-width="1.6"/>
    ${flower(18, 18, 11, seed)}
  </svg>`;
}

/** Tiny plate icon for seat counts: green glaze when taken, bare line when open. */
export function miniPlate(taken: boolean, seed = 1): string {
  const r = rng(seed);
  return taken
    ? `<svg viewBox="0 0 24 24" aria-hidden="true" stroke="${INK}" stroke-width="1.3"><path d="${wobblyCircle(12, 12, 9.5, r)}" fill="${RIM}"/><path d="${wobblyCircle(12, 12, 6.5, r)}" fill="${GLAZE}" stroke="none"/></svg>`
    : `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="${wobblyCircle(12, 12, 9.5, r)}"/><path d="${wobblyCircle(12, 12, 6.5, r)}"/></svg>`;
}

/**
 * A little red Vietnamese plastic street stool, line-drawn.
 * taken=true is the red stool; false is an empty outline waiting for someone.
 */
export function stool(taken: boolean, seed = 1): string {
  const r = rng(seed + 7), j = () => (r() - 0.5) * 1.4;
  const red = POPPY, fill = taken ? red : 'none', ink = taken ? INK : 'currentColor';
  return `<svg class="stool${taken ? ' taken' : ''}" viewBox="0 0 40 44" aria-hidden="true" fill="none" stroke="${ink}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
    <path d="M${8 + j()} 14 L${4 + j()} 40 M${32 + j()} 14 L${36 + j()} 40 M${14 + j()} 15 L${12 + j()} 41 M${26 + j()} 15 L${28 + j()} 41" stroke="${taken ? '#1e1a16' : ink}" stroke-width="${taken ? 3.2 : 1.6}"/>
    <path d="M${7 + j()} 29 Q20 ${33 + j()} ${33 + j()} 29" stroke="${taken ? '#1e1a16' : ink}" stroke-width="${taken ? 2.6 : 1.4}"/>
    <path d="M5 9 Q5 4 20 4 Q35 4 35 9 L34 13 Q34 17 20 17 Q6 17 6 13 Z" fill="${fill}"/>
    <path d="M5 9 Q20 14 35 9"/>
    ${taken ? '<ellipse cx="20" cy="10.5" rx="3.6" ry="1.4" fill="${INK}" stroke="none"/>' : '<ellipse cx="20" cy="10.5" rx="3.6" ry="1.4"/>'}
  </svg>`;
}

export const underline = `<svg class="scribble" viewBox="0 0 300 20" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"><path d="M5 12 C60 2 110 18 160 9 S260 4 295 11"/></svg>`;

export function fmtDate(iso: string): { day: string; time: string } {
  const d = new Date(iso);
  return {
    day: d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }),
    time: d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }),
  };
}

const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s: unknown): string => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

export const plural = (n: number, word: string): string => `${n} ${word}${n === 1 ? '' : 's'}`;

export function $<T extends HTMLElement = HTMLElement>(sel: string): T {
  const el = document.querySelector<T>(sel);
  if (!el) throw new Error(`missing ${sel}`);
  return el;
}

export async function api<T = unknown>(url: string, opts: { method?: string; body?: unknown; headers?: Record<string, string> } = {}): Promise<T> {
  const res = await fetch(url, {
    method: opts.method ?? 'GET',
    headers: { 'content-type': 'application/json', ...opts.headers },
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error ?? `Request failed (${res.status})`);
  return data as T;
}
