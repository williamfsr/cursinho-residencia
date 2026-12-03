import { h, clear, norm, debounce, download, esc, uid, todayKey } from '../util.js';
import { D } from '../data.js';
import { db } from '../db.js';
import { header, btn, empty, confirmDlg } from '../ui.js';

function links(text) {
  return esc(text).replace(/\[\[([a-z0-9]+):(\d+)\]\]/g, (m, b, p) => D.bookById[b] ? `<a href="#/leitor?b=${b}&p=${p}">📖 ${esc(D.bookById[b].short)} p.${p}</a>` : m).replace(/\n/g, '<br>');
}
export default async function ({ root }) {
  const list = h('div', { class: 'stack' });
  let term = '';
  const search = h('input', { type: 'search', placeholder: 'Buscar nas notas…', class: 'search', onInput: e => { term = norm(e.target.value); draw(); } });
  root.append(header('Notas', 'Tudo que você escreveu nos temas e nos livros, num lugar só.', btn('＋ Nova nota', async () => { const id = 'n:' + uid(); await db.set('notes', id, { text: '', ts: Date.now(), label: 'Nota ' + todayKey() }); draw(); }, 'primary small'), btn('⬇ Exportar tudo (.md)', exportAll, 'ghost small')), search, list);
  async function draw() {
    clear(list);
    const all = await db.all('notes'); let items = Object.entries(all).map(([k, v]) => ({ k, ...v })).filter(x => x.text || x.k.startsWith('n:'));
    if (term) items = items.filter(x => norm((x.label || '') + ' ' + x.text).includes(term));
    items.sort((a, b) => (b.ts || 0) - (a.ts || 0));
    if (!items.length) { list.append(empty('📝', 'Sem notas ainda', 'No leitor, aperte N ou o ícone 📝. Nas páginas dos temas também há um bloco de notas.')); return; }
    for (const it of items) {
      const prev = h('div', { class: 'muted', html: links(it.text.length > 400 ? it.text.slice(0, 400) + '…' : it.text) });
      const ed = h('textarea', { class: 'notepad', style: { display: 'none' } }); ed.value = it.text;
      const saveN = debounce(async () => { it.text = ed.value; it.ts = Date.now(); await db.set('notes', it.k, { text: it.text, ts: it.ts, tid: it.tid, b: it.b, label: it.label }); prev.innerHTML = links(it.text); }, 500);
      ed.addEventListener('input', saveN);
      const label = it.k.startsWith('n:') ? h('input', { value: it.label || '', onChange: async e => { it.label = e.target.value; await db.set('notes', it.k, { text: it.text, ts: it.ts, label: it.label }); } }) : h('b', null, it.label || it.k);
      list.append(h('div', { class: 'card' }, h('div', { class: 'row' }, h('div', { class: 'sp' }, label, it.tid ? h('a', { class: 'chip', href: '#/tema/' + it.tid, style: { marginLeft: '.4rem' } }, 'tema') : null),
        h('button', { class: 'btn ghost small', onClick: () => { const on = ed.style.display === 'none'; ed.style.display = on ? 'block' : 'none'; prev.style.display = on ? 'none' : 'block'; } }, '✎ editar'),
        h('button', { class: 'icon', title: 'Apagar', onClick: async () => { if (await confirmDlg('Apagar esta nota?', 'Apagar', true)) { await db.del('notes', it.k); draw(); } } }, '🗑')), prev, ed));
    }
  }
  async function exportAll() {
    const all = await db.all('notes'); let md = `# Notas — Cursinho de Residência (${todayKey()})\n\n`;
    for (const [k, v] of Object.entries(all)) if (v.text) md += `## ${v.label || k}\n\n${v.text}\n\n`;
    download(`notas-${todayKey()}.md`, md, 'text/markdown');
  }
  draw();
}
