import { h, clear, hashStr, todayKey, shuffle, norm, diffDays, addDays, fmtDay, clock } from '../util.js';
import { D } from '../data.js';
import { S, save, EXAMS } from '../store.js';
import { header, tabs, chip } from '../ui.js';

export function curiosityOfDay() { const l = D.curios; if (!l.length) return null; return l[hashStr(todayKey()) % l.length]; }
export function curiosity() { // recompensa variável: curiosidade ainda não vista
  const l = D.curios; if (!l.length) return null;
  let pool = l.map((c, i) => i).filter(i => !S.gam.seenCur.includes(i));
  if (!pool.length) { S.gam.seenCur = []; pool = l.map((c, i) => i); }
  const i = pool[Math.floor(Math.random() * pool.length)]; S.gam.seenCur.push(i); save(); return l[i];
}

// ---------- calculadoras e escores ------------------------------------------------
const chk = (id, label, pts = 1) => ({ id, label, type: 'check', pts });
const sel = (id, label, options) => ({ id, label, type: 'select', options });
const num = (id, label, extra = {}) => ({ id, label, type: 'number', ...extra });
const CALCS = [
  { id: 'glasgow', nome: 'Escala de Coma de Glasgow', campos: [
    sel('o', 'Abertura ocular', [['4', '4 · espontânea'], ['3', '3 · ao estímulo verbal'], ['2', '2 · à dor'], ['1', '1 · nenhuma']]),
    sel('v', 'Resposta verbal', [['5', '5 · orientado'], ['4', '4 · confuso'], ['3', '3 · palavras inapropriadas'], ['2', '2 · sons incompreensíveis'], ['1', '1 · nenhuma']]),
    sel('m', 'Resposta motora', [['6', '6 · obedece comandos'], ['5', '5 · localiza a dor'], ['4', '4 · retirada inespecífica'], ['3', '3 · flexão anormal (decorticação)'], ['2', '2 · extensão anormal (descerebração)'], ['1', '1 · nenhuma']])],
    calc: v => { const s = +v.o + +v.v + +v.m; return [`Glasgow ${s}`, s <= 8 ? 'Grave (≤8): considerar via aérea definitiva.' : s <= 12 ? 'Moderado (9–12).' : 'Leve (13–15).']; } },
  { id: 'apgar', nome: 'Apgar', campos: ['Frequência cardíaca (0 ausente · 1 <100 · 2 ≥100)', 'Respiração (0 ausente · 1 irregular · 2 choro forte)', 'Tônus (0 flácido · 1 alguma flexão · 2 movimentos ativos)', 'Irritabilidade reflexa (0 ausente · 1 careta · 2 choro/espirro)', 'Cor (0 cianose/palidez · 1 corpo róseo, extremidades azuis · 2 rosado)'].map((l, i) => sel('a' + i, l, [['0', '0'], ['1', '1'], ['2', '2']])),
    calc: v => { const s = [0, 1, 2, 3, 4].reduce((a, i) => a + +v['a' + i], 0); return [`Apgar ${s}`, s >= 7 ? 'Normal (7–10).' : s >= 4 ? 'Depressão moderada (4–6).' : 'Depressão grave (0–3): reanimação.']; } },
  { id: 'curb', nome: 'CURB-65 (pneumonia)', campos: [chk('c', 'Confusão mental'), chk('u', 'Ureia > 50 mg/dL (BUN > 19)'), chk('r', 'FR ≥ 30 irpm'), chk('b', 'PAS < 90 ou PAD ≤ 60 mmHg'), chk('a', 'Idade ≥ 65 anos')],
    calc: (v, f) => { const s = f.filter(x => v[x.id]).length; return [`CURB-65 = ${s}`, s <= 1 ? 'Baixo risco: tratamento ambulatorial geralmente possível.' : s === 2 ? 'Risco intermediário: considerar internação.' : 'Alto risco: internação; considerar UTI se 4–5.']; } },
  { id: 'qsofa', nome: 'qSOFA', campos: [chk('r', 'FR ≥ 22 irpm'), chk('p', 'PAS ≤ 100 mmHg'), chk('m', 'Alteração do nível de consciência')], calc: (v, f) => { const s = f.filter(x => v[x.id]).length; return [`qSOFA = ${s}`, s >= 2 ? 'Positivo (≥2): maior risco de desfecho ruim; investigar disfunção orgânica/sepse.' : 'Negativo: não exclui sepse.']; } },
  { id: 'cha2', nome: 'CHA₂DS₂-VASc', campos: [chk('c', 'ICC / disfunção de VE', 1), chk('h', 'Hipertensão', 1), chk('a2', 'Idade ≥ 75 anos', 2), chk('d', 'Diabetes', 1), chk('s', 'AVC / AIT / tromboembolismo prévio', 2), chk('v', 'Doença vascular (IAM, DAP, placa aórtica)', 1), chk('a1', 'Idade 65–74 anos', 1), chk('f', 'Sexo feminino', 1)],
    calc: (v, f) => { const s = f.reduce((a, x) => a + (v[x.id] ? x.pts : 0), 0); return [`CHA₂DS₂-VASc = ${s}`, 'Anticoagulação indicada se ≥2 (homem) ou ≥3 (mulher); considerar se 1 (homem) ou 2 (mulher). Em FA valvar (estenose mitral moderada/grave, prótese mecânica), anticoagule independentemente do escore.']; } },
  { id: 'hasbled', nome: 'HAS-BLED', campos: [chk('h', 'Hipertensão não controlada (PAS > 160)'), chk('r', 'Disfunção renal'), chk('l', 'Disfunção hepática'), chk('s', 'AVC prévio'), chk('b', 'Sangramento prévio / predisposição'), chk('i', 'INR lábil'), chk('e', 'Idade > 65 anos'), chk('d', 'Drogas (AAS/AINE) '), chk('al', 'Álcool')], calc: (v, f) => { const s = f.filter(x => v[x.id]).length; return [`HAS-BLED = ${s}`, s >= 3 ? 'Risco hemorrágico alto: corrija fatores modificáveis e reavalie com frequência (não é contraindicação isolada).' : 'Risco baixo/moderado.']; } },
  { id: 'wells', nome: 'Wells para TEP', campos: [chk('t', 'Sinais clínicos de TVP (3)', 3), chk('a', 'TEP é o diagnóstico mais provável (3)', 3), chk('f', 'FC > 100 bpm (1,5)', 1.5), chk('i', 'Imobilização ≥3 dias ou cirurgia nas últimas 4 sem. (1,5)', 1.5), chk('p', 'TEP/TVP prévio (1,5)', 1.5), chk('hm', 'Hemoptise (1)', 1), chk('ca', 'Câncer ativo (1)', 1)],
    calc: (v, f) => { const s = f.reduce((a, x) => a + (v[x.id] ? x.pts : 0), 0); return [`Wells = ${s}`, s > 4 ? 'TEP provável (>4): angiotomografia (ou cintilografia). ' : 'TEP improvável (≤4): D-dímero; se negativo, exclui.']; } },
  { id: 'child', nome: 'Child-Pugh', campos: [sel('b', 'Bilirrubina (mg/dL)', [['1', '< 2'], ['2', '2–3'], ['3', '> 3']]), sel('a', 'Albumina (g/dL)', [['1', '> 3,5'], ['2', '2,8–3,5'], ['3', '< 2,8']]), sel('i', 'INR', [['1', '< 1,7'], ['2', '1,7–2,3'], ['3', '> 2,3']]), sel('as', 'Ascite', [['1', 'ausente'], ['2', 'leve / controlada'], ['3', 'moderada–grave']]), sel('e', 'Encefalopatia', [['1', 'ausente'], ['2', 'grau 1–2'], ['3', 'grau 3–4']])],
    calc: v => { const s = ['b', 'a', 'i', 'as', 'e'].reduce((a, k) => a + +v[k], 0); return [`Child-Pugh ${s} — classe ${s <= 6 ? 'A' : s <= 9 ? 'B' : 'C'}`, 'A: 5–6 · B: 7–9 · C: 10–15.']; } },
  { id: 'dpp', nome: 'Idade gestacional e DPP (regra de Naegele)', campos: [{ id: 'dum', label: 'Data da última menstruação', type: 'date' }],
    calc: v => { if (!v.dum) return ['Informe a DUM', '']; const dpp = addDays(v.dum, 280); const dias = diffDays(todayKey(), v.dum); return [`DPP: ${fmtDay(dpp, true)}`, dias >= 0 ? `Idade gestacional hoje: ${Math.floor(dias / 7)} sem + ${dias % 7} d.` : 'DUM no futuro.']; } },
  { id: 'imc', nome: 'IMC', campos: [num('p', 'Peso (kg)'), num('a', 'Altura (m)', { step: 0.01 })], calc: v => { const i = +v.p / (+v.a * +v.a); if (!isFinite(i)) return ['—', '']; const c = i < 18.5 ? 'baixo peso' : i < 25 ? 'eutrofia' : i < 30 ? 'sobrepeso' : i < 35 ? 'obesidade grau I' : i < 40 ? 'obesidade grau II' : 'obesidade grau III'; return [`IMC ${i.toFixed(1)} kg/m²`, c]; } },
  { id: 'cg', nome: 'Clearance de creatinina (Cockcroft-Gault)', campos: [num('i', 'Idade (anos)'), num('p', 'Peso (kg)'), num('c', 'Creatinina (mg/dL)', { step: 0.1 }), chk('f', 'Sexo feminino')], calc: (v) => { let k = (140 - +v.i) * +v.p / (72 * +v.c); if (v.f) k *= 0.85; return isFinite(k) ? [`≈ ${k.toFixed(0)} mL/min`, 'Estimativa para ajuste de doses de fármacos.'] : ['—', '']; } },
  { id: 'nacorr', nome: 'Sódio corrigido pela glicose', campos: [num('na', 'Sódio (mEq/L)'), num('g', 'Glicemia (mg/dL)')], calc: v => { const c = +v.na + 1.6 * (+v.g - 100) / 100; return isFinite(c) ? [`Na corrigido ≈ ${c.toFixed(1)} mEq/L`, 'Fator 1,6 mEq/L para cada 100 mg/dL acima de 100 (usa-se 2,4 em hiperglicemia grave).'] : ['—', '']; } },
  { id: 'cacorr', nome: 'Cálcio corrigido pela albumina', campos: [num('ca', 'Cálcio total (mg/dL)', { step: 0.1 }), num('al', 'Albumina (g/dL)', { step: 0.1 })], calc: v => { const c = +v.ca + 0.8 * (4 - +v.al); return isFinite(c) ? [`Ca corrigido ≈ ${c.toFixed(1)} mg/dL`, ''] : ['—', '']; } },
  { id: 'gap', nome: 'Ânion gap e osmolaridade', campos: [num('na', 'Na (mEq/L)'), num('cl', 'Cl (mEq/L)'), num('hco', 'HCO₃ (mEq/L)'), num('g', 'Glicemia (mg/dL)'), num('u', 'Ureia (mg/dL)')], calc: v => { const g = +v.na - (+v.cl + +v.hco); const o = 2 * +v.na + +v.g / 18 + +v.u / 6; return isFinite(g) ? [`Ânion gap = ${g.toFixed(0)} (normal ≈ 8–12; corrigir pela albumina)`, isFinite(o) ? `Osmolaridade calculada ≈ ${o.toFixed(0)} mOsm/kg` : ''] : ['—', '']; } },
  { id: 'parkland', nome: 'Parkland (queimaduras)', campos: [num('p', 'Peso (kg)'), num('s', '% de superfície corporal queimada (2º/3º grau)')], calc: v => { const t = 4 * +v.p * +v.s; return isFinite(t) ? [`Ringer lactato: ${Math.round(t)} mL em 24 h`, `Metade (${Math.round(t / 2)} mL) nas primeiras 8 h contadas do momento da queimadura; o restante nas 16 h seguintes. Ajuste pela diurese (0,5 mL/kg/h).`] : ['—', '']; } },
];

