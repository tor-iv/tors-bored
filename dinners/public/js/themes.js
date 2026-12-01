// Tor's theme ideas, used as suggestions in the admin form (free text still allowed).
export const THEMES = [
    'hot pot night',
    'dumpling party',
    'spud-tacular (it’s all potatoes)',
    'on a stick',
    'breakfast for dinner',
    'make your own sushi',
    'oysters & aphrodisiacs',
    'pi day',
    'rainbow (heirloom everything)',
];
export const HOUSE_RULES = `<section class="paper rules">
  <p class="sub" style="color:var(--olive)">house rules</p>
  <ul>
    <li><b>tor cooks and pays for everything.</b> really. no dishes needed.</li>
    <li>you&rsquo;re welcome in the kitchen if you want to help cook.</li>
    <li>bring a beverage or a fun household item if you feel like it.</li>
    <li>up to three friends can come with you.</li>
  </ul>
</section>`;
export function mountRules() {
    const el = document.getElementById('rules');
    if (el)
        el.innerHTML = HOUSE_RULES;
}
