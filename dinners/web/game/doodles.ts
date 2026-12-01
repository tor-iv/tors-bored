// Hand-drawn doodles for the taste game: thin ink line art on a 48x48 grid,
// with the main shape flat-filled in one color (like a printed food doodle
// sheet: black line, solid red-orange or glaze-green fill). Replaces every emoji in the game.
// Palette matches the site tokens in public/styles.css. Add a doodle by adding an entry to DOODLES.

// CSS variables so doodles follow the site light/dark theme; used in style="" (attributes cannot take var()).
const TG_INK = "var(--ink, #1f1c17)";
const TG_CARD = "var(--card, #fffdf7)";
// Mostly unfilled line work. Only two fills are used, one per icon at most:
// poppy (tor's doodle-sheet accent) and a pastel leaf green. The dark plate
// glaze is kept for plates only, as a highlight. Other entries stay as hints of what color the thing is, unfilled.
const W = { red: "#e0592f", sage: "#cfe3c1", plum: "", sky: "", sun: "", tan: "", pink: "", brown: "#9b6b3c", olive: "#4e7457" };
const FILLED = new Set([W.red, W.sage]);

interface Doodle { wash: string; d: string; fill?: string }

// d is SVG markup (paths/circles) drawn with the ink stroke.
const DOODLES: Record<string, Doodle> = {
  // vibes
  sock: { wash: W.red, d: `<path d="M18 6h14v18l6 8c3 5-1 11-7 10l-12-3c-5-1-6-7-3-10l2-3z"/><path d="M18 12h14M18 17h14"/><path d="M27 36c2-3 6-3 8 0"/>` },
  raccoon: { wash: W.sky, d: `<path d="M10 14l4-8 6 6h8l6-6 4 8c2 6 1 14-4 19-6 6-14 6-20 0-5-5-6-13-4-19z"/><path d="M12 20c4-3 8-2 10 2-2 4-7 4-10 1zM36 20c-4-3-8-2-10 2 2 4 7 4 10 1z" style="fill:${TG_INK}"/><path d="M22 31c1 2 3 2 4 0"/><circle cx="24" cy="28" r="1.5" style="fill:${TG_INK}"/>` },
  tophat: { wash: W.plum, d: `<path d="M14 34V12c0-2 20-2 20 0v22"/><path d="M6 36c4-3 32-3 36 0-4 3-32 3-36 0z"/><path d="M14 28c6 2 14 2 20 0" stroke="${W.red}" stroke-width="3"/>` },
  flask: { wash: W.sage, d: `<path d="M19 6h10M21 6v13L10 38c-2 3 0 5 3 5h22c3 0 5-2 3-5L27 19V6"/><path d="M14 31c6-2 14 2 20 0"/><circle cx="22" cy="36" r="1.6"/><circle cx="28" cy="38" r="1"/><circle cx="31" cy="10" r="2"/><circle cx="35" cy="5" r="1.4"/>` },
  // little red Vietnamese plastic stool (tor's cameo request)
  stool: { wash: W.red, d: `<path d="M10 17h28l-2 26h-5l-2-12H17l-2 12h-5z"/><path d="M7 12c0-2 34-2 34 0v5H7z" style="fill:${W.red}"/><path d="M19 14.5h10"/><path d="M12 25h24"/>` },
  // spice
  milk: { wash: W.sky, d: `<path d="M15 8h18l-2 34H17z"/><path d="M16 18c5 2 11-2 16 0"/>` },
  chili: { wash: W.red, d: `<path d="M30 10c-2 0-3 2-3 4-6 1-8 8-10 14-2 5-6 9-10 11 10 2 22-4 25-14 1-5 0-9-2-11"/><path d="M27 14c1-4 4-7 8-8"/>` },
  flame: { wash: W.sun, d: `<path d="M24 44c-9 0-14-6-13-14 1-7 7-10 8-18 5 4 6 9 5 12 3-2 4-5 4-8 6 5 9 11 8 17-1 7-6 11-12 11z"/><path d="M24 44c-4 0-6-3-5-7 1-3 4-4 5-8 3 3 5 6 4 10 0 3-2 5-4 5z"/>` },
  // ingredients
  herb: { wash: W.sage, d: `<path d="M24 44V14M24 30c-6-1-10-6-10-12 6 1 10 5 10 12zM24 24c5-1 9-6 9-11-5 1-9 5-9 11zM24 36c5 0 9-3 10-8-5 0-9 3-10 8z"/>` },
  mushroom: { wash: W.red, d: `<path d="M6 24C6 12 14 6 24 6s18 6 18 18z"/><path d="M18 24l-2 16c0 3 16 3 16 0l-2-16"/><circle cx="16" cy="15" r="2.5"/><circle cx="28" cy="11" r="2"/><circle cx="33" cy="18" r="2.2"/>` },
  cheese: { wash: W.sun, d: `<path d="M6 34l30-20 6 6v14z"/><path d="M6 34v6h36v-6"/><circle cx="20" cy="37" r="2"/><circle cx="32" cy="27" r="2.5"/><circle cx="37" cy="37" r="1.5"/>` },
  olive: { wash: W.sage, d: `<ellipse cx="20" cy="28" rx="10" ry="13" transform="rotate(-20 20 28)"/><circle cx="17" cy="24" r="3" stroke="${W.red}"/><path d="M27 17c3-6 8-9 14-9-2 5-7 8-12 9"/>` },
  shrimp: { wash: W.pink, d: `<path d="M36 12c-12-4-26 4-26 16 0 7 6 12 13 12 4 0 7-2 7-5"/><path d="M30 35c4 4 8 4 10 2-1-3-4-4-7-4"/><path d="M18 18c2 4 2 8 0 12M24 15c2 4 2 9 0 14M30 14c1 4 1 8-1 12"/><path d="M36 12l6-6M36 12l7 1"/>` },
  fish: { wash: W.sky, d: `<path d="M6 24c6-9 18-12 28-4l8-7v22l-8-7c-10 8-22 5-28-4z"/><circle cx="14" cy="22" r="1.6" style="fill:${TG_INK}"/><path d="M20 20c2 3 2 6 0 8"/>` },
  eggplant: { wash: W.plum, d: `<path d="M30 14c6 6 6 16 0 23-6 7-18 7-21 1-3-6 4-10 8-15 4-4 7-12 13-9z"/><path d="M28 14c2-3 5-4 9-3-1 4-4 6-7 6M32 10l3-5"/>` },
  beet: { wash: W.plum, d: `<path d="M24 18c9 0 14 6 12 13-2 8-8 11-12 15-4-4-10-7-12-15-2-7 3-13 12-13z"/><path d="M24 18c-2-6-6-10-10-12M24 18c0-6 2-10 6-13M24 18c3-4 8-6 12-5"/>` },
  coconut: { wash: W.tan, d: `<circle cx="24" cy="26" r="16"/><path d="M8 26c8 4 24 4 32 0"/><circle cx="19" cy="17" r="1.5" style="fill:${TG_INK}"/><circle cx="24" cy="15" r="1.5" style="fill:${TG_INK}"/><circle cx="29" cy="17" r="1.5" style="fill:${TG_INK}"/>` },
  sheep: { wash: W.tan, d: `<path d="M12 28c-4-1-5-7-1-9 0-5 6-7 9-4 2-4 9-4 11 0 4-2 9 1 8 6 4 2 3 8-1 8-1 4-7 5-10 2-3 3-10 3-12-1-2 1-4 0-4-2z"/><path d="M16 32v8M22 33v7M30 33v7M35 32v8"/><path d="M38 20c3-1 6 1 6 4s-3 5-6 3"/>` },
  tofu: { wash: W.sun, d: `<path d="M8 20l14-8 18 6-14 8zM8 20v14l18 8V26M40 18v14l-14 10"/>` },
  onion: { wash: W.plum, d: `<path d="M24 8c-2 6-14 12-14 22 0 8 6 12 14 12s14-4 14-12c0-10-12-16-14-22z"/><path d="M24 14c-4 8-6 18-2 28M24 14c4 8 6 18 2 28M20 42l-2 3M28 42l2 3"/>` },
  dots: { wash: W.tan, d: `<path d="M24 4v40"/><circle cx="24" cy="13" r="5.5" style="fill:${TG_CARD}"/><circle cx="24" cy="25" r="5.5" style="fill:${TG_CARD}"/><circle cx="24" cy="37" r="5.5" style="fill:${TG_CARD}"/>` },
  steak: { wash: W.red, d: `<path d="M10 20c2-8 12-12 22-10 8 2 12 8 10 16-2 9-12 14-22 12-8-2-12-10-10-18z"/><path d="M16 22c6-3 14-3 20 1M14 30c6-2 14-1 20 2"/>` },
  ginger: { wash: W.sun, d: `<path d="M8 30c0-6 6-8 10-6 0-6 6-8 9-4 2-4 8-4 10 0 4 0 6 4 4 8-2 5-10 8-18 8S8 34 8 30z"/><path d="M18 24c1 3 0 6-2 8M27 20c1 3 1 6 0 9"/>` },
  leaf: { wash: W.sage, d: `<path d="M8 40C8 20 20 8 40 8c0 20-12 32-32 32z"/><path d="M8 40L32 16M18 30h8M24 24v-7"/>` },
  garlic: { wash: W.tan, d: `<path d="M24 6c0 6-14 10-14 22 0 8 6 14 14 14s14-6 14-14C38 16 24 12 24 6z"/><path d="M24 14c-5 6-6 16-3 28M24 14c5 6 6 16 3 28M14 42c6 2 14 2 20 0"/>` },
  potato: { wash: W.tan, d: `<path d="M7 27c0-10 10-17 21-15 9 2 14 9 12 17-2 9-10 13-19 12C12 40 7 34 7 27z" fill="#efe3c8"/><path d="M15 21c1.5.5 2 1.5 1.8 2.6M27 18.5c1 .6 1.3 1.6 1 2.6M23 30c1.2 0 2 .8 2.2 1.8M33 27.5c1 .4 1.4 1.2 1.2 2.2M17 33c1 0 1.6.6 1.8 1.4" stroke-width="1.4"/><path d="M30 13c3 1 6 3 8 6" stroke-width="1.4"/><path d="M38 10c1-3 4-4 6-3-1 2-3 4-6 3z" fill="#cfe3c1" stroke-width="1.4"/>` },
  bacon: { wash: W.red, d: `<path d="M6 18c6-6 10 2 16-4s10 2 20-4v10c-10 6-14-2-20 4S12 22 6 28z"/><path d="M8 23c6-5 9 1 14-3s10 0 18-5" stroke="${W.red}"/><path d="M6 28v8c6-6 10 2 16-4s10 2 20-4V18"/>` },
  pepper: { wash: W.red, d: `<path d="M14 18c-6 4-6 16 0 22 4 4 8 2 10 0 2 2 6 4 10 0 6-6 6-18 0-22-4-2-7 0-10 0s-6-2-10 0z"/><path d="M24 18c0-6 2-10 7-12M24 18v22"/>` },
  pineapple: { wash: W.sun, d: `<ellipse cx="24" cy="31" rx="11" ry="13"/><path d="M15 23l18 16M33 23L15 39M14 31l7-8M34 31l-7-8"/><path d="M24 18c-1-5-5-9-9-10 3 0 6 2 8 4 0-4 1-7 1-9 1 3 1 6 1 9 2-2 5-4 8-4-4 1-8 5-9 10"/>` },
  octopus: { wash: W.pink, d: `<path d="M12 24c0-10 6-16 12-16s12 6 12 16"/><path d="M12 24c-2 6-6 8-8 8M18 26c-1 8-4 12-7 14M24 26v16M30 26c1 8 4 12 7 14M36 24c2 6 6 8 8 8"/><circle cx="20" cy="18" r="1.5" style="fill:${TG_INK}"/><circle cx="28" cy="18" r="1.5" style="fill:${TG_INK}"/>` },
  berries: { wash: W.sky, d: `<circle cx="16" cy="28" r="7"/><circle cx="30" cy="30" r="8"/><circle cx="24" cy="16" r="6"/><path d="M14 27l2 2 2-2M28 29l2 2 2-2M22 15l2 2 2-2"/>` },
  strawberry: { wash: W.red, d: `<path d="M24 44C14 36 8 26 12 18c3-5 9-4 12-2 3-2 9-3 12 2 4 8-2 18-12 26z"/><path d="M16 16c2-4 5-6 8-6 3 0 6 2 8 6M24 10V5"/><path d="M18 24h.1M28 23h.1M23 30h.1M17 32h.1M30 31h.1M24 37h.1" stroke-width="3"/>` },
  honey: { wash: W.sun, d: `<path d="M12 18h24v20c0 4-4 6-12 6s-12-2-12-6z"/><path d="M14 18c0-4 20-4 20 0M16 12h16v6H16z"/><path d="M12 26c4 2 6-2 8 2s6 2 8-2 6 0 8 0"/>` },
  cherries: { wash: W.red, d: `<circle cx="14" cy="34" r="7"/><circle cx="32" cy="36" r="7"/><path d="M14 27c2-10 8-16 16-20M32 29c-2-8-2-16-2-22"/><path d="M30 7c4 0 8 2 10 6-4 1-8-1-10-6z"/>` },
  pie: { wash: W.tan, d: `<path d="M5 29c0 8 9 12 19 12s19-4 19-12" fill="#efe3c8"/><path d="M5 29c2-9 10-13 19-13s17 4 19 13c-4 3-34 3-38 0z" fill="#f7d774"/><path d="M11 25l26-5M10 29l14-11M18 30l14-12M27 30l10-8" stroke-width="1.4"/><path d="M7 32c3 2 6 2 8 0s5-2 8 0 5 2 8 0 5-2 8 0" stroke-width="1.4"/><path d="M22 8c-1 2 1 3 0 5M27 8c-1 2 1 3 0 5" stroke-width="1.4"/>` },
  pear: { wash: W.sage, d: `<path d="M24 12c-4 0-6 4-6 9-4 3-8 7-8 13 0 6 6 10 14 10s14-4 14-10c0-6-4-10-8-13 0-5-2-9-6-9z"/><path d="M24 12V5M24 8c3-3 7-3 10-1-3 3-7 3-10 1z"/>` },
  tomato: { wash: W.red, d: `<path d="M8 26c0-9 7-14 16-14s16 5 16 14-7 16-16 16S8 35 8 26z"/><path d="M24 12l-3-5M24 12c-4-2-8-2-10 0 3 2 7 2 10 0 4-2 8-2 10 0-3 2-7 2-10 0z"/><path d="M14 24c1 6 4 10 8 12"/>` },
  carrot: { wash: W.red, d: `<path d="M32 14L6 42c4 0 26-12 30-20 2-4-1-8-4-8z"/><path d="M14 30l4 2M20 24l4 2M26 20l3 2"/><path d="M32 14c2-5 6-8 10-8-1 4-4 7-8 9M34 16c4-1 8 0 10 3-4 1-8 0-10-3"/>` },
  drumstick: { wash: W.tan, d: `<path d="M30 6c8 0 12 6 12 12 0 8-8 12-14 12l-10 8c1 3-1 6-4 6-1-2-2-3-4-4 0-3 3-5 6-4l8-10c0-6 0-20 6-20z"/>` },
  dumpling: { wash: W.tan, d: `<path d="M5 32c0-10 9-18 19-18s19 8 19 18c-4 4-34 4-38 0z" fill="#efe3c8"/><path d="M8 26c3 1 4 3 4 6M14 20c2 2 3 5 2 9M20 16.5c1 3 1.5 6 .5 10M24 15.5v11M28 16.5c-1 3-1.5 6-.5 10M34 20c-2 2-3 5-2 9M40 26c-3 1-4 3-4 6" stroke-width="1.4"/><path d="M9 39c8 2 22 2 30 0" stroke-width="1.4"/><path d="M33 9c1-2 3-2 4 0M38 11c1-2 3-2 4 0" stroke-width="1.4"/>` },
  fries: { wash: W.sun, d: `<path d="M12 22h24l-4 22H16z" style="fill:${TG_CARD}"/><path d="M15 22l-2-14M20 22l1-16M25 22l-1-14M30 22l2-15M34 22l3-12"/><path d="M14 30c6 3 14 3 20 0" stroke="${W.red}"/>` },
  cloud: { wash: W.sky, d: `<path d="M12 36c-6 0-8-8-3-10-1-6 6-10 11-7 2-6 12-7 15 0 6-1 10 5 7 10 4 2 2 7-2 7z"/>` },
  corn: { wash: W.sun, d: `<path d="M24 6c6 0 9 10 9 20s-3 16-9 16-9-6-9-16 3-20 9-20z"/><path d="M18 14h12M16 21h16M16 28h16M17 35h14M24 8v32"/><path d="M15 26c-6 4-8 12-6 18 5-2 11-6 13-10M33 26c6 4 8 12 6 18-5-2-11-6-13-10"/>` },
  lollipop: { wash: W.pink, d: `<circle cx="24" cy="18" r="12"/><path d="M24 18c0-4 4-6 7-4 3 3 1 8-3 9-6 1-10-4-9-9 1-6 8-9 13-6M24 30v14"/>` },
  pancakes: { wash: W.sun, d: `<path d="M6 40c0-3 36-3 36 0s-36 4-36 0z" fill="${TG_CARD}"/><path d="M9 34c0-3 30-3 30 0v4c0 3-30 3-30 0z" fill="#efe3c8"/><path d="M9 28c0-3 30-3 30 0v4c0 3-30 3-30 0z" fill="#efe3c8"/><path d="M9 22c0-3 30-3 30 0v4c0 3-30 3-30 0z" fill="#efe3c8"/><path d="M9 22c0 3 30 3 30 0" /><path d="M19 17h10v4c0 2-10 2-10 0z" fill="#f7d774"/><path d="M12 23c2 4 6 3 8 7M34 23c-1 3 1 5-1 8" stroke="#9b6b3c" stroke-width="1.6"/>` },
  egg: { wash: W.sun, d: `<path d="M8 26c-2-8 6-14 12-12 4-6 14-6 18 0 6 2 6 10 2 14 2 6-4 12-12 10-6 4-16 2-18-4-4-2-4-6-2-8z" style="fill:${TG_CARD}"/><circle cx="24" cy="26" r="7" fill="${W.sun}"/>` },
  bagel: { wash: W.tan, d: `<ellipse cx="24" cy="26" rx="18" ry="14"/><ellipse cx="24" cy="26" rx="6" ry="4"/><path d="M14 18h.1M30 16h.1M36 26h.1M18 34h.1M30 36h.1" stroke-width="3"/>` },
  burrito: { wash: W.tan, d: `<path d="M10 36L30 8c5-3 12 3 9 9L18 42c-4 3-11-2-8-6z"/><path d="M30 8c-2 5 4 10 9 9"/><path d="M16 30l6 4M20 24l6 4M24 18l6 4"/>` },
  avocado: { wash: W.sage, d: `<path d="M24 6c-6 0-8 8-10 14-4 4-6 8-6 12 0 7 7 12 16 12s16-5 16-12c0-4-2-8-6-12-2-6-4-14-10-14z"/><circle cx="24" cy="31" r="7" fill="${W.brown}"/>` },
  lemon: { wash: W.sun, d: `<path d="M6 26c4-10 12-14 18-14s14 4 18 14c-4 10-12 14-18 14S10 36 6 26z"/><path d="M6 26H3M42 26h3"/><path d="M16 22c2-2 5-3 8-3"/>` },
  chocolate: { wash: W.brown, d: `<path d="M8 12h32v26H8z"/><path d="M8 21h32M8 30h32M19 12v26M29 12v26"/><path d="M30 38l6-6 4 6" style="fill:${TG_CARD}"/>` },
  apple: { wash: W.red, d: `<path d="M24 16c-6-4-16-2-16 10 0 10 8 18 12 18 2 0 3-1 4-1s2 1 4 1c4 0 12-8 12-18 0-12-10-14-16-10z"/><path d="M24 16c0-4 1-8 4-10M26 12c3-4 8-4 10-2-3 3-7 4-10 2z"/>` },
  pizza: { wash: W.sun, d: `<path d="M24 44L6 10c12-6 24-6 36 0z"/><path d="M8 14c10-5 22-5 32 0"/><circle cx="20" cy="20" r="3" stroke="${W.red}"/><circle cx="28" cy="26" r="3" stroke="${W.red}"/><circle cx="23" cy="33" r="2.5" stroke="${W.red}"/>` },
  pot: { wash: W.red, d: `<path d="M8 22h32v12c0 6-6 9-16 9S8 40 8 34z"/><path d="M4 22h40M8 26H4M40 26h4"/><path d="M11 22c3-3 6-3 8 0M21 22c2-4 6-4 8 0M30 22c2-3 5-3 7 0" fill="#cfe3c1" stroke-width="1.4"/><circle cx="16" cy="21" r="1.6" fill="#f7d774" stroke-width="1.2"/><circle cx="31" cy="20.5" r="1.6" fill="#f7d774" stroke-width="1.2"/><path d="M18 15c-2-3 2-5 0-9M24 15c-2-3 2-5 0-9M30 15c-2-3 2-5 0-9" stroke-width="1.6"/><path d="M12 31c5 2 19 2 24 0" stroke="${TG_CARD}" stroke-width="1.6"/>` },
  skewer: { wash: W.sage, d: `<path d="M5 43L43 5"/><circle cx="12" cy="36" r="4.5" fill="#e0592f"/><path d="M16 26l6 6-4 5-7-7z" fill="#f4b6c2"/><path d="M21 21h7v7l-5 3-5-5z" fill="#f7d774"/><circle cx="31" cy="17" r="4.5" fill="#cfe3c1"/><path d="M11 34.5l2 2M23 24l2 2M29.5 15.5l2 2" stroke-width="1.2"/><path d="M38 7l3 3" stroke-width="2.6"/>` },
  sushi: { wash: W.sky, d: `<ellipse cx="24" cy="18" rx="16" ry="8" fill="#4e7457"/><path d="M8 18v12c0 5 32 5 32 0V18" fill="#4e7457"/><ellipse cx="24" cy="18" rx="11" ry="5" style="fill:${TG_CARD}"/><path d="M16 17h.1M20 15h.1M28 15h.1M31 18h.1M18 20h.1M29 21h.1" stroke-width="2.2"/><ellipse cx="24" cy="18" rx="4.5" ry="2.2" fill="#e0592f"/><path d="M14 26v5M20 27v5M28 27v5M34 26v5" stroke="${TG_CARD}" stroke-width="1.2"/>` },
  oyster: { wash: W.sky, d: `<path d="M5 26c4-13 34-13 38 0-4 15-34 15-38 0z" fill="#efe3c8"/><path d="M9 26c6 5 24 5 30 0" /><path d="M11 26c4-6 22-6 26 0-4 4-22 4-26 0z" fill="#f4b6c2" stroke-width="1.4"/><circle cx="24" cy="25.5" r="3.6" style="fill:${TG_CARD}" stroke-width="1.4"/><path d="M10 33c3 1 5 3 6 5M18 35c2 1 3 3 3 5M30 35c-2 1-3 3-3 5M38 33c-3 1-5 3-6 5" stroke-width="1.2"/><circle cx="36" cy="16" r="1.4" fill="#e0592f" stroke="none"/>` },
  rainbow: { wash: W.sky, d: `<path d="M4 40C4 26 12 14 24 14s20 12 20 26" stroke="#e0592f" stroke-width="3.2"/><path d="M10 40c0-11 6-20 14-20s14 9 14 20" stroke="#f7d774" stroke-width="3.2"/><path d="M16 40c0-7 3-13 8-13s8 6 8 13" stroke="#4e7457" stroke-width="3.2"/><path d="M1 43c1-4 6-5 8-2 2-3 7-1 6 2zM33 43c1-4 6-5 8-2 2-3 7-1 6 2z" fill="${TG_CARD}" stroke-width="1.6"/><path d="M8 8l1 3M6 10h3M40 6l1 3M38 8h3" stroke-width="1.4"/>` },
  flan: { wash: W.sun, d: `<path d="M12 18h24l4 18H8z"/><path d="M12 18c4-4 20-4 24 0"/><path d="M14 18c0 4 2 6 3 3M22 18c0 5 2 6 3 2M30 18c0 4 2 5 3 2" stroke="${W.brown}"/><path d="M4 40c10 4 30 4 40 0"/>` },
  icecream: { wash: W.pink, d: `<path d="M14 22l10 22 10-22"/><path d="M12 22c-2-8 4-14 12-14s14 6 12 14z"/><path d="M18 28l12-4M20 34l8-3"/><circle cx="24" cy="6" r="2.5" fill="${W.red}"/>` },
  chefhat: { wash: W.sky, d: `<path d="M14 30c-6 0-8-8-4-11-1-6 6-10 11-7 2-5 10-5 12 0 6-3 12 2 10 8 4 4 1 10-5 10z" fill="${TG_CARD}"/><path d="M14 30v10h20V30z" fill="${TG_CARD}"/><path d="M14 35h20" /><path d="M19 30v-5M24 30v-6M29 30v-5" stroke-width="1.4"/><path d="M17 14c1-2 3-3 5-2M30 13c2 0 3 1 4 3" stroke-width="1.2"/>` },
  wine: { wash: W.plum, d: `<path d="M14 6h20c1 10-2 18-10 18S13 16 14 6z"/><path d="M15 14c6 2 12-2 18 0" stroke="${W.red}"/><path d="M24 24v16M16 42h16"/>` },
  couch: { wash: W.sage, d: `<path d="M10 22v-6c0-3 28-3 28 0v6"/><path d="M6 24c0-3 6-3 6 0v6h24v-6c0-3 6-3 6 0v12H6z"/><path d="M10 36v4M38 36v4M12 30c4-2 20-2 24 0"/>` },
  bottle: { wash: W.sage, d: `<path d="M20 4h8v8c0 4 6 6 6 12v18c0 2-2 3-10 3s-10-1-10-3V24c0-6 6-8 6-12z"/><path d="M14 28h20v8H14z" style="fill:${TG_CARD}"/>` },
  plant: { wash: W.sage, d: `<path d="M14 30h20l-3 14H17z"/><path d="M24 30V14M24 22c-6 0-10-4-10-10 6 0 10 4 10 10zM24 18c5 0 9-4 9-9-5 0-9 4-9 9zM24 26c4-2 8-2 11 1-4 2-8 2-11-1z"/>` },
  gift: { wash: W.red, d: `<path d="M8 20h32v8H8zM10 28h28v14H10zM24 20v22"/><path d="M24 20c-4-6-12-8-12-3 0 3 6 3 12 3 6 0 12 0 12-3 0-5-8-3-12 3z"/>` },
  heart: { wash: W.pink, d: `<path d="M24 40C12 32 6 26 6 18c0-6 5-10 10-10 4 0 6 2 8 6 2-4 4-6 8-6 5 0 10 4 10 10 0 8-6 14-18 22z"/>` },
  plate: { wash: W.sage, d: `<circle cx="24" cy="24" r="15" style="fill:#4e7457" stroke="${W.brown}" stroke-width="3"/><circle cx="24" cy="24" r="10" stroke="${W.brown}"/><path d="M4 10v10c0 2 3 2 3 0M7 10v28M44 10c-4 4-4 12 0 14v14"/>` },
  party: { wash: W.sun, d: `<path d="M8 42l8-24 14 14z"/><path d="M12 30l6 6M14 24l8 8"/><path d="M26 10c2-4 6-4 6 0M34 18c4-2 8 0 6 4M36 8l2-2M40 14h3M22 6l1-3" /><circle cx="30" cy="26" r="1.5" fill="${W.red}"/><circle cx="42" cy="28" r="1.5" fill="${W.sky}"/>` },
  cross: { wash: W.red, d: `<path d="M12 12l24 24M36 12L12 36"/>` },
  squiggle: { wash: W.tan, d: `<path d="M6 24c4-8 8-8 12 0s8 8 12 0 8-8 12 0"/>` },
  lifebuoy: { wash: W.red, d: `<circle cx="24" cy="24" r="16"/><circle cx="24" cy="24" r="7"/><path d="M12 12l6 6M36 12l-6 6M12 36l6-6M36 36l-6-6" stroke="${W.red}" stroke-width="4"/>` },
};

