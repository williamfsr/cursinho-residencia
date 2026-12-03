import { h, clear, todayKey, addDays, diffDays, fmtMin, fmtDay, parseKey, weekday, pct, sum, DOW, MES } from '../util.js';
import { D } from '../data.js';
import { S, coverage, proficiency, areaProficiency, levelOf, BADGES, topicRead, topicDone, incidence } from '../store.js';
import { ERR_WHY } from '../practice.js';
import { header, bar, ring, tabs, areaChip } from '../ui.js';
import { getPlan } from '../planner.js';

function svgBars(vals, labels, color = 'var(--accent)', h0 = 90, fmt = v => v) {
  const mx = Math.max(1, ...vals); const w = 100 / vals.length;
  const bars = vals.map((v, i) => `<rect x="${i * w + w * 0.12}" y="${h0 - (v / mx) * (h0 - 14)}" width="${w * 0.76}" height="${(v / mx) * (h0 - 14)}" rx="1.2" fill="${color}"><title>${labels[i]}: ${fmt(v)}</title></rect>`).join('');
  const lab = vals.map((v, i) => `<text x="${i * w + w / 2}" y="${h0 + 9}" font-size="3.4" text-anchor="middle" fill="var(--muted)">${labels[i]}</text>`).join('');
  return h('div', { html: `<svg viewBox="0 0 100 ${h0 + 12}" style="width:100%;height:auto">${bars}${lab}</svg>` });
}

