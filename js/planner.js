// Planejador: monta o cronograma a partir do estado atual e se corrige sozinho ------
import { D } from './data.js';
import { S, exam, areaShare, incidence, proficiency, topicDone, subscribe, minutesToday, saveNow } from './store.js';
import { todayKey, addDays, diffDays, weekday, clamp, fmtMin, clock } from './util.js';

export const REV_STAGES = w => w >= 4 ? [3, 10, 30, 90] : w === 3 ? [4, 14, 45] : [7, 30];
export const REV_MIN = w => w >= 4 ? 10 : 8;
const UNIT_MIN = 15;

let cache = null; subscribe(() => { cache = null; });

export function topicPartMin(t, i) {
  const k = S.prefs.readSpeed / 2.4;
  const pages = t.parts.map(([a, b]) => b - a + 1), tot = pages.reduce((a, b) => a + b, 0) || 1;
  return Math.max(UNIT_MIN, Math.round(t.min * k * pages[i] / tot / 5) * 5);
}
export function qsCount(t) { const own = (D.qByTopic[t.id] || []).length; if (own) return Math.min(10, own); return (D.qByArea[t.a] || []).length ? 8 : 0; }
export const qsMin = n => Math.max(10, Math.round(n * 2.3 / 5) * 5);

function partRange(t, i) { return t.parts[i] || [t.refs[0]?.p || 1, t.refs[0]?.e || 1]; }
export function readRoute(t, i) {
  const r = t.refs[0]; const [a, b] = partRange(t, i);
  return `#/leitor?b=${r.b}&p=${a}&e=${b}&t=${t.id}&part=${i}`;
}

function capFor(d, ex) {
  if (ex && d === ex) return 0;
  const base = S.prof.mins[weekday(d)] || 0;
  if (ex && diffDays(ex, d) === 1) return Math.round(base * 0.5);
  return base;
}

// ---------- calendário de simulados -----------------------------------------
export function simSchedule(today, ex) {
  const E = exam(); const out = [];
  const T = diffDays(ex, today);
  const start = S.prof.start && S.prof.start <= today ? S.prof.start : today;
  const done = [...S.sims.map(s => s.date), ...S.ext.map(s => s.date)].sort();
  const lastDone = done.length ? done[done.length - 1] : null;
  const total = Math.max(30, diffDays(ex, start));
  const ivl = d => { const f = diffDays(d, start) / total; if (f < 0.35) return 14; if (f < 0.7) return 10; return diffDays(ex, d) > 30 ? 10 : 7; }; // só vira semanal no último mês
  const kindAt = d => { const f = diffDays(d, start) / total; const rem = diffDays(ex, d); if (rem < 10) return 's50'; if (f < 0.12 && !lastDone && !out.length) return 'mini'; if (f < 0.4) return 's50'; return 'full'; };
  const minPerQ = clamp(E.horas * 60 / E.nq, 1.6, 3.2);
  const info = k => k === 'mini' ? { n: 25, nome: 'Mini-simulado' } : k === 's50' ? { n: 50, nome: 'Simulado de 50 questões' } : { n: E.nq, nome: `Simulado completo (${E.nq} q.)` };
  if (T < 8) return out;
  const lastOk = addDays(ex, -10);
  let d = lastDone ? addDays(lastDone, ivl(lastDone)) : addDays(start, T > 45 ? 6 : 3);
  if (d < today) d = today;
  let guard = 0;
  while (d <= lastOk && guard++ < 60) {
    let k = d;
    // ajusta para o fim de semana mais próximo (sábado, depois domingo)
    for (let i = 0; i < 7; i++) { const dw = weekday(addDays(d, i)); if (dw === 6) { k = addDays(d, i); break; } if (dw === 0 && !(S.prof.mins[6] > S.prof.mins[0])) { k = addDays(d, i); break; } }
    if (k > lastOk) k = lastOk;
    const kind = kindAt(k), inf = info(kind);
    out.push({ date: k, kind, n: inf.n, nome: inf.nome, min: Math.round(inf.n * minPerQ / 5) * 5 });
    d = addDays(k, ivl(k));
  }
  // garante um simulado completo perto de D-10
  if (T >= 30 && !out.some(s => s.kind === 'full' && diffDays(ex, s.date) <= 16)) {
    const inf = info('full'); const k = addDays(ex, -10);
    if (!out.length || diffDays(k, out[out.length - 1].date) >= 5) out.push({ date: k, kind: 'full', n: inf.n, nome: inf.nome, min: Math.round(inf.n * minPerQ / 5) * 5 });
    else { const l = out[out.length - 1]; Object.assign(l, { date: k, kind: 'full', n: inf.n, nome: inf.nome, min: Math.round(inf.n * minPerQ / 5) * 5 }); }
  }
  return out;
}

