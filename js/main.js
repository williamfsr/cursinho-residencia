import { h, clear, $, todayKey, fmtDay, addDays, diffDays, hashStr } from './util.js';
import { db } from './db.js';
import { loadData, D } from './data.js';
import { loadState, S, save, saveNow, onNotify, levelOf, streakAlive, EXAMS, subscribe } from './store.js';
import { toast, confetti, modal } from './ui.js';
import { icon, logoSvg, watchIcons } from './icons.js';
import { themeButton } from './theme.js';

const ROUTES = {
  home: () => import('./views/home.js'),
  plano: () => import('./views/plan.js'),
  edital: () => import('./views/edital.js'),
  tema: () => import('./views/tema.js'),
  leitor: () => import('./views/reader.js'),
  flashcards: () => import('./views/flashcards.js'),
  questoes: () => import('./views/questoes.js'),
  simulados: () => import('./views/simulados.js'),
  praticar: () => import('./views/praticar.js'),
  desempenho: () => import('./views/stats.js'),
  biblioteca: () => import('./views/library.js'),
  midias: () => import('./views/midias.js'),
  notas: () => import('./views/notes.js'),
  extras: () => import('./views/extras.js'),
  config: () => import('./views/settings.js'),
  revisao: () => import('./views/revisao.js'),
};
const NAV = [
  ['home', 'home', 'Início'], ['plano', 'calendar', 'Plano'], ['edital', 'map', 'Edital'], ['praticar', 'target', 'Praticar'],
  ['biblioteca', 'books', 'Biblioteca'], ['midias', 'film', 'Mídias'], ['notas', 'note', 'Notas'], ['desempenho', 'chart', 'Desempenho'], ['extras', 'sparkles', 'Extras'], ['config', 'gear', 'Ajustes'],
];
const TABS = ['home', 'plano', 'edital', 'praticar'];

let cleanup = null, current = '';
const view = () => $('#view');

