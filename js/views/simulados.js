import { h, clear, fmtMin, fmtClock, fmtDay, todayKey, clock, uid, clamp, pct, md } from '../util.js';
import { D, hydrate } from '../data.js';
import { S, save, saveNow, exam, recordQuestion, logAct, award, notify } from '../store.js';
import { pickSimulado, questionCard, makeCardFromQ, qFigures } from '../practice.js';
import { getPlan } from '../planner.js';
import { header, empty, btn, confirmDlg, areaChip, bar, toast, confetti, tabs, modal } from '../ui.js';

const ALT = 'ABCDE';
let onlyReal = false;   // simulado só com questões de provas anteriores
export default async function ({ root, q }) {
  const box = h('div'); let tick = null;
  root.append(header('Simulados', 'Treino com cronômetro, perfil de prova e correção por área.'), box);
  if (q.get('ext')) externalForm();
  else if (q.get('rev')) reviewView(S.sims[S.sims.length - 1] || null);
  else if (S.simRun) run(); else if (q.get('novo')) startNew(q.get('novo')); else landing();
  return () => clearInterval(tick);

  // ---------------- início -----------------------------------------------------
  function landing() {
    clear(box);
    const E = exam(); const plan = getPlan(); const nxt = plan.sims[0];
    const avail = D.questions.length;
    box.append(h('div', { class: 'cols' },
      h('div', { class: 'card hl' }, h('h3', null, '🧭 Orientação'),
        nxt ? h('p', null, h('b', null, nxt.nome), ` — ${fmtDay(nxt.date, true)}. Reserve ${fmtMin(nxt.min)} sem interrupções, no horário da sua prova, sem consulta.`) : h('p', { class: 'muted' }, 'Defina a data da prova em Ajustes para ver o calendário recomendado.'),
        h('ul', { class: 'muted' }, h('li', null, 'Primeiros 12%: um mini-simulado diagnóstico (25 q.) para calibrar o plano.'), h('li', null, 'Até 40% do prazo: 50 questões a cada ~14 dias.'), h('li', null, `Depois: prova completa (${E.nq} q.) a cada 7–10 dias; o último ~10 dias antes da prova.`), h('li', null, 'Sempre revise os erros no dia seguinte — é aí que se aprende.')),
        avail < E.nq ? h('div', { class: 'banner warn' }, h('span', null, '⚠️'), h('div', null, `Seu banco tem ${avail} questões — menos que uma prova completa (${E.nq}). Use o modo “externo” com provas antigas em PDF e importe mais questões em Ajustes.`)) : null),
      h('div', { class: 'card' }, h('h3', null, 'Fazer um simulado agora'),
        h('div', { class: 'stack' }, h('div', { class: 'row wrap' },
          btn('Mini (25)', () => startNew('mini'), 'ghost'), btn('50 questões', () => startNew('s50'), 'ghost'), btn(`Completo (${E.nq})`, () => startNew('full'), 'primary')),
          D.questions.some(x => x.r) ? h('label', { style: { display: 'flex', gap: '.5rem', alignItems: 'center' } }, h('input', { type: 'checkbox', checked: onlyReal, onChange: e => { onlyReal = e.target.checked; } }), `Só questões de provas anteriores (${D.questions.filter(x => x.r).length.toLocaleString('pt-BR')})`) : null,
          h('p', { class: 'muted small' }, `Perfil: ${E.nome} · ${E.nq} questões · ${E.alt} alternativas · ${E.horas} h.`),
          h('a', { class: 'btn ghost', href: '#/simulados?ext=1' }, '📄 Lançar simulado externo (prova em PDF/papel)')))));
    const hist = [...S.sims.map(s => ({ ...s, ext: false })), ...S.ext.map(s => ({ ...s, ext: true }))].sort((a, b) => b.ts - a.ts);
    if (hist.length) box.append(h('div', { class: 'card' }, h('h3', null, 'Histórico'), h('table', null, h('tr', null, h('th', null, 'Data'), h('th', null, 'Simulado'), h('th', null, 'Acertos'), h('th', null, 'Tempo'), h('th')),
      ...hist.map(s => h('tr', null, h('td', null, fmtDay(s.date)), h('td', null, s.nome || (s.ext ? 'Externo' : 'Simulado')), h('td', null, `${s.correct}/${s.n} (${pct(s.correct, s.n)}%)`), h('td', null, fmtMin((s.secs || s.mins * 60 || 0) / 60)), h('td', null, s.ext ? '' : h('button', { class: 'btn ghost small', onClick: () => result(s) }, 'Ver')))))));
  }

  // ---------------- criação -----------------------------------------------------
  async function startNew(kind) {
    const E = exam(); let n = kind === 'mini' ? 25 : kind === 's50' ? 50 : E.nq;
    if (D.questions.length < 10) { clear(box); box.append(empty('📝', 'Poucas questões', 'Importe um banco maior em Ajustes ou lance um simulado externo.', h('a', { class: 'btn primary', href: '#/simulados?ext=1' }, 'Simulado externo'))); return; }
    if (D.questions.length < n) { if (!(await confirmDlg(`O banco tem só ${D.questions.length} questões. Fazer com todas elas?`, 'Fazer'))) { landing(); return; } n = D.questions.length; }
    const qs = pickSimulado(n, E.pesos, { real: onlyReal }); await hydrate(qs);
    const mpq = clamp(E.horas * 60 / E.nq, 1.6, 3.2);
    S.simRun = { id: uid(), kind, nome: kind === 'mini' ? 'Mini-simulado' : kind === 's50' ? 'Simulado de 50 questões' : `Simulado completo (${qs.length} q.)`, qids: qs.map(x => x.id), ans: qs.map(() => null), flag: qs.map(() => 0), guess: qs.map(() => 0), start: clock.now(), limit: Math.round(qs.length * mpq * 60), cur: 0, date: todayKey() };
    await saveNow(); run();
  }

  // ---------------- execução ----------------------------------------------------
  async function run() {
    const R = S.simRun; clear(box); clearInterval(tick);
    box.append(h('p', { class: 'muted' }, 'Carregando questões…'));
    const qs = await hydrate(R.qids.map(id => D.qById[id]).filter(Boolean)); clear(box);
    if (qs.length !== R.qids.length) { box.append(empty('⚠️', 'Este simulado usa questões que não estão neste aparelho', 'Reimporte o pacote de questões em Ajustes → Conteúdo ou descarte este simulado.', btn('Descartar simulado', async () => { S.simRun = null; await saveNow(); location.href = '#/simulados'; location.reload(); }, 'danger'))); return; }
    const timer = h('span', { class: 'timer' }, '--:--');
    const nav = h('div', { class: 'qnav' }); const qbox = h('div');
    const upd = () => { const left = R.limit - (clock.now() - R.start) / 1000; timer.textContent = (left < 0 ? '+' : '') + fmtClock(Math.abs(left)); timer.style.color = left < 600 ? 'var(--blue)' : ''; timer.style.borderColor = left < 600 ? 'var(--blue)' : ''; };
    tick = setInterval(upd, 1000); upd();
    function drawNav() { clear(nav); qs.forEach((_, i) => nav.append(h('button', { class: (R.ans[i] != null ? 'ans ' : '') + (i === R.cur ? 'cur ' : '') + (R.flag[i] ? 'flag' : ''), onClick: () => { R.cur = i; show(); } }, String(i + 1)))); }
    function show() {
      clear(qbox); const i = R.cur; const qq = qs[i];
      const card = questionCard(qq, { idx: i, total: qs.length, mode: 'prova', chosen: R.ans[i], flagged: !!R.flag[i], onSelect: c => { R.ans[i] = c; save(); drawNav(); }, onFlag: f => { R.flag[i] = f ? 1 : 0; save(); drawNav(); } });
      qbox.append(card, h('div', { class: 'row', style: { marginTop: '.8rem' } }, h('button', { class: 'btn ghost', disabled: i === 0, onClick: () => { R.cur--; show(); } }, '← Anterior'), h('span', { class: 'sp' }),
        R.ans[i] != null ? h('button', { class: 'btn ghost small', onClick: () => { R.ans[i] = null; save(); show(); } }, 'Limpar') : null,
        i < qs.length - 1 ? h('button', { class: 'btn primary', onClick: () => { R.cur++; show(); } }, 'Próxima →') : h('button', { class: 'btn primary', onClick: finish }, 'Finalizar')));
      drawNav(); window.scrollTo(0, 0);
    }
    box.append(h('div', { class: 'card flat' }, h('div', { class: 'row wrap' }, h('b', null, R.nome), h('span', { class: 'sp' }), timer, h('button', { class: 'btn danger small', onClick: finish }, 'Finalizar')), nav), qbox);
    show();
    async function finish() {
      const blank = R.ans.filter(a => a == null).length;
      if (!(await confirmDlg(blank ? `Há ${blank} questão(ões) em branco. Finalizar mesmo assim?` : 'Finalizar e ver o resultado?', 'Finalizar'))) return;
      clearInterval(tick); conclude(qs);
    }
  }
  function conclude(qs) {
    const R = S.simRun; const secs = Math.min((clock.now() - R.start) / 1000, R.limit * 1.5);
    const byArea = {}; let correct = 0, answered = 0;
    qs.forEach((qq, i) => {
      const a = R.ans[i]; const A = (byArea[qq.a] ||= { n: 0, c: 0, b: 0 }); A.n++;
      if (a == null) { A.b++; return; }
      answered++; const ok = recordQuestion(qq, a, secs / qs.length, { sim: 1 }); if (ok) { correct++; A.c++; }
    });
    const sim = { id: R.id, ts: clock.now(), date: R.date, kind: R.kind, nome: R.nome, n: qs.length, correct, answered, blank: qs.length - answered, secs, qids: R.qids, ans: R.ans, byArea };
    S.sims.push(sim); S.simRun = null;
    logAct({ min: secs / 60, xp: 60 + Math.round(correct * 1.5), block: `sim:${R.date}` });
    award('sim1'); if (qs.length >= exam().nq * 0.8) award('simfull');
    save(); confetti(30); result(sim);
  }

  // ---------------- resultado / revisão -----------------------------------------------
  async function result(sim) {
    clear(box); clearInterval(tick);
    await hydrate(sim.qids.map(id => D.qById[id]).filter(Boolean));
    const sc = pct(sim.correct, sim.n);
    box.append(h('div', { class: 'card hl' }, h('h2', null, `${sim.nome}: ${sc}%`), h('div', { class: 'stats4' },
      h('div', { class: 'stat' }, h('b', null, `${sim.correct}/${sim.n}`), h('span', null, 'acertos')), h('div', { class: 'stat' }, h('b', null, String(sim.blank)), h('span', null, 'em branco')), h('div', { class: 'stat' }, h('b', null, fmtMin(sim.secs / 60)), h('span', null, 'tempo')), h('div', { class: 'stat' }, h('b', null, `${(sim.secs / sim.n).toFixed(0)}s`), h('span', null, 'por questão')))));
    const weak = Object.entries(sim.byArea).filter(([, v]) => v.n >= 3).sort((a, b) => a[1].c / a[1].n - b[1].c / b[1].n);
    box.append(h('div', { class: 'card' }, h('h3', null, 'Por área'), ...D.areas.filter(a => sim.byArea[a.id]).map(a => { const v = sim.byArea[a.id]; return h('div', { class: 'row', style: { margin: '.4rem 0' } }, h('span', { style: { width: '9rem' } }, a.nome), h('div', { class: 'sp' }, bar(v.c / v.n, a.cor)), h('span', { class: 'muted small', style: { width: '5.5rem', textAlign: 'right' } }, `${v.c}/${v.n} (${pct(v.c, v.n)}%)`)); }),
      weak.length ? h('p', { class: 'muted' }, `Foco da próxima semana: ${weak.slice(0, 2).map(([a]) => D.areaById[a].nome).join(' e ')}. O plano já prioriza esses pontos fracos nos blocos de reforço.`) : null));
    const wrong = sim.qids.map((id, i) => ({ q: D.qById[id], a: sim.ans[i] })).filter(x => x.q && x.a !== x.q.c);
    box.append(h('div', { class: 'row wrap' }, btn(`Revisar ${wrong.length} erros/brancos`, () => reviewView(sim), 'primary'), btn('Criar flashcards dos erros', () => { wrong.forEach(x => makeCardFromQ(x.q)); }, 'ghost'), h('a', { class: 'btn ghost', href: '#/simulados' }, 'Voltar'), h('a', { class: 'btn ghost', href: '#/home' }, 'Início')));
  }
  async function reviewView(sim) {
    clear(box); if (sim) await hydrate(sim.qids.map(id => D.qById[id]).filter(Boolean)); if (!sim) { box.append(empty('📝', 'Nenhum simulado ainda', '', h('a', { class: 'btn primary', href: '#/simulados' }, 'Voltar'))); return; }
    let only = true; const list = h('div', { class: 'stack' });
    const draw = () => {
      clear(list);
      sim.qids.forEach((id, i) => {
        const qq = D.qById[id]; if (!qq) return; const a = sim.ans[i]; const wrong = a !== qq.c; if (only && !wrong) return;
        list.append(h('div', { class: 'qcard' }, h('div', { class: 'q-head' }, h('b', null, `Q${i + 1}`), areaChip(qq.a), qq.t ? h('a', { class: 'chip', href: '#/tema/' + qq.t }, D.topicById[qq.t]?.t) : null, h('span', { class: 'chip ' + (a == null ? 'warn' : wrong ? 'bad' : 'ok') }, a == null ? 'em branco' : wrong ? 'errou' : 'acertou')),
          h('div', { class: 'q-stem', html: md(qq.q) }), qFigures(qq), h('div', { class: 'q-opts' }, ...qq.o.map((t, k) => h('div', { class: 'opt' + (k === qq.c ? ' ok' : k === a ? ' bad' : '') }, h('span', { class: 'letter' }, ALT[k]), h('span', { class: 'txt', html: md(t) })))), h('div', { class: 'fb-b', style: { marginTop: '.6rem' }, html: md(qq.e || '') })));
      });
      if (!list.children.length) list.append(h('p', { class: 'ok' }, 'Nada a revisar — sem erros!'));
    };
    box.append(h('div', { class: 'row' }, h('h3', { style: { margin: 0 } }, `Revisão: ${sim.nome}`), h('span', { class: 'sp' }), tabs([['e', 'Só erros'], ['t', 'Todas']], only ? 'e' : 't', m => { only = m === 'e'; draw(); })), list, h('div', { class: 'row' }, h('a', { class: 'btn primary', href: '#/home' }, 'Concluir revisão')));
    draw();
    logAct({ min: 5, block: `simrev:${sim.date}` });
  }

  // ---------------- externo ---------------------------------------------------------------
  function externalForm() {
    clear(box); const E = exam();
    const nome = h('input', { placeholder: 'Ex.: USP-SP 2024 (prova anterior)' }); const date = h('input', { type: 'date', value: todayKey() }); const mins = h('input', { type: 'number', value: E.horas * 60, min: 10 });
    const rows = D.areas.map(a => ({ a, n: h('input', { type: 'number', min: 0, value: 0, style: { width: '5rem' } }), c: h('input', { type: 'number', min: 0, value: 0, style: { width: '5rem' } }) }));
    box.append(h('div', { class: 'card form' }, h('h3', null, '📄 Simulado externo'), h('p', { class: 'muted' }, 'Fez uma prova antiga em PDF ou papel? Lance o resultado por área: ele entra no seu desempenho e orienta o plano (não entra no banco de questões).'),
      h('label', null, 'Nome', nome), h('div', { class: 'grid3' }, h('label', null, 'Data', date), h('label', null, 'Tempo gasto (min)', mins)),
      h('table', null, h('tr', null, h('th', null, 'Área'), h('th', null, 'Nº questões'), h('th', null, 'Acertos')), ...rows.map(r => h('tr', null, h('td', null, r.a.nome), h('td', null, r.n), h('td', null, r.c)))),
      h('div', { class: 'row end' }, h('a', { class: 'btn ghost', href: '#/simulados' }, 'Cancelar'), h('button', { class: 'btn primary', onClick: () => {
        const by = {}; let n = 0, c = 0;
        for (const r of rows) { const nn = +r.n.value || 0, cc = Math.min(nn, +r.c.value || 0); if (nn) { by[r.a.id] = { n: nn, c: cc, b: 0 }; n += nn; c += cc; } }
        if (!n) { toast('Preencha ao menos uma área', '', 'info'); return; }
        S.ext.push({ id: uid(), ts: clock.now(), date: date.value || todayKey(), nome: nome.value || 'Simulado externo', n, correct: c, byArea: by, mins: +mins.value || 0, secs: (+mins.value || 0) * 60 });
        for (const [a, v] of Object.entries(by)) { const A = (S.areaQ[a] ||= { n: 0, c: 0 }); A.n += v.n; A.c += v.c; }
        logAct({ min: +mins.value || 0, q: n, qc: c, xp: 80, block: `sim:${date.value || todayKey()}` }); award('sim1'); save(); toast('Simulado lançado', `${c}/${n} acertos`, 'ok'); location.hash = '#/simulados';
      } }, 'Salvar'))));
  }
}