function calcView(box) {
  clear(box);
  for (const c of CALCS) {
    const vals = {}; const out = h('div', { class: 'muted' }); const res = h('div');
    const upd = () => { const [a, b] = c.calc(vals, c.campos); clear(res); res.append(h('b', null, a), h('div', { class: 'muted small' }, b)); };
    const fields = c.campos.map(f => {
      if (f.type === 'check') return h('label', null, h('input', { type: 'checkbox', onChange: e => { vals[f.id] = e.target.checked; upd(); } }), f.label);
      if (f.type === 'select') { vals[f.id] = f.options[0][0]; return h('label', null, f.label, h('select', { onChange: e => { vals[f.id] = e.target.value; upd(); } }, ...f.options.map(([v, t]) => h('option', { value: v }, t)))); }
      if (f.type === 'date') return h('label', null, f.label, h('input', { type: 'date', onChange: e => { vals[f.id] = e.target.value; upd(); } }));
      return h('label', null, f.label, h('input', { type: 'number', step: f.step || 'any', onInput: e => { vals[f.id] = e.target.value; upd(); } }));
    });
    upd();
    box.append(h('details', { class: 'calc' }, h('summary', null, c.nome), h('div', { class: 'stack', style: { padding: '.6rem 0' } }, ...fields, h('div', { class: 'card flat' }, res))));
  }
}

