// Estado central do app (persistido no IndexedDB) -----------------------------
import { db } from './db.js';
import { D } from './data.js';
import { retrievability, review as fsrsReview } from './fsrs.js';
import { clock, todayKey, addDays, diffDays, dkey, clamp, debounce, uid } from './util.js';

export const EXAMS = {
  enamed: { nome: 'Enamed / ENARE (4 alt.)', nq: 100, alt: 4, horas: 5, pesos: { CM: 26, CIR: 16, PED: 15, GO: 17, COL: 12, MFC: 7, SM: 7 } },
  enare: { nome: 'ENARE R+ (5 alt.)', nq: 80, alt: 5, horas: 5, pesos: { CM: 25, CIR: 17, PED: 17, GO: 17, COL: 12, MFC: 6, SM: 6 } },
  usp: { nome: 'USP-SP / SUS-SP (120 q.)', nq: 120, alt: 5, horas: 4, pesos: { CM: 28, CIR: 18, PED: 18, GO: 18, COL: 10, MFC: 4, SM: 4 } },
  media: { nome: 'Média das provas de residência 2020–23 (banco)', nq: 100, alt: 4, horas: 4.5, pesos: { CM: 33, CIR: 15, PED: 14, GO: 22, COL: 11, MFC: 3, SM: 2 } },
  custom: { nome: 'Personalizado', nq: 100, alt: 4, horas: 4, pesos: { CM: 26, CIR: 16, PED: 15, GO: 17, COL: 12, MFC: 7, SM: 7 } },
};
export const LEVELS = ['Calouro', 'Interno', 'R1', 'R2', 'R3', 'Preceptor', 'Chefe de Residentes', 'Professor', 'Mestre', 'Lenda do Plantão'];
export const levelXp = n => Math.round(120 * Math.pow(n, 1.65)); // xp acumulado para atingir o nível n (n>=1)
export function levelOf(xp) { let n = 0; while (n < LEVELS.length - 1 && xp >= levelXp(n + 1)) n++; return { n, name: LEVELS[n], cur: xp - (n ? levelXp(n) : 0), need: levelXp(n + 1) - (n ? levelXp(n) : 0) }; }

export const BADGES = {
  first_read: ['📖', 'Primeira leitura', 'Concluiu a primeira parte de um capítulo'],
  q100: ['🎯', '100 questões', 'Respondeu 100 questões'],
  q500: ['🏹', '500 questões', 'Respondeu 500 questões'],
  q1000: ['🛡️', '1000 questões', 'Respondeu 1000 questões'],
  c500: ['🃏', '500 revisões de cartões', 'Revisou 500 flashcards'],
  streak3: ['🔥', '3 dias seguidos', 'Sequência de 3 dias'],
  streak7: ['🔥', '7 dias seguidos', 'Sequência de 7 dias'],
  streak30: ['🌋', '30 dias seguidos', 'Sequência de 30 dias'],
  sim1: ['📝', 'Primeiro simulado', 'Concluiu um simulado'],
  simfull: ['🏁', 'Simulado completo', 'Concluiu um simulado de prova completa'],
  area_done: ['🗺️', 'Área zerada', 'Leu todos os tópicos de uma área'],
  topics50: ['🧭', '50 tópicos lidos', '50 tópicos concluídos'],
  topics150: ['⛰️', '150 tópicos lidos', '150 tópicos concluídos'],
  topics_all: ['👑', 'Edital completo', 'Todos os tópicos lidos'],
  night: ['🌙', 'Coruja', 'Estudou depois das 23h'],
  early: ['🌅', 'Madrugador', 'Estudou antes das 6h'],
  acc80: ['💎', 'Precisão 80%', '≥80% de acertos em 100+ questões'],
};

const defaultState = () => ({
  v: 1, created: clock.now(),
  prof: { name: 'Will', exam: 'enamed', examDate: '', start: todayKey(), mins: [150, 180, 180, 180, 180, 150, 240], areaW: null, nq: null, alt: null },
  prefs: { ret: 0.9, newCards: 15, theme: 'auto', autoExtra: true, readSpeed: 2.4, pomo: [50, 10], minViable: 25, simQ: 'bank', fontScale: 1, sound: false },
  topics: {}, cards: {}, qs: {}, areaQ: {}, qlog: [], sims: [], ext: [], log: {}, plan: { today: null, missed: null, defer: {} },
  gam: { xp: 0, streak: { n: 0, best: 0, last: '', freezes: 1, used: [] }, badges: {}, seenCur: [], freezeEarnedAt: 0 },
  flags: { onboarded: false, lastBackup: 0, tourDone: false },
  bookmarks: {}, favs: {}, myCards: [], lastRead: null, errWhy: {},
});

