// Carrega os dados estáticos do app e o conteúdo importado pelo usuário
import { db } from './db.js';
import { norm } from './util.js';

export const D = { areas: [], topics: [], topicById: {}, areaById: {}, books: [], bookById: {}, livros: null, have: new Set(), questions: [], qById: {}, qByTopic: {}, qByArea: {}, curios: [], exams: [], pack: null, bank: null, own: [], deckTopics: {}, cardsByDeck: {}, cardIndex: {} };

const j = u => fetch(u).then(r => { if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); });

export async function loadData() {
  const [syl, qs, cur, ex] = await Promise.all([j('data/syllabus.json'), j('data/questions.json').catch(() => []), j('data/curiosities.json').catch(() => []), j('data/exams.json').catch(() => [])]);
  D.areas = syl.areas; D.topics = syl.topics;
  D.areas.forEach(a => { a.cor = 'var(--ink)'; });   // paleta preto e branco: sem cor por área
  D.areaById = Object.fromEntries(D.areas.map(a => [a.id, a]));
  D.topicById = Object.fromEntries(D.topics.map(t => [t.id, t]));
  for (const t of D.topics) { t.refs = []; t.parts = []; }   // preenchidos pelo pacote privado de livros (títulos e páginas não ficam no site)
  D.livros = (await db.get('kv', 'livros')) || null; applyLivros();
  D.have = new Set((await db.keys('files')).filter(k => String(k).startsWith('pdf:')).map(k => String(k).slice(4)));
  D.curios = cur; D.exams = ex;
  D.deckTopics = {};
  for (const t of D.topics) for (const d of t.decks || []) (D.deckTopics[d] ||= []).push(t.id);
  D.areaById.CB = { id: 'CB', nome: 'Ciclo básico', cor: 'var(--ink)', peso: 0 };   // só para rótulo/treino; fica fora do plano e dos simulados
  const custom = (await db.get('kv', 'qbank_custom')) || [];
  D.own = [...qs.map(q => ({ r: 0, ...q })), ...custom];
  await loadBank();
  D.pack = (await db.get('kv', 'pack')) || null;
  indexPack();
}


// ---- pacote privado de livros: títulos, arquivos, sumários e páginas de cada tópico. Fica só no aparelho (IndexedDB).
export function applyLivros() {
  const L = D.livros;
  D.books = L ? L.books : []; D.bookById = Object.fromEntries(D.books.map(b => [b.id, b]));
  for (const t of D.topics) {
    const x = L?.topicos?.[t.id];
    if (t._g === undefined) t._g = t.gap || 0;
    t.refs = x?.refs || []; t.parts = x?.parts || [];
    t.gap = x?.gap || t._g;
  }
}
export async function importLivros(obj) {
  if (!obj || obj.tipo !== 'livros' || !Array.isArray(obj.books) || !obj.topicos) throw new Error('Este arquivo não é um pacote de livros.');
  await db.set('kv', 'livros', obj); D.livros = obj; applyLivros(); return obj.books.length;
}
export async function removeLivros() { await db.del('kv', 'livros'); D.livros = null; applyLivros(); }
// nome do livro para mostrar na tela: só quem já foi enviado tem o título exibido
export function bookName(id) { const b = D.bookById[id]; return b && D.have.has(id) ? b.short : 'livro ainda não enviado'; }
// reconhece um PDF pelo tamanho (ou, na falta, pelo nome do arquivo)
export function recognizeBook(f) {
  const nm = x => norm(String(x)).replace(/[^a-z0-9]+/g, '');
  return D.books.find(b => b.size === f.size) || D.books.find(b => nm(b.file) === nm(f.name)) || null;
}

