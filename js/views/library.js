import { h, clear, pickFile } from '../util.js';
import { D, importLivros, recognizeBook } from '../data.js';
import { db } from '../db.js';
import { header, toast, confirmDlg, bar } from '../ui.js';
import { haveBook, importBook, removeBook, refreshHave, bookMeta } from '../pdf.js';
import { S } from '../store.js';

// A Biblioteca não lista os livros que faltam: mostra só quantos faltam. O título aparece apenas depois que o PDF é enviado.
export default async function ({ root }) {
  const body = h('div');
  const prog = h('div', { class: 'card' });
  const drop = h('div', { class: 'drop' }, h('b', null, 'Arraste os PDFs aqui'), h('p', null, 'ou '),
    h('button', { class: 'btn primary', onClick: async () => { importFiles(await pickFile('application/pdf,.pdf,.json,application/json', true)); } }, 'Escolher arquivos'),
    h('p', { class: 'muted small' }, 'O app reconhece cada livro sozinho. Os arquivos ficam guardados somente neste navegador (IndexedDB); nada é enviado à internet e não há botão de baixar/imprimir no leitor.'));
  root.append(header('Biblioteca', 'Seus livros-texto. Cada tópico do edital abre direto no capítulo certo.'), prog, drop, h('div', { class: 'card', style: { marginTop: '1rem' } }, body));
  drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('over'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('over'));
  drop.addEventListener('drop', e => { e.preventDefault(); drop.classList.remove('over'); importFiles([...e.dataTransfer.files]); });

  async function importFiles(files) {
    for (const f of files) {
      if (/\.json$/i.test(f.name)) {   // pacote privado de livros
        try { const n = await importLivros(JSON.parse(await f.text())); toast('Pacote de livros instalado', `${n} livros reconhecíveis`, 'ok'); setTimeout(() => location.reload(), 700); return; }
        catch (e) { toast('Não consegui ler o pacote', String(e.message || e), 'info', 6000); }
        continue;
      }
      const b = recognizeBook(f);
      if (!b) { toast('Arquivo não reconhecido', D.books.length ? 'Não é um dos livros do pacote (o tamanho do arquivo não bate).' : 'Instale primeiro o pacote privado de livros.', 'info', 6000); continue; }
      toast('Importando…', b.short, 'info', 2000);
      await importBook(b.id, f);
      toast('Importado', b.short, 'ok');
    }
    draw();
  }
  async function draw() {
    clear(body); clear(prog); await refreshHave();
    const est = await db.estimate();
    const total = D.books.length;
    if (!total) {
      prog.append(h('h3', null, '📚 Pacote de livros não instalado'),
        h('p', { class: 'muted' }, 'O site não traz a lista dos livros. Instale o arquivo ', h('code', null, 'pacote-livros.json'), ' (do seu pacote privado) arrastando-o aqui ou em Ajustes → Conteúdo.'));
    } else {
      const have = D.books.filter(b => D.have.has(b.id)).length;
      prog.append(h('div', { class: 'row' }, h('h3', { class: 'sp', style: { margin: 0 } }, '📚 Livros enviados'), h('b', null, `${have} de ${total}`)),
        bar(have / total, 'var(--blue)'),
        h('p', { class: 'muted small', style: { margin: '.4rem 0 0' } }, have === total ? 'Todos os livros foram enviados.' : `Faltam ${total - have} ${total - have === 1 ? 'livro' : 'livros'}. Basta arrastar o PDF: o app identifica qual é.`));
    }
    const mine = D.books.filter(b => D.have.has(b.id));
    if (!mine.length) body.append(h('p', { class: 'muted' }, total ? 'Nenhum livro enviado ainda.' : '—'));
    for (const b of mine) {
      const meta = await bookMeta(b.id);
      body.append(h('div', { class: 'book-row' }, h('div', { class: 'book-ic' }, '📖'),
        h('div', { class: 'sp' }, h('b', null, b.title), h('div', { class: 'muted small' }, `${b.pages} páginas · ${b.ch.length} capítulos${meta?.size ? ' · ' + (meta.size / 1e6).toFixed(0) + ' MB' : ''}`)),
        h('a', { class: 'btn primary small', href: `#/leitor?b=${b.id}&p=${S.lastRead?.b === b.id ? S.lastRead.p : 1}` }, 'Abrir'),
        h('button', { class: 'btn ghost small', title: 'Remover do aparelho', onClick: async () => { if (await confirmDlg(`Remover “${b.short}” deste aparelho? (você pode enviar de novo)`, 'Remover', true)) { await removeBook(b.id); draw(); } } }, '🗑')));
      body.append(h('details', null, h('summary', null, 'Sumário'), h('div', { class: 'toc-list', style: { maxHeight: '320px' } }, ...b.ch.slice(0, 400).map(c => h('div', { class: 'toc-it' }, h('a', { class: 'lnk', href: `#/leitor?b=${b.id}&p=${c[1]}` }, h('span', null, c[0]), h('small', null, 'p. ' + c[1])))))));
    }
    if (est?.quota) body.append(h('p', { class: 'muted small' }, `Armazenamento do navegador: ${(est.usage / 1e6).toFixed(0)} MB usados de ~${(est.quota / 1e9).toFixed(1)} GB disponíveis.`));
  }
  draw();
}
