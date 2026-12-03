// Motor de prática: seleção de questões, componente de questão e de flashcard ------
import { D, imgUrl, qimgUrl } from './data.js';
import { S, recordQuestion, logAct, save, incidence, topicRead, tp } from './store.js';
import { review as fsrsReview, preview as fsrsPreview, retrievability } from './fsrs.js';
import { h, md, shuffle, clock, norm, uid, todayKey } from './util.js';
import { areaChip, toast, modal } from './ui.js';

const ALT = 'ABCDE';
export const ERR_WHY = { lapso: 'Lapso de atenção', nao_sabia: 'Não sabia o conteúdo', confundi: 'Confundi conceitos', pegadinha: 'Caí na pegadinha / enunciado', chute: 'Chute' };

// ---------------- seleção --------------------------------------------------------
function tier(q) {
  const s = S.qs[q.id];
  if (!s || !s.n) return 0;                       // nunca feita
  if (s.fs && s.fs.due <= clock.now()) return 1;   // vencida (errada ou reforço)
  return 2 + Math.min(5, s.n) / 10;               // já feita
}
function order(list, rnd = Math.random) { // nunca feitas → vencidas → feitas há mais tempo
  const g = {}; for (const q of list) (g[Math.floor(tier(q) * 10)] ||= []).push(q);
  return Object.keys(g).map(Number).sort((a, b) => a - b).flatMap(k => shuffle(g[k], rnd));
}
export function dueQuestions() { return D.questions.filter(q => { const s = S.qs[q.id]; return s?.fs && s.fs.due <= clock.now() + 10 * 36e5; }).sort((a, b) => S.qs[a.id].fs.due - S.qs[b.id].fs.due); }
export function lastWrong() { return D.questions.filter(q => { const s = S.qs[q.id]; return s && s.n && s.c < s.n; }); }

export function pickQuestions({ mode = 'misto', tid = 0, area = '', n = 10, exclude = new Set(), real = false }) {
  const okq = q => (!real || q.r) && q.a !== 'CB';          // "real": só questões de provas anteriores; ciclo básico fica de fora das sessões mistas
  let pool = [];
  if (mode === 'tema' && tid) {
    const own = (D.qByTopic[tid] || []).filter(q => !real || q.r);
    pool = order(own);
    if (pool.length < n) { const t = D.topicById[tid]; const sub = D.topics.filter(x => x.a === t.a && x.sub === t.sub && x.id !== tid).flatMap(x => D.qByTopic[x.id] || []).filter(q => !real || q.r); pool = pool.concat(order(sub)); }
    if (pool.length < n) { const have = new Set(pool.map(q => q.id)); pool = pool.concat(order((D.qByArea[D.topicById[tid].a] || []).filter(q => !have.has(q.id) && (!real || q.r)))); }
  } else if (mode === 'erros') {
    const due = dueQuestions(); const dset = new Set(due.map(q => q.id)); const wr = lastWrong().filter(q => !dset.has(q.id));
    pool = due.concat(shuffle(wr));
  } else if (mode === 'area' && area) pool = order((D.qByArea[area] || []).filter(q => !real || q.r));
  else if (mode === 'fav') pool = D.questions.filter(q => S.favs[q.id]);
  else if (mode === 'lidos') pool = order(D.questions.filter(q => okq(q) && (!q.t || topicRead(q.t) > 0)));
  else pool = order(D.questions.filter(okq));
  const seen = new Set(); const out = [];
  for (const q of pool) { if (seen.has(q.id) || exclude.has(q.id)) continue; seen.add(q.id); out.push(q); if (out.length >= n) break; }
  return out;
}

// simulado: distribui por área segundo o perfil da prova (real=true: só questões de provas anteriores)
export function pickSimulado(n, pesos, { real = false } = {}) {
  const tot = Object.values(pesos).reduce((a, b) => a + b, 0);
  const out = []; const used = new Set();
  const areas = Object.keys(pesos).filter(a => pesos[a] > 0);
  const quota = Object.fromEntries(areas.map(a => [a, Math.round(n * pesos[a] / tot)]));
  let diff = n - Object.values(quota).reduce((a, b) => a + b, 0); let i = 0;
  while (diff !== 0) { const a = areas[i++ % areas.length]; quota[a] += diff > 0 ? 1 : -1; diff += diff > 0 ? -1 : 1; }
  const pool = a => (D.qByArea[a] || []).filter(q => !real || q.r);
  for (const a of areas) for (const q of order(pool(a)).slice(0, quota[a])) { out.push(q); used.add(q.id); }
  if (out.length < n) for (const q of order(D.questions.filter(q => q.a !== 'CB' && (!real || q.r)))) { if (!used.has(q.id)) { out.push(q); used.add(q.id); if (out.length >= n) break; } }
  return shuffle(out).slice(0, n);
}

