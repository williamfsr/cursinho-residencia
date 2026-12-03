// Revisão guiada de um tópico: fichas → questões → autoavaliação -----------------
import { h, clear } from '../util.js';
import { D } from '../data.js';
import { S, tp } from '../store.js';
import { cardQueue, pickQuestions } from '../practice.js';
import { runCards, runQuestions } from '../sessions.js';
import { finishReview } from '../actions.js';
import { header } from '../ui.js';
import { toast } from '../ui.js';

export default async function ({ root, args }) {
  const id = +args[0]; const t = D.topicById[id]; if (!t) { location.hash = '#/edital'; return; }
  const box = h('div'); let sess = null;
  root.append(header('Revisão guiada', t.t), h('p', { class: 'muted' }, 'Passo a passo curto: fichas do tema, depois algumas questões, depois uma autoavaliação que ajusta o intervalo da próxima revisão.'), box);
  const cq = cardQueue({ tid: id, limitNew: 6 }); const cards = [...cq.due, ...cq.fresh].slice(0, 14);
  const qs = pickQuestions({ mode: 'tema', tid: id, n: 6 });
  const steps = [];
  if (cards.length) steps.push('cards'); if (qs.length) steps.push('qs'); steps.push('rate');
  let k = 0;
  function nextStep() {
    clear(box); sess?.destroy(); const s = steps[k++];
    const prog = h('p', { class: 'muted small' }, `Etapa ${k}/${steps.length}`); box.append(prog);
    const host = h('div'); box.append(host);
    if (s === 'cards') sess = runCards(host, cards, { labelDone: 'Fichas revisadas', onFinish: () => h('button', { class: 'btn primary', onClick: nextStep }, 'Continuar →') });
    else if (s === 'qs') sess = runQuestions(host, qs, { labelDone: 'Questões concluídas', onFinish: () => h('button', { class: 'btn primary', onClick: nextStep }, 'Continuar →') });
    else host.append(h('div', { class: 'card' }, h('h2', null, 'Como foi essa revisão?'), h('p', { class: 'muted' }, 'Seja honesto: o intervalo da próxima revisão depende disso.'),
      h('div', { class: 'rates', style: { gridTemplateColumns: 'repeat(3,1fr)' } },
        h('button', { class: 'r1', onClick: () => done(1) }, 'Difícil', h('small', null, 'revejo logo')), h('button', { class: 'r3', onClick: () => done(2) }, 'Ok', h('small', null, 'segue o plano')), h('button', { class: 'r4', onClick: () => done(3) }, 'Fácil', h('small', null, 'espaço mais')))));
  }
  function done(q) { finishReview(id, q); toast('Revisão registrada', 'A próxima já foi agendada.', 'ok'); location.hash = '#/home'; }
  nextStep();
  return () => sess?.destroy();
}
