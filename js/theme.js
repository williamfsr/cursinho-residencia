// Tema: sempre abre no claro; o escuro vale para a sessão (ou fica salvo se "manter o tema" estiver ligado).
import { h } from './util.js';
import { icon } from './icons.js';

export const getTheme = () => document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
export const isKept = () => { try { return !!localStorage.getItem('mm_theme_keep'); } catch { return false; } };

export function setTheme(t) {
  t = t === 'dark' ? 'dark' : 'light';
  document.documentElement.dataset.theme = t;
  try { sessionStorage.setItem('mm_theme', t); if (isKept()) localStorage.setItem('mm_theme_keep', t); } catch { }
  const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = t === 'dark' ? '#000000' : '#ffffff';
  document.querySelectorAll('[data-theme-btn]').forEach(paint);
}
export const toggleTheme = () => setTheme(getTheme() === 'dark' ? 'light' : 'dark');
export function keepTheme(on) {
  try { if (on) localStorage.setItem('mm_theme_keep', getTheme()); else localStorage.removeItem('mm_theme_keep'); } catch { }
}

function paint(b) {
  const dark = getTheme() === 'dark';
  const full = b.dataset.themeBtn === 'full';
  b.textContent = '';
  b.append(icon(dark ? 'sun' : 'moon'));
  if (full) b.append(h('span', null, dark ? 'Tema claro' : 'Tema escuro'));
  b.setAttribute('aria-label', dark ? 'Mudar para o tema claro' : 'Mudar para o tema escuro');
  b.title = b.getAttribute('aria-label');
}
// variant: 'full' (ícone + texto, na barra lateral) ou 'icon' (só ícone, no topo do celular)
export function themeButton(variant = 'icon') {
  const b = h('button', { type: 'button', class: variant === 'full' ? 'theme-btn' : 'icon-btn', 'data-theme-btn': variant, onClick: toggleTheme });
  paint(b); return b;
}
