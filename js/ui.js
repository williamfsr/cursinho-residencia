// Componentes de interface reutilizáveis ---------------------------------------
import { h, clear } from './util.js';
import { D } from './data.js';

export function toast(title, text = '', kind = 'info', ms = 4200) {
  let box = document.getElementById('toasts');
  if (!box) { box = h('div', { id: 'toasts', 'aria-live': 'polite' }); document.body.append(box); }
  const t = h('div', { class: 'toast ' + kind }, h('b', null, title), text ? h('span', null, text) : null);
  box.append(t);
  requestAnimationFrame(() => t.classList.add('in'));
  setTimeout(() => { t.classList.remove('in'); setTimeout(() => t.remove(), 400); }, ms);
}

export function modal(content, { title = '', wide = false, onClose } = {}) {
  const back = h('div', { class: 'modal-back' });
  const box = h('div', { class: 'modal' + (wide ? ' wide' : ''), role: 'dialog', 'aria-modal': 'true' },
    title ? h('div', { class: 'modal-h' }, h('h3', null, title), h('button', { class: 'icon', 'aria-label': 'Fechar', onClick: () => close() }, '✕')) : null,
    h('div', { class: 'modal-b' }, content));
  back.append(box); document.body.append(back);
  const key = e => { if (e.key === 'Escape') close(); };
  function close() { document.removeEventListener('keydown', key); back.remove(); onClose && onClose(); }
  back.addEventListener('mousedown', e => { if (e.target === back) close(); });
  document.addEventListener('keydown', key);
  return { close, box };
}
export function confirmDlg(text, ok = 'Confirmar', danger = false) {
  return new Promise(res => {
    const m = modal(h('div', null, h('p', null, text), h('div', { class: 'row end' },
      h('button', { class: 'btn ghost', onClick: () => { res(false); m.close(); } }, 'Cancelar'),
      h('button', { class: 'btn ' + (danger ? 'danger' : 'primary'), onClick: () => { res(true); m.close(); } }, ok))), { onClose: () => res(false) });
  });
}

export function ring(p, size = 64, label = '', color = 'var(--accent)', stroke = 7) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, v = Math.max(0, Math.min(1, p));
  const svg = `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--line)" stroke-width="${stroke}"/><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${c * v} ${c}" transform="rotate(-90 ${size / 2} ${size / 2})" style="transition:stroke-dasharray .6s"/></svg>`;
  return h('div', { class: 'ring', style: { width: size + 'px', height: size + 'px' } }, h('div', { html: svg }), h('span', null, label || Math.round(v * 100) + '%'));
}
export const bar = (p, color = 'var(--accent)', cls = '') => h('div', { class: 'bar ' + cls }, h('i', { style: { width: Math.round(Math.max(0, Math.min(1, p)) * 100) + '%', background: color } }));
export const chip = (t, cls = '', style) => h('span', { class: 'chip ' + cls, style }, t);
export const areaChip = id => { const a = D.areaById[id]; return h('span', { class: 'chip area', style: { '--c': a?.cor || '#888' }, title: a?.nome }, id); };
export const empty = (ic, title, text, ...actions) => h('div', { class: 'empty' }, h('div', { class: 'ic' }, ic), h('h3', null, title), text ? h('p', null, text) : null, actions.length ? h('div', { class: 'row center' }, ...actions) : null);
export const btn = (label, onClick, cls = 'primary', attrs = {}) => h('button', { class: 'btn ' + cls, onClick, ...attrs }, label);
export const link = (label, href, cls = 'btn primary') => h('a', { class: cls, href }, label);

export function confetti(n = 36) {
  const box = h('div', { class: 'confetti' });
  const cols = ['#14b8a6', '#f59e0b', '#ef4444', '#6366f1', '#22c55e', '#ec4899'];
  for (let i = 0; i < n; i++) {
    const s = h('i', { style: { left: Math.random() * 100 + '%', background: cols[i % cols.length], animationDelay: Math.random() * .4 + 's', transform: `rotate(${Math.random() * 360}deg)` } });
    box.append(s);
  }
  document.body.append(box); setTimeout(() => box.remove(), 2600);
}

export function tabs(items, active, onSel) {
  const w = h('div', { class: 'seg' });
  for (const [id, label] of items) w.append(h('button', { class: id === active ? 'on' : '', onClick: () => onSel(id) }, label));
  return w;
}

export function header(title, sub, ...right) {
  return h('div', { class: 'page-h' }, h('div', null, h('h1', null, title), sub ? h('p', { class: 'muted' }, sub) : null), right.length ? h('div', { class: 'row' }, ...right) : null);
}

export function swipeable(el, { left, right }) {
  let x0 = 0, y0 = 0, t0 = 0;
  el.addEventListener('touchstart', e => { const t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; t0 = Date.now(); }, { passive: true });
  el.addEventListener('touchend', e => {
    const t = e.changedTouches[0]; const dx = t.clientX - x0, dy = t.clientY - y0;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5 && Date.now() - t0 < 600) { dx < 0 ? left && left() : right && right(); }
  }, { passive: true });
}
export { clear };
