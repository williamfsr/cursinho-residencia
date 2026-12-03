import { h, clear, pickFile, norm } from '../util.js';
import { D } from '../data.js';
import { db } from '../db.js';
import { header, toast, confirmDlg, modal, empty } from '../ui.js';
import { haveBook, importBook, removeBook, refreshHave, bookMeta } from '../pdf.js';
import { S } from '../store.js';

export default async function ({ root }) {
  const body = h('div');
  const drop = h('div', { class: 'drop' }, h('b', null, 'Arraste os PDFs aqui'), h('p', null, 'ou '), h('button', { class: 'btn primary', onClick: async () => { importFiles(await pickFile('application/pdf,.pdf', true)); } }, 'Escolher PDFs'),
    h('p', { class: 'muted small' }, 'Os livros ficam guardados somente neste navegador (IndexedDB). Nada é enviado à internet e não há botão de baixar/imprimir no leitor.'));
  root.append(header('Biblioteca', 'Seus livros-texto. Cada tópico do edital abre direto no capítulo certo.'), drop, h('div', { class: 'card', style: { marginTop: '1rem' } }, body));
  drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('over'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('over'));
  drop.addEventListener('drop', e => { e.preventDefault(); drop.classList.remove('over'); importFiles([...e.dataTransfer.files].filter(f => /pdf$/i.test(f.name))); });

  async function importFiles(files) {
    for (const f of files) {
      let b = D.books.find(x => x.size === f.size) || D.books.find(x => norm(x.file) === norm(f.name));
      if (!b) b = await ask(f);
      if (!b) { toast('Ignorado', f.name, 'info'); continue; }
      toast('Importando…', `${b.short}`, 'info', 2000);
      await importBook(b.id, f);
      toast('Importado', b.short, 'ok');
    }
    draw();
  }
  function ask(f) {
    return new Promise(res => {
      const s = h('select', null, h('option', { value: '' }, '— não importar —'), ...D.books.map(b => h('option', { value: b.id }, b.short)));
      const m = modal(h('div', { class: 'form' }, h('p', null, `Não reconheci “${f.name}”. Qual livro é este?`), s, h('div', { class: 'row end' }, h('button', { class: 'btn primary', onClick: () => { res(D.bookById[s.value] || null); m.close(); } }, 'OK'))), { title: 'Qual livro?', onClose: () => res(null) });
    });
  }
  async function draw() {
    clear(body); await refreshHave();
    const est = await db.estimate();
    for (const b of D.books) {
      const have = await haveBook(b.id); const meta = have ? await bookMeta(b.id) : null;
      const row = h('div', { class: 'book-row' + (have ? '' : ' no') }, h('div', { class: 'book-ic' }, have ? '📖' : '⤓'),
        h('div', { class: 'sp' }, h('b', null, b.title), h('div', { class: 'muted small' }, `${b.pages} páginas · ${b.ch.length} capítulos${have ? ' · importado' : ''}`)),
        have ? h('a', { class: 'btn primary small', href: `#/leitor?b=${b.id}&p=${S.lastRead?.b === b.id ? S.lastRead.p : 1}` }, 'Abrir') : h('button', { class: 'btn ghost small', onClick: async () => { const [f] = await pickFile('application/pdf'); if (f) importFiles([f]); } }, 'Importar'),
        have ? h('button', { class: 'btn ghost small', title: 'Remover do aparelho', onClick: async () => { if (await confirmDlg(`Remover “${b.short}” deste aparelho? (você pode importar de novo)`, 'Remover', true)) { await removeBook(b.id); draw(); } } }, '🗑') : null);
      body.append(row);
      const det = h('details', null, h('summary', null, 'Sumário'), h('div', { class: 'toc-list', style: { maxHeight: '320px' } }, ...b.ch.slice(0, 400).map(c => h('div', { class: 'toc-it' }, have ? h('a', { class: 'lnk', href: `#/leitor?b=${b.id}&p=${c[1]}` }, h('span', null, c[0]), h('small', null, 'p. ' + c[1])) : h('div', { class: 'lnk' }, h('span', null, c[0]), h('small', null, 'p. ' + c[1]))))));
      body.append(det);
    }
    if (est?.quota) body.append(h('p', { class: 'muted small' }, `Armazenamento do navegador: ${(est.usage / 1e6).toFixed(0)} MB usados de ~${(est.quota / 1e9).toFixed(1)} GB disponíveis.`));
  }
  draw();
}