export function nav(path) { location.hash = path; }
function parse() {
  const raw = location.hash.replace(/^#\/?/, '');
  const [p, qs] = raw.split('?');
  const parts = p.split('/').filter(Boolean);
  return { name: parts[0] || 'home', args: parts.slice(1), q: new URLSearchParams(qs || '') };
}

async function route() {
  if (cleanup) { try { cleanup(); } catch (e) { console.error(e); } cleanup = null; }
  const r = parse();
  const loader = ROUTES[r.name] || ROUTES.home;
  current = r.name;
  document.body.dataset.route = r.name;
  const v = view(); clear(v); v.scrollTop = 0; window.scrollTo(0, 0);
  try {
    const mod = await loader();
    const ret = await mod.default({ root: v, args: r.args, q: r.q, name: r.name });
    if (typeof ret === 'function') cleanup = ret;
  } catch (e) {
    console.error(e);
    v.append(h('div', { class: 'empty' }, h('div', { class: 'ic' }, '⚠️'), h('h3', null, 'Algo deu errado nesta tela'), h('p', null, String(e.message || e)), h('a', { class: 'btn primary', href: '#/home' }, 'Voltar ao início')));
  }
  highlightNav();
}
function highlightNav() {
  const map = { tema: 'edital', revisao: 'edital', flashcards: 'praticar', questoes: 'praticar', simulados: 'praticar', leitor: 'biblioteca' };
  const act = map[current] || current;
  document.querySelectorAll('[data-nav]').forEach(a => a.classList.toggle('on', a.dataset.nav === act));
  const more = $('#tab-more'); if (more) more.classList.toggle('on', !TABS.includes(act));
}

function buildShell() {
  const side = h('nav', { id: 'side', 'aria-label': 'Principal' },
    h('a', { class: 'brand', href: '#/home', 'aria-label': 'Modular Med — início' }, h('span', { html: logoSvg() }), h('span', { class: 'wm' }, 'Modular Med', h('small', null, 'Residência médica'))),
    ...NAV.map(([id, ic, l]) => h('a', { href: '#/' + id, 'data-nav': id }, h('span', { class: 'ni' }, icon(ic)), h('span', null, l))),
    h('div', { class: 'side-foot', id: 'side-foot' }));
  const top = h('header', { id: 'top' },
    h('a', { class: 'brand m', href: '#/home', 'aria-label': 'Modular Med — início' }, h('span', { html: logoSvg() }), h('span', { class: 'wm' }, 'Modular Med')),
    h('div', { class: 'top-r', id: 'top-r' }));
  const tabs = h('nav', { id: 'tabs', 'aria-label': 'Atalhos' },
    ...TABS.map(id => { const n = NAV.find(x => x[0] === id); return h('a', { href: '#/' + id, 'data-nav': id }, h('span', { class: 'ni' }, icon(n[1])), h('span', null, n[2])); }),
    h('a', { id: 'tab-more', href: '#', onClick: e => { e.preventDefault(); moreMenu(); } }, h('span', { class: 'ni' }, icon('menu')), h('span', null, 'Mais')));
  const app = $('#app'); clear(app);
  app.append(side, h('div', { id: 'main' }, top, h('main', { id: 'view', tabindex: '-1' })), tabs);
  refreshTop();
}
function moreMenu() {
  const rest = NAV.filter(n => !TABS.includes(n[0]));
  const m = modal(h('div', { class: 'grid2' }, ...rest.map(([id, ic, l]) => h('a', { class: 'tile', href: '#/' + id, onClick: () => m.close() }, h('span', { class: 'big' }, icon(ic)), l))), { title: 'Mais' });
}
export function refreshTop() {
  const r = $('#top-r'); if (!r) return;
  clear(r);
  const lv = levelOf(S.gam.xp), st = S.gam.streak;
  r.append(
    h('a', { class: 'pill' + (streakAlive() ? '' : ' dim'), href: '#/desempenho', title: `Sequência: ${st.n} dia(s) · folgas: ${st.freezes}` }, icon('flame'), String(st.n)),
    h('a', { class: 'pill', href: '#/desempenho', title: `${S.gam.xp} XP` }, `Nv ${lv.n}`),
    themeButton('icon'));
  const ex = S.prof.examDate;
  const f = $('#side-foot'); if (f) { clear(f); f.append(h('div', { class: 'muted small' }, ex ? `Prova em ${diffDays(ex, todayKey())} dias` : 'Sem data de prova'), h('div', { class: 'xpbar' }, h('i', { style: { width: Math.round(100 * lv.cur / lv.need) + '%' } })), h('div', { class: 'muted small' }, `Nv ${lv.n} · ${lv.name} · ${S.gam.xp} XP`), themeButton('full')); }
}

// ---------- tela de bloqueio (PIN) ---------------------------------------------
async function pbkdf(pin, salt) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: new TextEncoder().encode(salt), iterations: 120000, hash: 'SHA-256' }, k, 256);
  return [...new Uint8Array(bits)].map(b => b.toString(16).padStart(2, '0')).join('');
}
export async function setPin(pin) {
  if (!pin) { delete S.prefs.pinHash; delete S.prefs.pinSalt; await saveNow(); return; }
  const salt = Math.random().toString(36).slice(2);
  S.prefs.pinSalt = salt; S.prefs.pinHash = await pbkdf(pin, salt); await saveNow();
}
function lockScreen() {
  return new Promise(res => {
    const app = $('#app'); clear(app);
    const inp = h('input', { type: 'password', inputmode: 'numeric', autocomplete: 'off', placeholder: 'PIN', class: 'pin', maxlength: 12 });
    const msg = h('p', { class: 'muted' }, 'Este espaço é só seu.');
    const go = async () => {
      const ok = (await pbkdf(inp.value, S.prefs.pinSalt)) === S.prefs.pinHash;
      if (ok) { sessionStorage.setItem('cursinho_ok', '1'); res(); }
      else { msg.textContent = 'PIN incorreto.'; msg.className = 'bad'; inp.value = ''; inp.focus(); }
    };
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
    app.append(h('div', { class: 'lock' }, h('div', { class: 'logo big', html: logoSvg() }), h('h1', null, 'Modular Med'), msg, inp, h('button', { class: 'btn primary', onClick: go }, 'Entrar')));
    setTimeout(() => inp.focus(), 50);
  });
}