// ---- pacote privado de questões: índice leve em memória; corpo (enunciado, alternativas, comentário) fica no IndexedDB e é lido sob demanda
export async function loadBank() {
  const idx = await db.get('kv', 'qbank_idx');
  D.bank = idx ? { n: idx.ids.length, ts: idx.ts, imgs: idx.imgs || 0, nome: idx.nome || 'Banco de questões' } : null;
  const stubs = [];
  if (idx) for (let i = 0; i < idx.ids.length; i++) stubs.push({ id: idx.ids[i], a: idx.a[i], t: idx.t[i], r: idx.r[i] });
  setQuestions([...D.own, ...stubs]);
}
export async function hydrate(list) {
  const need = list.filter(q => q && q.q === undefined);
  if (need.length) {
    const rows = await db.getMany('qb', need.map(q => q.id));
    need.forEach((q, i) => { const r = rows[i]; if (r) Object.assign(q, { q: r.q, o: r.o, c: r.c, e: r.e || '', src: r.src || '', im: r.im || null }); else q.bad = true; });
  }
  return list.filter(q => q && !q.bad);
}
const nl = (buf, onLine) => { let i, st = 0; while ((i = buf.indexOf('\n', st)) >= 0) { onLine(buf.slice(st, i)); st = i + 1; } return buf.slice(st); };
export async function importBank(file, onProg) {
  let stream = file.stream();
  if (/\.gz$/i.test(file.name)) {
    if (typeof DecompressionStream === 'undefined') throw new Error('Este navegador não abre .gz. Use o arquivo .jsonl.');
    stream = stream.pipeThrough(new DecompressionStream('gzip'));
  }
  await db.clear('qb');
  const rd = stream.getReader(); const dec = new TextDecoder('utf-8');
  const idx = { v: 2, ids: [], a: [], t: [], r: [], ts: Date.now(), nome: 'Banco de questões' };
  let head = null, buf = '', batch = [], bytes = 0;
  const lines = [];
  const eat = async () => {
    while (lines.length) {
      const ln = lines.shift(); if (!ln.trim()) continue;
      const o = JSON.parse(ln);
      if (!head) { if (!o || o.tipo !== 'questoes') throw new Error('Este arquivo não é um pacote de questões.'); head = o; continue; }
      const [id, a, t, r, b] = o; idx.ids.push(id); idx.a.push(a); idx.t.push(t); idx.r.push(r); batch.push([id, b]);
      if (batch.length >= 400) { await db.putMany('qb', batch); batch = []; }
    }
  };
  for (;;) {
    const { done, value } = await rd.read(); if (done) break;
    bytes += value.length; buf += dec.decode(value, { stream: true });
    buf = nl(buf, l => lines.push(l)); await eat();
    onProg && onProg(bytes, file.size, idx.ids.length);
  }
  buf += dec.decode(); if (buf.trim()) lines.push(buf); await eat();
  if (batch.length) await db.putMany('qb', batch);
  if (!head || !idx.ids.length) throw new Error('Pacote vazio ou inválido.');
  const old = await db.get('kv', 'qbank_idx'); idx.imgs = old?.imgs || (await db.get('kv', 'qbank_imgs_pending')) || 0;
  await db.set('kv', 'qbank_idx', idx);
  await loadBank();
  return idx.ids.length;
}
// pacote de imagens: "QIMG1\n" + uint32 (tamanho do cabeçalho) + cabeçalho JSON {files:[[nome,offset,tamanho]]} + dados
export async function importBankImages(file, onProg) {
  const head = new Uint8Array(await file.slice(0, 10).arrayBuffer());
  if (String.fromCharCode(...head.slice(0, 5)) !== 'QIMG1') throw new Error('Este arquivo não é um pacote de imagens de questões.');
  const hl = new DataView(head.buffer).getUint32(6, true);
  const hdr = JSON.parse(new TextDecoder().decode(await file.slice(10, 10 + hl).arrayBuffer()));
  const base = 10 + hl; let batch = [], n = 0;
  for (const [name, off, len] of hdr.files) {
    batch.push(['qimg:' + name, file.slice(base + off, base + off + len, 'image/webp')]);
    if (batch.length >= 60) { await db.putMany('files', batch); n += batch.length; batch = []; onProg && onProg(n, hdr.files.length); }
  }
  if (batch.length) { await db.putMany('files', batch); n += batch.length; }
  const idx = (await db.get('kv', 'qbank_idx')) || null;
  if (idx) { idx.imgs = n; await db.set('kv', 'qbank_idx', idx); if (D.bank) D.bank.imgs = n; } else await db.set('kv', 'qbank_imgs_pending', n);
  return n;
}
export async function removeBank() {
  await db.clear('qb'); await db.del('kv', 'qbank_idx');
  for (const k of await db.keys('files')) if (String(k).startsWith('qimg:')) await db.del('files', k);
  await loadBank();
}

export function setQuestions(list) {
  D.questions = list; D.qById = {}; D.qByTopic = {}; D.qByArea = {};
  for (const q of list) {
    D.qById[q.id] = q;
    (D.qByArea[q.a] ||= []).push(q);
    if (q.t) (D.qByTopic[q.t] ||= []).push(q);
  }
}

export function indexPack() {
  D.cardsByDeck = {}; D.cardIndex = {};
  if (!D.pack) return;
  for (const c of D.pack.cards) {
    c.key = `${c.deck}:${c.page}`;
    D.cardIndex[c.key] = c;
    (D.cardsByDeck[c.deck] ||= []).push(c);
  }
}
export async function importPack(obj, onProg) {
  // obj: { decks:[{id,name,disc}], cards:[...], images:{ nome: dataURIbase64 } }
  const imgs = obj.images || {};
  const names = Object.keys(imgs); let n = 0;
  for (const nm of names) {
    const r = await fetch(imgs[nm]); const blob = await r.blob();
    await db.set('files', 'img:' + nm, blob);
    if (onProg && ++n % 20 === 0) onProg(n, names.length);
  }
  const pack = { v: 1, name: obj.name || 'Pacote de flashcards', decks: obj.decks, cards: obj.cards, ts: Date.now() };
  await db.set('kv', 'pack', pack);
  D.pack = pack; indexPack();
  return pack.cards.length;
}

// imagens do pacote -> object URLs (cache)
const urlCache = new Map();
export async function imgUrl(name, pre = 'img:') {
  if (urlCache.has(pre + name)) return urlCache.get(pre + name);
  const b = await db.get('files', pre + name);
  if (!b) return '';
  const u = URL.createObjectURL(b); urlCache.set(pre + name, u); return u;
}
export const qimgUrl = name => imgUrl(name, 'qimg:');

export function topicsOfDeck(deck) { return D.deckTopics[deck] || []; }
export function cardsOfTopic(tid) { const t = D.topicById[tid]; if (!t) return []; return (t.decks || []).flatMap(d => D.cardsByDeck[d] || []); }

// busca simples nos títulos
export function searchTopics(q) {
  const k = norm(q); if (!k) return [];
  return D.topics.filter(t => norm(t.t + ' ' + t.sub).includes(k));
}
