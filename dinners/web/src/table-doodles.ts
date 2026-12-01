// Line-art table doodles: black ink, one warm accent (poppy), the odd glaze-green fill.
const INK = '#1f1c17', POPPY = '#e0592f', GLAZE = '#4e7457', CREME = '#fffdf7', SAGE = '#cfe3c1';
const svg = (vb: string, body: string, cls = '') =>
  `<svg class="doodle ${cls}" data-drag viewBox="${vb}" aria-hidden="true" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

/** Two glasses of red clinking, with a little "cin cin!". Hover makes them clink. */
export const cinCin = svg('0 0 140 120', `
  <g class="glass-l">
    <path d="M22 36 L50 32 L48 58 Q38 68 28 60 Z" fill="${POPPY}" stroke="none"/>
    <path d="M18 18 L54 14 L52 50 Q40 66 26 54 Z"/>
    <path d="M39 61 L42 96 M30 98 Q42 94 54 96"/>
  </g>
  <g class="glass-r">
    <path d="M90 36 L116 40 L110 64 Q98 72 90 62 Z" fill="${POPPY}" stroke="none"/>
    <path d="M86 20 L122 25 L114 60 Q100 72 88 58 Z"/>
    <path d="M101 67 L96 100 M84 100 Q96 98 108 102"/>
  </g>
  <path class="clink" d="M62 10 l6 -6 M70 16 l9 -3 M58 4 l0 -3" stroke="${POPPY}"/>
  <text x="60" y="118" font-family="Nothing You Could Do, cursive" font-size="15" fill="${INK}" stroke="none" transform="rotate(-6 60 112)">cin cin!</text>`, 'd-cincin');

/** A pair of cherries. */
export const cherries = svg('0 0 80 90', `
  <path d="M40 8 Q36 30 22 52 M40 8 Q48 34 58 56"/>
  <path d="M40 8 Q56 2 66 12 Q54 18 40 8 Z" fill="${SAGE}"/>
  <path d="M43 8.5 Q54 9 62 11" stroke-width="1.2"/>
  <circle cx="22" cy="64" r="13" fill="${POPPY}"/><circle cx="58" cy="66" r="13" fill="${POPPY}"/>
  <path d="M15 60 q3 -5 8 -5 M51 62 q3 -5 8 -5" stroke="${CREME}" stroke-width="2.4"/>
  <path d="M40 8 l0 -3" stroke-width="2.6"/>`, 'd-cherries');

/** Half a lemon, line only. */
export const lemon = svg('0 0 90 70', `
  <path d="M10 46 A35 35 0 0 1 80 46 Z"/>
  <path d="M17 46 A28 28 0 0 1 73 46"/>
  <path d="M45 46 L45 22 M45 46 L28 28 M45 46 L62 28 M45 46 L22 40 M45 46 L68 40"/>
  <path d="M30 56 q15 6 30 0" stroke-dasharray="2 5"/>`, 'd-lemon');

/** A taper candle with a flicker. */
export const candle = svg('0 0 50 130', `
  <path class="flame" d="M25 6 Q32 16 25 26 Q18 16 25 6 Z" fill="${POPPY}"/>
  <path d="M25 26 L25 32"/>
  <path d="M19 34 Q25 31 31 34 L31 104 L19 104 Z"/>
  <path d="M10 104 Q25 98 40 104 Q42 112 25 114 Q8 112 10 104 Z" fill="${SAGE}"/>`, 'd-candle');

/** A sprig of leaves. */
export const sprig = svg('0 0 70 90', `
  <path d="M12 84 Q30 50 58 8"/>
  <path d="M24 60 Q8 56 6 42 Q22 44 24 60 Z" fill="${SAGE}"/>
  <path d="M32 46 Q34 30 48 26 Q48 42 32 46 Z" fill="${SAGE}"/>
  <path d="M42 30 Q30 22 30 10 Q44 16 42 30 Z"/>`, 'd-sprig');

export function mountHeroDoodles(el: HTMLElement): void {
  el.insertAdjacentHTML('beforeend', cinCin + cherries);
}