// ---------- unidades de leitura ----------------------------------------------
function buildUnits() {
  const byArea = {};
  const order = D.topics.map((t, i) => [t, i]);
  order.sort((a, b) => (b[0].w - a[0].w) || (a[1] - b[1]));
  for (const [t] of order) {
    const p = S.topics[t.id];
    if (p?.skip || !t.refs.length) continue;
    for (let i = 0; i < t.parts.length; i++) {
      if (p?.parts?.[i]) continue;
      (byArea[t.a] ||= []).push({ id: `read:${t.id}:${i}`, type: 'read', tid: t.id, part: i, a: t.a, min: topicPartMin(t, i), last: i === t.parts.length - 1 });
    }
  }
  return byArea;
}

function readDoneMinByArea() {
  const o = {};
  for (const t of D.topics) { const p = S.topics[t.id]; if (!p) continue; for (let i = 0; i < t.parts.length; i++) if (p.parts[i]) o[t.a] = (o[t.a] || 0) + topicPartMin(t, i); }
  return o;
}

// ---------- geração -----------------------------------------------------------
function run(today, mult) {
  const E = exam();
  let ex = S.prof.examDate && S.prof.examDate > today ? S.prof.examDate : null;
  const hasExam = !!ex; if (!ex) ex = addDays(today, 240);
  const T = diffDays(ex, today);
  const finalStart = T >= 30 ? addDays(ex, -14) : addDays(ex, -Math.min(T, 5));
  const readDeadline = T >= 120 ? addDays(ex, -35) : T >= 60 ? addDays(ex, -21) : addDays(ex, -Math.max(7, Math.round(T * .2)));
  const sims = simSchedule(today, ex);
  const simBy = Object.fromEntries(sims.map(s => [s.date, s]));
  const share = areaShare();
  const units = buildUnits();
  const q = {}; for (const a of Object.keys(units)) q[a] = units[a].slice();
  const delivered = readDoneMinByArea();
  let totDel = Object.values(delivered).reduce((a, b) => a + b, 0);
  const days = []; const warnings = [];
  // revisões já agendadas (estado real) e simuladas
  const revQ = []; // {tid, stage, due}
  for (const t of D.topics) { const r = S.topics[t.id]?.rev; if (r && !S.topics[t.id].skip) revQ.push({ tid: t.id, stage: r.stage, due: r.due < today ? today : r.due, real: true }); }
  const pendQs = []; // tópicos lidos sem questões feitas
  for (const t of D.topics) { const p = S.topics[t.id]; if (p && !p.skip && topicDone(t.id) && !p.qsDone && qsCount(t) && p.parts.some(Boolean)) pendQs.push({ tid: t.id, from: today }); }
  const consUsed = new Set();
  const topicsByWeak = () => D.topics.filter(t => !S.topics[t.id]?.skip && (D.qByTopic[t.id]?.length || D.qByArea[t.a]?.length)).map(t => ({ t, s: incidence(t) * (1 - proficiency(t.id)) })).sort((a, b) => b.s - a.s);
  let weakList = null;
  const defer = S.plan.defer || {};
  const poolDone = new Set();
  const nCards = D.pack ? D.pack.cards.length : 0;
  const cardsSeen = Object.keys(S.cards).length;
  const dueNowCards = (() => { const lim = clock.now() + 10 * 36e5; let k = 0; for (const c of Object.values(S.cards)) if (c.reps && c.due <= lim) k++; return k; })();
  const dueQNow = Object.values(S.qs).filter(x => x.fs && x.fs.due <= clock.now() + 10 * 36e5).length;
  const doneToday = minutesToday();
  let lastSim = null;

  for (let i = 0; i <= T && i < 420; i++) {
    const d = addDays(today, i);
    let cap = Math.round(capFor(d, hasExam ? ex : null) * mult);
    if (i === 0) cap = Math.max(0, cap - doneToday);
    const blocks = []; let used = 0;
    const add = (b, force) => { if (force || used + b.min <= cap + 8) { blocks.push(b); used += b.min; return true; } return false; };
    const day = { date: d, cap, blocks, kind: 'study', phase: d >= finalStart ? 'final' : d > readDeadline ? 'cons' : 'base', dow: weekday(d) };
    if (hasExam && d === ex) { day.kind = 'exam'; day.cap = 0; blocks.push({ id: 'exam', type: 'exam', min: 0, title: 'Dia da prova', sub: 'Descanse na véspera, durma bem, confira documentos e local.' }); days.push(day); break; }

    const sm = simBy[d];
    if (sm) { day.kind = 'sim'; add({ id: `sim:${d}`, type: 'sim', min: sm.min, title: sm.nome, sub: `${sm.n} questões · cronometrado`, sim: sm, route: `#/simulados?novo=${sm.kind}` }, true); lastSim = { d, sm }; }
    if (lastSim && diffDays(d, lastSim.d) === 1) add({ id: `simrev:${lastSim.d}`, type: 'simrev', min: lastSim.sm.kind === 'full' ? 60 : lastSim.sm.kind === 's50' ? 40 : 25, title: 'Revisar o simulado de ontem', sub: 'Releia cada erro, o comentário e gere cartões', route: '#/simulados?rev=1' }, true);
    cap = Math.max(cap, used); day.cap = cap;
    const free = () => cap - used;

    // 1) revisões de tópicos vencidas
    const dueRev = revQ.filter(r => r.due <= d).sort((a, b) => a.due.localeCompare(b.due) || (D.topicById[b.tid].w - D.topicById[a.tid].w));
    const revCap = cap * 0.4;
    let revUsed = 0;
    for (const r of dueRev) {
      const t = D.topicById[r.tid]; const m = REV_MIN(t.w);
      if (revUsed + m > revCap + 4) break;
      const bid = `rev:${t.id}:${r.stage}`;
      if (defer[bid] && defer[bid] > d) continue;
      add({ id: bid, type: 'rev', tid: t.id, a: t.a, stage: r.stage, min: m, title: `Revisar: ${t.t}`, sub: `Revisão ${r.stage + 1} de ${REV_STAGES(t.w).length} · fichas + questões`, route: `#/revisao/${t.id}` }, true);
      revUsed += m;
      revQ.splice(revQ.indexOf(r), 1);
      { const st = REV_STAGES(t.w); if (r.stage + 1 < st.length) revQ.push({ tid: t.id, stage: r.stage + 1, due: addDays(d, st[r.stage + 1]), real: false }); }
    }
    // 2) flashcards do dia
    if (nCards) {
      const est = i === 0 ? Math.max(dueNowCards, 0) + Math.min(S.prefs.newCards, nCards - cardsSeen) : clamp(Math.round(S.prefs.newCards + cardsSeen * 0.05), 8, 60);
      const m = clamp(Math.ceil(est * 0.35 / 5) * 5, 0, Math.max(10, Math.min(30, Math.round(cap * 0.2))));
      if (est > 0 && m >= 5) add({ id: `flash:${d}`, type: 'flash', min: m, title: 'Flashcards do dia', sub: `${est} cartões (revisões + novos)`, route: '#/flashcards' }, true);
    }
    // 3) caderno de erros (questões vencidas)
    const dueQ = i === 0 ? dueQNow : (i < 3 ? 0 : Math.min(12, Math.round(S.qlog.length / 120)));
    if (dueQ >= 3) add({ id: `err:${d}`, type: 'err', min: clamp(Math.round(dueQ * 1.5 / 5) * 5, 10, 25), title: 'Caderno de erros e questões vencidas', sub: `${dueQ} questões para reforçar`, route: `#/questoes?mode=erros&n=${Math.min(15, dueQ)}&blk=err:${d}` }, true);
    // 4) questões dos tópicos recém-lidos
    let qsUsed = 0;
    for (let k = 0; k < pendQs.length;) {
      const pq = pendQs[k]; const t = D.topicById[pq.tid]; const n = qsCount(t); const m = qsMin(n);
      if (pq.from > d || (qsUsed + m > cap * 0.35 + 5) || free() < m - 8) { k++; continue; }
      if (defer[`qs:${t.id}`] && defer[`qs:${t.id}`] > d) { k++; continue; }
      add({ id: `qs:${t.id}`, type: 'qs', tid: t.id, a: t.a, min: m, n, title: `Questões: ${t.t}`, sub: `${n} questões comentadas`, route: `#/questoes?mode=tema&t=${t.id}&n=${n}&blk=qs:${t.id}` }, true);
      qsUsed += m; pendQs.splice(k, 1);
    }
    // 5) leitura de livro (fase base)
    if (d <= readDeadline) {
      let guard = 0;
      while (free() >= UNIT_MIN && guard++ < 40) {
        const areas = Object.keys(q).filter(a => q[a].length);
        if (!areas.length) break;
        areas.sort((a, b) => (share[b] * (totDel + 1) - (delivered[b] || 0)) - (share[a] * (totDel + 1) - (delivered[a] || 0)));
        let picked = null, pa = null;
        for (const a of areas) { const idx = q[a].findIndex(u => !(defer[u.id] && defer[u.id] > d)); if (idx >= 0) { picked = q[a][idx]; pa = a; q[a].splice(idx, 1); break; } }
        if (!picked) break;
        const t = D.topicById[picked.tid]; const r = t.refs[0]; const [pa1, pb1] = partRange(t, picked.part);
        const nParts = t.parts.length;
        const b = { id: picked.id, type: 'read', tid: t.id, part: picked.part, a: t.a, min: picked.min, title: `Ler: ${t.t}`, sub: `${D.bookById[r.b].short} · p. ${pa1}–${pb1}${nParts > 1 ? ` (parte ${picked.part + 1}/${nParts})` : ''}`, route: readRoute(t, picked.part), w: t.w };
        if (!add(b, free() >= picked.min * 0.6)) { q[pa].unshift(picked); break; }
        delivered[pa] = (delivered[pa] || 0) + picked.min; totDel += picked.min;
        // mantém as partes do mesmo tópico juntas no dia
        while (!picked.last && q[pa][0] && q[pa][0].tid === picked.tid && free() >= q[pa][0].min * 0.6) {
          const nx = q[pa].shift(); const [na, nb] = partRange(t, nx.part);
          add({ id: nx.id, type: 'read', tid: t.id, part: nx.part, a: t.a, min: nx.min, title: `Ler: ${t.t}`, sub: `${D.bookById[r.b].short} · p. ${na}–${nb} (parte ${nx.part + 1}/${nParts})`, route: readRoute(t, nx.part), w: t.w }, true);
          delivered[pa] += nx.min; totDel += nx.min; picked = nx;
        }
        if (picked.last) {
          if (qsCount(t)) pendQs.push({ tid: t.id, from: d });
          const st = REV_STAGES(t.w); revQ.push({ tid: t.id, stage: 0, due: addDays(d, st[0]), real: false });
        }
      }
    }
    // 6) consolidação / reta final
    if (d > readDeadline || !Object.values(q).some(a => a.length)) {
      weakList ||= topicsByWeak();
      let guard = 0;
      while (free() >= 20 && guard++ < 6) {
        const pick = weakList.find(x => !consUsed.has(x.t.id));
        if (!pick) { consUsed.clear(); break; }
        consUsed.add(pick.t.id);
        const t = pick.t; const n = Math.min(12, Math.max(6, (D.qByTopic[t.id] || D.qByArea[t.a] || []).length));
        add({ id: `cons:${d}:${t.id}`, type: 'cons', tid: t.id, a: t.a, min: clamp(Math.round(n * 2.3 / 5) * 5 + 5, 20, 35), n, title: `Reforço: ${t.t}`, sub: 'Ponto fraco × incidência — questões e releitura dirigida', route: `#/questoes?mode=tema&t=${t.id}&n=${n}&blk=cons:${d}:${t.id}` });
      }
    }
    day.used = used;
    days.push(day);
  }
  // sobra de leitura que não coube antes do prazo
  const left = Object.values(q).flat();
  const overflowMin = left.reduce((a, u) => a + u.min, 0);
  const overflowTopics = [...new Set(left.map(u => u.tid))].map(id => D.topicById[id]);
  if (hasExam === false) warnings.push({ kind: 'noexam', text: 'Defina a data da sua prova em Ajustes para o plano ter prazo real.' });
  return { days, today, exam: hasExam ? ex : null, examSoft: ex, readDeadline, finalStart, sims, mult, overflow: { min: overflowMin, units: left.length, topics: overflowTopics }, warnings, T };
}

