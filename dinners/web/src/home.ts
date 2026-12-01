import './play.js';
import { stool, underline, fmtDate, esc, api, plural, $ } from './art.js';
import { mountRules } from './themes.js';
import { mountHeroDoodles } from './table-doodles.js';
import { mountHomeScene, platedDoodle, themeDoodleId } from './home-scene.js';
import type { Dinner } from './types.js';

mountRules();
mountHeroDoodles($('.hero'));
mountHomeScene();
$('#ul').innerHTML = underline;
const board = $('#board');

function card(d: Dinner): string {
  const { day, time } = fmtDate(d.date);
  const plates = Array.from({ length: Math.min(d.capacity, 24) }, (_, k) => stool(k < d.seats_taken, d.id * 31 + k)).join('');
  const full = d.seats_left === 0;
  const low = d.seats_left <= 3;
  const note = full ? 'all booked up, sorry!' : low ? `only ${plural(d.seats_left, 'seat')} left!` : `${d.seats_left} of ${d.capacity} seats open`;
  return `<article class="card">
    <div class="card-plate">${platedDoodle(themeDoodleId(d.theme || d.title), d.id * 7)}</div>
    <div class="date-stamp">${esc(day)} &middot; ${esc(time)}</div>
    <h2>${esc(d.title)}</h2>
    ${d.theme ? `<div class="theme-chip">theme: ${esc(d.theme)}</div>` : ''}
    ${d.description ? `<p class="desc">${esc(d.description)}</p>` : ''}
    <div class="seats" style="color:var(--ink-soft)">${plates}</div>
    <div class="seat-note ${low ? 'low' : ''}">${note}</div>
    <div style="margin-top:14px">${full ? '<button class="btn alt" disabled>full</button>' : `<a class="btn" href="/dinner.html?id=${d.id}">save me a seat</a>`}</div>
  </article>`;
}

try {
  const dinners = await api<Dinner[]>('/api/dinners');
  board.innerHTML = dinners.length
    ? dinners.map(card).join('')
    : '<p class="empty-state" style="grid-column:1/-1">no dinners on the calendar yet. check back soon!</p>';
} catch (e) {
  board.innerHTML = `<p class="empty-state" style="grid-column:1/-1">${esc((e as Error).message)}</p>`;
}