export default async function ({ root }) {
  const t0 = todayKey(); const cov = coverage(); const lv = levelOf(S.gam.xp); const plan = getPlan();
  const logs = Object.entries(S.log); const totMin = sum(logs.map(([, v]) => v.min)); const daysStudied = logs.filter(([, v]) => v.min >= 5 || v.q || v.cards).length;
  const nq = sum(Object.values(S.areaQ).map(x => x.n)), cq = sum(Object.values(S.areaQ).map(x => x.c)); const nc = sum(logs.map(([, v]) => v.cards || 0));
  const v = h('div', { class: 'stack' });
  v.append(header('Desempenho', 'Onde você está, para onde está indo e o que merece atenção.'));
  v.append(h('div', { class: 'stats4' },
    h('div', { class: 'stat' }, h('b', null, fmtMin(totMin)), h('span', null, `estudados em ${daysStudied} dias`)),
    h('div', { class: 'stat' }, h('b', null, `${nq ? pct(cq, nq) : 0}%`), h('span', null, `${cq}/${nq} questões`)),
    h('div', { class: 'stat' }, h('b', null, String(nc)), h('span', null, 'revisões de cartões')),
    h('div', { class: 'stat' }, h('b', null, `${cov.k}/${cov.n}`), h('span', null, 'tópicos lidos')),
    h('div', { class: 'stat' }, h('b', null, `🔥 ${S.gam.streak.n}`), h('span', null, `recorde ${S.gam.streak.best} · folgas ${S.gam.streak.freezes}`)),
    h('div', { class: 'stat' }, h('b', null, `Nv ${lv.n}`), h('span', null, `${lv.name} · ${S.gam.xp} XP`))));

  // mapa de calor de estudo (12 semanas)
  const heat = h('div', { class: 'heat', style: { gridTemplateColumns: 'repeat(14,1fr)', gridAutoFlow: 'column', gridTemplateRows: 'repeat(7,1fr)' } });
  const start = addDays(t0, -weekday(t0) - 7 * 13);
  for (let i = 0; i < 14 * 7; i++) { const k = addDays(start, i); const m = S.log[k]?.min || 0; const l = m <= 0 ? 0 : m < 30 ? 1 : m < 90 ? 2 : m < 150 ? 3 : 4; heat.append(h('i', { 'data-l': l, title: `${fmtDay(k)}: ${fmtMin(m)}`, style: { visibility: k > t0 ? 'hidden' : '' } })); }
  v.append(h('div', { class: 'card' }, h('h3', null, 'Constância (14 semanas)'), h('div', { style: { maxWidth: '520px' } }, heat), h('p', { class: 'muted small' }, 'Cada quadrado é um dia; mais escuro = mais minutos.')));

  // horas dos últimos 14 dias
  const d14 = Array.from({ length: 14 }, (_, i) => addDays(t0, i - 13));
  v.append(h('div', { class: 'cols' },
    h('div', { class: 'card' }, h('h3', null, 'Minutos por dia'), svgBars(d14.map(k => Math.round(S.log[k]?.min || 0)), d14.map(k => parseKey(k).getDate()), 'var(--accent)', 90, x => x + ' min')),
    h('div', { class: 'card' }, h('h3', null, 'Questões por dia'), svgBars(d14.map(k => S.log[k]?.q || 0), d14.map(k => parseKey(k).getDate()), '#6366f1', 90))));

  // áreas
  const ar = h('div', { class: 'card' }, h('h3', null, 'Áreas: peso na prova × domínio'));
  for (const a of D.areas) {
    const w = S.prof.areaW[a.id]; const pr = areaProficiency(a.id); const q = S.areaQ[a.id] || { n: 0, c: 0 };
    ar.append(h('div', { style: { margin: '.7rem 0' } }, h('div', { class: 'row' }, h('b', { class: 'small' }, `${a.ic} ${a.nome}`), h('span', { class: 'sp' }), h('span', { class: 'muted small' }, `peso ${w} · domínio ${Math.round(pr * 100)}% · acerto ${q.n ? pct(q.c, q.n) : '—'}${q.n ? '%' : ''} (${q.n})`)), bar(pr, a.cor)));
  }
  v.append(ar);

  // mapa dos tópicos
  const hm = h('div', { class: 'card' }, h('h3', null, 'Mapa dos 373 tópicos'), h('p', { class: 'muted small' }, 'Verde = dominado · amarelo = em progresso · vermelho = lido mas fraco · cinza = ainda não estudado. Toque para abrir.'));
  for (const a of D.areas) {
    const g = h('div', { class: 'hm', style: { gridTemplateColumns: 'repeat(auto-fill,minmax(150px,1fr))', marginBottom: '.9rem' } });
    for (const t of D.topics.filter(t => t.a === a.id)) {
      const pr = proficiency(t.id), rd = topicRead(t.id); const col = rd === 0 && pr === 0 ? '#94a3b8' : pr > .75 ? '#16a34a' : pr > .55 ? '#d97706' : '#dc2626';
      g.append(h('a', { href: '#/tema/' + t.id, style: { background: col, color: '#fff', opacity: .55 + t.w * 0.09 }, title: `${t.t} — incidência ${t.w}/5, domínio ${Math.round(pr * 100)}%` }, t.t));
    }
    hm.append(h('b', { class: 'small' }, `${a.ic} ${a.nome}`), g);
  }
  v.append(hm);

  // pontos fracos prioritários
  const weak = D.topics.filter(t => topicRead(t.id) > 0 || (S.topics[t.id]?.qa?.n || 0) > 0).map(t => ({ t, s: incidence(t) * (1 - proficiency(t.id)) })).sort((a, b) => b.s - a.s).slice(0, 8);
  if (weak.length) v.append(h('div', { class: 'card' }, h('h3', null, '🎯 Prioridades de reforço'), h('p', { class: 'muted small' }, 'Incidência × (1 − domínio): onde cada hora rende mais.'), ...weak.map(x => h('a', { class: 'trow', href: '#/tema/' + x.t.id }, areaChip(x.t.a), h('div', { class: 'tt' }, h('span', null, x.t.t)), h('div', { class: 'pr' }, bar(proficiency(x.t.id), 'var(--bad)'))))));

  // simulados
  const sims = [...S.sims, ...S.ext].sort((a, b) => a.ts - b.ts);
  if (sims.length) v.append(h('div', { class: 'card' }, h('h3', null, 'Evolução nos simulados'), svgBars(sims.map(s => pct(s.correct, s.n)), sims.map(s => parseKey(s.date).getDate() + '/' + (parseKey(s.date).getMonth() + 1)), '#f59e0b', 90, x => x + '%')));

  // causas de erro
  const why = {}; for (const w of Object.values(S.errWhy)) why[w] = (why[w] || 0) + 1;
  if (Object.keys(why).length) v.append(h('div', { class: 'card' }, h('h3', null, 'Por que você erra'), ...Object.entries(why).sort((a, b) => b[1] - a[1]).map(([k, n]) => h('div', { class: 'row', style: { margin: '.3rem 0' } }, h('span', { style: { width: '14rem' } }, ERR_WHY[k] || k), h('div', { class: 'sp' }, bar(n / Math.max(...Object.values(why)))), h('span', { class: 'muted small' }, n)))));

  // previsão
  const remaining = D.topics.filter(t => !topicDone(t.id)).length;
  const weeks = Math.max(1, Math.min(8, Math.ceil(daysSince() / 7)));
  const done14 = D.topics.filter(t => S.topics[t.id]?.doneAt && S.topics[t.id].doneAt > Date.now() - 14 * 864e5).length;
  const pace = done14 / 2;
  v.append(h('div', { class: 'card' }, h('h3', null, '📆 Ritmo e previsão'), h('p', null, `Você concluiu ${done14} tópicos nas últimas 2 semanas (${pace.toFixed(1)}/semana). Restam ${remaining}.`),
    pace > 0 ? h('p', { class: 'muted' }, `Nesse ritmo, o conteúdo todo estaria lido em ~${Math.ceil(remaining / pace)} semanas${plan.exam ? ` (a prova é em ${Math.ceil(diffDays(plan.exam, t0) / 7)} semanas)` : ''}.`) : h('p', { class: 'muted' }, 'Sem leitura recente registrada.'),
    plan.overflow.min > 0 ? h('p', { class: 'bad' }, `O plano atual não comporta ~${fmtMin(plan.overflow.min)} de leitura antes do prazo.`) : h('p', { class: 'ok' }, 'O plano atual comporta todo o conteúdo antes do prazo.')));
  function daysSince() { return diffDays(t0, S.prof.start || t0) + 1; }

  // conquistas
  v.append(h('div', { class: 'card' }, h('h3', null, '🏅 Conquistas'), h('div', { class: 'grid2' }, ...Object.entries(BADGES).map(([id, b]) => h('div', { class: 'badge' + (S.gam.badges[id] ? '' : ' off'), title: b[2] }, h('span', { class: 'e' }, b[0]), h('b', null, b[1]), h('span', { class: 'muted' }, b[2]))))));
  root.append(v);
}
