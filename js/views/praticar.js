import { h } from '../util.js';
import { D } from '../data.js';
import { S } from '../store.js';
import { cardQueue, dueQuestions } from '../practice.js';
import { header } from '../ui.js';

export default async function ({ root }) {
  const dc = cardQueue(); const dq = dueQuestions().length;
  const tile = (href, ic, t, sub, hot) => h('a', { class: 'card tile' + (hot ? '' : ''), href, style: { alignItems: 'flex-start', textAlign: 'left', color: 'inherit', borderColor: hot ? 'var(--accent)' : '' } }, h('span', { class: 'big' }, ic), h('b', null, t), h('span', { class: 'muted small', style: { fontWeight: 400 } }, sub));
  root.append(header('Praticar', 'Recuperar da memória é o que mais fixa. Escolha como.'),
    h('div', { class: 'grid2', style: { gridTemplateColumns: 'repeat(auto-fit,minmax(230px,1fr))' } },
      tile('#/flashcards', '🃏', 'Flashcards', D.pack ? `${dc.due.length} para revisar · ${dc.fresh.length} novos` : 'Importe o pacote em Ajustes', dc.due.length > 0),
      tile('#/questoes', '✍️', 'Questões', `${D.questions.length} no banco · ${dq} vencidas`, dq > 0),
      tile('#/questoes?mode=erros&n=15', '🧩', 'Caderno de erros', 'Questões que você errou ou que estão para esquecer', false),
      tile('#/simulados', '📝', 'Simulados', `${S.sims.length + S.ext.length} feitos · cronometrados, por perfil de prova`, false),
      tile('#/simulados?ext=1', '📄', 'Simulado externo', 'Lance o resultado de uma prova feita em papel/PDF', false),
      tile('#/extras', '🧮', 'Calculadoras e escores', 'Glasgow, CURB-65, CHA₂DS₂-VASc, DPP…', false)));
}