// ---------- primeira execução ----------------------------------------------------
function onboarding() {
  return new Promise(res => {
    const f = { name: S.prof.name || '', exam: S.prof.exam, date: S.prof.examDate || '', wk: 3, sat: 4, sun: 2.5, pin: '' };
    const inpName = h('input', { value: f.name, placeholder: 'Seu nome' });
    const selExam = h('select', null, ...Object.entries(EXAMS).map(([k, v]) => h('option', { value: k, selected: k === f.exam }, v.nome)));
    const inpDate = h('input', { type: 'date', value: f.date, min: todayKey() });
    const wk = h('input', { type: 'number', min: 0, max: 14, step: 0.5, value: f.wk });
    const sat = h('input', { type: 'number', min: 0, max: 14, step: 0.5, value: f.sat });
    const sun = h('input', { type: 'number', min: 0, max: 14, step: 0.5, value: f.sun });
    const pin = h('input', { type: 'password', inputmode: 'numeric', placeholder: 'PIN opcional (4–8 dígitos)', maxlength: 12 });
    const body = h('div', { class: 'form' },
      h('p', null, 'Bem-vindo. Vou montar seu cronograma pelo que mais cai nas provas e me ajustar sozinho quando a vida atrapalhar. Preciso de poucos dados (tudo editável depois):'),
      h('label', null, 'Como te chamar?', inpName),
      h('label', null, 'Perfil de prova', selExam),
      h('label', null, 'Data da sua prova (pode deixar em branco e definir depois)', inpDate),
      h('div', { class: 'grid3' }, h('label', null, 'Horas/dia (seg–sex)', wk), h('label', null, 'Horas no sábado', sat), h('label', null, 'Horas no domingo', sun)),
      h('label', null, 'Bloqueio com PIN neste aparelho (privacidade)', pin),
      h('div', { class: 'row end' }, h('button', { class: 'btn primary', onClick: async () => {
        S.prof.name = inpName.value.trim() || 'Will'; S.prof.exam = selExam.value; S.prof.examDate = inpDate.value || '';
        const w = Math.round((+wk.value || 0) * 60), sa = Math.round((+sat.value || 0) * 60), su = Math.round((+sun.value || 0) * 60);
        S.prof.mins = [su, w, w, w, w, w, sa]; S.prof.start = todayKey();
        if (pin.value.length >= 4) await setPin(pin.value);
        S.flags.onboarded = true; await saveNow(); m.close(); res();
      } }, 'Começar')));
    const m = modal(body, { title: 'Vamos montar seu plano' });
    m.box.querySelector('.modal-h button')?.remove();
  });
}

// ---------- inicialização -----------------------------------------------------------
async function boot() {
  try {
    await loadData();
    await loadState();
  } catch (e) {
    console.error(e);
    $('#app').innerHTML = `<div class="lock"><h1>Erro ao iniciar</h1><p>${String(e.message || e)}</p><p class="muted">Abra o site por um servidor (http/https), não direto do arquivo.</p></div>`;
    return;
  }
  document.documentElement.style.setProperty('--fs', S.prefs.fontScale || 1);
  if (S.prefs.pinHash && !sessionStorage.getItem('cursinho_ok')) await lockScreen();
  buildShell();
  watchIcons(document.body);
  if (!S.flags.onboarded) { await onboarding(); refreshTop(); }
  onNotify(n => { toast(n.title, n.text, n.kind); if (n.kind === 'badge' || n.kind === 'level') confetti(); refreshTop(); });
  subscribe(refreshTop);
  db.persist();
  window.addEventListener('hashchange', route);
  await route();
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => { });
  // evita salvar PDFs por atalho
  window.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && ['s', 'p', 'u'].includes(e.key.toLowerCase()) && document.body.dataset.route === 'leitor') e.preventDefault(); });
}
boot();
