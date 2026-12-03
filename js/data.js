// Carrega os dados estáticos do app e o conteúdo importado pelo usuário
import { db } from './db.js';
import { norm } from './util.js';

export const D = { areas: [], topics: [], topicById: {}, areaById: {}, books: [], bookById: {}, questions: [], qById: {}, qByTopic: {}, qByArea: {}, curios: [], exams: [], pack: null, deckTopics: {}, cardsByDeck: {}, cardIndex: {} };

const j = u => fetch(u).then(r => { if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); });

export async function loadData() {
  const [syl, books, qs, cur, ex] = await Promise.all([j('data/syllabus.json'), j('data/books.json'), j('data/questions.json').catch(() => []), j('data/curiosities.json').catch(() => []), j('data/exams.json').catch(() => [])]);
  D.areas = syl.areas; D.topics = syl.topics;
  D.areaById = Object.fromEntries(D.areas.map(a => [a.id, a]));
  D.topicById = Object.fromEntries(D.topics.map(t => [t.id, t]));
  D.books = books; D.bookById = Object.fromEntries(books.map(b => [b.id, b]));
  D.curios = cur; D.exams = ex;
  D.deckTopics = {};
  for (const t of D.topics) for (const d of t.decks || []) (D.deckTopics[d] ||= []).push(t.id);
  const custom = (await db.get('kv', 'qbank_custom')) || [];
  setQuestions([...qs, ...custom]);
  D.pack = (await db.get('kv', 'pack')) || null;
  indexPack();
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
export async function imgUrl(name) {
  if (urlCache.has(name)) return urlCache.get(name);
  const b = await db.get('files', 'img:' + name);
  if (!b) return '';
  const u = URL.createObjectURL(b); urlCache.set(name, u); return u;
}

export function topicsOfDeck(deck) { return D.deckTopics[deck] || []; }
export function cardsOfTopic(tid) { const t = D.topicById[tid]; if (!t) return []; return (t.decks || []).flatMap(d => D.cardsByDeck[d] || []); }

// busca simples nos títulos
export function searchTopics(q) {
  const k = norm(q); if (!k) return [];
  return D.topics.filter(t => norm(t.t + ' ' + t.sub).includes(k));
}
