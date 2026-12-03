// Sessões reutilizáveis: rodar uma fila de flashcards ou de questões -----------------
import { h, clear, fmtMin, fmtDur, pct, clock, md } from './util.js';
import { S, logAct, save } from './store.js';
import { preview as fsrsPreview } from './fsrs.js';
import { cardView, rateCard, undoCard, questionCard } from './practice.js';
import { D, hydrate } from './data.js';
import { bar, areaChip } from './ui.js';

export function runCards(box, cards, { onFinish, labelDone = 'Sessão concluída' } = {}) {
  let queue = cards.slice(); const total = cards.length; let done = 0, revealed = false, hist = [], again = 0, good = 0; const t0 = performance.now();
  function key(e) {
    if (e.target.closest?.('input,textarea,select')) return;
    if (!queue.length) return;
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!revealed) { revealed = true; render(); } }
    else if (revealed && ['1', '2', '3', '4'].includes(e.key)) rate(+e.key);
    else if (e.key === 'z' && (e.ctrlKey || e.metaKey)) undo();
  }
  document.addEventListener('keydown', key);
  function rate(r) {
    const c = queue[0]; const res = rateCard(c, r); hist.push({ c, prev: res.prev, r, wasDone: r !== 1 });
    queue.shift(); if (r === 1) { again++; queue.splice(Math.min(queue.length, 3), 0, c); } else { done++; good++; }
    revealed = false; render();
  }
  function undo() {
    const last = hist.pop(); if (!last) return;
    undoCard(last.c, last.prev);
    if (last.r === 1) { again--; const i = queue.indexOf(last.c); if (i >= 0) queue.splice(i, 1); } else { done--; good--; }
    queue.unshift(last.c); revealed = false; render();
  }
  function render() {
    clear(box);
    if (!queue.length) { finish(); return; }
    const c = queue[0]; const st = S.cards[c.key]; const isNew = !st || !st.reps;
    box.append(h('div', { class: 'row', style: { marginBottom: '.6rem' } }, h('div', { class: 'sp' }, bar(done / total)), h('span', { class: 'muted small' }, `${done}/${total}`), isNew ? h('span', { class: 'chip hot' }, 'novo') : h('span', { class: 'chip' }, 'revisão'), hist.length ? h('button', { class: 'btn ghost small', onClick: undo, title: 'Ctrl+Z' }, '↶') : null));
    const cv = cardView(c, { revealed });
    cv.addEventListener('click', () => { if (!revealed) { revealed = true; render(); } });
    box.append(cv);
    if (!revealed) box.append(h('div', { class: 'row center', style: { marginTop: '.8rem' } }, h('button', { class: 'btn primary big', onClick: () => { revealed = true; render(); } }, 'Mostrar resposta'), h('span', { class: 'muted small' }, 'espaço')));
    else {
      const pv = fsrsPreview(st, clock.now(), S.prefs.ret); const lab = ['Errei', 'Difícil', 'Bom', 'Fácil'];
      box.append(h('div', { class: 'rates' }, ...[1, 2, 3, 4].map(r => h('button', { class: 'r' + r, onClick: () => rate(r) }, lab[r - 1], h('small', null, pv[r - 1] + ' · ' + r)))));
    }
  }
  function finish() {
    document.removeEventListener('keydown', key);
    const mins = (performance.now() - t0) / 60000;
    clear(box);
    box.append(h('div', { class: 'card' }, h('h2', null, '🎉 ' + labelDone), h('p', null, `${total} cartões revisados em ${fmtMin(Math.max(1, mins))}. ${again ? `${again} vez(es) você errou e o cartão voltou à fila — é o esforço que fixa.` : 'Sem erros nesta sessão.'}`), onFinish ? onFinish({ total, again, mins }) : null));
  }
  render();
  return { destroy() { document.removeEventListener('keydown', key); } };
}

export function runQuestions(box, qs0, { onFinish, mode = 'treino', labelDone = 'Sessão de questões concluída' } = {}) {
  let qs = qs0, dead = false; let i = 0, ok = 0; const res = []; const t0 = performance.now(); let tq = performance.now();
  function key(e) {
    if (e.target.closest?.('input,textarea,select')) return;
    const card = box.querySelector('.qcard'); if (!card) return;
    if ('abcde'.includes(e.key.toLowerCase()) && e.key.length === 1 && !card._done()) { const k = 'abcde'.indexOf(e.key.toLowerCase()); if (k < qs[i].o.length) card._choose(k); }
    else if (['1', '2', '3', '4', '5'].includes(e.key) && !card._done()) { const k = +e.key - 1; if (k < qs[i].o.length) card._choose(k); }
    else if (e.key === 'Enter') { e.preventDefault(); if (!card._done()) card._submit(); else next(); }
  }
  document.addEventListener('keydown', key);
  function next() { i++; render(); }
  function render() {
    clear(box);
    if (i >= qs.length) { finish(); return; }
    const q = qs[i];
    box.append(h('div', { class: 'row', style: { marginBottom: '.6rem' } }, h('div', { class: 'sp' }, bar(i / qs.length)), h('span', { class: 'muted small' }, `${i}/${qs.length}`)));
    const qc = questionCard(q, { idx: i, total: qs.length, mode, onNext: next, onAnswer: r => { res.push({ q, ...r }); if (r.ok) ok++; logAct({ q: 1, qc: r.ok ? 1 : 0, min: Math.min(8, r.secs / 60), xp: r.ok ? 4 : 1 }); } });
    box.append(qc); tq = performance.now();
  }
  function finish() {
    document.removeEventListener('keydown', key);
    const mins = (performance.now() - t0) / 60000; const n = res.length;
    clear(box);
    const wrong = res.filter(r => !r.ok);
    const card = h('div', { class: 'card' }, h('h2', null, '🏁 ' + labelDone),
      h('div', { class: 'stats4' }, h('div', { class: 'stat' }, h('b', null, `${pct(ok, n)}%`), h('span', null, `${ok}/${n} acertos`)), h('div', { class: 'stat' }, h('b', null, fmtMin(Math.max(1, mins))), h('span', null, 'tempo total')), h('div', { class: 'stat' }, h('b', null, fmtDur(n ? res.reduce((a, r) => a + r.secs, 0) / n : 0)), h('span', null, 'média por questão'))));
    if (wrong.length) card.append(h('h3', { style: { marginTop: '1rem' } }, 'Para rever'), ...wrong.map(r => h('details', null, h('summary', null, areaChip(r.q.a), ' ', (r.q.q.length > 90 ? r.q.q.slice(0, 90) + '…' : r.q.q)), h('div', { html: md(r.q.e || '') }), r.q.t ? h('a', { class: 'btn ghost small', href: '#/tema/' + r.q.t }, 'Estudar o tema') : null)));
    else if (n) card.append(h('p', { class: 'ok' }, 'Sem erros. Excelente!'));
    if (onFinish) card.append(onFinish({ n, ok, mins, res }));
    box.append(card);
  }
  box.append(h('p', { class: 'muted' }, 'Carregando questões…'));
  hydrate(qs0).then(list => { if (dead) return; qs = list; render(); }).catch(e => { if (!dead) { clear(box); box.append(h('p', { class: 'bad' }, 'Não consegui abrir as questões: ' + (e.message || e))); } });
  return { destroy() { dead = true; document.removeEventListener('keydown', key); } };
}
