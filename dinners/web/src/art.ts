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
    return `<ellipse cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" rx="${(size * 0.32).toFixed(1)}" ry="${(size * 0.2).toFixed(1)}" transform="rotate(${((a * 180) / Math.PI).toFixed(0)} ${px.toFixed(1)} ${py.toFixed(1)})" fill="${accent ? '#e0592f' : '#fffbec'}"/>`;
  }).join('');
  return `<g stroke-width="1.5"><path d="M${x} ${y + size * 0.4} Q${x - size * 0.4} ${y + size * 1.3} ${x - size * 0.1} ${y + size * 2}"/><path d="M${x - size * 0.25} ${y + size * 1.3} q-${size * 0.6} -${size * 0.1} -${size * 0.7} -${size * 0.5} q${size * 0.5} -${size * 0.1} ${size * 0.7} ${size * 0.5}z" fill="#4e7457" fill-opacity=".35"/>${petals}<circle cx="${x}" cy="${y}" r="${(size * 0.2).toFixed(1)}" fill="${accent ? '#1f1c17' : '#e0592f'}"/></g>`;
}

const INK = '#1f1c17', GLAZE = '#4e7457', RIM = '#9b6b3c', POPPY = '#e0592f', CREME = '#fffbec';

/**
 * A full place setting in black line art: tor's green-glaze plate with a toasted rim,
 * fork, knife, spoon, a glass of red, and a little flower. filled=false draws an empty dashed spot.
 */
export function placeSetting(seed = 1, { filled = true } = {}): string {
  const r = rng(seed + 3);
  const dash = filled ? '' : 'stroke-dasharray="5 6"';
  const plate = filled
    ? `<path d="${wobblyCircle(100, 82, 46, r)}" fill="${RIM}"/>
       <path d="${wobblyCircle(100, 82, 39, r)}" fill="${GLAZE}" stroke="none"/>
       <path d="${wobblyCircle(100, 82, 39, r)}" stroke="${INK}" stroke-width="1.4" opacity=".55"/>
       <path d="M84 70 q6 -6 13 -5" stroke="${CREME}" stroke-width="2" opacity=".55"/>`
    : `<path d="${wobblyCircle(100, 82, 46, r)}" ${dash}/><path d="${wobblyCircle(100, 82, 39, r)}" ${dash}/>`;
  return `<svg viewBox="0 0 200 150" aria-hidden="true" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
    ${plate}
    <path d="M38 50 L38 118 M32 50 L32 66 Q32 74 38 74 Q44 74 44 66 L44 50 M38 50 L38 66" ${dash}/>
    <path d="M160 50 Q170 62 166 84 L162 84 L162 118" ${dash}/>
    <path d="M178 118 L178 76 M178 62 m-5 0 a5 8 0 1 0 10 0 a5 8 0 1 0 -10 0" ${dash}/>
    ${filled ? `<path d="M152.5 21 L167.5 21 L166 29 Q160 35 154 29 Z" fill="${POPPY}" stroke="none"/>` : ''}
    <path d="M150 12 L170 12 L167 30 Q160 38 153 30 Z M160 36 L160 46 M153 46 L167 46" ${dash}/>
    ${filled ? flower(20, 18, 12, seed) : ''}
  </svg>`;
}

/** Tiny plate icon for seat counts: green glaze when taken, bare line when open. */
export function miniPlate(taken: boolean, seed = 1): string {
  const r = rng(seed);
  return taken
    ? `<svg viewBox="0 0 24 24" aria-hidden="true" stroke="#1f1c17" stroke-width="1.3"><path d="${wobblyCircle(12, 12, 9.5, r)}" fill="#9b6b3c"/><path d="${wobblyCircle(12, 12, 6.5, r)}" fill="#4e7457"/></svg>`
    : `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="${wobblyCircle(12, 12, 9.5, r)}"/><path d="${wobblyCircle(12, 12, 6.5, r)}"/></svg>`;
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