export function getPlan(force) {
  if (cache && !force && cache.today === todayKey()) return cache;
  const today = todayKey();
  let best = null;
  const mults = S.prefs.autoExtra ? [1, 1.1, 1.2, 1.3, 1.4, 1.5] : [1];
  for (const m of mults) { best = run(today, m); if (best.overflow.min <= 0) break; }
  const p = best;
  // sugestão de horas/dia extra se ainda sobrar
  const days = p.days.filter(d => d.date <= p.readDeadline && d.kind !== 'exam').length || 1;
  p.extraPerDay = p.overflow.min > 0 ? Math.ceil(p.overflow.min / days / 5) * 5 : 0;
  if (p.overflow.min > 0) p.warnings.push({ kind: 'overflow', text: `Com a carga atual, ~${fmtMin(p.overflow.min)} de leitura (${p.overflow.topics.length} tópicos de menor incidência) não cabem antes do prazo. Sugestão: +${p.extraPerDay} min/dia, ou aceitar que esses tópicos fiquem para a reta final.` });
  if (p.mult > 1) p.warnings.push({ kind: 'extra', text: `Ajuste automático: seu cronograma está usando +${Math.round((p.mult - 1) * 100)}% de horas por dia para caber tudo antes da prova.` });
  // registra o plano de hoje para detectar blocos perdidos amanhã
  const t0 = p.days[0];
  if (t0 && t0.date === today) {
    const prev = S.plan.today;
    const ids = t0.blocks.map(b => ({ id: b.id, type: b.type, tid: b.tid, part: b.part, min: b.min }));
    if (!prev || prev.date !== today) { S.plan.today = { date: today, blocks: ids }; saveNow(); }
    else { // acrescenta blocos novos sem apagar os já registrados
      for (const b of ids) if (!prev.blocks.some(x => x.id === b.id)) prev.blocks.push(b);
    }
  }
  cache = p; return p;
}

export function todayPlan() { const p = getPlan(); return p.days[0]?.date === todayKey() ? p.days[0] : { date: todayKey(), blocks: [], cap: 0, used: 0, kind: 'study' }; }

// blocos concluídos hoje (para exibir no topo da lista)
export function doneBlocksToday() {
  const L = S.log[todayKey()]; if (!L) return [];
  return (L.blocks || []).map(id => {
    const [type, a, b] = id.split(':');
    const t = (type === 'read' || type === 'qs' || type === 'rev' || type === 'cons') ? D.topicById[+(type === 'cons' ? b : a)] : null;
    const titles = { read: 'Leitura', qs: 'Questões', rev: 'Revisão', cons: 'Reforço', flash: 'Flashcards do dia', err: 'Caderno de erros', sim: 'Simulado', simrev: 'Revisão do simulado' };
    return { id, type, done: true, title: `${titles[type] || type}${t ? ': ' + t.t : ''}`, min: 0 };
  });
}

export function nextAction() {
  const tp = todayPlan();
  const b = tp.blocks.find(x => !x.done && x.type !== 'exam');
  return b || null;
}

export function weekdayName(d) { return ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'][weekday(d)]; }
