import './play.js';
import { fmtDate, esc, api, plural, $ } from './art.js';
import { THEMES } from './themes.js';
import type { AdminDinner } from './types.js';

const FIELDS = ['date', 'title', 'theme', 'capacity', 'description'] as const;
const field = (k: (typeof FIELDS)[number]) => $<HTMLInputElement | HTMLTextAreaElement>('#' + k);
const form = $<HTMLFormElement>('#df');
let editing: number | null = null;
let dinners: AdminDinner[] = [];

$('#themes').innerHTML = THEMES.map((t) => `<option value="${esc(t)}">`).join('');
$('#theme-chips').innerHTML = THEMES.map((t) => `<button type="button" class="theme-chip pick" data-t="${esc(t)}">${esc(t)}</button>`).join('');
$('#theme-chips').onclick = (e) => {
  const t = (e.target as HTMLElement).dataset.t;
  if (!t) return;
  field('theme').value = t;
  if (!field('title').value) field('title').value = t;
};

async function boot(): Promise<void> {
  const { admin } = await api<{ admin: boolean }>('/api/admin/me');
  $('#login').hidden = admin;
  $('#app').hidden = !admin;
  if (admin) await load();
}

$<HTMLFormElement>('#lf').onsubmit = async (e) => {
  e.preventDefault(); $('#lerr').textContent = '';
  try { await api('/api/admin/login', { method: 'POST', body: { password: $<HTMLInputElement>('#pw').value } }); await boot(); }
  catch (ex) { $('#lerr').textContent = (ex as Error).message.toLowerCase(); }
};
$('#logout').onclick = async () => { await api('/api/admin/logout', { method: 'POST' }); await boot(); };

function resetForm(): void {
  editing = null; form.reset(); field('capacity').value = '8';
  $('#ftitle').textContent = 'new dinner'; $('#save').textContent = 'add to calendar'; $('#cancelEdit').hidden = true;
}
$('#cancelEdit').onclick = resetForm;

form.onsubmit = async (e) => {
  e.preventDefault(); $('#derr').textContent = '';
  const body = {
    date: field('date').value, title: field('title').value, theme: field('theme').value,
    capacity: Number(field('capacity').value), description: field('description').value,
  };
  try {
    await api(editing ? `/api/admin/dinners/${editing}` : '/api/admin/dinners', { method: editing ? 'PUT' : 'POST', body });
    resetForm(); await load();
  } catch (ex) { $('#derr').textContent = (ex as Error).message.toLowerCase(); }
};

function dinnerCard(d: AdminDinner): string {
  const { day, time } = fmtDate(d.date);
  const live = d.reservations.filter((r) => !r.cancelled_at);
  const guests = d.reservations.map((r) => `<li class="${r.cancelled_at ? 'cancelled' : ''}">
      <span><b>${esc(r.name)}</b>${r.guests.length ? ' + ' + r.guests.map(esc).join(', ') : ''}<br><small style="color:var(--ink-soft)">${esc(r.email)}</small></span>
      ${r.cancelled_at ? '<small>cancelled</small>' : `<button class="x" title="cancel reservation" data-cancel="${r.id}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6.5 C10 10 14 14.5 18.2 17.6"/><path d="M17.6 5.8 C14 9.6 10 13.6 6.2 18"/></svg></button>`}
    </li>`).join('') || '<li style="color:var(--ink-soft)">no one yet</li>';
  return `<article class="card admin-dinner" style="--tilt:0deg">
    <div class="date-stamp">${esc(day)} · ${esc(time)}</div>
    <h3>${esc(d.title)}</h3>
    ${d.theme ? `<div class="theme-chip">${esc(d.theme)}</div>` : ''}
    <div class="meta">${d.seats_taken} / ${d.capacity} seats · ${plural(live.length, 'reservation')}</div>
    <ul class="guest-list">${guests}</ul>
    <div class="actions">
      <button class="btn small alt" data-edit="${d.id}">edit</button>
      <button class="btn small" data-brief="${d.id}">menu brief</button>
      <button class="btn small alt" data-del="${d.id}">delete</button>
    </div>
    <pre class="brief" id="brief-${d.id}" hidden></pre>
  </article>`;
}

async function load(): Promise<void> {
  dinners = await api<AdminDinner[]>('/api/admin/dinners');
  $('#list').innerHTML = dinners.length ? dinners.map(dinnerCard).join('') : '<p class="empty-state">no dinners yet. add your first one!</p>';
}

$('#list').onclick = async (e) => {
  const t = (e.target as HTMLElement).dataset;
  if (t.edit) {
    const d = dinners.find((x) => x.id === Number(t.edit));
    if (!d) return;
    editing = d.id;
    for (const k of FIELDS) field(k).value = String(d[k] ?? '');
    $('#ftitle').textContent = 'editing dinner'; $('#save').textContent = 'save changes'; $('#cancelEdit').hidden = false;
    form.scrollIntoView({ behavior: 'smooth' });
  } else if (t.del && confirm('delete this dinner and all its reservations?')) {
    await api(`/api/admin/dinners/${t.del}`, { method: 'DELETE' }); await load();
  } else if (t.cancel && confirm('cancel this reservation?')) {
    await api(`/api/admin/reservations/${t.cancel}/cancel`, { method: 'POST' }); await load();
  } else if (t.brief) {
    const out = $(`#brief-${t.brief}`);
    out.hidden = false; out.textContent = 'cooking up a menu brief…';
    try { out.textContent = JSON.stringify(await api(`/api/dinners/${t.brief}/menu-brief`, { method: 'POST' }), null, 2); }
    catch (ex) { out.textContent = (ex as Error).message; }
  }
};

boot();
