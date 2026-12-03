import { h, clear, norm, fmtMin } from '../util.js';
import { D } from '../data.js';
import { S, save } from '../store.js';
import { pickQuestions, dueQuestions, lastWrong } from '../practice.js';
import { runQuestions } from '../sessions.js';
import { header, empty, tabs, btn, areaChip, bar } from '../ui.js';
import { completeBlock, setQsDone } from '../actions.js';

let onlyReal = false;
export default async function ({ root, q }) {
  const mode = q.get('mode'); let sess = null;
  const box = h('div');
  root.append(header('Questões', `${D.questions.length.toLocaleString('pt-BR')} questões no banco · as erradas voltam no ritmo do seu desempenho`), box);
  if (!D.questions.length) { box.append(empty('✍️', 'Banco vazio', 'Importe questões em Ajustes → Conteúdo.', h('a', { class: 'btn primary', href: '#/config' }, 'Ajustes'))); return; }
  if (mode) start({ mode, tid: +q.get('t') || 0, area: q.get('a') || '', n: +q.get('n') || 10, blk: q.get('blk') || '' }); else landing();

  function start({ mode, tid, area, n, blk }) {
    clear(box); sess?.destroy();
    const qs = pickQuestions({ mode, tid, area, n, real: onlyReal });
    if (!qs.length) { box.append(empty('🎉', 'Nada para praticar aqui', mode === 'erros' ? 'Você não tem questões vencidas nem erradas pendentes.' : 'Sem questões disponíveis com esse filtro.', h('a', { class: 'btn primary', href: '#/questoes' }, 'Escolher outro modo'))); return; }
    const label = mode === 'tema' ? `Questões: ${D.topicById[tid]?.t}` : mode === 'erros' ? 'Caderno de erros' : mode === 'area' ? `Área: ${D.areaById[area]?.nome}` : mode === 'fav' ? 'Favoritas' : 'Questões mistas';
    box.append(h('p', { class: 'muted' }, label));
    const host = h('div'); box.append(host);
    sess = runQuestions(host, qs, {
      labelDone: label, onFinish: ({ n: nn, ok, mins }) => {
        if (blk) { completeBlock(blk, 0, 20); if (blk.startsWith('qs:')) setQsDone(+blk.split(':')[1]); }
        return h('div', { class: 'row wrap', style: { marginTop: '1rem' } }, h('a', { class: 'btn primary', href: '#/home' }, 'Voltar ao início'), h('a', { class: 'btn ghost', href: '#/questoes' }, 'Mais questões'), tid ? h('a', { class: 'btn ghost', href: '#/tema/' + tid }, 'Voltar ao tema') : null);
      }
    });
  }
  function landing() {
    const due = dueQuestions().length, wr = lastWrong().length, fav = D.questions.filter(x => S.favs[x.id]).length;
    const nSel = h('select', null, ...[5, 10, 15, 20, 30, 50].map(n => h('option', { value: n, selected: n === 10 }, `${n} questões`)));
    const areaSel = h('select', null, ...[...D.areas, ...(D.qByArea.CB?.length ? [D.areaById.CB] : [])].map(a => h('option', { value: a.id }, `${a.nome} (${(D.qByArea[a.id] || []).length.toLocaleString('pt-BR')})`)));
    const realChk = h('input', { type: 'checkbox', checked: onlyReal, onChange: e => { onlyReal = e.target.checked; } });
    const topicSel = h('select', null, ...D.topics.filter(t => (D.qByTopic[t.id] || []).length).map(t => h('option', { value: t.id }, `${t.a} · ${t.t} (${D.qByTopic[t.id].length})`)));
    box.append(h('div', { class: 'cols' },
      h('div', { class: 'card hl' }, h('h3', null, '🧩 Reforço do dia'), h('p', { class: 'muted' }, `${due} questões vencidas · ${wr} já erradas em algum momento`), h('div', { class: 'row wrap' }, btn('Caderno de erros', () => start({ mode: 'erros', n: Math.min(20, Math.max(10, due)) }), 'primary'), btn(`Favoritas (${fav})`, () => start({ mode: 'fav', n: 20 }), 'ghost'))),
      h('div', { class: 'card' }, h('h3', null, 'Montar uma sessão'), h('label', null, 'Quantidade', nSel), D.questions.some(x => x.r) ? h('label', { style: { display: 'flex', gap: '.5rem', alignItems: 'center' } }, realChk, `Só questões de provas anteriores (${D.questions.filter(x => x.r).length.toLocaleString('pt-BR')})`) : null,
        h('label', null, 'Por tema', topicSel), btn('Treinar este tema', () => start({ mode: 'tema', tid: +topicSel.value, n: +nSel.value }), 'ghost'),
        h('label', null, 'Por área', areaSel), btn('Treinar esta área', () => start({ mode: 'area', area: areaSel.value, n: +nSel.value }), 'ghost'),
        h('div', { style: { marginTop: '.6rem' } }, btn('Mistas (só do que já li)', () => start({ mode: 'lidos', n: +nSel.value }), 'ghost'), ' ', btn('Totalmente mistas', () => start({ mode: 'misto', n: +nSel.value }), 'ghost')))));
    box.append(h('div', { class: 'card' }, h('h3', null, 'Desempenho por área'), ...D.areas.map(a => { const x = S.areaQ[a.id] || { n: 0, c: 0 }; const tot = (D.qByArea[a.id] || []).length; return h('div', { class: 'row', style: { margin: '.4rem 0' } }, h('span', { style: { width: '8rem' } }, a.nome), h('div', { class: 'sp' }, bar(x.n ? x.c / x.n : 0, a.cor)), h('span', { class: 'muted small', style: { width: '9rem', textAlign: 'right' } }, `${x.n ? Math.round(100 * x.c / x.n) : 0}% · ${x.n} resp. · ${tot} no banco`)); })));
  }
  return () => sess?.destroy();
}
