// Editor de notas estilo Word: texto justificado, títulos, tópicos, imagens e exportação em PDF (impressão do navegador).
// Usado no leitor, no player de vídeo, nos temas e na tela de Notas. Guarda no IndexedDB (store "notes"): { html, text, ts, tid, b, label, v: 2 }.
import { h, debounce, esc, pickFile, uid } from './util.js';
import { svgStr } from './icons.js';
import { db } from './db.js';
import { toast } from './ui.js';

// ---------- sanitização: só um conjunto pequeno de tags/estilos entra na nota (vale para colar, abrir e exportar) ----------
const KEEP = new Set(['P', 'BR', 'DIV', 'H1', 'H2', 'H3', 'B', 'STRONG', 'I', 'EM', 'U', 'S', 'SUB', 'SUP', 'UL', 'OL', 'LI', 'BLOCKQUOTE', 'IMG', 'A', 'SPAN', 'TABLE', 'THEAD', 'TBODY', 'TR', 'TD', 'TH', 'HR']);
const DROP = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'LINK', 'META', 'TEMPLATE', 'NOSCRIPT', 'FORM', 'INPUT', 'BUTTON', 'SELECT', 'TEXTAREA', 'SVG', 'CANVAS', 'VIDEO', 'AUDIO', 'HEAD', 'TITLE']);
const STYLE_OK = { 'text-align': /^(left|right|center|justify)$/, 'margin-left': /^\d{1,3}(px|em)$/, 'background-color': /^(#[0-9a-f]{3,8}|rgba?\([\d\s,.]+\)|transparent|[a-z]+)$/i, color: /^(#[0-9a-f]{3,8}|rgba?\([\d\s,.]+\)|[a-z]+)$/i, 'font-weight': /^(bold|normal|\d{3})$/, 'font-style': /^(italic|normal)$/, 'text-decoration': /^(underline|line-through|none)( (underline|line-through))?$/, width: /^\d{1,3}(\.\d+)?%$/ };
function cleanStyle(st) {
  const out = [];
  for (const part of String(st || '').split(';')) {
    const i = part.indexOf(':'); if (i < 0) continue;
    const k = part.slice(0, i).trim().toLowerCase(), v = part.slice(i + 1).trim();
    if (STYLE_OK[k] && STYLE_OK[k].test(v)) out.push(`${k}:${v}`);
  }
  return out.join(';');
}
function walk(n, parent) {
  if (n.nodeType === 3) { parent.append(document.createTextNode(n.nodeValue)); return; }
  if (n.nodeType !== 1) return;
  const tag = n.tagName.toUpperCase();
  if (DROP.has(tag)) return;
  if (!KEEP.has(tag)) { for (const c of [...n.childNodes]) walk(c, parent); return; }
  const el = document.createElement(tag.toLowerCase());
  const st = cleanStyle(n.getAttribute('style')); if (st) el.setAttribute('style', st);
  if (tag === 'A') {
    const href = n.getAttribute('href') || '';
    if (/^#\//.test(href)) { el.setAttribute('href', href); if (n.hasAttribute('data-ref')) el.setAttribute('data-ref', '1'); }
    else if (/^https?:\/\//i.test(href)) { el.setAttribute('href', href); el.setAttribute('target', '_blank'); el.setAttribute('rel', 'noopener noreferrer'); }
  } else if (tag === 'IMG') {
    const src = n.getAttribute('src') || '';
    if (!/^data:image\/(png|jpe?g|webp|gif);base64,/i.test(src)) return;
    el.setAttribute('src', src);
  } else if (tag === 'TD' || tag === 'TH') {
    for (const a of ['colspan', 'rowspan']) if (/^\d{1,2}$/.test(n.getAttribute(a) || '')) el.setAttribute(a, n.getAttribute(a));
  }
  for (const c of [...n.childNodes]) walk(c, el);
  parent.append(el);
}
export function sanitize(html) {
  const doc = new DOMParser().parseFromString('<body>' + String(html || '') + '</body>', 'text/html');
  const root = document.createElement('div');
  for (const n of [...doc.body.childNodes]) walk(n, root);
  // o navegador às vezes deixa <p> vazio ou <p> envolvendo lista/título: arruma
  for (const e of root.querySelectorAll('p')) if (!e.firstChild) e.remove();
  for (const e of [...root.querySelectorAll('p')]) if (e.querySelector('ul,ol,h1,h2,h3,p,div,blockquote,table,hr')) e.replaceWith(...e.childNodes);
  // notas antigas guardavam um emoji de livro no começo da referência; o ícone agora vem do CSS (::before)
  for (const a of root.querySelectorAll('a[data-ref]')) { const f = a.firstChild; if (f && f.nodeType === 3) f.nodeValue = f.nodeValue.replace(/^\s*\u{1F4D6}\uFE0F?\s*/u, ''); }
  return root.innerHTML;
}
// notas antigas (texto puro) -> HTML; [[livro:página]] vira link para o leitor
export function textToHtml(text, nameOf) {
  const lines = String(text || '').split('\n');
  const html = lines.map(l => {
    const t = esc(l).replace(/\[\[([a-z0-9]+):(\d+)\]\]/g, (m, b, p) => `<a href="#/leitor?b=${b}&amp;p=${p}" data-ref="1">${esc(nameOf ? nameOf(b) : b)} p.${p}</a>`);
    return `<p>${t || '<br>'}</p>`;
  }).join('');
  return html;
}
export const noteHtml = (rec, nameOf) => rec ? sanitize(rec.html != null ? rec.html : textToHtml(rec.text, nameOf)) : '';

// ---------- imagens: reduzidas para não pesar no armazenamento ----------
export async function imageToDataUrl(blob, maxW = 1400) {
  const bmp = await createImageBitmap(blob);
  const k = Math.min(1, maxW / bmp.width);
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
  const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close?.();
  return c.toDataURL('image/jpeg', 0.88);
}

// ---------- exportação em PDF: abre a janela de impressão do navegador ("Salvar como PDF") ----------
const fontUrl = f => new URL('fonts/' + f, document.baseURI).href;
const printFonts = () => `
@font-face{font-family:'Crimson Text';font-weight:400;font-style:normal;src:url(${fontUrl('crimson-400.woff')}) format('woff')}
@font-face{font-family:'Crimson Text';font-weight:400;font-style:italic;src:url(${fontUrl('crimson-400i.woff')}) format('woff')}
@font-face{font-family:'Crimson Text';font-weight:600 800;font-style:normal;src:url(${fontUrl('crimson-600.woff')}) format('woff')}
`;
const PRINT_CSS = `
@page{size:A4;margin:20mm 18mm}
*{box-sizing:border-box}
body{margin:0;font:12.5pt/1.55 'Crimson Text',Georgia,'Times New Roman',serif;color:#000;text-align:justify;hyphens:auto;-webkit-hyphens:auto}
header{border-bottom:2pt solid #000;margin-bottom:12pt;padding-bottom:6pt}
header .t{font:600 20pt/1.2 'Crimson Text',Georgia,serif;margin:0;text-align:left;color:#000} header .d{font:italic 11pt 'Crimson Text',Georgia,serif;color:#444;text-align:left}
h1{font-size:16pt;margin:14pt 0 6pt;text-align:left} h2{font-size:13.5pt;margin:12pt 0 5pt;text-align:left} h3{font-size:12pt;margin:10pt 0 4pt;text-align:left}
p,div{margin:0 0 7pt;orphans:3;widows:3} ul,ol{margin:0 0 7pt;padding-left:22pt} li{margin:0 0 3pt}
blockquote{margin:0 0 7pt 28pt;padding:0;border:0}
a[data-ref]::before{content:'';display:inline-block;width:.95em;height:.95em;margin-right:.3em;vertical-align:-.14em;background:currentColor;-webkit-mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5zM12 6.5v13'/%3E%3C/svg%3E") center/contain no-repeat;mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5zM12 6.5v13'/%3E%3C/svg%3E") center/contain no-repeat}
img{display:block;max-width:100%;height:auto;margin:6pt auto;page-break-inside:avoid;break-inside:avoid}
table{border-collapse:collapse;width:100%;margin:6pt 0} td,th{border:1px solid #888;padding:3pt 5pt;text-align:left;vertical-align:top}
a{color:inherit;text-decoration:none} h1,h2,h3{page-break-after:avoid;break-after:avoid}
`;
export function printHtml(title, html) {
  const data = new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' });
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(title)}</title><style>${printFonts()}${PRINT_CSS}</style></head><body><header><h1 class="t">${esc(title)}</h1><div class="d">${esc(data)}</div></header><main>${sanitize(html)}</main></body></html>`;
}
export async function exportPdf(title, html) {
  const fr = document.createElement('iframe');
  fr.setAttribute('aria-hidden', 'true'); fr.style.cssText = 'position:fixed;left:-10000px;top:0;width:210mm;height:297mm;border:0';
  document.body.append(fr);
  const d = fr.contentDocument; d.open(); d.write(printHtml(title, html)); d.close();
  await Promise.all([...d.images].map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; })));
  try { await Promise.race([Promise.all([d.fonts.load("400 12pt 'Crimson Text'"), d.fonts.load("600 12pt 'Crimson Text'"), d.fonts.load("italic 400 12pt 'Crimson Text'")]), new Promise(r => setTimeout(r, 2500))]); } catch { }
  await new Promise(r => setTimeout(r, 150));
  toast('Abrindo a impressão…', 'Escolha “Salvar como PDF” como destino.', 'info', 5000);
  fr.contentWindow.focus(); fr.contentWindow.print();
  setTimeout(() => fr.remove(), 120000);
}

// ---------- o editor ----------
const BTN = (label, title, act, extra = {}) => ({ label, title, act, ...extra });
export async function mountNote(host, o) {
  // o: { key, meta:{tid,b,label}, extras:[{label,title,run(api)}], onRef(href,a), capture(), title():string, nameOf(id), placeholder, minHeight }
  let key = o.key, meta = o.meta || {}, dirty = false, dead = false, lastRange = null, selImg = null;
  const ed = h('div', { class: 'rn-ed', contenteditable: 'true', spellcheck: 'true', role: 'textbox', 'aria-multiline': 'true', 'aria-label': 'Editor de nota', 'data-ph': o.placeholder || 'Escreva aqui…' });
  if (o.minHeight) ed.style.minHeight = o.minHeight;
  const status = h('small', { class: 'muted rn-status' }, '');
  try { document.execCommand('defaultParagraphSeparator', false, 'p'); } catch { }

  const inEditor = () => { const s = getSelection(); return s && s.rangeCount && ed.contains(s.anchorNode); };
  const remember = () => { if (inEditor()) lastRange = getSelection().getRangeAt(0).cloneRange(); };
  const restore = () => { ed.focus(); if (lastRange) { const s = getSelection(); s.removeAllRanges(); s.addRange(lastRange); } };
  const exec = (cmd, val) => { ed.focus(); try { document.execCommand(cmd, false, val); } catch { } changed(); refreshState(); };
  const insertHtml = html => { restore(); document.execCommand('insertHTML', false, html); remember(); changed(); };
  const insertImg = dataUrl => insertHtml(`<p><img src="${dataUrl}" alt="imagem da nota"></p><p><br></p>`);
  async function addImages(files) {
    for (const f of files) {
      if (!/^image\//.test(f.type)) continue;
      try { insertImg(await imageToDataUrl(f)); } catch (e) { toast('Não consegui inserir a imagem', String(e.message || e), 'info'); }
    }
  }

  // ---- barra de ferramentas ----
  const groups = [];
  const state = {};   // botão -> função de estado
  const mk = (b) => {
    const el = h('button', { type: 'button', class: 'rn-b', title: b.title, 'aria-label': b.title }, b.label);
    el.addEventListener('mousedown', e => e.preventDefault());       // não rouba o foco/seleção do texto
    el.addEventListener('click', () => b.act());
    if (b.state) state[b.title] = () => el.classList.toggle('on', !!b.state());
    return el;
  };
  const qs = c => () => { try { return document.queryCommandState(c); } catch { return false; } };
  groups.push([
    BTN('T1', 'Título grande', () => exec('formatBlock', 'H1')), BTN('T2', 'Título', () => exec('formatBlock', 'H2')), BTN('T3', 'Subtítulo', () => exec('formatBlock', 'H3')), BTN('¶', 'Parágrafo normal', () => exec('formatBlock', 'P'))]);
  groups.push([
    BTN('<b>N</b>', 'Negrito (Ctrl+B)', () => exec('bold'), { state: qs('bold') }), BTN('<i>I</i>', 'Itálico (Ctrl+I)', () => exec('italic'), { state: qs('italic') }),
    BTN('<u>S</u>', 'Sublinhado (Ctrl+U)', () => exec('underline'), { state: qs('underline') }), BTN('<s>T</s>', 'Tachado', () => exec('strikeThrough'), { state: qs('strikeThrough') }),
    BTN('🖍', 'Marca-texto', () => { let cur = ''; try { cur = document.queryCommandValue('hiliteColor') || document.queryCommandValue('backColor'); } catch { } exec('hiliteColor', /207,\s*220,\s*255|cfdcff|255,\s*245|fff59d|rgb\(255, 255, 0\)/i.test(cur) ? 'transparent' : '#cfdcff'); })]);
  groups.push([
    BTN('•', 'Lista com marcadores', () => exec('insertUnorderedList'), { state: qs('insertUnorderedList') }), BTN('1.', 'Lista numerada', () => exec('insertOrderedList'), { state: qs('insertOrderedList') }),
    BTN('⇥', 'Aumentar recuo', () => exec('indent')), BTN('⇤', 'Diminuir recuo', () => exec('outdent'))]);
  groups.push([
    BTN(svgStr('align-justify'), 'Justificar', () => exec('justifyFull'), { state: qs('justifyFull') }), BTN(svgStr('align-left'), 'Alinhar à esquerda', () => exec('justifyLeft'), { state: qs('justifyLeft') }),
    BTN(svgStr('align-center'), 'Centralizar', () => exec('justifyCenter'), { state: qs('justifyCenter') })]);
  groups.push([
    BTN('🖼', 'Inserir imagem (ou cole / arraste na nota)', async () => { remember(); const fs = await pickFile('image/*', true); if (fs.length) await addImages(fs); }),
    ...(o.capture ? [BTN('📷', o.captureTitle || 'Inserir print da tela atual', () => { const c = o.capture(); if (c) { try { insertImg(c.toDataURL('image/jpeg', 0.9)); } catch { toast('Não consegui capturar', '', 'info'); } } else toast('Nada para capturar agora', '', 'info'); })] : []),
    ...(o.extras || []).map(x => BTN(x.label, x.title, () => { remember(); x.run(api); })),
    BTN('↶', 'Desfazer', () => exec('undo')), BTN('↷', 'Refazer', () => exec('redo')), BTN('⌫', 'Limpar formatação', () => exec('removeFormat'))]);
  const imgTools = h('span', { class: 'rn-g rn-img', hidden: true },
    ...[25, 50, 75, 100].map(w => { const b = mk(BTN(w + '%', 'Largura da imagem ' + w + '%', () => { if (selImg) { selImg.style.width = w + '%'; selImg.style.height = 'auto'; changed(); } })); return b; }),
    mk(BTN('🗑', 'Remover imagem', () => { if (selImg) { selImg.remove(); selImg = null; imgTools.hidden = true; changed(); } })));
  const tb = h('div', { class: 'rn-tb', role: 'toolbar', 'aria-label': 'Formatação' },
    ...groups.map(g => h('span', { class: 'rn-g' }, ...g.map(b => { const el = mk(b); if (/^</.test(b.label)) el.innerHTML = b.label; return el; }))), imgTools);
  const foot = h('div', { class: 'row rn-foot' },
    h('button', { type: 'button', class: 'btn ghost small', title: 'Abre a impressão do navegador: escolha “Salvar como PDF”', onClick: async () => { await flush(); await exportPdf(o.title ? o.title() : (meta.label || 'Nota'), ed.innerHTML); } }, '⬇ Salvar em PDF'),
    h('span', { class: 'sp' }), status);
  const wrap = h('div', { class: 'rn' }, tb, ed, foot);
  host.append(wrap);

  // ---- estado dos botões ----
  function refreshState() { for (const f of Object.values(state)) f(); }
  const onSel = () => { if (inEditor()) { remember(); refreshState(); } };
  document.addEventListener('selectionchange', onSel);

  // ---- salvar ----
  function serialize() {
    const html = sanitize(ed.innerHTML);
    let text = ed.innerText.replace(/ /g, ' ').trim();
    if (!text && /<img/i.test(html)) text = '[imagem]';
    return { html, text };
  }
  const saveNow = async () => {
    if (!dirty || dead) return; dirty = false;
    const { html, text } = serialize();
    await db.set('notes', key, { html, text, ts: Date.now(), tid: meta.tid, b: meta.b, label: meta.label, v: 2 });
    status.textContent = 'salvo ✓';
  };
  const deb = debounce(saveNow, 600);
  function changed() { dirty = true; status.textContent = 'salvando…'; deb(); }
  async function flush() { await saveNow(); }
  ed.addEventListener('input', changed);
  ed.addEventListener('blur', () => { saveNow(); });
  ed.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); saveNow(); } });

  // ---- colar / arrastar imagens, colar texto limpo ----
  ed.addEventListener('paste', e => {
    const cd = e.clipboardData; if (!cd) return;
    const imgs = [...cd.files].filter(f => /^image\//.test(f.type));
    if (imgs.length) { e.preventDefault(); remember(); addImages(imgs); return; }
    const html = cd.getData('text/html');
    if (html) { e.preventDefault(); document.execCommand('insertHTML', false, sanitize(html)); changed(); return; }
    const txt = cd.getData('text/plain');
    if (txt) { e.preventDefault(); document.execCommand('insertText', false, txt); changed(); }
  });
  ed.addEventListener('dragover', e => { if ([...(e.dataTransfer?.types || [])].includes('Files')) e.preventDefault(); });
  ed.addEventListener('drop', e => { const fs = [...(e.dataTransfer?.files || [])].filter(f => /^image\//.test(f.type)); if (fs.length) { e.preventDefault(); remember(); addImages(fs); } });
  // ---- clique: links de referência (página do livro, minuto do vídeo) e seleção de imagem ----
  ed.addEventListener('click', e => {
    const a = e.target.closest?.('a');
    if (a && a.getAttribute('href')) { e.preventDefault(); const hr = a.getAttribute('href'); if (/^https?:/.test(hr)) window.open(hr, '_blank', 'noopener'); else (o.onRef ? o.onRef(hr, a) : (location.hash = hr)); return; }
    if (selImg) selImg.classList.remove('sel'); selImg = null;
    if (e.target.tagName === 'IMG') { selImg = e.target; selImg.classList.add('sel'); }
    imgTools.hidden = !selImg;
  });

  // ---- API ----
  async function load(k, m) {
    await flush(); key = k; meta = m || {}; dirty = false; selImg = null; imgTools.hidden = true; lastRange = null;
    const rec = await db.get('notes', key); ed.innerHTML = noteHtml(rec, o.nameOf); status.textContent = '';
  }
  const api = { insertHtml, insertImg, el: ed, flush, load, focus: () => ed.focus(), getHtml: () => sanitize(ed.innerHTML) };
  await load(key, meta);
  return { ...api, destroy() { flush(); dead = true; document.removeEventListener('selectionchange', onSel); wrap.remove(); } };
}
