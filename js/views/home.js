import { h, clear, todayKey, addDays, diffDays, fmtMin, fmtDay, parseKey, weekday, DOW, pct } from '../util.js';
import { D } from '../data.js';
import { S, save, dayLog, minutesToday, coverage, areaProficiency, streakAlive, studiedDay, levelOf, proficiency } from '../store.js';
import { getPlan, todayPlan, doneBlocksToday, nextAction } from '../planner.js';
import { ring, bar, areaChip, btn, chip } from '../ui.js';
import { curiosityOfDay } from './extras.js';
import { dueQuestions, cardQueue } from '../practice.js';

export const ICON = { read: '📖', qs: '✍️', rev: '🔁', flash: '🃏', err: '🧩', sim: '📝', simrev: '🔍', cons: '🎯', exam: '🏁' };

export function blockRow(b, { compact } = {}) {
  const el = h(b.done ? 'div' : 'a', { class: 'blk' + (b.done ? ' done' : ''), href: b.done ? null : b.route },
    h('div', { class: 'ico' }, b.done ? '✅' : (ICON[b.type] || '•')),
    h('div', { class: 'tx' }, h('b', null, b.title), b.sub ? h('span', { class: 'muted small' }, b.sub) : null),
    b.a ? h('span', null, areaChip(b.a)) : null,
    b.min ? h('span', { class: 'min' }, fmtMin(b.min)) : null);
  el.style.color = 'inherit'; el.style.textDecoration = 'none';
  return el;
}

