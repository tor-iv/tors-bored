// tors-bored.com taste game (vanilla TypeScript, no framework).
// Build: tsc -p frontend  ->  public/taste-game.js
// Runs after a reservation is saved. Each person in the party plays a short
// round of playful questions; answers are POSTed to /api/taste and later fed
// to the menu-brief API that helps tor build the menu.
//
// Usage (from menu-quiz.html):
//   mountTasteGame(el, { reservationId, token, guestNames, theme, dinnerId })
//   guestNames[0] is the person who booked; the rest are plus-ones.
//   Pass { demo: true } to skip network calls (used for the preview).

type Vote = "love" | "meh" | "nope";
type Pair = [emoji: string, label: string];
interface Theme { keys: string[]; emoji: string; q: string; sub: string; opts: Pair[]; extra: Pair[] }
interface Ingredient { id: string; emoji: string; name: string }
interface Dessert { id: string; emoji: string; name: string }
interface GameAnswers {
  vibe: string | null; spice: number; ingredients: Record<string, Vote>; allergies: string[]; allergyNotes: string;
  dietary: string[]; dessert: string | null; dreamBite: string; themePick: string | null; help: string | null;
  bringing: string | null; bringingNote: string;
}
/** Shape POSTed to /api/taste as `answers` (matches `Answers` in taste.rs). */
interface TastePayload {
  version: 1; vibe: string | null; spice: number; adventurous: number | null; loves: string[]; meh: string[]; nopes: string[];
  allergies: string[]; allergyNotes: string; dietary: string[]; dessertPick: string | null; dreamBite: string;
  themePick: string | null; helpCook: string | null; bringing: string | null; bringingNote: string;
}
interface TasteGameOptions {
  reservationId?: number; token?: string; guestNames?: string[]; theme?: string | null; dinnerId?: number;
  /** Skip network calls (preview). */ demo?: boolean; onDone?: () => void;
}
interface Window { mountTasteGame: (root: HTMLElement, opts?: TasteGameOptions) => void }
type Kid = Node | string | number | null | undefined | false | Kid[];