const GUIA = [
  ['🧠 Recuperação ativa', 'Testar-se vale mais do que reler. Por isso o app te empurra para questões e flashcards logo após a leitura. Se travar numa questão, o esforço de tentar já ajuda a fixar a resposta.'],
  ['🔁 Revisão espaçada', 'Rever um assunto pouco antes de esquecê-lo faz a memória durar muito mais. Cartões usam o algoritmo FSRS; tópicos lidos voltam em 3, 10, 30 e 90 dias (menos em temas de baixa incidência).'],
  ['🔀 Intercalar áreas', 'Misturar áreas e tipos de problema parece mais difícil, mas melhora a capacidade de escolher a conduta certa — que é o que a prova cobra. O plano alterna áreas ao longo do dia.'],
  ['🎯 Priorize o que mais cai, sem abandonar o resto', 'Cada tópico tem um peso de incidência; os de peso 5 vêm primeiro, os de peso baixo ficam para o fim ou para sobras de tempo.'],
  ['❌ Estude seus erros', 'Anote por que errou (lapso, não sabia, confundiu, pegadinha). O padrão dos seus erros diz mais que a nota. Erros viram flashcards com um toque.'],
  ['⏱ Simulados treinam a prova, não só o conteúdo', 'Resistência, ritmo (≈ 3 min/questão), decidir quando chutar e quando pular. Faça sob condições reais e sempre revise no dia seguinte.'],
  ['😴 Sono e pausas', 'Consolidar memória exige sono. Prefira 50 min de foco + 10 de pausa. Estudar bem por 2 h todo dia supera maratonas esporádicas.'],
  ['🔥 Consistência > intensidade', 'Dia ruim? Use “só o essencial” (25 min) e mantenha o hábito. A sequência tem folgas justamente para a vida real.'],
  ['📖 Livro → resumo curto → questão', 'Leia a parte do capítulo, anote em 5–8 linhas o que você não sabia, e responda questões do tema no mesmo dia.'],
  ['🧩 Ensine em voz alta', 'Explicar o tema como se fosse para um interno revela lacunas rapidamente. Use o bloco de notas para escrever essa explicação.'],
];