/** Ink markup for a doodle (main shape flat-filled), to place inside any 48x48 viewBox. */
function doodleInner(id: string): string {
  const x = DOODLES[id];
  if (!x) return "";
  // Fill the first shape (poppy or glaze only) unless it sets its own fill/style.
  const d = !FILLED.has(x.wash) ? x.d : x.d.replace(/^<(path|circle|ellipse)(?![^>]*(?:fill|style)=)/, `<$1 style="fill:${x.wash}"`);
  return `<g fill="none" style="stroke:${TG_INK}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</g>`;
}

/** Returns an inline SVG for a doodle id (empty string for unknown ids). */
function doodle(id: string, size = 44): string {
  if (!DOODLES[id]) return "";
  return `<svg class="tg-doodle" width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true">${doodleInner(id)}</svg>`;
}

/** Shared wobble filter; insert once into the page. */
const TG_WOBBLE_DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="tg-wobble"><feTurbulence type="fractalNoise" baseFrequency=".05" numOctaves="2" seed="7"/><feDisplacementMap in="SourceGraphic" scale="1.6"/></filter><filter id="tg-inked"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="1" seed="3"/><feDisplacementMap in="SourceGraphic" scale="1.2"/></filter></svg>`;

// ---------- handmade pottery (matches placeSetting() in web/src/art.ts) ----------
const RIM = "#9b6b3c", GLAZE = "#4e7457", GOLD = "#efe3c8", CREAM = "#fffdf7";

function potRng(seed: number): () => number {
  let s = (seed * 9301 + 49297) % 233280;
  return () => (s = (s * 9301 + 49297) % 233280) / 233280;
}

/** Lopsided closed shape: wobbly ellipse smoothed with Catmull-Rom. */
function potBlob(cx: number, cy: number, rx: number, ry: number, rand: () => number, lumpiness = 0.06): string {
  const n = 14, phase = rand() * Math.PI * 2, a1 = rand() * lumpiness, a2 = rand() * lumpiness;
  const pts = Array.from({ length: n }, (_, i) => {
    const t = (i / n) * Math.PI * 2;
    const k = 1 + a1 * Math.sin(2 * t + phase) + a2 * Math.sin(3 * t - phase) + (rand() - 0.5) * lumpiness * 0.5;
    return [cx + Math.cos(t) * rx * k, cy + Math.sin(t) * ry * k];
  });
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d + "Z";
}

function potSpeckles(cx: number, cy: number, rx: number, ry: number, n: number, rand: () => number, color = "#5a4632"): string {
  return Array.from({ length: n }, () => {
    const t = rand() * Math.PI * 2, d = Math.sqrt(rand());
    return `<circle cx="${(cx + Math.cos(t) * rx * d).toFixed(1)}" cy="${(cy + Math.sin(t) * ry * d).toFixed(1)}" r="${(0.5 + rand() * 0.9).toFixed(1)}" fill="${color}" opacity="${(0.25 + rand() * 0.35).toFixed(2)}"/>`;
  }).join("");
}

let potCount = 0;
/**
 * Stoneware plate centred at (cx, cy): raw toasted clay rim with speckles, a pale
 * green glaze that stops short of the rim and pools darker in the middle.
 * `glaze=false` leaves a pale oat well so a doodle can sit on it.
 */
function potteryPlate(cx: number, cy: number, r: number, seed: number, glaze = true): string {
  const rand = potRng(seed);
  const k = r / 47;
  return `<path d="${potBlob(cx, cy, 47 * k, 43 * k, rand, 0.05)}" fill="${RIM}" stroke="#1f1c17" stroke-width="2"/>
    <path d="${potBlob(cx, cy, 38 * k, 34 * k, rand, 0.05)}" fill="${glaze ? GLAZE : CREAM}" stroke="${glaze ? "none" : "#1f1c17"}" stroke-width="1.4"/>${glaze ? `
    <path d="${potBlob(cx, cy, 22 * k, 19 * k, rand, 0.04)}" fill="none" stroke="#cfe3c1" stroke-width="1.6"/>
    <path d="M${cx - 26 * k} ${cy - 16 * k} q${6 * k} ${-6 * k} ${14 * k} ${-8 * k}" fill="none" stroke="#cfe3c1" stroke-width="1.6" stroke-linecap="round"/>` : ""}`;
}

/** Gold fork (left) and knife (right) for a plate at cx with radius r. */
function potteryCutlery(cx: number, cy: number, r: number, seed: number): string {
  const rand = potRng(seed + 11), k = r / 47;
  const fx = cx - 70 * k, kx = cx + 64 * k, top = cy - 34 * k;
  return `<g stroke="#1f1c17" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" transform="translate(${fx} ${top}) scale(${k}) translate(-36 -43)">
      <path d="M30 50 Q29 44 31 43 L32.5 62 M36 49 Q36 43 37 43 L37.5 62 M43 50 Q44 44 42 43 L41.5 62 M28.5 58 Q28 70 34 73 L33 118 Q36 122 39 118 L39 73 Q46 70 45 58 Z" fill="${GOLD}"/>
    </g>
    <g stroke="#1f1c17" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" transform="translate(${kx} ${top}) scale(${k}) translate(-165 -48)">
      <path d="M160 48 Q173 58 170.5 86 L169.5 118 Q166 123 163.5 118 L163 86 Q158 70 160 48 Z" fill="${GOLD}"/>
    </g>`;
}