// ---------------- componente de questão -------------------------------------------
export function qFigures(q) {
  if (!q.im?.length) return null;
  const figs = h('div', { class: 'q-imgs' });
  (async () => { for (const n of q.im) { const u = await qimgUrl(n); if (u) figs.append(h('img', { src: u, alt: 'Figura da questão', draggable: 'false', onClick: e => e.currentTarget.classList.toggle('zoom') })); } if (!figs.children.length) figs.append(h('p', { class: 'muted small' }, '🖼 A figura desta questão não está neste aparelho — importe o pacote de imagens em Ajustes → Conteúdo.')); })();
  return figs;
}
export function questionCard(q, { idx = 0, total = 0, mode = 'treino', chosen = null, flagged = false, onSelect, onAnswer, onNext, onFlag, locked = false } = {}) {
  const wrap = h('div', { class: 'qcard' });
  let sel = chosen, done = false, t0 = performance.now(), guess = false;
  const head = h('div', { class: 'q-head' }, areaChip(q.a), q.t && D.topicById[q.t] ? h('a', { class: 'chip', href: `#/tema/${q.t}` }, D.topicById[q.t].t) : null,
    h('span', { class: 'muted small' }, total ? `Questão ${idx + 1}/${total}` : ''), q.src ? h('span', { class: 'chip' }, q.src) : null,
    h('span', { class: 'sp' }),
    mode === 'prova' ? h('button', { class: 'icon' + (flagged ? ' on' : ''), title: 'Marcar para revisar', onClick: e => { flagged = !flagged; e.currentTarget.classList.toggle('on', flagged); onFlag && onFlag(flagged); } }, '⚑') : null,
    mode === 'treino' ? h('button', { class: 'icon' + (S.favs[q.id] ? ' on' : ''), title: 'Favoritar', onClick: e => { S.favs[q.id] = !S.favs[q.id]; if (!S.favs[q.id]) delete S.favs[q.id]; e.currentTarget.classList.toggle('on', !!S.favs[q.id]); save(); } }, '★') : null);
  const stem = h('div', { class: 'q-stem', html: md(q.q) });
  const figs = qFigures(q);
  const opts = h('div', { class: 'q-opts', role: 'radiogroup' });
  const btns = q.o.map((txt, i) => {
    const b = h('button', { class: 'opt' + (sel === i ? ' sel' : ''), role: 'radio', 'aria-checked': sel === i ? 'true' : 'false', 'data-i': i, onClick: () => choose(i) },
      h('span', { class: 'letter' }, ALT[i]), h('span', { class: 'txt', html: md(txt) }));
    return b;
  });
  btns.forEach(b => opts.append(b));
  const fb = h('div', { class: 'q-fb' });
  const actions = h('div', { class: 'q-actions' });
  const guessBtn = h('button', { class: 'btn ghost small', onClick: e => { guess = !guess; e.currentTarget.classList.toggle('on', guess); } }, '🎲 Chutei');
  const confirm = h('button', { class: 'btn primary', disabled: sel == null, onClick: () => submit() }, 'Responder');
  if (mode === 'treino') actions.append(guessBtn, h('span', { class: 'sp' }), confirm); else if (mode === 'prova') { }
  function choose(i) {
    if (done || locked) return; sel = i;
    btns.forEach((b, k) => { b.classList.toggle('sel', k === i); b.setAttribute('aria-checked', k === i ? 'true' : 'false'); });
    confirm.disabled = false;
    onSelect && onSelect(i);
    if (mode === 'treino' && S.prefs.quickAnswer) submit();
  }
  function submit() {
    if (done || sel == null) return; done = true;
    const secs = (performance.now() - t0) / 1000;
    const ok = recordQuestion(q, sel, secs, { guess });
    btns.forEach((b, k) => { b.disabled = true; b.classList.toggle('ok', k === q.c); b.classList.toggle('bad', k === sel && k !== q.c); });
    const why = ok ? null : h('select', { class: 'why', onChange: e => { S.errWhy[q.id] = e.target.value; save(); } }, h('option', { value: '' }, 'Por que errei? (opcional)'), ...Object.entries(ERR_WHY).map(([k, v]) => h('option', { value: k }, v)));
    fb.append(h('div', { class: 'fb-h ' + (ok ? 'ok' : 'bad') }, ok ? '✔ Correto!' : `✖ Resposta certa: ${ALT[q.c]}`),
      h('div', { class: 'fb-b', html: md(q.e || '*Esta questão não tem comentário do professor no banco.* Releia o tema (botão abaixo) e, se errou, crie um flashcard.') }),
      h('div', { class: 'row wrap' }, why,
        q.t ? h('a', { class: 'btn ghost small', href: `#/tema/${q.t}` }, '📖 Estudar este tema') : null,
        h('button', { class: 'btn ghost small', onClick: () => makeCardFromQ(q) }, '🃏 Virar flashcard')));
    actions.innerHTML = ''; actions.append(h('span', { class: 'sp' }), h('button', { class: 'btn primary', id: 'q-next', onClick: () => onNext && onNext() }, 'Próxima →'));
    save();
    onAnswer && onAnswer({ ok, chosen: sel, secs, guess });
    setTimeout(() => document.getElementById('q-next')?.focus(), 30);
  }
  wrap.append(head, stem, ...(figs ? [figs] : []), opts, fb, actions);
  wrap._submit = submit; wrap._choose = choose; wrap._done = () => done;
  return wrap;
}

