import { sparkle } from './play.js';
import { stool, placeSetting, fmtDate, esc, api, plural, $ } from './art.js';
import { mountRules } from './themes.js';
const MAX_PLUS_ONES = 3;
mountRules();
const id = Number(new URLSearchParams(location.search).get('id'));
const nameIn = $('#name'), emailIn = $('#email');
const addBtn = $('#add'), goBtn = $('#go'), err = $('#err'), left = $('#left');
let dinner;
let guests = [];
function renderTable() {
    const names = [nameIn.value.trim() || 'you', ...guests.map((g, i) => g.trim() || `guest ${i + 1}`)];
    $('#table').innerHTML = Array.from({ length: 1 + MAX_PLUS_ONES }, (_, i) => i < names.length
        ? `<div class="place">${placeSetting(i + 1)}<div class="place-card" data-drag>${esc(names[i])}</div>${stool(true, i + 2)}</div>`
        : `<div class="place empty">${placeSetting(i + 1, { filled: false })}${stool(false, i + 2)}</div>`).join('');
    if (!dinner)
        return;
    const over = names.length > dinner.seats_left;
    left.textContent = over
        ? `only ${plural(dinner.seats_left, 'seat')} left, trim the party a little`
        : `party of ${names.length} · ${plural(dinner.seats_left, 'seat')} open`;
    left.classList.toggle('low', over);
    addBtn.disabled = guests.length >= MAX_PLUS_ONES || names.length >= dinner.seats_left;
}
function renderGuests() {
    $('#guests').innerHTML = guests.map((g, i) => `
    <label for="g${i}">plus one #${i + 1}</label>
    <div class="guest-row"><input id="g${i}" data-i="${i}" maxlength="80" value="${esc(g)}" placeholder="their name">
    <button type="button" class="x" data-rm="${i}" aria-label="remove guest"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6.5 C10 10 14 14.5 18.2 17.6"/><path d="M17.6 5.8 C14 9.6 10 13.6 6.2 18"/></svg></button></div>`).join('');
    renderTable();
}
$('#guests').addEventListener('input', (e) => {
    const t = e.target;
    if (t.dataset.i) {
        guests[Number(t.dataset.i)] = t.value;
        renderTable();
    }
});
$('#guests').addEventListener('click', (e) => {
    const t = e.target;
    if (t.dataset.rm) {
        guests.splice(Number(t.dataset.rm), 1);
        renderGuests();
    }
});
addBtn.onclick = () => {
    if (guests.length >= MAX_PLUS_ONES)
        return;
    guests.push('');
    renderGuests();
    $(`#g${guests.length - 1}`).focus();
};
nameIn.addEventListener('input', renderTable);
$('#f').onsubmit = async (e) => {
    e.preventDefault();
    err.textContent = '';
    const named = guests.map((g) => g.trim());
    if (named.some((g) => !g)) {
        err.textContent = 'give each guest a name (first name is fine)';
        return;
    }
    goBtn.disabled = true;
    try {
        const out = await api('/api/reservations', { method: 'POST', body: { dinner_id: id, name: nameIn.value, email: emailIn.value, guests: named } });
        sparkle(goBtn);
        setTimeout(() => { location.href = out.next; }, 450);
    }
    catch (ex) {
        err.textContent = ex.message.toLowerCase();
        goBtn.disabled = false;
    }
};
try {
    dinner = await api(`/api/dinners/${id}`);
    const { day, time } = fmtDate(dinner.date);
    document.title = `${dinner.title} · Tor's Bored Dinners`;
    $('#top').innerHTML = `<p class="sub">${esc(day)} · ${esc(time)}</p><h1 class="doodle-title">${esc(dinner.title)}</h1>
    ${dinner.theme ? `<div class="theme-chip">theme: ${esc(dinner.theme)}</div>` : ''}
    ${dinner.description ? `<p class="desc" style="max-width:640px;color:var(--ink-soft)">${esc(dinner.description)}</p>` : ''}`;
    if (dinner.seats_left === 0) {
        goBtn.disabled = true;
        err.textContent = 'this one is all booked up';
    }
}
catch (e) {
    $('#top').innerHTML = `<p class="empty-state">${esc(e.message)} &middot; <a href="/">see all dinners</a></p>`;
    $('.reserve').hidden = true;
}
renderGuests();