export default async function ({ root }) {
  const t0 = todayKey();
  const plan = getPlan();
  const tp = todayPlan();
  const done = doneBlocksToday();
  const L = dayLog(t0);
  const ex = S.prof.examDate;
  const daysLeft = ex ? diffDays(ex, t0) : null;
  const lite = S.plan.lite === t0;
  let blocks = tp.blocks.filter(b => b.type !== 'exam');
  if (lite) { let acc = 0; blocks = blocks.filter(b => { if (acc >= S.prefs.minViable) return false; acc += b.min; return true; }); }
  const remaining = blocks.reduce((a, b) => a + b.min, 0);
  const planned = L.min + remaining;
  const next = blocks[0];

  const hour = new Date().getHours();
  const greet = hour < 5 ? 'Boa madrugada' : hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';

  // faixa da semana
  const week = h('div', { class: 'week' });
  const mon = addDays(t0, -weekday(t0));
  for (let i = 0; i < 7; i++) {
    const k = addDays(mon, i); const st = S.gam.streak.used.includes(k);
    week.append(h('div', { class: 'd' + (k === t0 ? ' on' : '') + (studiedDay(k) ? ' hit' : st ? ' frz' : '') }, DOW[i], h('b', null, String(parseKey(k).getDate()))));
  }

  const view = h('div', { class: 'stack' });
  view.append(h('div', { class: 'page-h' }, h('div', null, h('h1', null, `${greet}, ${S.prof.name || 'Will'}`), h('p', { class: 'muted' }, daysLeft != null ? (daysLeft > 0 ? `Faltam ${daysLeft} dias para a prova — ${plan.days.find(d => d.phase)?.phase === 'final' ? 'reta final' : 'um bloco de cada vez.'}` : 'A prova é hoje. Confie no preparo.') : 'Defina a data da prova em Ajustes para o plano ter prazo real.'))));

  // aviso de blocos perdidos (reagendamento automático)
  const ms = S.plan.missed;
  if (ms && !ms.seen) {
    view.append(h('div', { class: 'banner' }, h('span', null, '🔄'), h('div', { class: 'sp' }, h('b', null, 'Ajustei o plano por você. '), `Em ${fmtDay(ms.date)} ficaram ${ms.n} bloco(s) pendentes (${fmtMin(ms.min)}). Sem culpa: já redistribuí nos próximos dias${plan.mult > 1 ? ` (usando +${Math.round((plan.mult - 1) * 100)}% de horas diárias)` : ''}.`),
      h('button', { class: 'btn ghost small', onClick: () => { ms.seen = true; save(); location.reload(); } }, 'Entendi')));
  }
  for (const w of plan.warnings) if (w.kind !== 'extra') view.append(h('div', { class: 'banner warn' }, h('span', null, w.kind === 'noexam' ? '📅' : '⚠️'), h('div', null, w.text)));

  // próxima ação
  const dc = nextActionCard(next, remaining, lite);
  view.append(dc);

  // progresso do dia + semana
  view.append(h('div', { class: 'cols' },
    h('div', { class: 'card' }, h('div', { class: 'row' }, ring(planned ? L.min / planned : 0, 74, `${Math.round(L.min)}′`), h('div', { class: 'sp' }, h('b', null, 'Hoje'), h('div', { class: 'muted small' }, `${fmtMin(L.min)} feitos de ${fmtMin(planned)} planejados`), h('div', { class: 'muted small' }, `${L.q} questões · ${L.cards} cartões`)),
      h('div', { class: 'tc' }, h('div', { class: 'pill' + (streakAlive() ? '' : ' dim') }, `🔥 ${S.gam.streak.n}`))),
      h('div', { style: { marginTop: '.8rem' } }, week), h('p', { class: 'muted small' }, `Folgas de sequência: ${S.gam.streak.freezes} ❄ · recorde ${S.gam.streak.best} dias`)),
    h('div', { class: 'card' }, h('h3', null, 'Hoje no cronograma'),
      done.length || blocks.length ? h('div', null, ...done.map(b => blockRow(b)), ...blocks.map(b => blockRow(b))) : h('p', { class: 'muted' }, 'Nada pendente. Aproveite para descansar ou revisar erros.'),
      !lite && blocks.length > 2 ? h('div', { class: 'row end' }, h('button', { class: 'btn ghost small', onClick: () => { S.plan.lite = t0; save(); location.reload(); } }, '😮‍💨 Dia difícil? Só o essencial')) : null,
      lite ? h('div', { class: 'row end' }, h('span', { class: 'muted small' }, 'Modo essencial ligado — manter o hábito vale mais que a carga.'), h('button', { class: 'btn ghost small', onClick: () => { delete S.plan.lite; save(); location.reload(); } }, 'Voltar ao normal')) : null)));

  // simulado
  const sim = plan.sims[0];
  const cols2 = h('div', { class: 'cols' });
  if (sim) {
    const dd = diffDays(sim.date, t0);
    cols2.append(h('div', { class: 'card' }, h('h3', null, '📝 Próximo simulado'), h('b', null, `${sim.nome}`), h('p', { class: 'muted' }, `${fmtDay(sim.date, true)} (${dd <= 0 ? 'hoje' : dd === 1 ? 'amanhã' : `em ${dd} dias`}) · ${sim.n} questões · reserve ${fmtMin(sim.min)}`),
      h('p', { class: 'muted small' }, 'Dica: faça sem consulta, no horário da prova, e revise cada erro no dia seguinte (já está no plano).'), h('a', { class: 'btn ghost small', href: `#/simulados?novo=${sim.kind}` }, 'Fazer agora')));
  } else cols2.append(h('div', { class: 'card' }, h('h3', null, '📝 Simulados'), h('p', { class: 'muted' }, 'Os simulados aparecem aqui quando a data da prova estiver definida (mini → 50 questões → prova completa).'), h('a', { class: 'btn ghost small', href: '#/simulados' }, 'Abrir simulados')));
  // prática rápida
  const dueC = cardQueue().due.length, dueQ = dueQuestions().length;
  cols2.append(h('div', { class: 'card' }, h('h3', null, 'Revisões programadas'), h('div', { class: 'row wrap' },
    h('a', { class: 'btn ' + (dueC ? 'primary' : 'ghost'), href: '#/flashcards' }, `🃏 ${dueC} cartões`), h('a', { class: 'btn ' + (dueQ ? 'primary' : 'ghost'), href: '#/questoes?mode=erros&n=15' }, `🧩 ${dueQ} questões`),
    h('a', { class: 'btn ghost', href: '#/praticar' }, 'Mais…')),
    h('p', { class: 'muted small' }, 'O que você vê aqui é o que o algoritmo prevê que está para ser esquecido. Revisar na hora certa é o jeito mais barato de fixar.')));
  view.append(cols2);

  // cobertura por área
  const cov = coverage();
  const ca = h('div', { class: 'card' }, h('div', { class: 'row' }, h('h3', { style: { margin: 0 } }, 'Domínio por área'), h('span', { class: 'sp' }), h('span', { class: 'muted small' }, `${cov.k}/${cov.n} tópicos lidos`)));
  for (const a of D.areas) {
    const ts = D.topics.filter(t => t.a === a.id); const rd = ts.filter(t => S.topics[t.id] && (S.topics[t.id].skip || ts.length && t.parts.every((_, i) => S.topics[t.id].parts[i]))).length;
    const pr = areaProficiency(a.id);
    ca.append(h('a', { class: 'row', href: '#/edital?a=' + a.id, style: { margin: '.55rem 0', color: 'inherit', textDecoration: 'none' } }, h('span', { style: { width: '2rem' } }, a.ic), h('div', { class: 'sp' }, h('div', { class: 'row' }, h('b', { class: 'small' }, a.nome), h('span', { class: 'sp' }), h('span', { class: 'muted small' }, `${rd}/${ts.length} lidos · domínio ${Math.round(pr * 100)}%`)), bar(pr, a.cor))));
  }
  view.append(ca);

  const cur = curiosityOfDay();
  if (cur) view.append(h('div', { class: 'curio' }, h('b', null, '💡 ' + cur.t), h('p', null, cur.x), h('span', { class: 'chip' }, cur.k)));
  root.append(view);

  function nextActionCard(b, remaining, lite) {
    if (!b) return h('div', { class: 'card hl next' }, h('div', { class: 't' }, h('b', null, '✔ Dia cumprido'), h('p', { class: 'muted' }, 'Todos os blocos de hoje estão feitos. Se ainda tiver energia: questões de áreas fracas ou revisão do caderno de erros.')),
      h('a', { class: 'btn primary', href: '#/questoes?mode=erros&n=10' }, 'Revisar erros'), h('a', { class: 'btn ghost', href: '#/praticar' }, 'Praticar'));
    return h('div', { class: 'card hl next' }, h('div', { class: 'ico', style: { fontSize: '2rem' } }, ICON[b.type] || '▶'),
      h('div', { class: 't' }, h('div', { class: 'muted small' }, 'PRÓXIMA AÇÃO'), h('b', null, b.title), h('div', { class: 'muted' }, `${b.sub || ''} · ${fmtMin(b.min)}`)),
      h('a', { class: 'btn primary big', href: b.route }, 'Começar'),
      h('button', { class: 'btn ghost small', title: 'Adiar este bloco para amanhã', onClick: () => { S.plan.defer[b.id] = addDays(t0, 1); save(); location.reload(); } }, 'Adiar'));
  }
}
