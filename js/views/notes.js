import { h, clear, norm, download, uid, todayKey } from '../util.js';
import { D, bookName } from '../data.js';
import { db } from '../db.js';
import { header, btn, empty, confirmDlg } from '../ui.js';
import { mountNote, noteHtml, exportPdf } from '../richnote.js';

export default async function ({ root }) {
  const list = h('div', { class: 'stack' });
  let term = ''; const editors = [];
  const search = h('input', { type: 'search', placeholder: 'Buscar nas notas…', class: 'search', onInput: e => { term = norm(e.target.value); draw(); } });
  root.append(header('Notas', 'Tudo que você escreveu nos temas, nos livros e nas aulas, num lugar só. O editor aceita títulos, tópicos, texto justificado e imagens; cada nota pode ser salva em PDF.',
    btn('＋ Nova nota', async () => { const id = 'n:' + uid(); await db.set('notes', id, { html: '<p><br></p>', text: '', ts: Date.now(), label: 'Nota ' + todayKey(), v: 2 }); await draw(); list.querySelector(`[data-k="${id}"] .edit-btn`)?.click(); }, 'primary small'),
    btn('⬇ Exportar tudo (.md)', exportAll, 'ghost small')), search, list);
  async function draw() {
    editors.splice(0).forEach(e => e.destroy());
    clear(list);
    const all = await db.all('notes'); let items = Object.entries(all).map(([k, v]) => ({ k, ...v })).filter(x => x.text || x.k.startsWith('n:'));
    if (term) items = items.filter(x => norm((x.label || '') + ' ' + x.text).includes(term));
    items.sort((a, b) => (b.ts || 0) - (a.ts || 0));
    if (!items.length) { list.append(empty('📝', 'Sem notas ainda', 'No leitor, aperte N ou o ícone 📝. Nas páginas dos temas e no player de vídeo também há um bloco de notas.')); return; }
    for (const it of items) {
      const prev = h('div', { class: 'note-prev', html: noteHtml(it, bookName) });
      prev.addEventListener('click', e => { const a = e.target.closest?.('a'); if (a) { e.preventDefault(); location.hash = a.getAttribute('href'); } });
      const edHost = h('div', { style: { display: 'none', flexDirection: 'column' } });
      let ed = null;
      const label = it.k.startsWith('n:') ? h('input', { value: it.label || '', onChange: async e => { it.label = e.target.value; const cur = await db.get('notes', it.k); await db.set('notes', it.k, { ...cur, label: it.label }); } }) : h('b', null, it.label || it.k);
      const editBtn = h('button', { class: 'btn ghost small edit-btn', onClick: async () => {
        const open = edHost.style.display === 'none';
        if (open) { if (!ed) ed = await mountNote(edHost, { key: it.k, meta: { tid: it.tid, b: it.b, label: it.label }, nameOf: bookName, title: () => it.label || 'Nota', minHeight: '220px' }), editors.push(ed); edHost.style.display = 'flex'; prev.style.display = 'none'; editBtn.textContent = '✔ fechar'; }
        else { await ed.flush(); const cur = await db.get('notes', it.k); prev.innerHTML = noteHtml(cur, bookName); edHost.style.display = 'none'; prev.style.display = 'block'; editBtn.textContent = '✎ editar'; }
      } }, '✎ editar');
      list.append(h('div', { class: 'card', data: { k: it.k } }, h('div', { class: 'row' }, h('div', { class: 'sp' }, label, it.tid ? h('a', { class: 'chip', href: '#/tema/' + it.tid, style: { marginLeft: '.4rem' } }, 'tema') : null),
        editBtn,
        h('button', { class: 'btn ghost small', title: 'Salvar esta nota em PDF', onClick: async () => { const cur = await db.get('notes', it.k); await exportPdf(it.label || 'Nota', noteHtml(cur, bookName)); } }, '⬇ PDF'),
        h('button', { class: 'icon', title: 'Apagar', onClick: async () => { if (await confirmDlg('Apagar esta nota?', 'Apagar', true)) { await db.del('notes', it.k); draw(); } } }, '🗑')), prev, edHost));
    }
  }
  async function exportAll() {
    const all = await db.all('notes'); let md = `# Notas — Modular Med (${todayKey()})\n\n`;
    for (const [k, v] of Object.entries(all)) if (v.text) md += `## ${v.label || k}\n\n${v.text}\n\n`;
    download(`notas-${todayKey()}.md`, md, 'text/markdown');
  }
  await draw();
  return () => editors.splice(0).forEach(e => e.destroy());
}