export let S = defaultState();
const subs = new Set();
export const subscribe = fn => { subs.add(fn); return () => subs.delete(fn); };
const _save = debounce(() => db.set('kv', 'state', S).catch(e => console.error('save', e)), 350);
export function save() { _save(); subs.forEach(f => { try { f(); } catch (e) { console.error(e); } }); }
export function saveNow() { return db.set('kv', 'state', S); }

function deepMerge(base, over) {
  for (const k of Object.keys(over || {})) {
    if (over[k] && typeof over[k] === 'object' && !Array.isArray(over[k]) && base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) deepMerge(base[k], over[k]);
    else base[k] = over[k];
  }
  return base;
}
export async function loadState() {
  const saved = await db.get('kv', 'state');
  S = saved ? deepMerge(defaultState(), saved) : defaultState();
  if (!S.prof.areaW) S.prof.areaW = Object.fromEntries(D.areas.map(a => [a.id, a.peso]));
  for (const a of D.areas) if (S.prof.areaW[a.id] == null) S.prof.areaW[a.id] = a.peso;
  touchStreak();
  checkMissed();
  return S;
}
export function resetAll() { S = defaultState(); S.prof.areaW = Object.fromEntries(D.areas.map(a => [a.id, a.peso])); return saveNow(); }

// ---- prova / parâmetros -------------------------------------------------
export const exam = () => ({ ...EXAMS[S.prof.exam], nq: S.prof.nq || EXAMS[S.prof.exam].nq, alt: S.prof.alt || EXAMS[S.prof.exam].alt });
export function areaShare() { const w = S.prof.areaW, t = Object.values(w).reduce((a, b) => a + b, 0) || 1; return Object.fromEntries(Object.entries(w).map(([k, v]) => [k, v / t])); }
export function incidence(t) { // fração esperada da prova que cai neste tópico
  const sh = areaShare()[t.a] || 0; const tot = D.topics.filter(x => x.a === t.a).reduce((a, x) => a + x.w, 0) || 1; return sh * t.w / tot;
}

// ---- progresso por tópico -----------------------------------------------
export const tp = id => (S.topics[id] ||= { parts: [], qa: { n: 0, c: 0, e: 0 }, rev: null, last: 0, min: 0 });
export const topicRead = id => { const t = D.topicById[id], p = S.topics[id]; if (!t || !p) return 0; if (p.skip) return 1; const n = t.parts.length || 1; let k = 0; for (let i = 0; i < n; i++) if (p.parts[i]) k++; return k / n; };
export const topicDone = id => topicRead(id) >= 0.999;
export function topicCardStats(id, now = clock.now()) {
  const cs = (D.topicById[id]?.decks || []).flatMap(d => D.cardsByDeck[d] || []);
  let n = 0, seen = 0, rs = 0, due = 0;
  for (const c of cs) { n++; const st = S.cards[c.key]; if (st && st.reps) { seen++; rs += retrievability(st, now); if (st.due <= now) due++; } }
  return { n, seen, r: seen ? rs / seen : 0, due };
}
// proficiência 0..1 (mistura leitura, acerto em questões e retenção dos cartões)
export function proficiency(id) {
  const p = S.topics[id]; const read = topicRead(id);
  const qa = p?.qa || { n: 0, c: 0, e: 0 };
  const parts = []; // [valor, peso]
  parts.push([read ? 1 : 0, 0.2]);
  if (qa.n > 0) { const shrink = qa.n / (qa.n + 3); parts.push([(qa.e * 0.6 + (qa.c / qa.n) * 0.4) * shrink + 0.5 * (1 - shrink), 0.55]); }
  const cs = topicCardStats(id); if (cs.seen) parts.push([cs.r, 0.25]);
  const tw = parts.reduce((a, b) => a + b[1], 0);
  let v = parts.reduce((a, b) => a + b[0] * b[1], 0) / tw;
  if (!read && qa.n === 0 && !cs.seen) v = 0;
  return clamp(v, 0, 1);
}
export function areaProficiency(a) {
  const ts = D.topics.filter(t => t.a === a); let w = 0, s = 0;
  for (const t of ts) { w += t.w; s += t.w * proficiency(t.id); } return w ? s / w : 0;
}
export function coverage() { const n = D.topics.length; let k = 0; for (const t of D.topics) if (topicDone(t.id)) k++; return { n, k }; }

