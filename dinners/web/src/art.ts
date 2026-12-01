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

const PLATE_COLORS = ['#6b7a3a', '#e79aa9', '#efb43f', '#a796c8', '#9cc3cf', '#8fae6b'];
const PETALS = ['#e79aa9', '#efb43f', '#a796c8', '#d9653f', '#fffbec'];

/** A little hand-drawn daisy, used as table decoration. */
export function flower(x: number, y: number, size: number, seed: number): string {
  const r = rng(seed + 11), petal = PETALS[seed % PETALS.length], n = 5 + (seed % 2);
  const petals = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 + r() * 0.3;
    const px = x + Math.cos(a) * size * 0.55, py = y + Math.sin(a) * size * 0.55;
    return `<ellipse cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" rx="${(size * 0.32).toFixed(1)}" ry="${(size * 0.2).toFixed(1)}" transform="rotate(${((a * 180) / Math.PI).toFixed(0)} ${px.toFixed(1)} ${py.toFixed(1)})" fill="${petal}" fill-opacity=".85"/>`;
  }).join('');
  return `<g stroke-width="1.6"><path d="M${x} ${y + size * 0.4} Q${x - size * 0.4} ${y + size * 1.3} ${x - size * 0.1} ${y + size * 2}" stroke="#6b7a3a"/><path d="M${x - size * 0.25} ${y + size * 1.3} q-${size * 0.6} -${size * 0.1} -${size * 0.7} -${size * 0.5} q${size * 0.5} -${size * 0.1} ${size * 0.7} ${size * 0.5}z" fill="#a8c47a" stroke="#6b7a3a"/>${petals}<circle cx="${x}" cy="${y}" r="${(size * 0.22).toFixed(1)}" fill="#efb43f"/></g>`;
}

/** A full place setting: fork, plate, knife, spoon, glass. filled=false draws an empty dashed spot. */
export function placeSetting(seed = 1, { filled = true } = {}): string {
  const r = rng(seed + 3), color = PLATE_COLORS[seed % PLATE_COLORS.length];
  const ink = '#2e2a1f', dash = filled ? '' : 'stroke-dasharray="5 6"';
  const food = filled ? `<path d="${wobblyCircle(100, 82, 20, r)}" fill="${color}" fill-opacity=".25" stroke="none"/>` : '';
  return `<svg viewBox="0 0 200 150" aria-hidden="true" fill="none" stroke="${ink}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
    <ellipse cx="100" cy="86" rx="70" ry="22" fill="${color}" fill-opacity="${filled ? 0.12 : 0}" stroke="none"/>
    <path d="${wobblyCircle(100, 82, 46, r)}" fill="${filled ? '#fffdf7' : 'none'}" ${dash}/>
    <path d="${wobblyCircle(100, 82, 33, r)}" stroke="${color}" stroke-width="2" ${dash}/>
    ${food}
    <path d="M38 50 L38 118 M32 50 L32 66 Q32 74 38 74 Q44 74 44 66 L44 50 M38 50 L38 66" ${dash}/>
    <path d="M160 50 Q170 62 166 84 L162 84 L162 118" ${dash}/>
    <path d="M178 118 L178 76 M178 62 m-5 0 a5 8 0 1 0 10 0 a5 8 0 1 0 -10 0" ${dash}/>
    <path d="M150 14 L170 14 L167 30 Q160 38 153 30 Z M160 36 L160 46 M153 46 L167 46" stroke="${filled ? '#9cc3cf' : ink}" ${dash}/>
    ${filled ? flower(20, 18, 12, seed) : ''}
    ${filled ? '<path d="M152 22 L168 22" stroke="#e79aa9" stroke-width="2" opacity=".8"/>' : ''}
  </svg>`;
}

/** Tiny plate icon for seat counts. */
export function miniPlate(taken: boolean, seed = 1): string {
  const r = rng(seed);
  return `<svg viewBox="0 0 24 24" aria-hidden="true" fill="${taken ? '#6b7a3a' : 'none'}" fill-opacity="${taken ? 0.55 : 0}" stroke="currentColor" stroke-width="1.6" stroke-linecap="round">
    <path d="${wobblyCircle(12, 12, 9, r)}"/><path d="${wobblyCircle(12, 12, 5, r)}" fill="none"/></svg>`;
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
