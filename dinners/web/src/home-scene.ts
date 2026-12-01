// The illustrated bits of the home page: a tablescape, "how it works" polaroids,
// theme stickers on each dinner card and a wall of draggable theme stickers.
// Food doodles and pottery plates come from the game's doodles.js (a classic script loaded first).
import { placeSetting, stool, flower } from './art.js';
import { sprig } from './table-doodles.js';
import { THEMES } from './themes.js';

declare function doodle(id: string, size?: number): string;
declare function doodleInner(id: string): string;
declare function potteryPlate(cx: number, cy: number, r: number, seed: number, glaze?: boolean): string;
declare const TG_WOBBLE_DEFS: string;

const hasDoodles = () => typeof doodleInner === 'function' && typeof potteryPlate === 'function';

/** Best doodle for a theme name; falls back to a chef hat. */
export function themeDoodleId(theme: string | null | undefined): string {
  const t = (theme ?? '').toLowerCase();
  const map: [RegExp, string][] = [
    [/hot ?pot|soup|souper|broth/, 'pot'], [/dumpling|gyoza|bao/, 'dumpling'], [/potato|spud|fries/, 'potato'],
    [/stick|skewer|kebab/, 'skewer'], [/breakfast|pancake|brunch/, 'pancakes'], [/sushi|maki/, 'sushi'],
    [/oyster|aphrodis/, 'oyster'], [/\bpi\b|pie/, 'pie'], [/rainbow|heirloom/, 'rainbow'], [/taco|burrito/, 'burrito'],
    [/pizza/, 'pizza'], [/dessert|sweet|ice cream/, 'icecream'],
  ];
  return map.find(([re]) => re.test(t))?.[1] ?? 'chefhat';
}

/** A doodle served on a small oat-glazed stoneware plate. */
export function platedDoodle(id: string, seed: number, cls = ''): string {
  if (!hasDoodles()) return '';
  return `<svg class="plated ${cls}" viewBox="0 0 120 120" aria-hidden="true">${potteryPlate(60, 60, 54, seed, false)}<svg x="30" y="28" width="60" height="60" viewBox="0 0 48 48">${doodleInner(id)}</svg></svg>`;
}

function tablescape(): string {
  const dishes = ['dumpling', 'pot', 'sushi'];
  const centre = hasDoodles()
    ? `<svg class="centre" viewBox="0 0 260 150" aria-hidden="true">
        ${potteryPlate(130, 78, 70, 41, false)}
        ${dishes.map((d, i) => `<svg x="${74 + i * 40}" y="${54 + (i === 1 ? -4 : 4)}" width="46" height="46" viewBox="0 0 48 48">${doodleInner(d)}</svg>`).join('')}
        <g stroke="#1e1a16" stroke-width="1.6" fill="none">${flower(26, 30, 12, 3)}${flower(232, 112, 10, 4)}</g>
      </svg>`
    : '';
  const stools = [0, 1, 2, 3].map((k) => `<span class="ts-stool s${k}" data-drag>${stool(true, 90 + k)}</span>`).join('');
  return `<section class="tablescape" aria-label="the table, set">
    <div class="cloth">
      <div class="setting a">${placeSetting(11)}</div>
      ${centre}
      <div class="setting b">${placeSetting(23)}</div>
    </div>
    ${stools}
    <span class="ts-sprig">${sprig}</span>
  </section>`;
}

function howItWorks(): string {
  const steps: [string, string, string][] = [
    ['calendar', 'pick a night', 'tor posts a few dates, each with a theme. find one that suits.'],
    ['place', 'set your place', 'add your name and up to three friends. that is it, no account.'],
    ['chefhat', 'help build the menu', 'a one minute game about what you love. tor cooks from it.'],
  ];
  const art = (k: string, i: number) => {
    if (k === 'place') return placeSetting(5 + i);
    if (k === 'calendar') return `<svg viewBox="0 0 120 100" aria-hidden="true" fill="none" stroke="#1e1a16" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M18 22 Q60 18 102 22 L100 88 Q60 92 20 88 Z" fill="#fcf8f0"/><path d="M18 22 Q60 18 102 22 L102 38 Q60 35 18 38 Z" fill="#8c1d24"/>
        <path d="M38 12 v16 M82 12 v16"/>
        <path d="M32 52 h8 M52 52 h8 M72 52 h8 M32 68 h8 M72 68 h8 M32 82 h8 M52 82 h8"/>
        <path d="M48 62 Q56 56 64 62 Q66 74 56 78 Q46 74 48 62 Z" fill="#d9502d"/></svg>`;
    return platedDoodle(k, 70 + i);
  };
  return `<section class="how" aria-label="how it works">
    ${steps.map(([k, t, d], i) => `<figure class="polaroid p${i}" data-drag>
      <div class="snap">${art(k, i)}</div>
      <figcaption><span class="n">${i + 1}</span> ${t}<small>${d}</small></figcaption>
    </figure>`).join('')}
  </section>`;
}

function themeWall(): string {
  const label = (t: string) => t.replace(/\s*\(.*\)$/, '');
  return `<section class="wall" aria-label="themes tor has in mind">
    <h2 class="wall-title">on tor&rsquo;s someday list</h2>
    <p class="wall-sub">drag them around, they are stickers</p>
    <div class="stickers">
      ${THEMES.map((t, i) => `<span class="sticker k${i % 5}" data-drag style="--r:${((i * 37) % 11) - 5}deg">
        ${hasDoodles() ? doodle(themeDoodleId(t), 40) : ''}<span>${label(t)}</span></span>`).join('')}
    </div>
  </section>`;
}

/** Put the scene pieces into the page. */
export function mountHomeScene(): void {
  if (hasDoodles() && !document.getElementById('tg-wobble')) document.body.insertAdjacentHTML('beforeend', TG_WOBBLE_DEFS);
  document.getElementById('scene')?.insertAdjacentHTML('beforeend', tablescape());
  document.getElementById('how')?.insertAdjacentHTML('beforeend', howItWorks());
  document.getElementById('wall')?.insertAdjacentHTML('beforeend', themeWall());
}