// ---- log diário -----------------------------------------------------------
export function dayLog(k = todayKey()) { return (S.log[k] ||= { min: 0, q: 0, qc: 0, cards: 0, xp: 0, blocks: [], read: [] }); }
export function logAct({ min = 0, q = 0, qc = 0, cards = 0, xp = 0, block = null }) {
  const L = dayLog(); L.min += min; L.q += q; L.qc += qc; L.cards += cards;
  if (block && !L.blocks.includes(block)) L.blocks.push(block);
  if (xp) addXp(xp);
  L.xp += xp;
  touchStreak(true); checkBadges(); save();
}
export function minutesToday() { return Math.round(dayLog().min); }

// ---- XP, sequência e conquistas ------------------------------------------
export const toasts = [];
export function addXp(n) {
  const before = levelOf(S.gam.xp).n; S.gam.xp += n;
  const after = levelOf(S.gam.xp).n;
  if (after > before) notify({ kind: 'level', title: `Nível ${after}: ${LEVELS[after]}`, text: 'Você subiu de nível. Consistência vence intensidade.' });
}
let notifyFn = () => { };
export const onNotify = f => { notifyFn = f; };
export const notify = n => notifyFn(n);

export function studiedDay(k) { const L = S.log[k]; return !!L && (L.min >= S.prefs.minViable || L.q >= 10 || L.cards >= 20 || (L.blocks || []).length > 0); }
export function touchStreak(active = false) {
  const st = S.gam.streak, t = todayKey();
  if (!st.last) { if (active && studiedDay(t)) { st.n = 1; st.best = 1; st.last = t; } return; }
  if (st.last === t) return;
  const gap = diffDays(t, st.last); // dias desde o último dia contado
  if (active && studiedDay(t)) {
    const missed = gap - 1; // dias inteiros sem estudo
    if (missed <= 0) st.n++;
    else if (missed <= st.freezes) { st.freezes -= missed; for (let i = 1; i <= missed; i++) st.used.push(addDays(st.last, i)); st.n++; notify({ kind: 'freeze', title: 'Folga usada', text: `Sua sequência foi protegida (${missed} dia${missed > 1 ? 's' : ''}). Siga em frente.` }); }
    else { st.n = 1; }
    st.last = t; st.best = Math.max(st.best, st.n);
    if (st.n > 0 && st.n % 7 === 0 && st.freezes < 2 && S.gam.freezeEarnedAt !== st.n) { st.freezes++; S.gam.freezeEarnedAt = st.n; notify({ kind: 'freeze', title: 'Folga conquistada', text: 'A cada 7 dias seguidos você ganha uma folga (máx. 2).' }); }
  }
}
export function streakAlive() { const st = S.gam.streak, t = todayKey(); if (!st.last) return false; const gap = diffDays(t, st.last); return gap <= 1 + st.freezes; }
export function award(id) { if (S.gam.badges[id]) return; S.gam.badges[id] = clock.now(); const b = BADGES[id]; addXp(30); notify({ kind: 'badge', title: `${b[0]} ${b[1]}`, text: b[2] }); }
export function checkBadges() {
  const g = S.gam, st = g.streak;
  const nq = Object.values(S.areaQ).reduce((a, x) => a + x.n, 0), nc = Object.values(S.log).reduce((a, x) => a + (x.cards || 0), 0);
  const cq = Object.values(S.areaQ).reduce((a, x) => a + x.c, 0);
  if (nq >= 100) award('q100'); if (nq >= 500) award('q500'); if (nq >= 1000) award('q1000');
  if (nc >= 500) award('c500'); if (st.n >= 3) award('streak3'); if (st.n >= 7) award('streak7'); if (st.n >= 30) award('streak30');
  if (nq >= 100 && cq / nq >= 0.8) award('acc80');
  const { k } = coverage(); if (k >= 50) award('topics50'); if (k >= 150) award('topics150'); if (k >= D.topics.length) award('topics_all');
  for (const a of D.areas) { const ts = D.topics.filter(t => t.a === a.id); if (ts.length && ts.every(t => topicDone(t.id))) award('area_done'); }
  const hr = new Date(clock.now()).getHours(); if (hr >= 23) award('night'); if (hr < 6) award('early');
}

