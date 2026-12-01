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
    'souper sunday (soup night)',
];
export const HOUSE_RULES = `<section class="paper rules" aria-label="a few notes from tor">
  <p class="note-title">a few notes from tor</p>
  <ul>
    <li>I've got the food covered, start to finish. Just bring yourself and an appetite.</li>
    <li>If you'd like to bring something, a bottle of anything or a fun little thing for the house is perfect.</li>
    <li>Hands in the kitchen are always welcome, never expected.</li>
    <li>Friends are welcome too, up to three of them.</li>
  </ul>
  <p class="sig">see you at the table, tor</p>
</section>`;
export function mountRules() {
    const el = document.getElementById('rules');
    if (el)
        el.innerHTML = HOUSE_RULES;
}
