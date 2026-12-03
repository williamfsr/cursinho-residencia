// Utilidades gerais -------------------------------------------------------
import { iconizeText } from './icons.js';
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];

// relógio (permite "viajar no tempo" nos testes: localStorage.cursinho_offset = dias)
export const clock = {
  off() { try { return (+localStorage.getItem('cursinho_offset') || 0) * 864e5; } catch { return 0; } },
  now() { return Date.now() + this.off(); },
  setDays(n) { localStorage.setItem('cursinho_offset', String(n)); },
};

export function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k === 'html') el.innerHTML = v;
      else if (k === 'data') Object.assign(el.dataset, v);
      else if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
      else if (v === true) el.setAttribute(k, '');
      else el.setAttribute(k, v);
    }
  }
  add(el, kids);
  return el;
}
// conteúdo de usuário/dados (questões, cartões, notas) nunca vira ícone
const RAW = /\b(q-stem|txt|f-text|fb-b|note-prev|rn-ed|mname)\b/;
function add(el, kids) {
  const raw = RAW.test(el.className || '') || el.tagName === 'TEXTAREA' || el.tagName === 'OPTION';
  for (const k of kids.flat(Infinity)) {
    if (k == null || k === false) continue;
    if (k.nodeType) { el.append(k); continue; }
    const t = String(k);
    el.append((!raw && iconizeText(t)) || document.createTextNode(t));
  }
}
export function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); return el; }

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// markdown mínimo: **negrito**, *itálico*, quebras de linha, listas "- "
export function md(t) {
  if (!t) return '';
  let s = esc(t);
  s = s.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/(^|[^*])\*(?!\s)(.+?)\*(?!\*)/g, '$1<em>$2</em>');
  const lines = s.split(/\n/);
  const out = []; let inList = false;
  for (const ln of lines) {
    const m = ln.match(/^\s*[-•]\s+(.*)/);
    if (m) { if (!inList) { out.push('<ul>'); inList = true; } out.push('<li>' + m[1] + '</li>'); }
    else { if (inList) { out.push('</ul>'); inList = false; } out.push(ln === '' ? '<br>' : ln + '<br>'); }
  }
  if (inList) out.push('</ul>');
  return out.join('').replace(/(<br>)+$/, '');
}

// datas ----------------------------------------------------------------
const p2 = n => String(n).padStart(2, '0');
export const dkey = (d = new Date(clock.now())) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
export const todayKey = () => dkey(new Date(clock.now()));
export const parseKey = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12, 0, 0); };
export const addDays = (k, n) => { const d = parseKey(k); d.setDate(d.getDate() + n); return dkey(d); };
export const diffDays = (a, b) => Math.round((parseKey(a) - parseKey(b)) / 864e5); // a - b
export const weekday = k => parseKey(k).getDay();
export const DOW = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
export const DOWL = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
export const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
export const fmtDay = (k, long) => { const d = parseKey(k); return `${long ? DOWL[d.getDay()] + ', ' : DOW[d.getDay()] + ' '}${d.getDate()} ${MES[d.getMonth()]}`; };
export function fmtMin(m) {
  m = Math.round(m);
  if (m < 60) return `${m} min`;
  const hh = Math.floor(m / 60), mm = m % 60;
  return mm ? `${hh}h${p2(mm)}` : `${hh}h`;
}
export function fmtDur(sec) { sec = Math.max(0, Math.round(sec)); const m = Math.floor(sec / 60), s = sec % 60; return `${m}:${p2(s)}`; }
export function fmtClock(sec) { sec = Math.max(0, Math.round(sec)); const hh = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60; return `${hh}:${p2(m)}:${p2(s)}`; }
export function relDays(ts) {
  const d = Math.round((ts - clock.now()) / 864e5);
  if (d <= 0) return 'hoje'; if (d === 1) return 'amanhã';
  if (d < 30) return `${d} d`; if (d < 365) return `${Math.round(d / 30)} m`; return `${(d / 365).toFixed(1)} a`;
}

export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const sum = a => a.reduce((x, y) => x + y, 0);
export const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
export function shuffle(a, rnd = Math.random) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
export function seeded(seed) { let s = seed >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
export const hashStr = s => { let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return x >>> 0; };
export const pct = (a, b) => b ? Math.round(100 * a / b) : 0;
export const plural = (n, a, b) => n === 1 ? a : b;
export const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
export function debounce(fn, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }

export function download(name, text, mime = 'application/json') {
  const blob = new Blob([text], { type: mime });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.append(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
}
export function pickFile(accept, multiple = false) {
  return new Promise(res => {
    const i = document.createElement('input'); i.type = 'file'; i.accept = accept || ''; i.multiple = multiple;
    i.style.display = 'none'; document.body.append(i);
    i.onchange = () => { res([...i.files]); i.remove(); };
    i.oncancel = () => { res([]); i.remove(); };
    i.click();
  });
}
