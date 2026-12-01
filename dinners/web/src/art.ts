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

const INK = '#1f1c17', GLAZE = '#9dbf9a', GLAZE_DEEP = '#4e7457', RIM = '#c39463', CLAY = '#a8754a', POPPY = '#e0592f', CREME = '#fffbec', OAT = '#efe3c8';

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
 * A place setting that looks like handmade pottery: a lopsided stoneware plate with a raw toasted
 * clay rim, green glaze that stops short and pools darker in the middle, speckles; chunky ceramic
 * fork, spoon and butter knife in oat glaze; a little hand-thrown cup of red; a flower.
 * filled=false draws an empty dashed spot.
 */
export function placeSetting(seed = 1, { filled = true } = {}): string {
  const r = rng(seed + 3), id = `pg${seed}${Math.floor(r() * 1e6)}`;
  if (!filled) {
    const dash = 'stroke-dasharray="5 6"';
    return `<svg viewBox="0 0 200 150" aria-hidden="true" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round" ${dash}>
      <path d="${blob(100, 82, 46, 43, r)}"/><path d="${blob(100, 82, 36, 33, r)}"/>
      <path d="M36 52 L36 118 M30 52 L30 70 M42 52 L42 70"/><path d="M164 52 Q172 70 166 86 L166 118"/>
      <path d="M182 118 L182 82 M182 66 m-6 0 a6 9 0 1 0 12 0 a6 9 0 1 0 -12 0"/><path d="M150 14 L170 14 L168 42 L152 42 Z"/>
    </svg>`;
  }
  const plateOuter = blob(100, 84, 47, 44, r, 0.07);
  const glaze = blob(99 + (r() - 0.5) * 3, 82 + (r() - 0.5) * 3, 38, 35, r, 0.11);
  const well = blob(100, 83, 24, 22, r, 0.12);
  return `<svg viewBox="0 0 200 150" aria-hidden="true" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    <defs>
      <radialGradient id="${id}g" cx="50%" cy="48%" r="55%">
        <stop offset="0" stop-color="${GLAZE_DEEP}" stop-opacity=".85"/><stop offset=".45" stop-color="${GLAZE}"/><stop offset="1" stop-color="#b9d3b2"/>
      </radialGradient>
      <radialGradient id="${id}r" cx="45%" cy="40%" r="65%"><stop offset="0" stop-color="${RIM}"/><stop offset="1" stop-color="${CLAY}"/></radialGradient>
    </defs>
    <ellipse cx="102" cy="${88 + r()}" rx="48" ry="44" fill="${INK}" opacity=".08" stroke="none"/>
    <path d="${plateOuter}" fill="url(#${id}r)"/>
    ${speckles(100, 84, 44, 41, 26, r, '#5a3c22')}
    <path d="${glaze}" fill="url(#${id}g)" stroke="${GLAZE_DEEP}" stroke-width=".9" stroke-opacity=".5"/>
    <path d="${well}" stroke="${GLAZE_DEEP}" stroke-width="1.1" opacity=".45"/>
    ${speckles(99, 82, 34, 31, 22, r, '#2f4a35')}
    <path d="M78 68 q8 -10 20 -10" stroke="${CREME}" stroke-width="3" opacity=".55"/>
    <path d="M${150 + r() * 2} 95 l2 3" stroke="${CREME}" stroke-width="2" opacity=".4"/>

    <!-- ceramic fork -->
    <path d="M30 50 Q29 44 31 43 L32.5 62 M36 49 Q36 43 37 43 L37.5 62 M43 50 Q44 44 42 43 L41.5 62
             M28.5 58 Q28 70 34 73 L33 118 Q36 122 39 118 L39 73 Q46 70 45 58 Z" fill="${OAT}"/>
    ${speckles(36, 95, 2.5, 20, 6, r)}
    <!-- ceramic butter knife -->
    <path d="M160 48 Q173 58 170 84 Q168 88 164 87 L163 118 Q166 123 169 118 L169 88" fill="${OAT}"/>
    <path d="M160 48 Q158 70 163 87" />
    ${speckles(166, 72, 3, 12, 5, r)}
    <!-- ceramic spoon -->
    <path d="M182 120 Q178 100 181 84 Q186 84 184 100 Z" fill="${OAT}"/>
    <path d="${blob(182, 70, 7, 11, r, 0.08)}" fill="${OAT}"/>
    <path d="${blob(182, 69, 4, 7, r, 0.1)}" stroke-width="1" opacity=".5"/>
    <!-- hand-thrown cup with red -->
    <path d="M149 12 Q160 9 171 12 Q170 30 168 40 Q160 44 152 40 Q150 30 149 12 Z" fill="${OAT}"/>
    <path d="M150.5 20 Q160 23 169.5 20 Q169 30 167.5 38 Q160 41 152.5 38 Q151 30 150.5 20 Z" fill="${POPPY}" stroke="none" opacity=".85"/>
    <path d="M149 12 Q160 16 171 12"/>
    ${speckles(160, 30, 9, 10, 6, r)}
    ${flower(18, 18, 11, seed)}
  </svg>`;
}

/** Tiny plate icon for seat counts: green glaze when taken, bare line when open. */
export function miniPlate(taken: boolean, seed = 1): string {
  const r = rng(seed);
  return taken
    ? `<svg viewBox="0 0 24 24" aria-hidden="true" stroke="#1f1c17" stroke-width="1.3"><path d="${wobblyCircle(12, 12, 9.5, r)}" fill="#c39463"/><path d="${wobblyCircle(12, 12, 6.5, r)}" fill="#9dbf9a"/></svg>`
    : `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="${wobblyCircle(12, 12, 9.5, r)}"/><path d="${wobblyCircle(12, 12, 6.5, r)}"/></svg>`;
}

/**
 * A little red Vietnamese plastic street stool, line-drawn.
 * taken=true is the red stool; false is an empty outline waiting for someone.
 */
export function stool(taken: boolean, seed = 1): string {
  const r = rng(seed + 7), j = () => (r() - 0.5) * 1.4;
  const red = '#d23b2a', fill = taken ? red : 'none', ink = taken ? '#1f1c17' : 'currentColor';
  return `<svg class="stool${taken ? ' taken' : ''}" viewBox="0 0 40 44" aria-hidden="true" fill="none" stroke="${ink}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
    <path d="M${8 + j()} 14 L${4 + j()} 40 M${32 + j()} 14 L${36 + j()} 40 M${14 + j()} 15 L${12 + j()} 41 M${26 + j()} 15 L${28 + j()} 41" stroke="${taken ? '#a3281c' : ink}" stroke-width="${taken ? 3.2 : 1.6}"/>
    <path d="M${7 + j()} 29 Q20 ${33 + j()} ${33 + j()} 29" stroke="${taken ? '#a3281c' : ink}" stroke-width="${taken ? 2.6 : 1.4}"/>
    <path d="M5 9 Q5 4 20 4 Q35 4 35 9 L34 13 Q34 17 20 17 Q6 17 6 13 Z" fill="${fill}"/>
    <path d="M5 9 Q20 14 35 9"/>
    ${taken ? '<path d="M12 7.5 q6 -2 12 -1" stroke="#fffbec" stroke-width="1.4" opacity=".7"/><ellipse cx="20" cy="10.5" rx="3.6" ry="1.4" fill="#1f1c17" stroke="none" opacity=".55"/>' : '<ellipse cx="20" cy="10.5" rx="3.6" ry="1.4"/>'}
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