// ---- registros de prática -------------------------------------------------
export function recordQuestion(q, chosen, secs, opts = {}) {
  const ok = chosen === q.c;
  const T = q.t ? tp(q.t) : null;
  if (T) { T.qa.n++; if (ok) T.qa.c++; T.qa.e = T.qa.n === 1 ? (ok ? 1 : 0) : T.qa.e * 0.75 + (ok ? 0.25 : 0); T.last = clock.now(); }
  const A = (S.areaQ[q.a] ||= { n: 0, c: 0 }); A.n++; if (ok) A.c++;
  const qs = (S.qs[q.id] ||= { n: 0, c: 0, fs: null, last: 0 });
  qs.n++; if (ok) qs.c++; qs.last = clock.now();
  qs.fs = fsrsReview(qs.fs, ok ? (opts.guess ? 2 : 3) : 1, clock.now(), S.prefs.ret);
  S.qlog.push({ q: q.id, t: clock.now(), ok: ok ? 1 : 0, sec: Math.round(secs || 0), a: q.a, tp: q.t || 0, sim: opts.sim || 0, g: opts.guess ? 1 : 0 });
  if (S.qlog.length > 6000) S.qlog.splice(0, S.qlog.length - 6000);
  return ok;
}
export function recordCard(key, newState) { S.cards[key] = newState; }

// ---- missed blocks (reagendamento automático) -------------------------------
export function checkMissed() {
  const t = todayKey(); const pl = S.plan;
  if (pl.today && pl.today.date < t) {
    const L = S.log[pl.today.date] || { blocks: [] };
    const miss = pl.today.blocks.filter(b => ['read', 'qs', 'rev'].includes(b.type) && !L.blocks.includes(b.id) && !isBlockDone(b));
    pl.missed = miss.length ? { date: pl.today.date, n: miss.length, min: Math.round(miss.reduce((a, b) => a + b.min, 0)), seen: false } : null;
    pl.today = null;
    for (const k of Object.keys(pl.defer)) if (pl.defer[k] < t) delete pl.defer[k];
  }
}
export function isBlockDone(b) {
  if (b.type === 'read') return !!S.topics[b.tid]?.parts?.[b.part];
  if (b.type === 'qs') return !!S.topics[b.tid]?.qsDone;
  return false;
}

// ---- backup ---------------------------------------------------------------
export async function exportBackup(includeBook = false) {
  const notes = await db.all('notes');
  const custom = (await db.get('kv', 'qbank_custom')) || [];
  const media = (await db.get('kv', 'media')) || []; const mediapos = (await db.get('kv', 'mediapos')) || {};
  const mediaTorrents = {};   // só os .torrent (pequenos); vídeos guardados no app não entram no backup
  for (const m of media) { const b = await db.get('files', 'torrent:' + m.id); if (b) { const u8 = new Uint8Array(await b.arrayBuffer()); let bin = ''; for (let i = 0; i < u8.length; i += 8192) bin += String.fromCharCode(...u8.subarray(i, i + 8192)); mediaTorrents[m.id] = btoa(bin); } }
  const out = { app: 'cursinho-residencia', v: 1, exportedAt: new Date(clock.now()).toISOString(), state: S, notes, qbankCustom: custom, media: media.map(m => ({ ...m, saved: {} })), mediapos, mediaTorrents };
  S.flags.lastBackup = clock.now(); await saveNow();
  return JSON.stringify(out);
}
export async function importBackup(text) {
  const o = JSON.parse(text);
  if (o.app !== 'cursinho-residencia' || !o.state) throw new Error('Arquivo de backup inválido');
  S = deepMerge(defaultState(), o.state);
  await saveNow();
  await db.clear('notes');
  for (const [k, v] of Object.entries(o.notes || {})) await db.set('notes', k, v);
  if (o.qbankCustom?.length) await db.set('kv', 'qbank_custom', o.qbankCustom);
  if (Array.isArray(o.media)) {
    const cur = (await db.get('kv', 'media')) || []; const ids = new Set(cur.map(m => m.id));
    await db.set('kv', 'media', [...cur, ...o.media.filter(m => !ids.has(m.id))]);
    await db.set('kv', 'mediapos', { ...((await db.get('kv', 'mediapos')) || {}), ...(o.mediapos || {}) });
    for (const [id, b64] of Object.entries(o.mediaTorrents || {})) { const bin = atob(b64); const u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i); await db.set('files', 'torrent:' + id, new Blob([u8])); }
  }
}
export const newId = uid;
