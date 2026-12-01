// tors-bored.com taste game (vanilla TypeScript, no framework).
// Build: cd web && npm run build  ->  public/js/taste-game.js (+ public/js/doodles.js, which must load first)
// Runs after a reservation is saved. Each person in the party plays a short
// round of playful questions; answers are POSTed to /api/taste and later fed
// to the menu-brief API that helps tor build the menu.
//
// Usage (from menu-quiz.html):
//   mountTasteGame(el, { reservationId, token, guestNames, theme, dinnerId })
//   guestNames[0] is the person who booked; the rest are plus-ones.
//   Pass { demo: true } to skip network calls (used for the preview).

type Vote = "love" | "meh" | "nope";
type Pair = [icon: string, label: string];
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
    { id: "cozy", emoji: "sock", title: "Cozy Grandma", blurb: "Seconds. Thirds. Gravy on everything." },
    { id: "street", emoji: "raccoon", title: "Street Food Raccoon", blurb: "If it's on a stick, I'm in." },
    { id: "fancy", emoji: "tophat", title: "Fancy Pants", blurb: "Tiny portions, big feelings, tweezers." },
    { id: "mad", emoji: "flask", title: "Mad Scientist", blurb: "Weird combos welcome. Foam me." },
  ];

  const SPICE = [
    { label: "Ketchup is spicy", icons: ["milk"] },
    { label: "A gentle tingle", icons: ["chili"] },
    { label: "Bring the heat", icons: ["chili", "chili"] },
    { label: "Sweating, happy", icons: ["chili", "chili", "chili"] },
    { label: "I fear nothing", icons: ["flame", "chili", "flame"] },
  ];

  // Divisive ingredients: the "Love it / Meh / Nope" round.
  const INGREDIENTS: Ingredient[] = [
    { id: "cilantro", emoji: "herb", name: "Cilantro" },
    { id: "mushrooms", emoji: "mushroom", name: "Mushrooms" },
    { id: "blue-cheese", emoji: "cheese", name: "Blue cheese" },
    { id: "olives", emoji: "olive", name: "Olives" },
    { id: "seafood", emoji: "shrimp", name: "Shellfish" },
    { id: "anchovies", emoji: "fish", name: "Anchovies" },
    { id: "eggplant", emoji: "eggplant", name: "Eggplant" },
    { id: "beets", emoji: "beet", name: "Beets" },
    { id: "coconut", emoji: "coconut", name: "Coconut" },
    { id: "lamb", emoji: "sheep", name: "Lamb" },
    { id: "tofu", emoji: "tofu", name: "Tofu" },
    { id: "raw-onion", emoji: "onion", name: "Raw onion" },
  ];

  const ALLERGIES = ["Peanuts", "Tree nuts", "Shellfish", "Fish", "Dairy", "Eggs", "Gluten", "Soy", "Sesame"];
  const DIETS = ["Vegetarian", "Vegan", "Pescatarian", "Halal", "Kosher", "No pork", "No beef", "No alcohol"];

  // Dessert duel: winner stays on, like a tiny bracket.
  const DESSERTS: Dessert[] = [
    { id: "chocolate", emoji: "chocolate", name: "Molten chocolate" },
    { id: "fruit", emoji: "pie", name: "Fruit tart" },
    { id: "creamy", emoji: "flan", name: "Custard & cream" },
    { id: "cheese", emoji: "cheese", name: "Cheese plate" },
    { id: "frozen", emoji: "icecream", name: "Something frozen" },
  ];

  // One bonus round per theme, matched by keywords in the dinner's theme text.
  // `extra` adds theme-specific cards to the Love/Meh/Nope round.
  // GUESS: tor should rewrite these in their own voice.
  const THEMES: Theme[] = [
    { keys: ["hot pot", "hotpot"], emoji: "pot", q: "Pick your broth", sub: "The pot is bubbling. What's in it?",
      opts: [["chili", "Numbing Sichuan mala"], ["mushroom", "Mushroom & kombu"], ["tomato", "Tangy tomato"], ["drumstick", "Silky chicken bone"]],
      extra: [["dots", "Fish balls"], ["steak", "Thin-sliced beef"], ["tofu", "Fried tofu skin"]] },
    { keys: ["soup", "souper"], emoji: "pot", q: "What's in your bowl?", sub: "Souper Sunday. Pick the soup you'd swim in.",
      opts: [["tomato", "Roasted tomato & grilled cheese"], ["chili", "Spicy noodle soup"], ["potato", "Creamy potato leek"], ["leaf", "Brothy greens & beans"]],
      extra: [["leaf", "Fresh herbs on top"], ["cheese", "Parmesan rind"], ["pepper", "Chili crisp"]] },
    { keys: ["dumpling"], emoji: "dumpling", q: "Your dumpling destiny", sub: "If you were a dumpling, you'd be…",
      opts: [["dumpling", "Juicy pork & chive"], ["leaf", "Veggie & glass noodle"], ["shrimp", "Shrimp har gow"], ["cheese", "Cheesy pierogi"]],
      extra: [["ginger", "Ginger"], ["leaf", "Napa cabbage"], ["garlic", "Lots of garlic"]] },
    { keys: ["potato", "spud", "tater"], emoji: "potato", q: "Choose your spud form", sub: "A potato can be anything. Which one are you?",
      opts: [["fries", "Crispy & fried"], ["cloud", "Mashed, buttery cloud"], ["flame", "Smashed & roasted"], ["pie", "Layered gratin"]],
      extra: [["potato", "Sweet potato"], ["bacon", "Bacon bits"], ["herb", "Chives & sour cream"]] },
    { keys: ["stick", "skewer", "kebab"], emoji: "skewer", q: "What belongs on a stick?", sub: "Everything tastes better impaled. Pick one.",
      opts: [["drumstick", "Yakitori chicken"], ["cheese", "Halloumi & veg"], ["lollipop", "Something sweet"], ["corn", "Elote-style corn"]],
      extra: [["pepper", "Peppers"], ["pineapple", "Grilled pineapple"], ["octopus", "Octopus"]] },
    { keys: ["breakfast", "brunch"], emoji: "pancakes", q: "Breakfast for dinner: you are…", sub: "Pajamas optional.",
      opts: [["pancakes", "Team sweet (pancakes!)"], ["egg", "Team savory (eggs!)"], ["bagel", "Bagel bar goblin"], ["burrito", "Breakfast burrito"]],
      extra: [["bacon", "Bacon"], ["berries", "Blueberries"], ["mushroom", "Mushrooms on toast"]] },
    { keys: ["sushi"], emoji: "sushi", q: "Your roll personality", sub: "You're rolling your own tonight. Go-to move?",
      opts: [["fish", "Classic raw fish"], ["avocado", "Veggie & avocado"], ["shrimp", "Crunchy tempura"], ["flame", "Seared & saucy"]],
      extra: [["fish", "Raw salmon"], ["leaf", "Wasabi"], ["ginger", "Pickled ginger"]] },
    { keys: ["oyster", "aphrodis"], emoji: "oyster", q: "How do you like your oysters?", sub: "Or your love potion of choice.",
      opts: [["lemon", "Raw with lemon"], ["flame", "Grilled with butter"], ["shrimp", "Fried & crispy"], ["chocolate", "Skip them, give me chocolate"]],
      extra: [["strawberry", "Strawberries"], ["chili", "Chili"], ["honey", "Honey"]] },
    { keys: ["pi day", "pie", "π"], emoji: "pie", q: "Pick your pie (3.14 times)", sub: "Sweet, savory, or both?",
      opts: [["apple", "Classic fruit pie"], ["pie", "Meat pie / pot pie"], ["pizza", "Pizza pie, obviously"], ["lemon", "Lemon meringue"]],
      extra: [["cherries", "Cherries"], ["pie", "Flaky crust"], ["pear", "Pears"]] },
    { keys: ["rainbow", "heirloom"], emoji: "rainbow", q: "Which color do you eat first?", sub: "Heirloom everything. Pick your hue.",
      opts: [["tomato", "Red"], ["carrot", "Orange"], ["leaf", "Green"], ["eggplant", "Purple"]],
      extra: [["tomato", "Heirloom tomatoes"], ["carrot", "Rainbow carrots"], ["potato", "Purple potatoes"]] },
  ];
  const findTheme = (t?: string | null): Theme | null => { t = (t || "").toLowerCase(); return THEMES.find((x) => x.keys.some((k) => t.includes(k))) || null; };

  // House rules: tor cooks and pays. Guests can help and may bring a drink
  // or a fun household item, never a dish.
  const HELP: Pair[] = [["chefhat", "Put me to work, chef"], ["wine", "I'll supervise with a drink"], ["couch", "Keep me out of the kitchen"]];
  const BRING: Pair[] = [["bottle", "A beverage"], ["plant", "A fun household item"], ["gift", "Surprise!"], ["heart", "Just my charming self"]];

  // Garden scrapbook look: creme paper, olive ink, leaf-green washes, wobbly
  // hand-drawn borders. Uses the site's self-hosted fonts and color tokens
  // from public/styles.css, with fallbacks so the game still works alone.
  const PAPER = "data:image/svg+xml;utf8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="3" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .4 0 0 0 0 .42 0 0 0 0 .25 0 0 0 .08 0"/></filter><rect width="100%" height="100%" filter="url(#n)"/></svg>');
  const CSS = `
  .tg{--g-paper:var(--paper,#fbf6e9);--g-card:var(--card,#fffdf6);--g-ink:var(--ink,#1f1c17);--g-soft:var(--ink-soft,#6a6450);
      --g-olive:var(--glaze,var(--olive,#4e7457));--g-olive-deep:var(--olive-deep,#3b5a43);--g-rim:var(--glaze-rim,#9b6b3c);--g-leaf:var(--leaf,#a8c47a);--g-mint:var(--mint,#d7e6b8);
      --g-sage:var(--sage,#8fae6b);--g-marigold:var(--marigold,#efb43f);--g-blossom:var(--blossom,#e79aa9);--g-poppy:var(--poppy,#e0592f);
      --g-lavender:var(--lavender,#a796c8);--g-butter:var(--butter,#f8dc7a);--g-pink:var(--pink,#f6b9c4);--g-sky:var(--sky,#9cc3cf);
      --g-display:var(--display,"Mansalva"),"Comic Sans MS",cursive;--g-hand:var(--hand,"Mansalva"),"Segoe Print",cursive;--g-body:var(--body,"Shantell Sans"),system-ui,sans-serif;
      --g-wob:255px 18px 225px 18px/18px 225px 18px 255px;
      font-family:var(--g-body);font-variation-settings:"INFM" 35;font-size:1.02rem;line-height:1.45;color:var(--g-ink);
      background:url('${PAPER}'),radial-gradient(circle at 10% 6%,rgba(215,230,184,.7),transparent 32%),radial-gradient(circle at 94% 90%,rgba(231,154,169,.28),transparent 32%),radial-gradient(circle at 88% 10%,rgba(246,211,122,.3),transparent 28%),radial-gradient(circle at 6% 94%,rgba(156,195,207,.25),transparent 30%),var(--g-card);
      border:2.5px solid var(--g-ink);border-radius:var(--g-wob);box-shadow:5px 6px 0 rgba(31,28,23,.18);
      padding:28px 20px 22px;max-width:560px;margin:0 auto;box-sizing:border-box;position:relative}
  .tg *{box-sizing:border-box}
  .tg::before{content:"";position:absolute;top:-12px;left:50%;width:120px;height:26px;transform:translateX(-50%) rotate(-3deg);
      background:var(--tape-pink,repeating-linear-gradient(45deg,rgba(242,163,179,.55) 0 8px,rgba(255,255,255,.35) 8px 16px)) center/100% 100% no-repeat;mix-blend-mode:multiply}
  .tg h2{font-family:var(--g-display);font-weight:400;filter:url(#tg-inked);font-size:2rem;margin:.1em 0 .25em;line-height:1.08;letter-spacing:-.01em;color:var(--g-ink)}
  .tg h2.tg-script{font-family:var(--script,"Nothing You Could Do"),cursive;color:var(--wine,#9b2226);font-size:2.4rem;line-height:1.15;text-align:center;letter-spacing:0}
  .tg h2.tg-h-ico{display:flex;align-items:center;gap:8px}
  .tg h2 .tg-hl{background:linear-gradient(transparent 58%,rgba(246,211,122,.7) 58% 90%,transparent 90%)}
  .tg p{margin:.2em 0 .8em;color:var(--g-soft)}
  .tg .tg-ico{display:inline-flex;line-height:0;flex:none}
  .tg .tg-ico-row{display:inline-flex;gap:2px;justify-content:center}
  .tg .tg-top{display:flex;justify-content:space-between;align-items:center;font-family:var(--g-hand);font-size:1.15rem;color:var(--g-soft);margin-bottom:4px;gap:8px}
  .tg .tg-bar{height:11px;border:2px solid var(--g-ink);border-radius:20px 6px 18px 8px;overflow:hidden;margin-bottom:16px;background:var(--g-card)}
  .tg .tg-bar>i{display:block;height:100%;background:repeating-linear-gradient(-45deg,var(--g-blossom) 0 6px,#f3c4cc 6px 12px);transition:width .35s}
  .tg .tg-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:14px}
  .tg button{font:inherit;color:inherit;cursor:pointer}
  .tg .tg-card{background:var(--g-card);border:2px solid var(--g-ink);border-radius:var(--g-wob);padding:12px 14px 14px;text-align:left;box-shadow:3px 3px 0 var(--g-ink);transition:transform .15s,background .15s}
  .tg .tg-grid .tg-card:nth-child(odd){transform:rotate(-1.5deg)}
  .tg .tg-grid .tg-card:nth-child(even){transform:rotate(1.2deg)}
  .tg .tg-card:hover{transform:rotate(0) translateY(-3px)!important;background:#fdf3cf}
  .tg .tg-card.on{background:var(--g-butter)}
  .tg .tg-card b{display:block;margin:.2em 0 .1em;font-family:var(--g-hand);font-weight:400;font-size:1.35rem;line-height:1.05}
  .tg .tg-card small{color:var(--g-soft);font-size:.92rem;line-height:1.3;display:block}
  .tg .tg-big{display:flex;align-items:center;justify-content:center;margin:6px auto 0;width:150px;height:150px;border-radius:50%;
      background:radial-gradient(circle,var(--g-card) 0 66%,var(--g-ink) 67% 68.5%,var(--g-mint) 69.5% 100%);border:2px solid var(--g-ink)}
  .tg .tg-name{text-align:center;font-family:var(--g-display);font-size:1.7rem;margin:8px 0 12px;color:var(--g-ink)}
  .tg .tg-row{display:flex;gap:10px;justify-content:center;flex-wrap:wrap}
  .tg .tg-pill{font-family:var(--g-hand);font-size:1.15rem;border:2px solid var(--g-ink);background:var(--g-card);border-radius:20px 8px 22px 10px;padding:5px 14px;transform:rotate(-.6deg)}
  .tg .tg-pill:nth-child(even){transform:rotate(.8deg)}
  .tg .tg-pill-ico{display:inline-flex;align-items:center;gap:6px;padding:3px 14px 3px 6px}
  .tg .tg-pill.on{background:var(--g-pink)}
  .tg .tg-vote{flex:1;min-width:0;padding:10px 8px;border-radius:var(--g-wob);border:2px solid var(--g-ink);background:var(--g-card);font-family:var(--g-hand);font-weight:400;font-size:1.2rem;white-space:nowrap;box-shadow:3px 3px 0 var(--g-ink);display:inline-flex;align-items:center;justify-content:center;gap:4px}
  .tg .tg-vote:active,.tg .tg-go:active{transform:translate(2px,2px);box-shadow:1px 1px 0 var(--g-ink)}
  .tg .tg-vote.nope:hover{background:#f6d6c8}.tg .tg-vote.meh:hover{background:#f3e7c4}.tg .tg-vote.love:hover{background:var(--g-pink)}
  .tg .tg-go{display:block;width:100%;margin-top:20px;padding:12px;border:2.5px solid var(--g-ink);border-radius:var(--g-wob);background:var(--g-butter);color:var(--g-ink);
      font-family:var(--g-hand);font-weight:400;font-size:1.55rem;box-shadow:4px 4px 0 var(--g-ink)}
  .tg .tg-go:hover{background:var(--g-pink)}
  .tg .tg-go:disabled{opacity:.5;cursor:default}
  .tg .tg-skip{background:none;border:0;color:var(--g-soft);font-family:var(--g-hand);font-size:1.1rem;text-decoration:underline wavy var(--g-sage);margin-top:10px;display:block;margin-inline:auto}
  .tg input[type=range]{width:100%;accent-color:var(--g-poppy)}
  .tg input[type=text]{width:100%;padding:10px 4px;border:0;border-bottom:2px dashed var(--g-ink);background:transparent;color:inherit;font-family:var(--g-hand);font-size:1.35rem;outline:none}
  .tg input[type=text]:focus{border-bottom-style:solid;border-color:var(--g-olive)}
  .tg .tg-chili{display:flex;justify-content:center;min-height:60px}
  .tg .tg-chili-l{text-align:center;font-family:var(--g-hand);font-weight:400;font-size:1.5rem;margin-bottom:8px}
  .tg .tg-duel{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);gap:10px;align-items:center}
  .tg .tg-duel .tg-card{text-align:center;padding:16px 10px;display:flex;flex-direction:column;align-items:center}
  .tg .tg-duel .tg-card:first-child{transform:rotate(-2deg)}.tg .tg-duel .tg-card:last-child{transform:rotate(2deg)}
  .tg .tg-vs{font-family:var(--g-display);font-size:1.6rem;color:var(--g-poppy);transform:rotate(-8deg)}
  .tg .tg-safe{background:var(--g-card);border:2px dashed var(--g-poppy);border-radius:14px 6px 16px 8px;padding:10px 12px;margin-bottom:6px}
  .tg .tg-place{display:block;width:100%;max-width:420px;margin:0 auto}
  .tg .tg-tent{background:var(--g-card);border:2px solid var(--g-ink);border-radius:6px;box-shadow:3px 3px 0 var(--g-ink);padding:12px 14px;margin:6px auto 4px;max-width:440px;transform:rotate(-1deg);position:relative;font-size:.98rem}
  .tg .tg-tent::after{content:"";position:absolute;top:-10px;right:18px;width:70px;height:20px;background:var(--tape-butter,rgba(248,220,122,.6)) center/100% 100% no-repeat;mix-blend-mode:multiply;transform:rotate(6deg)}
  .tg .tg-tent dl{margin:0;display:grid;grid-template-columns:auto minmax(0,1fr);gap:3px 12px}
  .tg .tg-tent dt{color:var(--g-soft);font-family:var(--g-hand);font-size:1.08rem}
  .tg .tg-tent dd{margin:0}
  .tg .tg-err{color:var(--g-poppy)}
  .tg .tg-platter{margin:4px auto 0;line-height:0;transition:transform .35s cubic-bezier(.3,1.7,.5,1)}
  .tg .tg-platter svg{width:100%;height:100%;overflow:visible}
  .tg .tg-platter:hover{transform:rotate(-4deg)}
  .tg .tg-table{display:flex;align-items:flex-end;justify-content:center;gap:4px}
  .tg .tg-table .tg-big{margin:6px 0 0}
  .tg .tg-stool{transform-origin:50% 100%;animation:tg-bob 2.6s ease-in-out infinite}
  .tg .tg-stool.r{animation-delay:-1.3s;transform:scaleX(-1)}
  .tg .tg-stool:hover{animation:tg-hop .5s ease-out}
  .tg .tg-stools{display:flex;justify-content:center;gap:8px;margin:2px 0 6px}
  .tg .tg-stool.hop{animation:tg-hop .55s ease-out 3 both}
  @keyframes tg-bob{0%,100%{translate:0 0;rotate:0deg}50%{translate:0 -3px;rotate:-3deg}}
  @keyframes tg-hop{0%,100%{translate:0 0}35%{translate:0 -12px;rotate:-6deg}60%{translate:0 0;scale:1.08 .9}80%{scale:.97 1.03}}
  @keyframes tg-wiggle{0%,100%{rotate:0deg}25%{rotate:-8deg}50%{rotate:6deg}75%{rotate:-3deg}}
  @keyframes tg-press{0%{scale:1}40%{scale:.92}100%{scale:1}}
  .tg .tg-card:hover .tg-ico svg,.tg .tg-pill:hover .tg-ico svg,.tg .tg-vote:hover .tg-ico svg,.tg h2.tg-h-ico:hover .tg-ico svg{animation:tg-wiggle .5s ease-in-out}
  .tg .tg-card:active,.tg .tg-pill:active{animation:tg-press .2s ease-out}
  .tg .tg-pill{transition:transform .15s,background .15s}
  .tg .tg-pill:hover{transform:rotate(-2deg) translateY(-2px)}
  .tg .tg-pill.on .tg-ico svg{animation:tg-hop .45s ease-out}
  .tg .tg-go{transition:transform .15s,background .15s}
  .tg .tg-go:hover:not(:disabled){transform:translateY(-2px) rotate(-.6deg)}
  .tg .tg-big .tg-ico svg{transition:transform .25s}
  .tg .tg-big:hover .tg-ico svg{transform:rotate(-6deg) scale(1.06)}
  .tg .tg-swipe{position:relative;touch-action:pan-y;cursor:grab;user-select:none;transition:transform .25s cubic-bezier(.3,1.4,.5,1);padding:4px 0}
  .tg .tg-swipe.drag{cursor:grabbing;transition:none}
  .tg .tg-swipe.fling{transition:transform .2s ease-in,opacity .2s;opacity:0}
  .tg .tg-stamp{position:absolute;top:18px;font-family:var(--g-script,var(--script,"Nothing You Could Do")),cursive;font-size:2rem;padding:0 10px;border:2.5px solid currentColor;border-radius:12px 4px 14px 6px;pointer-events:none}
  .tg .tg-stamp.love{left:6px;color:var(--g-wine,var(--wine,#9b2226));rotate:-14deg;opacity:var(--love,0)}
  .tg .tg-stamp.nope{right:6px;color:var(--g-poppy);rotate:12deg;opacity:var(--nope,0)}
  .tg .tg-hint{text-align:center;font-family:var(--g-hand);font-size:1rem;margin:0 0 8px}
  @keyframes tg-pop{0%{transform:rotate(-2deg) scale(.9);opacity:0}100%{transform:none;opacity:1}}
  .tg .tg-step{animation:tg-pop .25s ease-out}
  @media (prefers-reduced-motion:reduce){.tg .tg-step,.tg .tg-stool,.tg .tg-ico svg,.tg .tg-card,.tg .tg-pill{animation:none!important}.tg .tg-swipe{transition:none}}
  @media (max-width:420px){.tg h2{font-size:1.6rem}.tg .tg-grid{gap:10px}}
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

  /** A hand-drawn doodle element (see doodles.ts). */
  function ico(id: string, size = 44, cls = "tg-ico"): HTMLElement {
    const span = el("span", { class: cls });
    span.innerHTML = doodle(id, size);
    return span;
  }
  /** A pottery plate (oat well) with a doodle served on it. */
  function platter(id: string, size = 150, seed = 1): HTMLElement {
    const box = el("div", { class: "tg-platter", style: `width:${size}px;height:${size}px` });
    box.innerHTML = `<svg viewBox="0 0 120 120" aria-hidden="true">${potteryPlate(60, 60, 56, seed, false)}${id ? `<svg x="28" y="26" width="64" height="64" viewBox="0 0 48 48">${doodleInner(id)}</svg>` : ""}</svg>`;
    return box;
  }
  /** Full glazed place setting: plate plus ceramic fork and knife. */
  function setting(size = 230, seed = 2): HTMLElement {
    const box = el("div", { class: "tg-platter", style: `width:${size}px;height:${Math.round(size * 0.62)}px` });
    box.innerHTML = `<svg viewBox="0 0 200 124" aria-hidden="true">${potteryPlate(100, 62, 46, seed, true)}${potteryCutlery(100, 62, 46, seed)}</svg>`;
    return box;
  }
  const spiceIcons = (lvl: number, size = 44) => el("span", { class: "tg-ico-row" }, SPICE[lvl].icons.map((i) => ico(i, size)));

  /** Ingredient card you can fling: right = love, left = nope. Taps still use the buttons. */
  function swipeCard(item: Ingredient, vote: (v: Vote) => void): HTMLElement {
    const card = el("div", { class: "tg-swipe", role: "group", "aria-label": item.name },
      platter(item.emoji, 160, item.name.length * 7 + 5),
      el("div", { class: "tg-name" }, item.name),
      el("span", { class: "tg-stamp love" }, "love!"),
      el("span", { class: "tg-stamp nope" }, "nope"));
    let x0 = 0, dx = 0, dragging = false;
    const paint = () => {
      card.style.transform = `translateX(${dx}px) rotate(${dx / 14}deg)`;
      card.style.setProperty("--love", String(Math.max(0, Math.min(1, dx / 90))));
      card.style.setProperty("--nope", String(Math.max(0, Math.min(1, -dx / 90))));
    };
    card.addEventListener("pointerdown", (e) => { dragging = true; x0 = e.clientX; dx = 0; card.setPointerCapture(e.pointerId); card.classList.add("drag"); });
    card.addEventListener("pointermove", (e) => { if (!dragging) return; dx = e.clientX - x0; paint(); });
    const end = () => {
      if (!dragging) return;
      dragging = false; card.classList.remove("drag");
      if (Math.abs(dx) > 90) {
        const v: Vote = dx > 0 ? "love" : "nope";
        card.classList.add("fling"); dx = dx > 0 ? 420 : -420; paint();
        setTimeout(() => vote(v), 200);
      } else { dx = 0; paint(); }
    };
    card.addEventListener("pointerup", end);
    card.addEventListener("pointercancel", end);
    return card;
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
      <g fill="none" style="stroke:${TG_INK}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" filter="url(#tg-wob)">
        <ellipse cx="210" cy="150" rx="128" ry="22" fill="#d7e6b8" stroke="none"/>
        <path d="M352 40 h30 l-4 44 q-11 12 -22 0 z" fill="#f6b9c4" fill-opacity=".5"/><path d="M367 88 v30 M355 120 h24"/>
        <path d="M40 60 c6 -10 16 -10 18 0 M30 70 c4 -4 8 -4 10 0" stroke="#8fae6b"/>
      </g>
      ${potteryPlate(210, 132, 82, name.length + 7, true)}
      ${potteryCutlery(210, 132, 82, name.length + 7)}
      <circle cx="210" cy="128" r="34" fill="#fffdf6" stroke="#1f1c17" stroke-width="1.6" opacity=".95"/>
      <path d="M52 236 l20 -24 h98 l20 24 z" fill="#f8dc7a" stroke="#1f1c17" stroke-width="2.2" stroke-linejoin="round"/>
      ${center ? `<circle cx="210" cy="132" r="40" style="fill:${TG_CARD}"/><svg x="170" y="92" width="80" height="80" viewBox="0 0 48 48">${doodleInner(center)}</svg>` : ""}
      ${spice ? `<svg x="350" y="48" width="34" height="34" viewBox="0 0 48 48">${doodleInner(spice)}</svg>` : ""}
      ${dessert ? `<svg x="276" y="180" width="54" height="54" viewBox="0 0 48 48">${doodleInner(dessert)}</svg>` : ""}
      <text x="121" y="230" text-anchor="middle" font-family="var(--hand, Mansalva), cursive" font-weight="400" font-size="22" style="fill:${TG_INK}">${esc(name).slice(0, 14)}</text>
    </svg>`;
    return wrap.firstElementChild!;
  }

  function mountTasteGame(root: HTMLElement, opts?: TasteGameOptions) {
    const o = { guestNames: ["You"], theme: null as string | null, demo: false, ...(opts || {}) } as Required<Pick<TasteGameOptions, "guestNames" | "demo">> & TasteGameOptions;
    if (!document.getElementById("tg-css")) { document.head.append(el("style", { id: "tg-css" }, CSS)); document.body.insertAdjacentHTML("beforeend", TG_WOBBLE_DEFS); }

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
          el("div", { class: "tg-table" }, ico("stool", 58, "tg-ico tg-stool"), setting(220, 3 + guestIdx), ico("stool", 58, "tg-ico tg-stool r")),
          isPlusOne() ? el("h2", {}, `Pass the phone to ${guest()}!`) : el("h2", { class: "tg-script" }, `you're in, ${guest()}!`),
          el("p", {}, `Now the fun part: a few quick rounds, about a minute. Your answers help tor cook up the menu${o.theme ? ` for “${o.theme}”` : ""}. No wrong answers, except lying about allergies.`),
          el("button", { class: "tg-go", onclick: next }, "Let's play")
        );
      },

      vibe() {
        frame(
          el("h2", {}, "Pick your dinner spirit animal"),
          el("p", {}, "Who's sitting in your chair tonight?"),
          el("div", { class: "tg-grid" }, VIBES.map((v) =>
            el("button", { class: "tg-card" + (a.vibe === v.id ? " on" : ""), onclick: () => { a.vibe = v.id; next(); } },
              ico(v.emoji, 52), el("b", {}, v.title), el("small", {}, v.blurb))))
        );
      },

      theme() {
        const theme = themeRound!;
        frame(
          el("h2", { class: "tg-h-ico" }, ico(theme.emoji, 46), theme.q),
          el("p", {}, theme.sub),
          el("div", { class: "tg-grid" }, theme.opts.map(([icon, label]) =>
            el("button", { class: "tg-card" + (a.themePick === label ? " on" : ""), onclick: () => { a.themePick = label; next(); } },
              ico(icon, 52), el("b", {}, label))))
        );
      },

      spice() {
        const face = el("div", { class: "tg-chili" }, spiceIcons(a.spice, 56));
        const lab = el("div", { class: "tg-chili-l" }, SPICE[a.spice].label);
        frame(
          el("h2", {}, "The spice-o-meter"),
          el("p", {}, "Slide to your happy place."),
          face, lab,
          el("input", { type: "range", min: 0, max: 4, step: 1, value: a.spice, "aria-label": "Spice tolerance",
            oninput: (e: Event) => { a.spice = +(e.target as HTMLInputElement).value; face.replaceChildren(spiceIcons(a.spice, 56)); lab.textContent = SPICE[a.spice].label; } }),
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
          swipeCard(item, vote),
          el("p", { class: "tg-hint" }, "Drag it right to love, left to nope, or tap below."),
          el("div", { class: "tg-row" },
            el("button", { class: "tg-vote nope", onclick: () => vote("nope") }, ico("cross", 28), "Nope"),
            el("button", { class: "tg-vote meh", onclick: () => vote("meh") }, ico("squiggle", 28), "Meh"),
            el("button", { class: "tg-vote love", onclick: () => vote("love") }, ico("heart", 28), "Love it"))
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
          el("h2", { class: "tg-h-ico" }, ico("lifebuoy", 46), "Quick serious bit"),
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
        const card = (d: Dessert) => el("button", { class: "tg-card", onclick: () => pick(d) }, ico(d.emoji, 60), el("b", {}, d.name));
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
        const opts = (list: Pair[], key: "help" | "bringing") => el("div", { class: "tg-row" }, list.map(([icon, label]) => {
          const b = el("button", { class: "tg-pill tg-pill-ico" + (a[key] === label ? " on" : "") }, ico(icon, 30), label);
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
        const btn = el("button", { class: "tg-go" }, last ? "Send to the chef" : `Send & pass to ${o.guestNames[guestIdx + 1]}`) as HTMLButtonElement;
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
        const dessertIcon = DESSERTS.find((d) => d.name === p.dessertPick)?.emoji ?? "";
        frame(
          el("h2", {}, el("span", { class: "tg-hl" }, `${guest()}'s place setting`)),
          placeSetting(guest(), vibe ? vibe.emoji : "", dessertIcon, SPICE[p.spice].icons[0]),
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
        platter("party", 150, 9),
        el("div", { class: "tg-stools", "aria-hidden": "true" }, o.guestNames.map((_, i) => {
          const st = ico("stool", 46, "tg-ico tg-stool hop");
          st.style.animationDelay = `${i * 0.12}s`;
          return st;
        })),
        el("h2", {}, "The chef has been briefed."),
        el("p", {}, o.guestNames.length > 1 ? "Everyone's taste cards are in. See you at the table!" : "Your taste card is in. See you at the table!")));
      if (typeof o.onDone === "function") o.onDone();
    }

    function render() { screens[STEPS[step]](); }
    render();
  }

  window.mountTasteGame = mountTasteGame;
})();
