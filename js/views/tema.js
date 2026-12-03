import { h, clear, fmtMin, debounce, relDays, fmtDay, diffDays, todayKey } from '../util.js';
import { D, cardsOfTopic } from '../data.js';
import { db } from '../db.js';
import { S, tp, topicRead, proficiency, incidence, topicCardStats, save, exam } from '../store.js';
import { completePart, undoPart, markKnown } from '../actions.js';
import { header, areaChip, bar, ring, chip, toast } from '../ui.js';
import { readRoute, REV_STAGES } from '../planner.js';
import { haveBook } from '../pdf.js';

export default async function ({ root, args }) {
  const id = +args[0]; const t = D.topicById[id];
  if (!t) { root.append(h('div', { class: 'empty' }, h('h3', null, 'Tópico não encontrado'), h('a', { class: 'btn primary', href: '#/edital' }, 'Edital'))); return; }
  const p = tp(id); const a = D.areaById[t.a];
  const cs = topicCardStats(id); const nq = (D.qByTopic[id] || []).length;
  const pr = proficiency(id); const rd = topicRead(id);
  const nextPart = t.parts.findIndex((_, i) => !p.parts[i]);
  const have = {}; for (const r of t.refs) have[r.b] = await haveBook(r.b);

  const v = h('div', { class: 'stack' });
  v.append(h('div', { class: 'page-h' }, h('div', null, h('div', { class: 'row wrap' }, areaChip(t.a), h('span', { class: 'chip' }, t.sub), h('span', { class: 'chip hot' }, `incidência ${t.w}/5 · ≈ ${(incidence(t) * exam().nq).toFixed(1).replace('.', ',')} questão/prova`)), h('h1', null, t.t)),
    h('div', { class: 'row' }, ring(pr, 64, Math.round(pr * 100) + '%', pr > .75 ? 'var(--ok)' : pr > .5 ? 'var(--warn)' : 'var(--bad)'))));
  if (t.gap) v.append(h('div', { class: 'banner warn' }, h('span', null, '⚠️'), h('div', null, t.gap, cs.n ? ` Os ${cs.n} flashcards deste tema ainda cobrem o conteúdo.` : '')));

  // estudar
  const study = h('div', { class: 'card hl' });
  study.append(h('h3', null, '📖 Estudar pelo livro'));
  const r0 = t.refs[0];
  if (!have[r0.b]) study.append(h('div', { class: 'banner warn' }, h('span', null, '📚'), h('div', null, `Importe o PDF “${D.bookById[r0.b].short}” na `, h('a', { href: '#/biblioteca' }, 'Biblioteca'), ' para abrir direto no capítulo.')));
  for (let i = 0; i < t.parts.length; i++) {
    const [a1, b1] = t.parts[i]; const done = !!p.parts[i];
    study.append(h('div', { class: 'part' + (done ? ' done' : '') }, h('div', { class: 'n' }, done ? '✓' : String(i + 1)), h('div', { class: 'sp' }, h('b', null, `${D.bookById[r0.b].short} — p. ${a1}–${b1}`), h('div', { class: 'muted small' }, `${r0.l}${t.parts.length > 1 ? ` · parte ${i + 1}/${t.parts.length}` : ''}`)),
      h('a', { class: 'btn ' + (i === nextPart ? 'primary' : 'ghost') + ' small', href: readRoute(t, i) }, done ? 'Reler' : 'Ler'),
      h('button', { class: 'btn ghost small', title: done ? 'Desmarcar' : 'Marcar como lida', onClick: () => { done ? undoPart(id, i) : completePart(id, i, null); location.reload(); } }, done ? '↺' : '✓')));
  }
  study.append(h('div', { class: 'row wrap', style: { marginTop: '.6rem' } },
    p.skip ? h('button', { class: 'btn ghost small', onClick: () => { markKnown(id, false); location.reload(); } }, 'Voltar a incluir no plano') : h('button', { class: 'btn ghost small', onClick: () => { markKnown(id, true); location.reload(); } }, 'Já domino — pular no plano')));
  v.append(study);

  // referências extras
  if (t.refs.length > 1) {
    v.append(h('div', { class: 'card' }, h('h3', null, 'Leituras complementares'), h('div', { class: 'refs' }, ...t.refs.slice(1).map(r => h('a', { href: `#/leitor?b=${r.b}&p=${r.p}&e=${r.e}&t=${id}` }, h('span', null, `${D.bookById[r.b].short} · ${r.l}`), h('span', { class: 'muted' }, `p. ${r.p}–${r.e}`))))));
  }

  // prática
  const prac = h('div', { class: 'card' }, h('h3', null, '🎯 Fixar'),
    h('div', { class: 'row wrap' },
      h('a', { class: 'btn ' + (rd >= 1 ? 'primary' : 'ghost'), href: `#/questoes?mode=tema&t=${id}&n=10&blk=qs:${id}` }, `✍️ Questões${nq ? ` (${nq} no banco)` : ''}`),
      cs.n ? h('a', { class: 'btn ghost', href: `#/flashcards?t=${id}` }, `🃏 Flashcards (${cs.n}${cs.due ? `, ${cs.due} p/ hoje` : ''})`) : h('span', { class: 'muted small' }, D.pack ? 'Sem flashcards deste tema no pacote.' : 'Importe o pacote de flashcards em Ajustes.'),
      p.rev ? h('a', { class: 'btn ghost', href: `#/revisao/${id}` }, '🔁 Revisão guiada') : null));
  if (p.qa.n) prac.append(h('p', { class: 'muted small' }, `Questões deste tema: ${p.qa.c}/${p.qa.n} acertos (${Math.round(100 * p.qa.c / p.qa.n)}%).`));
  if (p.rev) prac.append(h('p', { class: 'muted small' }, `Próxima revisão: ${fmtDay(p.rev.due, true)} · etapa ${p.rev.stage + 1}/${REV_STAGES(t.w).length}.`));
  else if (rd >= 1) prac.append(h('p', { class: 'muted small' }, 'Marcado como dominado — sem revisões programadas.'));
  v.append(prac);

  // anotações
  const note = h('textarea', { class: 'notepad', placeholder: 'Suas anotações deste tema (macetes, tabelas, dúvidas). Salva sozinho.', style: { minHeight: '160px' } });
  const status = h('small', { class: 'muted' });
  const key = 't:' + id;
  const cur = await db.get('notes', key); note.value = cur?.text || '';
  const saveN = debounce(async () => { await db.set('notes', key, { text: note.value, ts: Date.now(), tid: id, label: t.t }); status.textContent = 'salvo ✓'; }, 500);
  note.addEventListener('input', () => { status.textContent = 'salvando…'; saveN(); });
  v.append(h('div', { class: 'card' }, h('h3', null, '📝 Bloco de notas'), note, h('div', { class: 'row end' }, status)));

  // vizinhos
  const idx = D.topics.findIndex(x => x.id === id);
  v.append(h('div', { class: 'row' }, idx > 0 ? h('a', { class: 'btn ghost small', href: '#/tema/' + D.topics[idx - 1].id }, '‹ ' + D.topics[idx - 1].t.slice(0, 34)) : null, h('span', { class: 'sp' }), idx < D.topics.length - 1 ? h('a', { class: 'btn ghost small', href: '#/tema/' + D.topics[idx + 1].id }, D.topics[idx + 1].t.slice(0, 34) + ' ›') : null));
  root.append(v);
}
