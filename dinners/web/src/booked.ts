import { placeSetting, fmtDate, esc, api, $ } from './art.js';
import type { ReservationView, MountTasteGame } from './types.js';

const q = new URLSearchParams(location.search);
const rid = Number(q.get('r')), token = q.get('t') ?? '';
const game = $('#game');

try {
  const { reservation, dinner } = await api<ReservationView>(`/api/reservations/${rid}?t=${encodeURIComponent(token)}`);
  const { day, time } = fmtDate(dinner.date);
  $('#when').textContent = reservation.cancelled_at ? 'this reservation was cancelled' : `${dinner.title} · ${day} at ${time}`;
  const names = [reservation.name, ...reservation.guests];
  $('#table').innerHTML = names.map((n, i) => `<div class="place">${placeSetting(i + 1)}<div class="place-card">${esc(n)}</div></div>`).join('');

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
    // Hook for the menu-building game (classic script that sets window.mountTasteGame).
    await new Promise<void>((resolve, reject) => {
      const s = document.createElement('script');
      s.src = '/js/taste-game.js'; s.onload = () => resolve(); s.onerror = () => reject(new Error('could not load the game'));
      document.head.append(s);
    });
    const mountTasteGame = (window as unknown as { mountTasteGame: MountTasteGame }).mountTasteGame;
    mountTasteGame(game, { reservationId: rid, token, guestNames: names, theme: dinner.theme, dinnerId: dinner.id });
  }
} catch (e) {
  $('#when').textContent = (e as Error).message;
  game.innerHTML = '<p class="sub">bookmark the link from your confirmation to come back here.</p>';
}
