// Small joys: drag the doodles and place cards around, things wiggle and hop.
// Everything here is decoration; nothing blocks using the site.
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Make [data-drag] elements draggable with a pointer. They stay where you drop them. */
export function enableDragging(root = document) {
    root.addEventListener('pointerdown', (ev) => {
        const e = ev;
        const el = e.target.closest('[data-drag]');
        if (!el || e.button !== 0)
            return;
        e.preventDefault();
        const startX = e.clientX, startY = e.clientY;
        const baseX = Number(el.dataset.dx || 0), baseY = Number(el.dataset.dy || 0);
        let moved = false;
        el.setPointerCapture(e.pointerId);
        el.classList.add('dragging');
        const move = (m) => {
            const dx = baseX + m.clientX - startX, dy = baseY + m.clientY - startY;
            if (Math.abs(m.clientX - startX) + Math.abs(m.clientY - startY) > 3)
                moved = true;
            el.dataset.dx = String(dx);
            el.dataset.dy = String(dy);
            el.style.setProperty('--dx', `${dx}px`);
            el.style.setProperty('--dy', `${dy}px`);
            el.style.setProperty('--tilt-drag', `${Math.max(-12, Math.min(12, (m.clientX - startX) / 8))}deg`);
        };
        const up = () => {
            el.classList.remove('dragging');
            el.style.setProperty('--tilt-drag', '0deg');
            if (moved && !reduce) {
                el.classList.add('settle');
                setTimeout(() => el.classList.remove('settle'), 450);
            }
            el.removeEventListener('pointermove', move);
            el.removeEventListener('pointerup', up);
            el.removeEventListener('pointercancel', up);
        };
        el.addEventListener('pointermove', move);
        el.addEventListener('pointerup', up);
        el.addEventListener('pointercancel', up);
    });
}
/** A tiny confetti of line-drawn sparkles from an element (used on a successful booking). */
export function sparkle(at) {
    if (reduce)
        return;
    const r = at.getBoundingClientRect();
    for (let i = 0; i < 14; i++) {
        const s = document.createElement('span');
        s.className = 'spark';
        const a = (i / 14) * Math.PI * 2, d = 50 + Math.random() * 40;
        s.style.left = `${r.left + r.width / 2}px`;
        s.style.top = `${r.top + r.height / 2}px`;
        s.style.setProperty('--x', `${Math.cos(a) * d}px`);
        s.style.setProperty('--y', `${Math.sin(a) * d}px`);
        s.style.setProperty('--r', `${Math.random() * 360}deg`);
        s.style.background = i % 3 ? '#e0592f' : '#4e7457';
        document.body.append(s);
        setTimeout(() => s.remove(), 900);
    }
}
/** SVG filter that roughens type edges like ink on paper. Referenced from CSS as url(#inked). */
function injectInkFilter() {
    if (document.getElementById('inked'))
        return;
    document.body.insertAdjacentHTML('afterbegin', `<svg width="0" height="0" style="position:absolute" aria-hidden="true">
    <filter id="inked" x="-5%" y="-5%" width="110%" height="110%">
      <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="7" result="n"/>
      <feDisplacementMap in="SourceGraphic" in2="n" scale="2.2" xChannelSelector="R" yChannelSelector="G"/>
    </filter></svg>`);
}
injectInkFilter();
enableDragging();
