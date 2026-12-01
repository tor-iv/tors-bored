import './play.js';
import { stool, placeSetting, fmtDate, esc, api, $ } from './art.js';
import type { ReservationView, MountTasteGame } from './types.js';

const q = new URLSearchParams(location.search);
const rid = Number(q.get('r')), token = q.get('t') ?? '';
const game = $('#game');

try {
  const { reservation, dinner } = await api<ReservationView>(`/api/reservations/${rid}?t=${encodeURIComponent(token)}`);
  const { day, time } = fmtDate(dinner.date);
  $('#when').textContent = reservation.cancelled_at ? 'this reservation was cancelled' : `${dinner.title} · ${day} at ${time}`;
  const names = [reservation.name, ...reservation.guests];
  if (!reservation.cancelled_at) showCalendarLinks(dinner.id, dinner.date, dinner.title, dinner.theme, names.length);
  $('#table').innerHTML = names.map((n, i) => `<div class="place">${placeSetting(i + 1)}<div class="place-card" data-drag>${esc(n)}</div>${stool(true, i + 2)}</div>`).join('');

  $('#cancel').onclick = async (e) => {
    e.preventDefault();
    if (!confirm('cancel your seat(s)?')) return;
    await api(`/api/reservations/${rid}/cancel`, { method: 'POST', headers: { 'x-reservation-token': token } });
    location.reload();
  };

  if (reservation.cancelled_at) {
    game.innerHTML = '<p class="sub">hope to see you at another one!</p>';
    $('#cancel').hidden = true;
  } else {
    // Hook for the menu-building game (classic scripts; doodles.js must load
    // before taste-game.js, which sets window.mountTasteGame).
    for (const src of ['/js/doodles.js', '/js/taste-game.js']) {
      await new Promise<void>((resolve, reject) => {
        const s = document.createElement('script');
        s.src = src; s.onload = () => resolve(); s.onerror = () => reject(new Error('could not load the game'));
        document.head.append(s);
      });
    }
    const mountTasteGame = (window as unknown as { mountTasteGame: MountTasteGame }).mountTasteGame;
    mountTasteGame(game, { reservationId: rid, token, guestNames: names, theme: dinner.theme, dinnerId: dinner.id });
  }
} catch (e) {
  $('#when').textContent = (e as Error).message;
  game.innerHTML = '<p class="sub">bookmark the link from your confirmation to come back here.</p>';
}

/** "2026-12-11T19:00" + hours -> "20261211T190000" (floating local time, like the .ics). */
function calTime(local: string, addHours: number): string {
  const [d, t] = local.split('T');
  const [y, m, day] = d.split('-').map(Number);
  const [h, min] = t.split(':').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, day, h + addHours, min));
  const p = (n: number) => String(n).padStart(2, '0');
  return `${dt.getUTCFullYear()}${p(dt.getUTCMonth() + 1)}${p(dt.getUTCDate())}T${p(dt.getUTCHours())}${p(dt.getUTCMinutes())}00`;
}

function showCalendarLinks(dinnerId: number, date: string, title: string, theme: string | null, party: number): void {
  const details = `${theme ? `Theme: ${theme}. ` : ''}Party of ${party}. Details: ${location.origin}/dinner.html?id=${dinnerId}`;
  const g = new URL('https://calendar.google.com/calendar/render');
  g.search = new URLSearchParams({ action: 'TEMPLATE', text: `${title} at tor's`, dates: `${calTime(date, 0)}/${calTime(date, 3)}`, details }).toString();
  const cal = $('#cal');
  cal.innerHTML = `<a class="btn small alt" href="${esc(g.toString())}" target="_blank" rel="noopener">add to google calendar</a>
    <a class="btn small alt" href="/api/reservations/${rid}/calendar.ics?t=${encodeURIComponent(token)}">add to apple calendar</a>`;
  cal.hidden = false;
}