export function makeCardFromQ(q) {
  const key = 'u:' + uid();
  const correct = q.o[q.c];
  S.myCards.push({ key, deck: 'u', tid: q.t || 0, q: q.q.length > 600 ? q.q.slice(0, 600) + '…' : q.q, a: `**${ALT[q.c]}) ${correct}**\n\n${q.e || ''}`, qi: [], ai: [], created: clock.now() });
  save(); toast('Flashcard criado', 'Entra na fila de novos cartões.', 'info');
}

// ---------------- flashcards -------------------------------------------------------
export function allCards() { return (D.pack ? D.pack.cards : []).concat(S.myCards.map(c => ({ ...c, deckName: 'Meus cartões', disc: 'Meus' }))); }
export function cardByKey(k) { return D.cardIndex[k] || S.myCards.find(c => c.key === k); }
export function endOfToday() { const d = new Date(clock.now()); d.setHours(23, 59, 59, 999); return d.getTime(); }

export function cardQueue({ tid = 0, deck = 0, limitNew = null, includeNew = true, all = false } = {}) {
  const now = clock.now(); let cards = allCards();
  if (tid) { const t = D.topicById[tid]; const set = new Set(t.decks || []); cards = cards.filter(c => set.has(c.deck) || c.tid === tid); }
  if (deck) cards = cards.filter(c => c.deck === deck);
  const lim = endOfToday();
  const due = [], nw = [];
  for (const c of cards) { const st = S.cards[c.key]; if (st && st.reps) { if (all || st.due <= lim) due.push([c, st]); } else nw.push(c); }
  due.sort((a, b) => a[1].due - b[1].due);
  const L = S.log[todayKey()]; const introduced = L?.nw || 0;
  const cap = limitNew != null ? limitNew : Math.max(0, S.prefs.newCards - introduced);
  // novos: tópicos mais incidentes e já lidos primeiro; intercala decks
  const score = c => { const ts = D.deckTopics[c.deck] || []; if (c.tid) ts.push(c.tid); const best = Math.max(0, ...ts.map(id => incidence(D.topicById[id]) * (1 + 2 * topicRead(id)))); return best; };
  const byDeck = {}; for (const c of nw) (byDeck[c.deck] ||= []).push(c);
  const decks = Object.keys(byDeck).sort((a, b) => score(byDeck[b][0]) - score(byDeck[a][0]));
  const mix = []; let more = true; let r = 0;
  while (more && mix.length < cap) { more = false; for (const d of decks) { if (byDeck[d][r]) { mix.push(byDeck[d][r]); more = true; if (mix.length >= cap) break; } } r++; }
  return { due: due.map(x => x[0]), fresh: includeNew ? mix : [], totalNew: nw.length };
}

export function rateCard(card, rating) {
  const prev = S.cards[card.key];
  const next = fsrsReview(prev, rating, clock.now(), S.prefs.ret);
  S.cards[card.key] = next;
  const isNew = !prev || !prev.reps;
  const L = (S.log[todayKey()] ||= { min: 0, q: 0, qc: 0, cards: 0, xp: 0, blocks: [], read: [] });
  if (isNew) L.nw = (L.nw || 0) + 1;
  logAct({ cards: 1, min: 0.4, xp: rating === 1 ? 0 : 1 });
  return { prev, next, isNew };
}
export const undoCard = (card, prev) => { if (prev) S.cards[card.key] = prev; else delete S.cards[card.key]; const L = S.log[todayKey()]; if (L) { L.cards = Math.max(0, L.cards - 1); if (!prev || !prev.reps) L.nw = Math.max(0, (L.nw || 1) - 1); } save(); };

export function cardView(card, { revealed = false, onReveal, onRate, state }) {
  const wrap = h('div', { class: 'fcard' + (revealed ? ' rev' : '') });
  const imgs = async (names, into) => { for (const n of names || []) { const u = await imgUrl(n); if (u) into.append(h('img', { src: u, alt: 'figura do cartão', draggable: 'false', onContextmenu: e => e.preventDefault() })); } };
  const front = h('div', { class: 'face front' }, h('div', { class: 'f-meta' }, h('span', { class: 'chip' }, card.deckName || ''), card.page ? h('span', { class: 'muted small' }, `#${card.page}`) : null),
    h('div', { class: 'f-text', html: md(card.q) }), h('div', { class: 'f-imgs' }));
  imgs(card.qi, front.querySelector('.f-imgs'));
  const back = h('div', { class: 'face back' }, h('div', { class: 'f-text a', html: md(card.a || '(resposta somente na imagem)') }), h('div', { class: 'f-imgs' }));
  imgs(card.ai, back.querySelector('.f-imgs'));
  wrap.append(front); if (revealed) wrap.append(h('hr'), back);
  return wrap;
}

// ---------------- notas por tópico (compartilhado) ---------------------------------
export { norm };