(function () {
  // ---------- content (GUESS: tor should tune these) ----------
  const VIBES = [
    { id: "cozy", emoji: "🧦", title: "Cozy Grandma", blurb: "Seconds. Thirds. Gravy on everything." },
    { id: "street", emoji: "🦝", title: "Street Food Raccoon", blurb: "If it's on a stick, I'm in." },
    { id: "fancy", emoji: "🎩", title: "Fancy Pants", blurb: "Tiny portions, big feelings, tweezers." },
    { id: "mad", emoji: "🧪", title: "Mad Scientist", blurb: "Weird combos welcome. Foam me." },
  ];

  const SPICE = [
    { label: "Ketchup is spicy", emoji: "🥛" },
    { label: "A gentle tingle", emoji: "🌶️" },
    { label: "Bring the heat", emoji: "🌶️🌶️" },
    { label: "Sweating, happy", emoji: "🌶️🌶️🌶️" },
    { label: "I fear nothing", emoji: "🔥🐉🔥" },
  ];

  // Divisive ingredients: the "Love it / Meh / Nope" round.
  const INGREDIENTS: Ingredient[] = [
    { id: "cilantro", emoji: "🌿", name: "Cilantro" },
    { id: "mushrooms", emoji: "🍄", name: "Mushrooms" },
    { id: "blue-cheese", emoji: "🧀", name: "Blue cheese" },
    { id: "olives", emoji: "🫒", name: "Olives" },
    { id: "seafood", emoji: "🦐", name: "Shellfish" },
    { id: "anchovies", emoji: "🐟", name: "Anchovies" },
    { id: "eggplant", emoji: "🍆", name: "Eggplant" },
    { id: "beets", emoji: "🟣", name: "Beets" },
    { id: "coconut", emoji: "🥥", name: "Coconut" },
    { id: "lamb", emoji: "🐑", name: "Lamb" },
    { id: "tofu", emoji: "⬜", name: "Tofu" },
    { id: "raw-onion", emoji: "🧅", name: "Raw onion" },
  ];

  const ALLERGIES = ["Peanuts", "Tree nuts", "Shellfish", "Fish", "Dairy", "Eggs", "Gluten", "Soy", "Sesame"];
  const DIETS = ["Vegetarian", "Vegan", "Pescatarian", "Halal", "Kosher", "No pork", "No beef", "No alcohol"];

  // Dessert duel: winner stays on, like a tiny bracket.
  const DESSERTS: Dessert[] = [
    { id: "chocolate", emoji: "🍫", name: "Molten chocolate" },
    { id: "fruit", emoji: "🍑", name: "Fruit tart" },
    { id: "creamy", emoji: "🍮", name: "Custard & cream" },
    { id: "cheese", emoji: "🧀", name: "Cheese plate" },
    { id: "frozen", emoji: "🍨", name: "Something frozen" },
  ];

  // One bonus round per theme, matched by keywords in the dinner's theme text.
  // `extra` adds theme-specific cards to the Love/Meh/Nope round.
  // GUESS: tor should rewrite these in their own voice.
  const THEMES: Theme[] = [
    { keys: ["hot pot", "hotpot"], emoji: "🍲", q: "Pick your broth", sub: "The pot is bubbling. What's in it?",
      opts: [["🌶️", "Numbing Sichuan mala"], ["🍄", "Mushroom & kombu"], ["🍅", "Tangy tomato"], ["🐔", "Silky chicken bone"]],
      extra: [["🦪", "Fish balls"], ["🥩", "Thin-sliced beef"], ["🧆", "Fried tofu skin"]] },
    { keys: ["dumpling"], emoji: "🥟", q: "Your dumpling destiny", sub: "If you were a dumpling, you'd be…",
      opts: [["🥟", "Juicy pork & chive"], ["🥬", "Veggie & glass noodle"], ["🦐", "Shrimp har gow"], ["🧀", "Cheesy pierogi"]],
      extra: [["🫚", "Ginger"], ["🥬", "Napa cabbage"], ["🧄", "Lots of garlic"]] },
    { keys: ["potato", "spud", "tater"], emoji: "🥔", q: "Choose your spud form", sub: "A potato can be anything. Which one are you?",
      opts: [["🍟", "Crispy & fried"], ["☁️", "Mashed, buttery cloud"], ["🔥", "Smashed & roasted"], ["🥧", "Layered gratin"]],
      extra: [["🍠", "Sweet potato"], ["🥓", "Bacon bits"], ["🌿", "Chives & sour cream"]] },
    { keys: ["stick", "skewer", "kebab"], emoji: "🍢", q: "What belongs on a stick?", sub: "Everything tastes better impaled. Pick one.",
      opts: [["🍗", "Yakitori chicken"], ["🧀", "Halloumi & veg"], ["🍡", "Something sweet"], ["🌽", "Elote-style corn"]],
      extra: [["🫑", "Peppers"], ["🍍", "Grilled pineapple"], ["🐙", "Octopus"]] },
    { keys: ["breakfast", "brunch"], emoji: "🥞", q: "Breakfast for dinner: you are…", sub: "Pajamas optional.",
      opts: [["🥞", "Team sweet (pancakes!)"], ["🍳", "Team savory (eggs!)"], ["🥯", "Bagel bar goblin"], ["🌯", "Breakfast burrito"]],
      extra: [["🥓", "Bacon"], ["🫐", "Blueberries"], ["🍄", "Mushrooms on toast"]] },
    { keys: ["sushi"], emoji: "🍣", q: "Your roll personality", sub: "You're rolling your own tonight. Go-to move?",
      opts: [["🐟", "Classic raw fish"], ["🥑", "Veggie & avocado"], ["🍤", "Crunchy tempura"], ["🔥", "Seared & saucy"]],
      extra: [["🐠", "Raw salmon"], ["🟢", "Wasabi"], ["🥒", "Pickled ginger"]] },
    { keys: ["oyster", "aphrodis"], emoji: "🦪", q: "How do you like your oysters?", sub: "Or your love potion of choice.",
      opts: [["🍋", "Raw with lemon"], ["🔥", "Grilled with butter"], ["🍤", "Fried & crispy"], ["🍫", "Skip them, give me chocolate"]],
      extra: [["🍓", "Strawberries"], ["🌶️", "Chili"], ["🍯", "Honey"]] },
    { keys: ["pi day", "pie", "π"], emoji: "🥧", q: "Pick your pie (3.14 times)", sub: "Sweet, savory, or both?",
      opts: [["🍎", "Classic fruit pie"], ["🥩", "Meat pie / pot pie"], ["🍕", "Pizza pie, obviously"], ["🍋", "Lemon meringue"]],
      extra: [["🍒", "Cherries"], ["🥧", "Flaky crust"], ["🍐", "Pears"]] },
    { keys: ["rainbow", "heirloom"], emoji: "🌈", q: "Which color do you eat first?", sub: "Heirloom everything. Pick your hue.",
      opts: [["🍅", "Red"], ["🥕", "Orange"], ["🥬", "Green"], ["🍆", "Purple"]],
      extra: [["🍅", "Heirloom tomatoes"], ["🥕", "Rainbow carrots"], ["🥔", "Purple potatoes"]] },
  ];
  const findTheme = (t?: string | null): Theme | null => { t = (t || "").toLowerCase(); return THEMES.find((x) => x.keys.some((k) => t.includes(k))) || null; };

  // House rules: tor cooks and pays. Guests can help and may bring a drink
  // or a fun household item, never a dish.
  const HELP: Pair[] = [["👩‍🍳", "Put me to work, chef"], ["🍷", "I'll supervise with a drink"], ["🛋️", "Keep me out of the kitchen"]];
  const BRING: Pair[] = [["🍾", "A beverage"], ["🪴", "A fun household item"], ["🎁", "Surprise!"], ["🙋", "Just my charming self"]];

  // Scrapbook / hand-drawn look (GUESS at tor's reference sites, which were not
  // reachable from the build machine): paper texture, wobbly ink borders,
  // washi tape, watercolor blobs, handwritten type.
  const FONTS = "https://fonts.googleapis.com/css2?family=Caveat:wght@500;700&family=Patrick+Hand&display=swap";
  const PAPER = "data:image/svg+xml;utf8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="3" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .45 0 0 0 0 .35 0 0 0 0 .25 0 0 0 .09 0"/></filter><rect width="100%" height="100%" filter="url(#n)"/></svg>');
  const CSS = `
  .tg{--tg-paper:#fbf4e6;--tg-ink:#2d2a26;--tg-mute:#6f665b;--tg-tomato:#d9573f;--tg-mustard:#e8b04a;--tg-sage:#8fae8b;--tg-sky:#8fb3cf;--tg-plum:#b07aa1;--tg-card:#fffdf7;
      --tg-wob:255px 18px 225px 18px/18px 225px 18px 255px;
      font-family:"Patrick Hand","Comic Neue","Segoe Print",cursive;font-size:1.12rem;color:var(--tg-ink);
      background:url('${PAPER}'),radial-gradient(circle at 12% 8%,rgba(232,176,74,.28),transparent 32%),radial-gradient(circle at 92% 88%,rgba(143,174,139,.3),transparent 35%),radial-gradient(circle at 85% 12%,rgba(176,122,161,.18),transparent 28%),var(--tg-paper);
      border:2.5px solid var(--tg-ink);border-radius:var(--tg-wob);box-shadow:5px 6px 0 rgba(45,42,38,.85);
      padding:26px 20px 22px;max-width:560px;margin:0 auto;box-sizing:border-box;position:relative}
  .tg *{box-sizing:border-box}
  .tg::before{content:"";position:absolute;top:-12px;left:50%;width:120px;height:26px;transform:translateX(-50%) rotate(-3deg);
      background:repeating-linear-gradient(45deg,rgba(217,87,63,.55) 0 8px,rgba(232,176,74,.55) 8px 16px);opacity:.85;border-radius:2px}
  .tg h2{font-family:Caveat,cursive;font-weight:700;font-size:2.1rem;margin:.1em 0 .2em;line-height:1.05;transform:rotate(-1deg)}
  .tg h2 .tg-hl{background:linear-gradient(transparent 55%,rgba(232,176,74,.55) 55% 88%,transparent 88%)}
  .tg p{margin:.2em 0 .8em;color:var(--tg-mute)}
  .tg .tg-top{display:flex;justify-content:space-between;align-items:center;font-family:Caveat,cursive;font-size:1.25rem;color:var(--tg-mute);margin-bottom:4px;gap:8px}
  .tg .tg-bar{height:10px;border:2px solid var(--tg-ink);border-radius:20px 6px 18px 8px;overflow:hidden;margin-bottom:16px;background:var(--tg-card)}
  .tg .tg-bar>i{display:block;height:100%;background:repeating-linear-gradient(-45deg,var(--tg-tomato) 0 6px,#e5745e 6px 12px);transition:width .35s}
  .tg .tg-grid{display:grid;grid-template-columns:1fr 1fr;gap:14px}
  .tg button{font:inherit;color:inherit;cursor:pointer}
  .tg .tg-card{background:var(--tg-card);border:2px solid var(--tg-ink);border-radius:var(--tg-wob);padding:14px;text-align:left;box-shadow:3px 3px 0 var(--tg-ink);transition:transform .15s}
  .tg .tg-grid .tg-card:nth-child(odd){transform:rotate(-1.5deg)}
  .tg .tg-grid .tg-card:nth-child(even){transform:rotate(1.2deg)}
  .tg .tg-card:hover{transform:rotate(0) translateY(-3px) scale(1.02)!important;background:#fff7e3}
  .tg .tg-card.on{background:#fde7c0}
  .tg .tg-card b{display:block;margin:.15em 0;font-family:Caveat,cursive;font-size:1.5rem;line-height:1}
  .tg .tg-card small{color:var(--tg-mute);font-size:1rem}
  .tg .tg-emoji{font-size:2.1rem;line-height:1}
  .tg .tg-big{font-size:4.6rem;text-align:center;margin:6px auto 0;width:150px;height:150px;line-height:150px;border-radius:50%;
      background:radial-gradient(circle,#fff 0 58%,transparent 59%),radial-gradient(circle,var(--tg-card) 0 70%,var(--tg-ink) 70.5% 72%,transparent 73%);filter:drop-shadow(3px 4px 0 rgba(45,42,38,.25))}
  .tg .tg-name{text-align:center;font-family:Caveat,cursive;font-weight:700;font-size:2rem;margin:6px 0 12px}
  .tg .tg-row{display:flex;gap:10px;justify-content:center;flex-wrap:wrap}
  .tg .tg-pill{border:2px solid var(--tg-ink);background:var(--tg-card);border-radius:20px 8px 22px 10px;padding:6px 14px;transform:rotate(-.6deg)}
  .tg .tg-pill:nth-child(even){transform:rotate(.8deg)}
  .tg .tg-pill.on{background:var(--tg-tomato);color:#fff}
  .tg .tg-vote{flex:1;min-width:92px;padding:12px 8px;border-radius:var(--tg-wob);border:2px solid var(--tg-ink);background:var(--tg-card);font-size:1.2rem;box-shadow:3px 3px 0 var(--tg-ink)}
  .tg .tg-vote:active,.tg .tg-go:active{transform:translate(2px,2px);box-shadow:1px 1px 0 var(--tg-ink)}
  .tg .tg-vote.nope:hover{background:#f6d2c9}.tg .tg-vote.meh:hover{background:#efe6cf}.tg .tg-vote.love:hover{background:#d8e8d4}
  .tg .tg-go{display:block;width:100%;margin-top:20px;padding:12px;border:2.5px solid var(--tg-ink);border-radius:var(--tg-wob);background:var(--tg-tomato);color:#fff;
      font-family:Caveat,cursive;font-weight:700;font-size:1.7rem;box-shadow:4px 4px 0 var(--tg-ink)}
  .tg .tg-go:disabled{opacity:.5;cursor:default}
  .tg .tg-skip{background:none;border:0;color:var(--tg-mute);text-decoration:underline wavy;margin-top:10px;display:block;margin-inline:auto}
  .tg input[type=range]{width:100%;accent-color:var(--tg-tomato)}
  .tg input[type=text]{width:100%;padding:10px 4px;border:0;border-bottom:2px dashed var(--tg-ink);background:transparent;color:inherit;font:inherit;font-size:1.3rem;outline:none}
  .tg input[type=text]:focus{border-bottom-style:solid}
  .tg .tg-chili{font-size:2.6rem;text-align:center;min-height:3.2rem}
  .tg .tg-chili-l{text-align:center;font-family:Caveat,cursive;font-size:1.7rem;margin-bottom:8px}
  .tg .tg-duel{display:grid;grid-template-columns:1fr auto 1fr;gap:10px;align-items:center}
  .tg .tg-duel .tg-card{text-align:center;padding:18px 10px}
  .tg .tg-duel .tg-card:first-child{transform:rotate(-2deg)}.tg .tg-duel .tg-card:last-child{transform:rotate(2deg)}
  .tg .tg-vs{font-family:Caveat,cursive;font-weight:700;font-size:2rem;color:var(--tg-tomato);transform:rotate(-8deg)}
  .tg .tg-safe{background:#fff;border:2px dashed var(--tg-tomato);border-radius:14px 6px 16px 8px;padding:10px 12px;margin-bottom:6px}
  .tg .tg-place{display:block;width:100%;max-width:420px;margin:0 auto}
  .tg .tg-tent{background:var(--tg-card);border:2px solid var(--tg-ink);border-radius:6px;box-shadow:3px 3px 0 var(--tg-ink);padding:12px 14px;margin:6px auto 4px;max-width:440px;transform:rotate(-1deg);position:relative}
  .tg .tg-tent::after{content:"";position:absolute;top:-10px;right:18px;width:70px;height:20px;background:rgba(143,179,207,.6);transform:rotate(6deg)}
  .tg .tg-tent dl{margin:0;display:grid;grid-template-columns:auto 1fr;gap:3px 12px}
  .tg .tg-tent dt{color:var(--tg-mute)}
  .tg .tg-tent dd{margin:0}
  .tg .tg-err{color:var(--tg-tomato)}
  @keyframes tg-pop{0%{transform:rotate(-2deg) scale(.9);opacity:0}100%{transform:none;opacity:1}}
  .tg .tg-step{animation:tg-pop .25s ease-out}
  @media (max-width:420px){.tg h2{font-size:1.8rem}.tg .tg-grid{gap:10px}}
  `;

  function el(tag: string, attrs?: Record<string, any> | null, ...kids: Kid[]): HTMLElement {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (k === "class") n.className = v;
      else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
      else if (v !== false && v != null) n.setAttribute(k, v === true ? "" : v);
    }
    for (const k of (kids as any[]).flat(Infinity)) if (k != null && k !== false) n.append(k instanceof Node ? k : document.createTextNode(String(k)));
    return n;
  }

  function newAnswers(): GameAnswers {
    return {
      vibe: null,
      spice: 2,
      ingredients: {}, // id -> "love" | "meh" | "nope"
      allergies: [],
      allergyNotes: "",
      dietary: [],
      dessert: null,
      dreamBite: "",
      themePick: null,
      help: null,
      bringing: null,
      bringingNote: "",
    };
  }

  // Derived 0-4 adventurousness score from the ingredient round.
  function adventurous(a: GameAnswers): number | null {
    const v = Object.values(a.ingredients);
    if (!v.length) return null;
    const score = v.reduce((s: number, x) => s + (x === "love" ? 1 : x === "meh" ? 0.5 : 0), 0) / v.length;
    return Math.round(score * 4);
  }

  function deckFor(theme?: string | null): Ingredient[] {
    const t = findTheme(theme);
    const extra = t ? t.extra.map(([emoji, name]) => ({ id: "t-" + name.toLowerCase().replace(/\W+/g, "-"), emoji, name })) : [];
    return [...extra, ...INGREDIENTS];
  }

  function toPayload(a: GameAnswers, deck: Ingredient[]): TastePayload {
    const by = (k: Vote) => Object.entries(a.ingredients).filter(([, v]) => v === k).map(([id]) => deck.find((i) => i.id === id)?.name ?? id);
    return {
      version: 1,
      vibe: a.vibe,
      spice: a.spice,
      adventurous: adventurous(a),
      loves: by("love"),
      meh: by("meh"),
      nopes: by("nope"),
      allergies: a.allergies,
      allergyNotes: a.allergyNotes.trim(),
      dietary: a.dietary,
      dessertPick: a.dessert,
      dreamBite: a.dreamBite.trim(),
      themePick: a.themePick,
      helpCook: a.help,
      bringing: a.bringing,
      bringingNote: a.bringingNote.trim(),
    };
  }

  // Hand-drawn place setting: wobbly plate, fork, knife, glass and a
  // tented name card. Pure inline SVG so it inherits the ink color.
  function placeSetting(name: string, center: string, dessert: string, spice: string): Element {
    const ns = "http://www.w3.org/2000/svg";
    const wrap = document.createElement("div");
    const esc = (t: string) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" } as Record<string, string>)[c]);
    wrap.innerHTML = `<svg class="tg-place" viewBox="0 0 420 250" role="img" aria-label="Place setting for ${esc(name)}" xmlns="${ns}">
      <defs><filter id="tg-wob"><feTurbulence baseFrequency=".035" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="3"/></filter></defs>
      <g fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" filter="url(#tg-wob)">
        <ellipse cx="210" cy="150" rx="122" ry="20" fill="rgba(143,179,207,.25)" stroke="none"/>
        <circle cx="210" cy="132" r="78" fill="#fffdf7"/>
        <circle cx="210" cy="132" r="58" stroke-dasharray="2 7" stroke="#d9573f"/>
        <path d="M100 70 v42 M92 70 v26 q8 10 16 0 v-26 M100 112 v95"/>
        <path d="M322 70 q14 30 0 62 v75"/>
        <path d="M352 40 h30 l-4 44 q-11 12 -22 0 z" fill="rgba(232,176,74,.35)"/><path d="M367 88 v30 M355 120 h24"/>
        <path d="M66 214 l20 -22 h86 l20 22 z" fill="#fde7c0"/>
      </g>
      <text x="210" y="148" text-anchor="middle" font-size="46">${center}</text>
      <text x="368" y="72" text-anchor="middle" font-size="18">${spice.slice(0, 2)}</text>
      <text x="300" y="215" text-anchor="middle" font-size="26">${dessert}</text>
      <text x="129" y="209" text-anchor="middle" font-family="Caveat, cursive" font-weight="700" font-size="20" fill="currentColor">${esc(name).slice(0, 14)}</text>
    </svg>`;
    return wrap.firstElementChild!;
  }

  function mountTasteGame(root: HTMLElement, opts?: TasteGameOptions) {
    const o = { guestNames: ["You"], theme: null as string | null, demo: false, ...(opts || {}) } as Required<Pick<TasteGameOptions, "guestNames" | "demo">> & TasteGameOptions;
    if (!document.getElementById("tg-css")) document.head.append(el("link", { rel: "stylesheet", href: FONTS }), el("style", { id: "tg-css" }, CSS));

    const box = el("div", { class: "tg" });
    root.replaceChildren(box);

    let guestIdx = 0;
    let a = newAnswers();
    let step = 0;
    let ingIdx = 0;
    let duel: { champ: Dessert; idx: number } | null = null;

    const themeRound = findTheme(o.theme);
    const deck = deckFor(o.theme);
    const STEPS = ["intro", "vibe", ...(themeRound ? ["theme"] : []), "spice", "ingredients", "safety", "dessert", "dream", "bring", "card"];
    const guest = () => o.guestNames[guestIdx] || `Guest ${guestIdx + 1}`;
    const isPlusOne = () => guestIdx > 0;
    const next = () => { step++; render(); };

    function frame(...kids: Kid[]) {
      const pct = Math.round((step / (STEPS.length - 1)) * 100);
      const who = o.guestNames.length > 1 ? `Player ${guestIdx + 1} of ${o.guestNames.length}: ${guest()}` : guest();
      box.replaceChildren(
        el("div", { class: "tg-top" }, el("span", {}, who), el("span", {}, o.theme ? `Theme: ${o.theme}` : "")),
        el("div", { class: "tg-bar" }, el("i", { style: `width:${pct}%` })),
        el("div", { class: "tg-step" }, ...kids)
      );
    }

    const screens: Record<string, () => void> = {
      intro() {
        frame(
          el("div", { class: "tg-big" }, "🍽️"),
          el("h2", {}, isPlusOne() ? `Pass the phone to ${guest()}!` : `You're in, ${guest()}! Now the fun part.`),
          el("p", {}, `A few quick rounds, about a minute. Your answers help tor cook up the menu${o.theme ? ` for “${o.theme}”` : ""}. No wrong answers, except lying about allergies.`),
          el("button", { class: "tg-go", onclick: next }, "Let's play")
        );
      },

      vibe() {
        frame(
          el("h2", {}, "Pick your dinner spirit animal"),
          el("p", {}, "Who's sitting in your chair tonight?"),
          el("div", { class: "tg-grid" }, VIBES.map((v) =>
            el("button", { class: "tg-card" + (a.vibe === v.id ? " on" : ""), onclick: () => { a.vibe = v.id; next(); } },
              el("div", { class: "tg-emoji" }, v.emoji), el("b", {}, v.title), el("small", {}, v.blurb))))
        );
      },

      theme() {
        const theme = themeRound!;
        frame(
          el("h2", {}, `${theme.emoji} ${theme.q}`),
          el("p", {}, theme.sub),
          el("div", { class: "tg-grid" }, theme.opts.map(([emoji, label]) =>
            el("button", { class: "tg-card" + (a.themePick === label ? " on" : ""), onclick: () => { a.themePick = label; next(); } },
              el("div", { class: "tg-emoji" }, emoji), el("b", {}, label))))
        );
      },

      spice() {
        const face = el("div", { class: "tg-chili" }, SPICE[a.spice].emoji);
        const lab = el("div", { class: "tg-chili-l" }, SPICE[a.spice].label);
        frame(
          el("h2", {}, "The spice-o-meter"),
          el("p", {}, "Slide to your happy place."),
          face, lab,
          el("input", { type: "range", min: 0, max: 4, step: 1, value: a.spice, "aria-label": "Spice tolerance",
            oninput: (e: Event) => { a.spice = +(e.target as HTMLInputElement).value; face.textContent = SPICE[a.spice].emoji; lab.textContent = SPICE[a.spice].label; } }),
          el("button", { class: "tg-go", onclick: next }, "Locked in")
        );
      },

      ingredients() {
        const item = deck[ingIdx];
        const vote = (v: Vote) => {
          a.ingredients[item.id] = v;
          ingIdx++;
          if (ingIdx >= deck.length) next(); else render();
        };
        frame(
          el("h2", {}, "Love it, meh, or nope?"),
          el("p", {}, `Rapid fire. ${ingIdx + 1} of ${deck.length}. Trust your gut.`),
          el("div", { class: "tg-big" }, item.emoji),
          el("div", { class: "tg-name" }, item.name),
          el("div", { class: "tg-row" },
            el("button", { class: "tg-vote nope", onclick: () => vote("nope") }, "🙅 Nope"),
            el("button", { class: "tg-vote meh", onclick: () => vote("meh") }, "🤷 Meh"),
            el("button", { class: "tg-vote love", onclick: () => vote("love") }, "😍 Love it"))
        );
      },

      safety() {
        const chips = (list: string[], arr: string[]) => el("div", { class: "tg-row", style: "justify-content:flex-start" }, list.map((x) => {
          const b = el("button", { class: "tg-pill" + (arr.includes(x) ? " on" : ""), "aria-pressed": arr.includes(x) ? "true" : "false" }, x);
          b.addEventListener("click", () => {
            const i = arr.indexOf(x);
            if (i >= 0) arr.splice(i, 1); else arr.push(x);
            b.classList.toggle("on"); b.setAttribute("aria-pressed", String(b.classList.contains("on")));
          });
          return b;
        }));
        frame(
          el("h2", {}, "Quick serious bit 🛟"),
          el("div", { class: "tg-safe" },
            el("p", {}, "Allergies? tor treats these as hard rules."),
            chips(ALLERGIES, a.allergies),
            el("p", { style: "margin-top:12px" }, "Anything else? (severity, other allergies)"),
            el("input", { type: "text", value: a.allergyNotes, placeholder: "e.g. epipen-level peanut allergy, kiwi",
              oninput: (e: Event) => { a.allergyNotes = (e.target as HTMLInputElement).value; } })),
          el("p", { style: "margin-top:16px" }, "Eat-by rules?"),
          chips(DIETS, a.dietary),
          el("button", { class: "tg-go", onclick: next }, "That's everything")
        );
      },

      dessert() {
        if (!duel) duel = { champ: DESSERTS[0], idx: 1 };
        const pick = (winner: Dessert) => {
          if (!duel) return;
          duel.champ = winner;
          duel.idx++;
          if (duel.idx >= DESSERTS.length) { a.dessert = duel.champ.name; duel = null; next(); } else render();
        };
        const c = duel.champ, ch = DESSERTS[duel.idx];
        const card = (d: Dessert) => el("button", { class: "tg-card", onclick: () => pick(d) }, el("div", { class: "tg-emoji" }, d.emoji), el("b", {}, d.name));
        frame(
          el("h2", {}, "Dessert duel"),
          el("p", {}, `Round ${duel.idx} of ${DESSERTS.length - 1}. Winner stays on.`),
          el("div", { class: "tg-duel" }, card(c), el("span", { class: "tg-vs" }, "VS"), card(ch))
        );
      },

      dream() {
        frame(
          el("h2", {}, "Your dream bite, in five words"),
          el("p", {}, "Last meal on earth energy. Be weird, be specific."),
          el("input", { type: "text", maxlength: 80, value: a.dreamBite, placeholder: "crispy garlic noodles, extra chili",
            oninput: (e: Event) => { a.dreamBite = (e.target as HTMLInputElement).value; }, onkeydown: (e: KeyboardEvent) => { if (e.key === "Enter") next(); } }),
          el("button", { class: "tg-go", onclick: next }, "See my taste card"),
          el("button", { class: "tg-skip", onclick: next }, "Skip")
        );
      },

      bring() {
        const opts = (list: Pair[], key: "help" | "bringing") => el("div", { class: "tg-row" }, list.map(([emoji, label]) => {
          const b = el("button", { class: "tg-pill" + (a[key] === label ? " on" : "") }, `${emoji} ${label}`);
          b.addEventListener("click", () => { a[key] = label; render(); });
          return b;
        }));
        frame(
          el("h2", {}, "Kitchen crew & goodie bag"),
          el("p", {}, "tor cooks and covers everything. Please don't bring food! But…"),
          el("p", { style: "color:inherit" }, "Want to help cook?"),
          opts(HELP, "help"),
          el("p", { style: "color:inherit;margin-top:16px" }, "Bringing anything? (drinks or a fun household thing)"),
          opts(BRING, "bringing"),
          el("input", { type: "text", value: a.bringingNote, maxlength: 80, placeholder: "e.g. natural wine, a weird cheese knife",
            oninput: (e: Event) => { a.bringingNote = (e.target as HTMLInputElement).value; } }),
          el("button", { class: "tg-go", onclick: next }, "Set my place")
        );
      },

      card() {
        const p = toPayload(a, deck);
        const vibe = VIBES.find((v) => v.id === p.vibe);
        const status = el("p", { role: "status" });
        const last = guestIdx >= o.guestNames.length - 1;
        const btn = el("button", { class: "tg-go" }, last ? "Send to the chef 👩‍🍳" : `Send & pass to ${o.guestNames[guestIdx + 1]}`) as HTMLButtonElement;
        btn.addEventListener("click", async () => {
          btn.disabled = true; status.className = ""; status.textContent = "Sending…";
          try {
            await save(p);
            guestIdx++;
            if (guestIdx < o.guestNames.length) { a = newAnswers(); step = 0; ingIdx = 0; render(); }
            else done();
          } catch (err) {
            btn.disabled = false; status.className = "tg-err";
            status.textContent = "Couldn't save that. Check your connection and try again.";
          }
        });
        const row = (k: string, v: string | null) => [el("dt", {}, k), el("dd", {}, v || "None")];
        const dessertEmoji = (DESSERTS.find((d) => d.name === p.dessertPick) || {}).emoji || "🍽️";
        frame(
          el("h2", {}, el("span", { class: "tg-hl" }, `${guest()}'s place setting`)),
          placeSetting(guest(), vibe ? vibe.emoji : "🍽️", dessertEmoji, SPICE[p.spice].emoji),
          el("div", { class: "tg-tent" }, el("dl", {},
            row("Spirit animal", vibe ? vibe.title : "Mystery"),
            themeRound ? row(themeRound.q, p.themePick) : null,
            row("Spice", SPICE[p.spice].label),
            row("Loves", p.loves.join(", ")),
            row("Nopes", p.nopes.join(", ")),
            row("Allergies", [...p.allergies, p.allergyNotes].filter(Boolean).join(", ")),
            row("Diet", p.dietary.join(", ")),
            row("Dessert champ", p.dessertPick),
            row("Dream bite", p.dreamBite),
            row("Kitchen", p.helpCook),
            row("Bringing", [p.bringing, p.bringingNote].filter(Boolean).join(": ")))),
          btn,
          el("button", { class: "tg-skip", onclick: () => { step = 1; ingIdx = 0; render(); } }, "Redo my answers"),
          status
        );
      },
    };

    async function save(payload: TastePayload) {
      if (o.demo) { await new Promise((r) => setTimeout(r, 300)); console.log("[taste-game demo]", guest(), payload); return; }
      const res = await fetch("/api/taste", {
        method: "POST",
        headers: { "content-type": "application/json", "x-reservation-token": o.token ?? "" },
        body: JSON.stringify({ reservationId: o.reservationId, guestName: guest(), isPlusOne: isPlusOne(), answers: payload }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
    }

    function done() {
      box.replaceChildren(el("div", { class: "tg-step" },
        el("div", { class: "tg-big" }, "🎉"),
        el("h2", {}, "The chef has been briefed."),
        el("p", {}, o.guestNames.length > 1 ? "Everyone's taste cards are in. See you at the table!" : "Your taste card is in. See you at the table!")));
      if (typeof o.onDone === "function") o.onDone();
    }

    function render() { screens[STEPS[step]](); }
    render();
  }

  window.mountTasteGame = mountTasteGame;
})();