export default async function ({ root, q }) {
  let tab = q.get('t') || 'curio';
  const ctl = h('div', { style: { margin: '.4rem 0 .8rem' } }), body = h('div');
  root.append(header('Extras', 'Escores, curiosidades, método de estudo e informações de prova.'), ctl, body);
  function draw() {
    clear(ctl); clear(body);
    ctl.append(tabs([['curio', '💡 Curiosidades'], ['calc', '🧮 Escores'], ['guia', '🧠 Método'], ['provas', '🏁 Provas']], tab, t => { tab = t; draw(); }));
    if (tab === 'calc') calcView(body);
    else if (tab === 'guia') body.append(...GUIA.map(([t, x]) => h('div', { class: 'card', style: { marginBottom: '.6rem' } }, h('b', null, t), h('p', { class: 'muted' }, x))));
    else if (tab === 'provas') provas();
    else curios();
  }
  function curios() {
    const kinds = ['Todas', ...new Set(D.curios.map(c => c.k))]; let k = 'Todas';
    const list = h('div', { class: 'stack' }); const barEl = h('div', { class: 'row wrap', style: { marginBottom: '.6rem' } });
    const card = c => h('div', { class: 'curio' }, h('b', null, c.t), h('p', null, c.x), h('span', { class: 'chip' }, c.k));
    const dl = () => { clear(list); D.curios.filter(c => k === 'Todas' || c.k === k).forEach(c => list.append(card(c))); if (!list.children.length) list.append(h('p', { class: 'muted' }, 'Sem itens.')); };
    const db_ = () => { clear(barEl); barEl.append(tabs(kinds.map(x => [x, x]), k, x => { k = x; db_(); dl(); }), h('span', { class: 'sp' }), h('button', { class: 'btn ghost small', onClick: () => { const c = curiosity(); if (c) { clear(list); list.append(card(c)); } } }, '🎲 Surpreenda-me')); };
    body.append(barEl, list); db_(); dl();
  }
  function provas() {
    body.append(h('div', { class: 'card' }, h('h3', null, 'Formatos usados no planejamento'), h('table', null, h('tr', null, h('th', null, 'Perfil'), h('th', null, 'Questões'), h('th', null, 'Alternativas'), h('th', null, 'Duração')), ...Object.values(EXAMS).map(e => h('tr', null, h('td', null, e.nome), h('td', null, e.nq), h('td', null, e.alt), h('td', null, e.horas + ' h')))), h('p', { class: 'muted small' }, 'São padrões usados pelo app para montar simulados e pesos das áreas. Sempre confirme formato, conteúdo programático e datas no edital da instituição que você vai prestar; você pode ajustar tudo em Ajustes.')));
    for (const e of D.exams) body.append(h('div', { class: 'card', style: { marginTop: '.6rem' } }, h('b', null, e.nome), h('p', { class: 'muted' }, e.formato), e.dica ? h('p', null, '💡 ' + e.dica) : null));
  }
  draw();
}
