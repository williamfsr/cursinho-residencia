// Ações que alteram o progresso (leitura, revisões, blocos) ----------------------
import { D } from './data.js';
import { S, tp, save, logAct, topicDone, award, notify, proficiency, dayLog } from './store.js';
import { REV_STAGES, REV_MIN, topicPartMin } from './planner.js';
import { clock, todayKey, addDays, clamp } from './util.js';

export function completePart(tid, part, minSpent) {
  const t = D.topicById[tid]; const p = tp(tid);
  if (p.parts[part]) return false;
  p.parts[part] = clock.now(); p.last = clock.now();
  const m = minSpent != null ? clamp(Math.round(minSpent), 0, 240) : topicPartMin(t, part);
  p.min = (p.min || 0) + m;
  logAct({ min: m, xp: 25 + (t.w >= 4 ? 5 : 0), block: `read:${tid}:${part}` });
  award('first_read');
  if (topicDone(tid) && !p.doneAt) {
    p.doneAt = clock.now();
    const st = REV_STAGES(t.w);
    p.rev = { stage: 0, due: addDays(todayKey(), st[0]) };
    notify({ kind: 'info', title: 'Tópico concluído', text: `${t.t} entrou na fila de revisões (1ª em ${st[0]} dias).` });
  }
  save(); return true;
}
export function undoPart(tid, part) {
  const p = tp(tid); p.parts[part] = 0; if (!topicDone(tid)) { p.doneAt = 0; p.rev = null; } save();
}
export function markKnown(tid, on = true) {
  const p = tp(tid); p.skip = on; if (on) { p.doneAt = p.doneAt || clock.now(); } save();
}
export function setQsDone(tid) { const p = tp(tid); if (!p.qsDone) { p.qsDone = clock.now(); save(); } }

// termina uma revisão guiada: q = 1 difícil, 2 ok, 3 fácil
export function finishReview(tid, q) {
  const t = D.topicById[tid]; const p = tp(tid); const st = REV_STAGES(t.w);
  const stage = p.rev?.stage ?? 0;
  const acc = p.qa.n >= 5 ? p.qa.e : null;
  const f = acc != null ? (acc < 0.5 ? 0.6 : acc > 0.85 ? 1.2 : 1) : 1;
  let next = q === 1 ? stage : q === 3 ? stage + 2 : stage + 1;
  let due;
  if (q === 1) due = addDays(todayKey(), Math.max(2, Math.round(st[Math.min(stage, st.length - 1)] / 2)));
  else if (next >= st.length) { next = st.length - 1; due = addDays(todayKey(), Math.round(90 * f)); }
  else due = addDays(todayKey(), Math.max(2, Math.round(st[next] * f)));
  p.rev = { stage: next, due }; p.lastRev = clock.now();
  logAct({ min: REV_MIN(t.w), xp: 15, block: `rev:${tid}:${stage}` });
  save();
}

export function completeBlock(id, min = 0, xp = 10) { logAct({ min, xp, block: id }); }

// "o que estudar a seguir" para um tópico
export function topicNext(tid) {
  const t = D.topicById[tid]; const p = S.topics[tid];
  const nextPart = t.parts.findIndex((_, i) => !p?.parts?.[i]);
  return { nextPart, read: nextPart < 0 };
}
export { proficiency, dayLog };
