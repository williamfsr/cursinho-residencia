import { h, clear, norm, fmtMin } from '../util.js';
import { D } from '../data.js';
import { S, topicRead, topicDone, proficiency, incidence, areaShare, exam } from '../store.js';
import { header, areaChip, bar, tabs, chip } from '../ui.js';

export default async function ({ root, q }) {
  let area = q.get('a') || 'ALL', status = q.get('s') || 'todos', term = '';
  const list = h('div');
  const search = h('input', { type: 'search', placeholder: 'Buscar tópico…', class: 'search', onInput: e => { term = norm(e.target.value); draw(); } });
  const ctl = h('div');
  root.append(header('Edital', 'Todos os tópicos que podem cair, na ordem de importância dentro de cada área. Toque para estudar.'), ctl, search, list);

  function drawCtl() {
    clear(ctl);
    ctl.append(h('div', { class: 'row wrap', style: { marginBottom: '.5rem' } }, tabs([['ALL', 'Todas'], ...D.areas.map(a => [a.id, a.id])], area, a => { area = a; drawCtl(); draw(); })),
      h('div', { class: 'row wrap', style: { marginBottom: '.5rem' } }, tabs([['todos', 'Todos'], ['nao', 'Não lidos'], ['lidos', 'Lidos'], ['fracos', 'Pontos fracos'], ['lacuna', 'Com lacuna']], status, s => { status = s; drawCtl(); draw(); })));
  }
  function draw() {
    clear(list);
    const share = areaShare();
    for (const a of D.areas) {
      if (area !== 'ALL' && area !== a.id) continue;
      let ts = D.topics.filter(t => t.a === a.id);
      if (term) ts = ts.filter(t => norm(t.t + ' ' + t.sub).includes(term));
      if (status === 'nao') ts = ts.filter(t => !topicDone(t.id)); else if (status === 'lidos') ts = ts.filter(t => topicDone(t.id));
      else if (status === 'fracos') ts = ts.filter(t => topicRead(t.id) > 0 && proficiency(t.id) < 0.6); else if (status === 'lacuna') ts = ts.filter(t => t.gap);
      if (!ts.length) continue;
      const all = D.topics.filter(t => t.a === a.id); const rd = all.filter(t => topicDone(t.id)).length;
      const card = h('div', { class: 'card', style: { marginBottom: '1rem' } },
        h('div', { class: 'area-h' }, h('span', { style: { fontSize: '1.6rem' } }, a.ic), h('div', { class: 'nm' }, h('b', null, a.nome), h('span', { class: 'muted small' }, `≈ ${Math.round(share[a.id] * 100)}% da prova · ${rd}/${all.length} lidos`)), h('div', { style: { width: '110px' } }, bar(rd / all.length, a.cor))));
      let sub = '';
      for (const t of ts) {
        if (t.sub !== sub) { sub = t.sub; card.append(h('div', { class: 'sub-h' }, sub)); }
        const pr = proficiency(t.id), rd2 = topicRead(t.id);
        const dots = h('span', { class: 'dots5', title: `Incidência ${t.w}/5` }, ...[1, 2, 3, 4, 5].map(i => h('i', { class: i <= t.w ? 'on' : '' })));
        card.append(h('a', { class: 'trow', href: '#/tema/' + t.id },
          h('span', { style: { width: '1.4rem', textAlign: 'center' } }, rd2 >= 1 ? '✅' : rd2 > 0 ? '🕑' : '○'),
          h('div', { class: 'tt' }, h('span', null, t.t), h('span', { class: 'inc' }, `≈ ${(incidence(t) * exam().nq).toFixed(1).replace('.', ',')} questão/prova · ${fmtMin(t.min)} de leitura${t.gap ? ' · ⚠ lacuna' : ''}`)),
          dots, h('div', { class: 'pr' }, bar(pr, pr > .75 ? 'var(--ok)' : pr > .5 ? 'var(--warn)' : 'var(--bad)'))));
      }
      list.append(card);
    }
    if (!list.children.length) list.append(h('div', { class: 'empty' }, h('p', { class: 'muted' }, 'Nenhum tópico com esse filtro.')));
  }
  drawCtl(); draw();
}
