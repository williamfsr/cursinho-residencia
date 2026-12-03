import { h, clear, fmtMin, uid, norm, todayKey } from '../util.js';
import { D } from '../data.js';
import { S, save, topicCardStats } from '../store.js';
import { cardQueue, allCards } from '../practice.js';
import { runCards } from '../sessions.js';
import { header, empty, btn, modal, toast, bar, chip } from '../ui.js';
import { completeBlock } from '../actions.js';

export default async function ({ root, q }) {
  const tid = +q.get('t') || 0, deck = +q.get('deck') || 0, ahead = q.get('all') === '1';
  let sess = null;
  const cards = allCards();
  if (!cards.length) {
    root.append(header('Flashcards'), empty('🃏', 'Nenhum flashcard ainda', 'Importe o pacote de flashcards em Ajustes → Conteúdo (um arquivo único gerado a partir do seu material) ou crie cartões à mão.',
      h('a', { class: 'btn primary', href: '#/config' }, 'Ir para Ajustes'), btn('Criar cartão', () => newCard(), 'ghost')));
    return;
  }
  const box = h('div');
  const queue = cardQueue({ tid, deck, all: ahead });
  const list = [...queue.due, ...queue.fresh];
  const title = tid ? D.topicById[tid].t : deck ? (D.pack.decks.find(d => d.id === deck)?.name || 'Baralho') : 'Flashcards';
  root.append(header(title, 'Recuperação ativa + repetição espaçada (FSRS): você vê cada cartão perto do momento em que ia esquecê-lo.', btn('＋ Cartão', () => newCard(), 'ghost small')), box);

  if (q.get('go') || tid || deck) start(); else landing();

  function landing() {
    clear(box);
    const used = S.log[todayKey()];
    box.append(h('div', { class: 'cols' },
      h('div', { class: 'card hl' }, h('h3', null, 'Hoje'),
        h('div', { class: 'stats4' }, h('div', { class: 'stat' }, h('b', null, String(queue.due.length)), h('span', null, 'para revisar')), h('div', { class: 'stat' }, h('b', null, String(queue.fresh.length)), h('span', null, `novos (limite ${S.prefs.newCards}/dia)`)), h('div', { class: 'stat' }, h('b', null, String(queue.totalNew)), h('span', null, 'ainda nunca vistos'))),
        h('div', { class: 'row wrap', style: { marginTop: '.8rem' } }, h('button', { class: 'btn primary big', disabled: !list.length, onClick: start }, list.length ? `Começar (${list.length})` : 'Nada para hoje 🎉'),
          h('a', { class: 'btn ghost', href: '#/flashcards?all=1&go=1' }, 'Estudar adiantado'),
          h('button', { class: 'btn ghost', onClick: moreNew }, '＋ Mais novos')),
        h('p', { class: 'muted small' }, 'Dica: faça as revisões antes dos cartões novos e dê preferência ao mesmo horário todo dia. Atalhos: espaço revela, 1–4 avalia.')),
      h('div', { class: 'card' }, h('h3', null, 'Baralhos'), ...D.pack.decks.map(d => {
        const cs = D.cardsByDeck[d.id] || []; const seen = cs.filter(c => S.cards[c.key]?.reps).length; const due = cs.filter(c => S.cards[c.key]?.reps && S.cards[c.key].due <= Date.now()).length;
        return h('a', { class: 'trow', href: '#/flashcards?deck=' + d.id }, h('div', { class: 'tt' }, h('span', null, d.name), h('span', { class: 'inc' }, `${cs.length} cartões · ${seen} vistos`)), due ? h('span', { class: 'chip hot' }, due + ' hoje') : null, h('div', { class: 'pr' }, bar(cs.length ? seen / cs.length : 0)));
      }))));
  }
  function moreNew() { const n = prompt('Quantos cartões novos a mais hoje?', '10'); if (!n) return; S.prefs.newCards += Math.max(0, Math.min(100, +n || 0)); save(); location.reload(); }
  function start() {
    clear(box); sess?.destroy();
    if (!list.length) { box.append(empty('🎉', 'Tudo em dia', 'Não há cartões vencidos nem novos disponíveis neste filtro.', h('a', { class: 'btn primary', href: '#/home' }, 'Início'), h('a', { class: 'btn ghost', href: '#/flashcards?all=1&go=1' }, 'Estudar adiantado'))); return; }
    sess = runCards(box, list, { onFinish: () => { completeBlock(`flash:${todayKey()}`, 0, 15); return h('div', { class: 'row' }, h('a', { class: 'btn primary', href: '#/home' }, 'Voltar ao início'), h('a', { class: 'btn ghost', href: '#/flashcards' }, 'Baralhos')); } });
  }
  function newCard() {
    const qf = h('textarea', { placeholder: 'Pergunta / frente', rows: 3 }), af = h('textarea', { placeholder: 'Resposta / verso', rows: 4 });
    const tsel = h('select', null, h('option', { value: 0 }, '(sem tópico)'), ...D.topics.map(t => h('option', { value: t.id, selected: t.id === tid }, `${t.a} · ${t.t}`)));
    const m = modal(h('div', { class: 'form' }, h('label', null, 'Frente', qf), h('label', null, 'Verso', af), h('label', null, 'Tópico', tsel), h('div', { class: 'row end' }, h('button', { class: 'btn primary', onClick: () => { if (!qf.value.trim()) return; S.myCards.push({ key: 'u:' + uid(), deck: 'u', tid: +tsel.value, q: qf.value.trim(), a: af.value.trim(), qi: [], ai: [], created: Date.now() }); save(); m.close(); toast('Cartão criado', 'Entra como novo na fila.', 'ok'); } }, 'Salvar'))), { title: 'Novo flashcard' });
  }
  return () => sess?.destroy();
}
