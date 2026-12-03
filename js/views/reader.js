// Leitor de PDF com virada de página, sumário, busca, marcadores e bloco de notas ------
import { h, clear, $, clamp, debounce, pickFile, fmtDur, esc, clock } from '../util.js';
import { D, recognizeBook, bookName } from '../data.js';
import { mountNote } from '../richnote.js';
import { db } from '../db.js';
import { S, save, logAct, award } from '../store.js';
import { haveBook, importBook, openDoc, pageBitmap, pageAspect, searchBook, chapterAt, clearPageCache } from '../pdf.js';
import { completePart, undoPart } from '../actions.js';
import { toast, modal, confetti } from '../ui.js';
import { icon } from '../icons.js';
import { topicPartMin } from '../planner.js';

export default async function ({ root, q }) {
  const bid = q.get('b'); const book = D.bookById[bid];
  if (!book) { root.append(h('div', { class: 'empty' }, h('h3', null, 'Livro não encontrado'), h('a', { class: 'btn primary', href: '#/biblioteca' }, 'Biblioteca'))); return; }
  const p0 = +q.get('p') || S.lastRead?.b === bid && S.lastRead.p || 1, pe = +q.get('e') || p0;
  const tid = +q.get('t') || 0; const part = q.has('part') ? +q.get('part') : -1;
  const topic = tid ? D.topicById[tid] : null;

  if (!(await haveBook(bid))) { root.append(missingView(book, () => location.reload())); return; }

  let total = 0, page = p0, n = 1, zoom = 1, busy = false, pw = 400, ph = 560, ar = 0.72;
  const theme = () => S.prefs.readerTheme === 'night' ? 'night' : 'paper';
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const T = reduce ? 0 : 640;

  // ---- estrutura -----
  const title = h('div', { class: 'r-title' });
  const pgInput = h('input', { class: 'pg-in', type: 'number', min: 1, value: page, 'aria-label': 'Ir para página', onKeydown: e => { if (e.key === 'Enter') go(+e.target.value); } });
  const pgTot = h('span', { class: 'muted' }, '/ …');
  const slider = h('input', { type: 'range', min: 1, max: 100, value: page, class: 'r-slider', 'aria-label': 'Posição no livro', onInput: e => { pgInput.value = e.target.value; }, onChange: e => go(+e.target.value) });
  const partBar = h('div', { class: 'r-partbar', title: 'Progresso na parte do capítulo' }, h('i'));
  const timerEl = h('span', { class: 'r-timer', title: 'Tempo de leitura nesta sessão' }, '0:00');
  const stage = h('div', { class: 'r-stage' });
  const bookEl = h('div', { class: 'book' });
  stage.append(bookEl);
  const panel = h('aside', { class: 'r-panel', hidden: true });
  const finishBtn = h('button', { class: 'btn primary small', onClick: finish }, '✓ Concluir parte');
  const markBtn = h('button', { class: 'icon', title: 'Marcar esta página', onClick: toggleMark }, '🔖');

  const top = h('header', { class: 'r-top' },
    h('button', { class: 'icon', title: 'Voltar', onClick: back }, '←'),
    title, h('span', { class: 'sp' }), timerEl,
    h('button', { class: 'icon', title: 'Buscar no livro', onClick: () => openPanel('search') }, '🔍'),
    h('button', { class: 'icon', title: 'Sumário', onClick: () => openPanel('toc') }, '☰'),
    markBtn,
    h('button', { class: 'icon', title: 'Bloco de notas', onClick: () => openPanel('notes') }, '📝'),
    h('button', { class: 'icon', title: 'Tema de leitura', onClick: cycleTheme }, '◐'),
    h('button', { class: 'icon', title: 'Diminuir zoom', onClick: () => setZoom(zoom - 0.25) }, '−'),
    h('button', { class: 'icon', title: 'Aumentar zoom', onClick: () => setZoom(zoom + 0.25) }, '+'));
  const bottom = h('footer', { class: 'r-bot' },
    h('button', { class: 'icon big', title: 'Página anterior', onClick: () => flip(-1) }, icon('chev-left')),
    h('div', { class: 'r-pos' }, h('div', { class: 'row center' }, pgInput, pgTot), slider, topic && part >= 0 ? partBar : null),
    h('button', { class: 'icon big', title: 'Próxima página', onClick: () => flip(1) }, icon('chev-right')),
    topic && part >= 0 ? finishBtn : null);
  const rd = h('div', { class: 'reader', 'data-rt': theme() }, top, h('div', { class: 'r-body' }, stage, panel), bottom);
  root.append(rd);
  // proteções básicas contra cópia/impressão
  stage.addEventListener('contextmenu', e => e.preventDefault());
  stage.addEventListener('dragstart', e => e.preventDefault());

  // ---- abrir documento ----
  title.textContent = 'Abrindo livro…';
  let doc;
  try { const o = await openDoc(bid); doc = o.doc; total = o.num; }
  catch (e) { root.innerHTML = ''; root.append(h('div', { class: 'empty' }, h('div', { class: 'ic' }, '⚠️'), h('h3', null, 'Não consegui abrir o PDF'), h('p', null, String(e.message || e)), h('a', { class: 'btn primary', href: '#/biblioteca' }, 'Biblioteca'))); return; }
  slider.max = total; pgTot.textContent = `/ ${total}`; pgInput.max = total;
  page = clamp(page, 1, total);
  ar = await pageAspect(bid, page).catch(() => 0.72);

  // ---- layout e renderização ----
  async function layout() {
    const sw = stage.clientWidth, sh = stage.clientHeight; if (!sw || !sh) return;
    const wasN = n;
    n = 1;   // sempre uma página por vez
    const pad = 14;
    const hgt = Math.min(sh - pad * 2, (sw - pad * 2) / (n * ar)) * zoom;
    ph = Math.max(120, hgt); pw = ph * ar;
    bookEl.style.width = n * pw + 'px'; bookEl.style.height = ph + 'px';
    return wasN;
  }
  const mkCanvas = src => {
    const c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
    c.getContext('2d').drawImage(src, 0, 0);
    c.style.width = src.width / dpr + 'px'; c.style.height = src.height / dpr + 'px'; return c;
  };
  async function sheet(num, cls = '') {
    const el = h('div', { class: 'sheet ' + cls }); el.style.width = pw + 'px'; el.style.height = ph + 'px';
    if (num < 1 || num > total) { el.classList.add('blank'); return el; }
    try { const c = await pageBitmap(bid, num, pw, ph, dpr); if (c) el.append(mkCanvas(c)); }
    catch (e) { el.append(h('div', { class: 'muted pad' }, 'Falha ao desenhar a página ' + num)); console.error(e); }
    return el;
  }
  async function show() {
    await layout();
    const nums = n === 2 ? [page, page + 1] : [page];
    const els = await Promise.all(nums.map((x, i) => sheet(x, n === 2 ? (i ? 'r' : 'l') : 's')));
    clear(bookEl);
    els.forEach((el, i) => { el.style.left = i * pw + 'px'; bookEl.append(el); });
    updateUI(); prefetch();
  }
  function prefetch() {
    const list = [page + n, page + n + 1, page + 2 * n, page - n, page - n + 1];
    for (const x of list) if (x >= 1 && x <= total) pageBitmap(bid, x, pw, ph, dpr).catch(() => { });
  }
  function updateUI() {
    pgInput.value = page; slider.value = page;
    const ch = chapterAt(bid, page);
    title.textContent = `${book.short}${ch ? ' · ' + ch[0] : ''}`; title.title = ch ? ch[0] : '';
    const hasMark = (S.bookmarks[bid] || []).some(m => m.p === page || (n === 2 && m.p === page + 1));
    markBtn.classList.toggle('on', hasMark);
    if (topic && part >= 0) {
      const frac = clamp((Math.min(total, page + n - 1) - p0 + 1) / (pe - p0 + 1), 0, 1);
      partBar.firstChild.style.width = Math.round(frac * 100) + '%';
      const done = !!S.topics[tid]?.parts?.[part];
      finishBtn.textContent = done ? '✓ Concluída' : `✓ Concluir parte ${part + 1}/${topic.parts.length}`;
      finishBtn.classList.toggle('pulse', !done && page + n - 1 >= pe);
    }
    S.lastRead = { b: bid, p: page, t: tid, part, ts: clock.now() };
    saveSoft();
  }
  const saveSoft = debounce(() => save(), 1500);

  async function animate(dir, target) {
    // monta cena estática + folha que gira
    const mkLeaf = (frontNum, backNum, left) => {
      const leaf = h('div', { class: 'leaf' }); leaf.style.left = left + 'px'; leaf.style.width = pw + 'px'; leaf.style.height = ph + 'px';
      return leaf;
    };
    const set = async (...a) => Promise.all(a);
    let leaf, frontP, backP, staticEls = [];
    if (n === 2) {
      if (dir > 0) {
        const [cl, cr, nl, nr] = await set(sheet(page, 'l'), sheet(page + 1, 'r'), sheet(page + 2, 'l'), sheet(page + 3, 'r'));
        cl.style.left = '0px'; nr.style.left = pw + 'px'; staticEls = [cl, nr];
        leaf = mkLeaf(0, 0, pw); frontP = cr; backP = nl;
      } else {
        const [nl, cl, cr, nr] = await set(sheet(page - 2, 'l'), sheet(page, 'l'), sheet(page + 1, 'r'), sheet(page - 1, 'r'));
        nl.style.left = '0px'; cr.style.left = pw + 'px'; staticEls = [nl, cr];
        leaf = mkLeaf(0, 0, pw); frontP = nr; backP = cl;
      }
    } else {
      if (dir > 0) {
        const [cur, nxt] = await set(sheet(page, 's'), sheet(page + 1, 's'));
        nxt.style.left = '0px'; staticEls = [nxt]; leaf = mkLeaf(0, 0, 0); frontP = cur; backP = h('div', { class: 'sheet blank' });
      } else {
        const [cur, prv] = await set(sheet(page, 's'), sheet(page - 1, 's'));
        cur.style.left = '0px'; staticEls = [cur]; leaf = mkLeaf(0, 0, 0); frontP = prv; backP = h('div', { class: 'sheet blank' });
      }
    }
    clear(bookEl); staticEls.forEach(e => bookEl.append(e));
    frontP.style.left = '0'; frontP.classList.add('face', 'front'); backP.classList.add('face', 'back'); backP.style.width = pw + 'px'; backP.style.height = ph + 'px';
    leaf.append(frontP, backP, h('div', { class: 'shade' }));
    bookEl.append(leaf); bookEl.classList.add('flipping');
    const two = n === 2;
    const from = (dir > 0) ? 'rotateY(0deg)' : (two ? 'rotateY(-180deg)' : 'rotateY(-110deg)');
    const to = (dir > 0) ? (two ? 'rotateY(-180deg)' : 'rotateY(-110deg)') : 'rotateY(0deg)';
    leaf.style.transform = from; leaf.style.opacity = (!two && dir < 0) ? '0' : '1';
    leaf.getBoundingClientRect();
    leaf.style.transition = T ? `transform ${T}ms cubic-bezier(.45,.05,.25,1), opacity ${T * .5}ms ease ${(!two && dir > 0) ? T * .5 : 0}ms` : 'none';
    leaf.classList.add('go');
    leaf.style.transform = to; if (!two) leaf.style.opacity = dir > 0 ? '0' : '1';
    await new Promise(r => setTimeout(r, T + 30));
    bookEl.classList.remove('flipping');
  }
  async function flip(dir) {
    if (busy) return;
    const target = page + dir * n;
    if (dir > 0 && page + n - 1 >= total) return;
    if (dir < 0 && page <= 1) return;
    const tgt = clamp(target, 1, total);
    busy = true;
    try { await animate(dir, tgt); page = tgt; await show(); } finally { busy = false; }
  }
  async function go(p) { if (busy || !p) return; page = clamp(Math.round(p), 1, total); busy = true; try { await show(); } finally { busy = false; } }
  async function setZoom(z) { zoom = clamp(z, 0.75, 2.5); stage.classList.toggle('zoomed', zoom > 1.01); clearPageCache(); await show(); }
  function cycleTheme() { const order = ['paper', 'night']; const nx = order[(order.indexOf(theme()) + 1) % 2]; S.prefs.readerTheme = nx; rd.dataset.rt = nx; save(); }
  function toggleMark() {
    const a = (S.bookmarks[bid] ||= []); const i = a.findIndex(m => m.p === page);
    if (i >= 0) a.splice(i, 1); else a.push({ p: page, ts: clock.now(), note: chapterAt(bid, page)?.[0] || '' });
    save(); updateUI(); if (panelKind === 'toc') openPanel('toc', true);
  }
  function back() { if (tid) location.hash = `#/tema/${tid}`; else if (history.length > 1) history.back(); else location.hash = '#/biblioteca'; }

  // ---- tempo de leitura ----
  let active = 0, lastAct = Date.now(), logged = 0;
  const act = () => { lastAct = Date.now(); };
  ['pointerdown', 'keydown', 'touchstart', 'wheel'].forEach(ev => window.addEventListener(ev, act, { passive: true }));
  const tick = setInterval(() => {
    if (document.visibilityState === 'visible' && Date.now() - lastAct < 120000) { active++; timerEl.textContent = fmtDur(active); }
  }, 1000);
  function flushTime() { const m = active / 60 - logged; if (m >= 0.5) { logAct({ min: m }); logged += m; } }

  // ---- concluir parte ----
  async function finish() {
    if (!topic || part < 0) return;
    if (S.topics[tid]?.parts?.[part]) { undoPart(tid, part); updateUI(); toast('Parte reaberta', '', 'info'); return; }
    flushTime();
    completePart(tid, part, 0);
    updateUI(); confetti(18);
    const next = topic.parts.findIndex((_, i) => !S.topics[tid].parts[i]);
    const { curiosity } = await import('./extras.js');
    const cur = curiosity();
    const m = modal(h('div', { class: 'stack' },
      h('p', null, `Parte ${part + 1} de ${topic.parts.length} concluída. `, next < 0 ? 'Capítulo lido: ele entrou na fila de revisões.' : 'Quer seguir para a próxima?'),
      cur ? h('div', { class: 'curio' }, h('b', null, '💡 ' + cur.t), h('p', null, cur.x)) : null,
      h('div', { class: 'row wrap' },
        next >= 0 ? h('a', { class: 'btn primary', href: `#/leitor?b=${bid}&p=${topic.parts[next][0]}&e=${topic.parts[next][1]}&t=${tid}&part=${next}`, onClick: () => m.close() }, `Próxima parte (p. ${topic.parts[next][0]}–${topic.parts[next][1]})`) : null,
        h('a', { class: 'btn ' + (next >= 0 ? 'ghost' : 'primary'), href: `#/questoes?mode=tema&t=${tid}&n=10&blk=qs:${tid}`, onClick: () => m.close() }, 'Fazer questões do tema'),
        h('a', { class: 'btn ghost', href: `#/tema/${tid}`, onClick: () => m.close() }, 'Voltar ao tema'))), { title: 'Boa!' });
  }

  // ---- painéis -----
  let panelKind = '';
  function openPanel(kind, force) {
    if (!force && panelKind === kind && !panel.hidden) { closePanel(); return; }
    noteEd?.destroy(); noteEd = null;
    panelKind = kind; panel.hidden = false; clear(panel); rd.classList.add('with-panel');
    const hd = h('div', { class: 'p-h' }, h('b', null, { toc: 'Sumário e marcadores', notes: 'Bloco de notas', search: 'Buscar no livro' }[kind]), h('span', { class: 'sp' }), kind === 'notes' ? h('button', { class: 'icon', title: 'Ampliar / reduzir o painel', onClick: () => { panel.classList.toggle('wide'); setTimeout(show, 30); } }, '⤢') : null, h('button', { class: 'icon', onClick: closePanel }, '✕'));
    panel.append(hd);
    if (kind === 'toc') tocPanel(); else if (kind === 'notes') notesPanel(); else searchPanel();
    setTimeout(show, 20);
  }
  function closePanel() { noteEd?.destroy(); noteEd = null; panel.hidden = true; panelKind = ''; rd.classList.remove('with-panel'); stopSearch && stopSearch(); setTimeout(show, 20); }

  function tocPanel() {
    const filter = h('input', { placeholder: 'Filtrar capítulos…', class: 'search' });
    const list = h('div', { class: 'toc-list' });
    const marks = S.bookmarks[bid] || [];
    const render = () => {
      clear(list); const f = filter.value.toLowerCase();
      if (marks.length && !f) { list.append(h('div', { class: 'p-sec' }, 'Marcadores')); marks.slice().sort((a, b) => a.p - b.p).forEach(m => list.append(h('div', { class: 'toc-it' }, h('button', { class: 'lnk', onClick: () => go(m.p) }, h('span', null, `🔖 p. ${m.p}`), h('small', null, m.note)), h('button', { class: 'icon small', title: 'Remover', onClick: () => { marks.splice(marks.indexOf(m), 1); save(); render(); updateUI(); } }, '✕')))); list.append(h('div', { class: 'p-sec' }, 'Capítulos')); }
      const cur = chapterAt(bid, page);
      for (const c of book.ch) { if (f && !c[0].toLowerCase().includes(f)) continue; list.append(h('div', { class: 'toc-it' + (cur === c ? ' cur' : '') }, h('button', { class: 'lnk', onClick: () => go(c[1]) }, h('span', null, c[0]), h('small', null, `p. ${c[1]}`)))); }
    };
    filter.addEventListener('input', render); render();
    panel.append(filter, list);
    setTimeout(() => list.querySelector('.cur')?.scrollIntoView({ block: 'center' }), 50);
  }

  let noteEd = null;
  async function notesPanel() {
    const key = tid ? 't:' + tid : 'b:' + bid;
    const label = topic ? topic.t : book.short;
    const meta = { tid, b: bid, label };
    const tabs = h('div', { class: 'seg small' });
    const host = h('div', { class: 'rn-host', style: { display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 } });
    let cur = 'main';
    const mkTab = (id, l) => h('button', { class: cur === id ? 'on' : '', onClick: async e => { cur = id; [...tabs.children].forEach(b => b.classList.remove('on')); e.currentTarget.classList.add('on'); await noteEd.load(cur === 'main' ? key : 'free', cur === 'main' ? meta : { label: 'Rascunho geral', b: bid }); } }, l);
    tabs.append(mkTab('main', topic ? 'Deste tema' : 'Deste livro'), mkTab('free', 'Rascunho'));
    panel.append(h('div', { class: 'muted small pad-s' }, label), tabs, host);
    noteEd = await mountNote(host, {
      key, meta, placeholder: 'Anote aqui. Use o botão “＋pág.” para guardar onde você está e o botão da câmera para colar o print da página.', nameOf: bookName,
      title: () => (cur === 'main' ? label : 'Rascunho geral'),
      capture: () => bookEl.querySelector('canvas'), captureTitle: 'Inserir print da página atual',
      extras: [{ label: '＋pág.', title: 'Inserir link para esta página', run: api => api.insertHtml(`<a href="#/leitor?b=${bid}&amp;p=${page}" data-ref="1">${esc(book.short)} p.${page}</a>&nbsp;`) }],
      onRef: href => { const m = /^#\/leitor\?b=([a-z0-9]+)&p=(\d+)/.exec(href); if (m && m[1] === bid) go(+m[2]); else location.hash = href; },
    });
  }

  let stopSearch = null;
  function searchPanel() {
    const inp = h('input', { class: 'search', placeholder: 'Palavra ou expressão…', onKeydown: e => { if (e.key === 'Enter') run(); } });
    const out = h('div', { class: 'toc-list' }); const prog = h('small', { class: 'muted' }, 'A busca varre o PDF inteiro aos poucos; pode demorar em livros grandes.');
    let ctl = null;
    async function run() {
      const qv = inp.value.trim(); if (qv.length < 3) return;
      stopSearch && stopSearch(); ctl = new AbortController(); stopSearch = () => ctl.abort();
      clear(out); prog.textContent = 'Buscando…';
      const n = await searchBook(bid, qv, hit => out.append(h('div', { class: 'toc-it' }, h('button', { class: 'lnk', onClick: () => go(hit.p) }, h('span', null, `p. ${hit.p}`), h('small', null, '…' + hit.snip + '…')))), (k, t) => { prog.textContent = `Buscando… ${Math.round(100 * k / t)}%`; }, ctl.signal, page);
      prog.textContent = ctl.signal.aborted ? 'Busca interrompida.' : `${n} resultado(s)${n >= 40 ? ' (mostrando os 40 primeiros)' : ''}.`;
    }
    panel.append(h('div', { class: 'row' }, inp, h('button', { class: 'btn primary small', onClick: run }, 'Buscar')), prog, out);
    setTimeout(() => inp.focus(), 50);
  }

  // ---- interação ----
  const key = e => {
    if (e.target.closest?.('input,textarea,select,[contenteditable="true"]')) return;
    if (e.key === 'ArrowRight' || e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey)) { e.preventDefault(); flip(1); }
    else if (e.key === 'ArrowLeft' || e.key === 'PageUp' || (e.key === ' ' && e.shiftKey)) { e.preventDefault(); flip(-1); }
    else if (e.key === 'Home') go(1); else if (e.key === 'End') go(total);
    else if (e.key === '+' || e.key === '=') setZoom(zoom + .25); else if (e.key === '-') setZoom(zoom - .25);
    else if (e.key === 'Escape') closePanel(); else if (e.key.toLowerCase() === 'n') openPanel('notes'); else if (e.key.toLowerCase() === 'b') toggleMark();
  };
  document.addEventListener('keydown', key);
  // toque: arrastar para virar, tocar nas bordas
  let tx = 0, ty = 0, tt = 0;
  stage.addEventListener('pointerdown', e => { tx = e.clientX; ty = e.clientY; tt = Date.now(); });
  stage.addEventListener('pointerup', e => {
    if (zoom > 1.01) return; const dx = e.clientX - tx, dy = e.clientY - ty;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.6 && Date.now() - tt < 700) { dx < 0 ? flip(1) : flip(-1); return; }
    if (Math.abs(dx) < 8 && Math.abs(dy) < 8 && Date.now() - tt < 350) { const r = stage.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width; if (x < 0.22) flip(-1); else if (x > 0.78) flip(1); }
  });
  const ro = new ResizeObserver(debounce(() => { if (!busy) show(); }, 150)); ro.observe(stage);
  const vis = () => { if (document.visibilityState === 'hidden') flushTime(); };
  document.addEventListener('visibilitychange', vis);

  await show();
  return () => {
    flushTime(); clearInterval(tick); ro.disconnect(); document.removeEventListener('keydown', key); document.removeEventListener('visibilitychange', vis);
    ['pointerdown', 'keydown', 'touchstart', 'wheel'].forEach(ev => window.removeEventListener(ev, act));
    stopSearch && stopSearch(); noteEd?.destroy(); save();
  };
}

function missingView(book, done) {
  return h('div', { class: 'empty' }, h('div', { class: 'ic' }, '📚'), h('h3', null, 'Este livro ainda não foi enviado'),
    h('p', null, 'Envie o PDF correspondente. O app o reconhece sozinho; o arquivo fica guardado só neste aparelho (no navegador) e nunca é enviado para a internet.'),
    h('div', { class: 'row center' },
      h('button', { class: 'btn primary', onClick: async () => {
        const [f] = await pickFile('application/pdf'); if (!f) return;
        const b = recognizeBook(f);
        if (!b) { toast('Arquivo não reconhecido', 'Não é um dos livros do pacote.', 'info', 5000); return; }
        toast('Importando…', b.short); await importBook(b.id, f); toast('Livro importado', b.short, 'ok'); done();
      } }, 'Escolher o PDF'),
      h('a', { class: 'btn ghost', href: '#/biblioteca' }, 'Ir à Biblioteca')));
}
