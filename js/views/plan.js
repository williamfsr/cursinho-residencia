import { h, clear, todayKey, addDays, diffDays, fmtMin, fmtDay, parseKey, weekday, DOW, MES, DOWL } from '../util.js';
import { D } from '../data.js';
import { S, save } from '../store.js';
import { getPlan } from '../planner.js';
import { header, tabs, areaChip, chip, btn } from '../ui.js';
import { blockRow } from './home.js';

export default async function ({ root, q }) {
  const plan = getPlan();
  const t0 = todayKey();
  let mode = q.get('v') || 'semana'; let sel = q.get('d') || t0; let month = sel.slice(0, 7);
  const body = h('div');
  const ctl = h('div');
  root.append(header('Cronograma', 'Ele se refaz sozinho a cada ação sua: o que ficou para trás é reencaixado nos próximos dias.'), ...plan.warnings.map(w => h('div', { class: 'banner warn' }, h('span', null, '⚠️'), w.text)), ctl, body);

  const phaseName = { base: 'Base (leitura + revisões)', cons: 'Consolidação (questões e pontos fracos)', final: 'Reta final (simulados, erros, revisão)' };
  const byDate = Object.fromEntries(plan.days.map(d => [d.date, d]));

  function draw() {
    clear(ctl); clear(body);
    ctl.append(h('div', { class: 'row wrap', style: { margin: '.4rem 0 .8rem' } }, tabs([['semana', 'Semana'], ['mes', 'Mês'], ['simulados', 'Simulados'], ['fases', 'Fases']], mode, m => { mode = m; draw(); })));
    if (mode === 'semana') week(); else if (mode === 'mes') monthView(); else if (mode === 'simulados') sims(); else phases();
  }
  function dayBlocks(d) {
    const day = byDate[d]; const el = h('div', { class: 'card' });
    el.append(h('div', { class: 'dayhead' }, h('h3', null, fmtDay(d, true) + (d === t0 ? ' · hoje' : '')), day ? h('span', { class: 'muted small' }, day.kind === 'exam' ? 'Dia da prova' : `${fmtMin(day.used || 0)} de ${fmtMin(day.cap || 0)}`) : null));
    if (!day) { el.append(h('p', { class: 'muted' }, d < t0 ? 'Dia passado — veja o histórico em Desempenho.' : 'Fora do período planejado.')); return el; }
    if (!day.blocks.length) el.append(h('p', { class: 'muted' }, 'Dia livre. Descanso também é planejamento.'));
    for (const b of day.blocks) {
      const row = blockRow({ ...b, route: d === t0 ? b.route : null });
      const wrapEl = h('div', { class: 'row' }, h('div', { class: 'sp' }, d === t0 ? row : blockRowStatic(b)),
        d === t0 && !['exam'].includes(b.type) ? h('button', { class: 'btn ghost small', title: 'Mover para amanhã', onClick: () => { S.plan.defer[b.id] = addDays(t0, 1); save(); location.reload(); } }, 'Adiar') : null);
      el.append(wrapEl);
    }
    return el;
  }
  const blockRowStatic = b => { const r = blockRow({ ...b, done: false }); const d = h('div', { class: r.className }); d.innerHTML = r.innerHTML; return d; };
  function week() {
    const start = addDays(sel, -weekday(sel));
    const nav = h('div', { class: 'row', style: { marginBottom: '.5rem' } }, h('button', { class: 'btn ghost small', onClick: () => { sel = addDays(start, -7); draw(); } }, '‹'), h('b', null, `${fmtDay(start)} – ${fmtDay(addDays(start, 6))}`), h('button', { class: 'btn ghost small', onClick: () => { sel = addDays(start, 7); draw(); } }, '›'), h('span', { class: 'sp' }), h('button', { class: 'btn ghost small', onClick: () => { sel = t0; draw(); } }, 'Hoje'));
    body.append(nav);
    for (let i = 0; i < 7; i++) { const d = addDays(start, i); if (byDate[d] || d === t0) body.append(dayBlocks(d)); }
  }
  function monthView() {
    const [y, m] = month.split('-').map(Number); const first = new Date(y, m - 1, 1, 12); const startK = addDays(`${month}-01`, -first.getDay());
    const nav = h('div', { class: 'row', style: { marginBottom: '.5rem' } }, h('button', { class: 'btn ghost small', onClick: () => { const dd = new Date(y, m - 2, 1); month = `${dd.getFullYear()}-${String(dd.getMonth() + 1).padStart(2, '0')}`; draw(); } }, '‹'), h('b', null, `${MES[m - 1]} ${y}`), h('button', { class: 'btn ghost small', onClick: () => { const dd = new Date(y, m, 1); month = `${dd.getFullYear()}-${String(dd.getMonth() + 1).padStart(2, '0')}`; draw(); } }, '›'));
    const cal = h('div', { class: 'cal' }, ...DOW.map(x => h('div', { class: 'h' }, x)));
    for (let i = 0; i < 42; i++) {
      const k = addDays(startK, i); const day = byDate[k]; const inM = k.slice(0, 7) === month;
      const c = h('div', { class: 'c' + (inM ? '' : ' out') + (k === t0 ? ' today' : '') + (day?.kind === 'sim' ? ' sim' : '') + (day?.kind === 'exam' ? ' exam' : ''), onClick: () => { sel = k; mode = 'semana'; draw(); } }, h('b', null, String(parseKey(k).getDate())));
      if (day) { const dots = h('div', { class: 'dots' }); const areas = [...new Set(day.blocks.map(b => b.a).filter(Boolean))]; for (const a of areas.slice(0, 5)) dots.append(h('i', { style: { background: D.areaById[a].cor } })); c.append(dots); if (day.kind === 'sim') c.append(h('div', { class: 'small' }, '📝')); if (day.kind === 'exam') c.append(h('div', { class: 'small' }, '🏁')); c.append(h('span', { class: 'm' }, day.used ? fmtMin(day.used) : '')); }
      cal.append(c);
    }
    body.append(nav, cal, h('p', { class: 'muted small' }, 'Toque em um dia para ver os blocos. Pontos coloridos = áreas estudadas no dia.'));
  }
  function sims() {
    body.append(h('div', { class: 'card' }, h('h3', null, 'Calendário de simulados'), h('p', { class: 'muted' }, 'Regra: um diagnóstico curto, depois 50 questões a cada ~2 semanas, simulados de prova completa de 7 em 7/10 em 10 dias na segunda metade, o último completo ~10 dias antes da prova. Dia seguinte sempre reservado para revisar os erros. Se você perder um simulado, o próximo é remarcado para o fim de semana seguinte.'),
      plan.sims.length ? h('table', null, h('tr', null, h('th', null, 'Data'), h('th', null, 'Tipo'), h('th', null, 'Questões'), h('th', null, 'Tempo')), ...plan.sims.map(s => h('tr', null, h('td', null, fmtDay(s.date, true)), h('td', null, s.nome), h('td', null, String(s.n)), h('td', null, fmtMin(s.min))))) : h('p', { class: 'muted' }, 'Defina a data da prova em Ajustes para gerar o calendário.')));
    if (S.sims.length || S.ext.length) body.append(h('div', { class: 'card' }, h('h3', null, 'Já realizados'), h('table', null, ...[...S.sims.map(s => ({ date: s.date, nome: s.nome || 'Simulado', n: s.n, sc: Math.round(100 * s.correct / s.n) })), ...S.ext.map(s => ({ date: s.date, nome: s.nome || 'Simulado externo', n: s.n, sc: Math.round(100 * s.correct / s.n) }))].sort((a, b) => b.date.localeCompare(a.date)).map(s => h('tr', null, h('td', null, fmtDay(s.date)), h('td', null, s.nome), h('td', null, `${s.n} q.`), h('td', null, `${s.sc}%`))))));
  }
  function phases() {
    const ex = plan.exam || plan.examSoft;
    const rows = [['base', t0, plan.readDeadline], ['cons', addDays(plan.readDeadline, 1), addDays(plan.finalStart, -1)], ['final', plan.finalStart, ex]];
    body.append(h('div', { class: 'card' }, h('h3', null, 'Como o cronograma está organizado'), ...rows.map(([k, a, b]) => h('div', { class: 'blk' }, h('div', { class: 'ico' }, { base: '📖', cons: '🎯', final: '🏁' }[k]), h('div', { class: 'tx' }, h('b', null, phaseName[k]), h('span', { class: 'muted small' }, a <= b ? `${fmtDay(a)} → ${fmtDay(b)} (${diffDays(b, a) + 1} dias)` : 'não se aplica ao seu prazo')))),
      h('ul', { class: 'muted' }, h('li', null, 'Leitura: ordem pelo que mais cai (peso do tópico × peso da área), intercalando áreas para melhorar a fixação.'), h('li', null, 'Revisões: cada tópico lido volta em 3 → 10 → 30 → 90 dias (menos vezes se for tema de baixa incidência).'), h('li', null, 'Questões: logo depois da leitura, e depois nos pontos fracos (incidência × quanto você ainda erra).'), h('li', null, 'Você pode adiar um bloco; o que não for feito é reagendado automaticamente.'))));
    body.append(h('div', { class: 'card' }, h('h3', null, 'Carga'), h('p', null, `Horas por dia (dom→sáb): ${S.prof.mins.map(m => fmtMin(m)).join(' · ')}`), h('p', { class: 'muted' }, plan.mult > 1 ? `Ajuste automático ativo: +${Math.round((plan.mult - 1) * 100)}% para caber todo o conteúdo.` : 'Carga normal — sem ajuste.'), h('a', { class: 'btn ghost small', href: '#/config' }, 'Editar horas e data da prova')));
    if (plan.overflow.topics.length) body.append(h('div', { class: 'card' }, h('h3', null, 'Tópicos que não cabem no prazo'), h('p', { class: 'muted' }, 'São os de menor incidência. Eles não somem: se sobrar tempo, entram; senão ficam para você decidir.'), h('div', { class: 'row wrap' }, ...plan.overflow.topics.slice(0, 40).map(t => h('a', { class: 'chip', href: '#/tema/' + t.id }, t.t)))));
  }
  draw();
}
