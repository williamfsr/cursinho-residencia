import { h, clear, download, pickFile, todayKey, fmtDay, clock, norm, fmtMin, uid } from '../util.js';
import { getTheme, setTheme, keepTheme, isKept } from '../theme.js';
import { D, importPack, importLivros, removeLivros, setQuestions, importBank, importBankImages, removeBank } from '../data.js';
import { db } from '../db.js';
import { S, save, saveNow, EXAMS, exportBackup, importBackup, resetAll } from '../store.js';
import { setPin } from '../main.js';
import { header, toast, confirmDlg, btn, modal, tabs } from '../ui.js';
import * as SS from '../streamsrv.js';

// parser do formato de texto para importar questões
export function parseQuestions(text) {
  const out = []; const blocks = text.split(/\n(?=@\s)/);
  for (const b of blocks) {
    const lines = b.trim().split(/\n/); if (!lines[0].startsWith('@')) continue;
    const head = lines.shift().slice(1).trim().split('|').map(s => s.trim());
    const a = head[0].toUpperCase(); let t = 0;
    if (head[1]) { if (/^\d+$/.test(head[1])) t = +head[1]; else { const k = norm(head[1]); t = D.topics.find(x => norm(x.t).includes(k))?.id || 0; } }
    const q = { id: 'imp-' + uid(), a, t, q: '', o: [], c: 0, e: '', d: +head[2] || 2, src: 'importada' };
    let st = 'q';
    for (const ln of lines) {
      let m;
      if ((m = ln.match(/^\s*([A-Ea-e])[\)\.]\s+(.*)/))) { q.o[m[1].toUpperCase().charCodeAt(0) - 65] = m[2]; st = 'o'; }
      else if ((m = ln.match(/^\s*(?:=|gabarito:?)\s*([A-Ea-e])/i))) { q.c = m[1].toUpperCase().charCodeAt(0) - 65; st = 'g'; }
      else if ((m = ln.match(/^\s*(?:>|coment[aá]rio:?)\s*(.*)/i))) { q.e = m[1]; st = 'e'; }
      else if (st === 'q') q.q += (q.q ? '\n' : '') + ln; else if (st === 'e') q.e += '\n' + ln;
    }
    q.q = q.q.trim(); q.o = q.o.filter(x => x != null);
    if (q.q && q.o.length >= 2 && D.areaById[a]) out.push(q);
  }
  return out;
}

export default async function ({ root }) {
  const body = h('div', { class: 'stack' });
  root.append(header('Ajustes', 'Prova, horários, conteúdo, backup e privacidade.'), body);
  const E = EXAMS;

  // ---- perfil e prova ----
  const name = h('input', { value: S.prof.name }); const exam = h('select', null, ...Object.entries(E).map(([k, v]) => h('option', { value: k, selected: k === S.prof.exam }, v.nome)));
  const date = h('input', { type: 'date', value: S.prof.examDate, min: todayKey() });
  const nq = h('input', { type: 'number', value: S.prof.nq || E[S.prof.exam].nq, min: 20, max: 300 }); const alt = h('input', { type: 'number', value: S.prof.alt || E[S.prof.exam].alt, min: 4, max: 5 });
  const mins = S.prof.mins.map(m => h('input', { type: 'number', min: 0, max: 16, step: 0.5, value: m / 60, style: { width: '100%', minWidth: 0, padding: '.5rem .1rem', textAlign: 'center' } }));
  const wi = D.areas.map(a => h('input', { type: 'number', min: 0, max: 60, value: S.prof.areaW[a.id] }));
  body.append(h('div', { class: 'card form' }, h('h3', null, '🎓 Perfil e prova'),
    h('div', { class: 'cols' }, h('label', null, 'Nome', name), h('label', null, 'Perfil de prova', exam), h('label', null, 'Data da prova', date)),
    h('div', { class: 'grid3' }, h('label', null, 'Nº de questões', nq), h('label', null, 'Alternativas', alt)),
    h('b', { class: 'small' }, 'Horas de estudo por dia'), h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(7,1fr)', gap: '.4rem' } }, ...['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map((d, i) => h('label', { style: { margin: 0, textAlign: 'center' } }, d, mins[i]))),
    h('b', { class: 'small', style: { display: 'block', marginTop: '.8rem' } }, 'Peso de cada área na prova (%) — usado na ordem do plano e nos simulados'), h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(90px,1fr))', gap: '.4rem' } }, ...D.areas.map((a, i) => h('label', { style: { margin: 0 } }, a.id, wi[i]))),
    h('div', { class: 'row end' }, h('button', { class: 'btn ghost', onClick: () => { const p = E[exam.value]; D.areas.forEach((a, i) => wi[i].value = p.pesos[a.id]); nq.value = p.nq; alt.value = p.alt; } }, 'Usar pesos do perfil'),
      h('button', { class: 'btn primary', onClick: () => { S.prof.name = name.value || 'Will'; S.prof.exam = exam.value; S.prof.examDate = date.value; S.prof.nq = +nq.value || null; S.prof.alt = +alt.value || null; S.prof.mins = mins.map(i => Math.round((+i.value || 0) * 60)); D.areas.forEach((a, i) => S.prof.areaW[a.id] = +wi[i].value || 0); save(); toast('Salvo', 'O cronograma foi refeito.', 'ok'); } }, 'Salvar'))));

  // ---- estudo ----
  const ret = h('select', null, ...[0.85, 0.9, 0.95].map(v => h('option', { value: v, selected: v === S.prefs.ret }, `${Math.round(v * 100)}%${v === 0.9 ? ' (padrão)' : v === 0.95 ? ' (mais revisões)' : ' (menos revisões)'}`)));
  const nw = h('input', { type: 'number', min: 0, max: 100, value: S.prefs.newCards }); const rs = h('input', { type: 'number', step: 0.2, min: 1, max: 6, value: S.prefs.readSpeed });
  const mv = h('input', { type: 'number', min: 5, max: 120, value: S.prefs.minViable }); const ae = h('input', { type: 'checkbox', checked: S.prefs.autoExtra });
  body.append(h('div', { class: 'card form' }, h('h3', null, '🧠 Estudo'),
    h('div', { class: 'cols' }, h('label', null, 'Retenção desejada nos flashcards', ret), h('label', null, 'Cartões novos por dia', nw), h('label', null, 'Minutos por página de leitura (ritmo)', rs), h('label', null, 'Dia mínimo viável (min) — mantém a sequência', mv)),
    h('label', { style: { display: 'flex', gap: '.5rem', alignItems: 'center' } }, ae, 'Aumentar automaticamente as horas diárias (até +50%) se o conteúdo não couber antes da prova'),
    h('div', { class: 'row end' }, h('button', { class: 'btn primary', onClick: () => { S.prefs.ret = +ret.value; S.prefs.newCards = +nw.value; S.prefs.readSpeed = +rs.value || 2.4; S.prefs.minViable = +mv.value || 25; S.prefs.autoExtra = ae.checked; save(); toast('Salvo', '', 'ok'); } }, 'Salvar'))));

  // ---- aparência ----
  const thHold = h('div'); const th2 = () => { clear(thHold); thHold.append(tabs([['light', 'Claro'], ['dark', 'Escuro']], getTheme(), t => { setTheme(t); th2(); })); }; th2();
  const keepT = h('input', { type: 'checkbox', checked: isKept(), onChange: e => keepTheme(e.target.checked) });
  const fs = h('input', { type: 'range', min: 0.9, max: 1.4, step: 0.05, value: S.prefs.fontScale, onInput: e => { S.prefs.fontScale = +e.target.value; document.documentElement.style.setProperty('--fs', e.target.value); save(); } });
  const qa = h('input', { type: 'checkbox', checked: !!S.prefs.quickAnswer, onChange: e => { S.prefs.quickAnswer = e.target.checked; save(); } });
  body.append(h('div', { class: 'card form' }, h('h3', null, '🎨 Aparência'), h('p', { class: 'muted small' }, 'O app sempre abre no tema claro. Você pode trocar para o escuro a qualquer momento (botão na barra lateral ou no topo).'), thHold, h('label', { style: { display: 'flex', gap: '.5rem', alignItems: 'center' } }, keepT, 'Manter o tema escolhido ao reabrir o app'), h('label', null, 'Tamanho do texto', fs), h('label', { style: { display: 'flex', gap: '.5rem', alignItems: 'center' } }, qa, 'Responder questão ao tocar na alternativa (sem botão “Responder”)')));

  // ---- servidor de streaming (opcional) ----
  const ssCfg = SS.getCfg();
  const ssIn = h('input', { type: 'url', placeholder: 'http://127.0.0.1:11480/?k=…', 'aria-label': 'Endereço do servidor de streaming', style: { width: '100%' }, value: ssCfg ? `${ssCfg.base}/?k=${ssCfg.key}` : '' });
  const ssStat = h('p', { class: 'muted small', role: 'status' }, '');
  async function ssCheck() {
    const r = await SS.ping(SS.getCfg());
    ssStat.textContent = r.ok ? `✓ Conectado (servidor v${r.version}, motor ${r.engine}). Os torrents agora tocam por ele.` : r.reason === 'sem-config' ? 'Nenhum servidor configurado: o app usa o torrent do navegador (só acha pares WebRTC).' : '⚠️ ' + r.msg;
  }
  body.append(h('div', { class: 'card form' }, h('h3', null, '🧲 Servidor de streaming (opcional)'),
    h('p', { class: 'muted small' }, 'Para assistir em streaming torrents comuns (como o Stremio faz), rode no seu computador o programa “Modular Med Stream” (pasta modular-med-stream, com LEIA-ME). Ele mostra um endereço; cole aqui. O endereço fica só neste aparelho e não vai para o backup.'),
    ssIn,
    h('div', { class: 'row wrap' },
      h('button', { class: 'btn primary', onClick: async () => { try { SS.setCfg(ssIn.value); } catch (e) { ssStat.textContent = '⚠️ ' + e.message; return; } await ssCheck(); } }, 'Salvar e testar'),
      h('button', { class: 'btn ghost', onClick: () => { SS.clearCfg(); ssIn.value = ''; ssCheck(); } }, 'Remover')),
    ssStat));
  ssCheck();

  // ---- conteúdo ----
  const packInfo = h('p', { class: 'muted' }, D.pack ? `Pacote instalado: ${D.pack.cards.length} cartões em ${D.pack.decks.length} baralhos.` : 'Nenhum pacote de flashcards instalado.');
  const livrosInfo = h('p', { class: 'muted' }, D.livros ? `Pacote de livros instalado (${D.books.length} livros reconhecíveis; ${D.books.filter(b => D.have.has(b.id)).length} já enviados).` : 'Pacote de livros não instalado — sem ele o site não sabe quais livros esperar nem os capítulos de cada tema.');
  const bankInfo = h('p', { class: 'muted' }, D.bank ? `Instalado: ${D.bank.n.toLocaleString('pt-BR')} questões${D.bank.imgs ? ` e ${D.bank.imgs.toLocaleString('pt-BR')} figuras.` : ' (sem figuras ainda — importe também o arquivo de imagens).'}` : 'Nenhum pacote de questões instalado.');
  body.append(h('div', { class: 'card' }, h('h3', null, '📦 Conteúdo'),
    h('p', null, h('b', null, 'Pacote de flashcards'), ' (arquivo único, gerado a partir do seu material). Este mesmo botão também instala o ', h('code', null, 'pacote-livros.json'), ':'), packInfo, livrosInfo,
    h('div', { class: 'row wrap' }, btn('Importar pacote (.json)', async () => {
      const [f] = await pickFile('.json,application/json'); if (!f) return;
      toast('Importando…', 'Pode levar alguns segundos.', 'info', 6000);
      try { const o = JSON.parse(await f.text()); if (o && o.tipo === 'livros') { const n = await importLivros(o); toast('Pacote de livros instalado', `${n} livros reconhecíveis`, 'ok'); setTimeout(() => location.reload(), 600); return; } const n = await importPack(o, (a, b) => { }); toast('Pacote importado', `${n} cartões`, 'ok'); location.reload(); } catch (e) { toast('Falha ao importar', String(e.message || e), 'info', 8000); }
    }, 'primary'), D.livros ? btn('Remover pacote de livros', async () => { if (await confirmDlg('Remover o pacote de livros? Os PDFs enviados continuam guardados, mas os temas deixam de apontar para capítulos até você instalar o pacote de novo.', 'Remover', true)) { await removeLivros(); location.reload(); } }, 'ghost') : null, D.pack ? btn('Remover pacote', async () => { if (await confirmDlg('Remover o pacote de flashcards deste aparelho? O progresso dos cartões é mantido.', 'Remover', true)) { await db.del('kv', 'pack'); for (const k of await db.keys('files')) if (String(k).startsWith('img:')) await db.del('files', k); location.reload(); } }, 'ghost') : null),
    h('hr'), h('p', null, h('b', null, 'Pacote privado de questões'), ' (arquivos pacote-questoes.jsonl e pacote-questoes-imagens.bin):'), bankInfo,
    h('div', { class: 'row wrap' }, btn('Importar pacote de questões…', importBankFiles, 'primary'),
      D.bank ? btn('Remover pacote de questões', async () => { if (await confirmDlg('Remover o pacote de questões deste aparelho? Seu histórico de acertos é mantido.', 'Remover', true)) { await removeBank(); toast('Pacote removido', '', 'ok'); setTimeout(() => location.reload(), 500); } }, 'ghost') : null),
    h('p', { class: 'muted small' }, 'Escolha os dois arquivos de uma vez (a ordem não importa). Leva alguns minutos no celular; o arquivo .jsonl também pode ser enviado compactado (.gz).'),
    h('hr'), h('p', null, h('b', null, 'Questões próprias'), `: ${D.own.filter(q => q.src === 'importada').length} importadas por você · ${D.own.filter(q => q.src !== 'importada').length} que já vêm no app.`),
    h('div', { class: 'row wrap' }, btn('Importar questões (texto)…', importQ, 'ghost'), btn('Exportar modelo', () => download('modelo-questoes.txt', MODEL, 'text/plain'), 'ghost'), btn('Remover importadas', async () => { if (await confirmDlg('Remover todas as questões importadas?', 'Remover', true)) { await db.del('kv', 'qbank_custom'); location.reload(); } }, 'ghost'))));

  // ---- backup ----
  const lb = S.flags.lastBackup ? new Date(S.flags.lastBackup).toLocaleString('pt-BR') : 'nunca';
  body.append(h('div', { class: 'card' }, h('h3', null, '💾 Backup e transferência'), h('p', { class: 'muted' }, `Seu progresso, cronograma, notas e flashcards próprios ficam neste navegador. Para levar ao PC/celular, exporte e importe o arquivo no outro aparelho. Último backup: ${lb}. (PDFs e os pacotes de flashcards e de questões não vão no backup — importe-os em cada aparelho.)`),
    h('div', { class: 'row wrap' }, btn('⬇ Baixar backup', async () => { download(`modular-med-backup-${todayKey()}.json`, await exportBackup()); toast('Backup baixado', 'Guarde em lugar seguro.', 'ok'); }, 'primary'),
      btn('⬆ Restaurar backup', async () => { const [f] = await pickFile('.json,application/json'); if (!f) return; if (!(await confirmDlg('Restaurar substitui o progresso atual por este arquivo. Continuar?', 'Restaurar', true))) return; try { await importBackup(await f.text()); toast('Restaurado', '', 'ok'); setTimeout(() => location.reload(), 600); } catch (e) { toast('Backup inválido', String(e.message), 'info'); } }, 'ghost'),
      btn('Exportar cronograma (.csv)', exportCsv, 'ghost'))));

  // ---- segurança ----
  body.append(h('div', { class: 'card form' }, h('h3', null, '🔒 Privacidade'), h('p', { class: 'muted' }, S.prefs.pinHash ? 'Bloqueio por PIN ativo neste aparelho.' : 'Sem PIN neste aparelho.'),
    h('div', { class: 'row wrap' }, btn(S.prefs.pinHash ? 'Alterar PIN' : 'Definir PIN', async () => { const p = prompt('Novo PIN (4–12 dígitos):'); if (!p || p.length < 4) return; await setPin(p); toast('PIN definido', '', 'ok'); location.reload(); }, 'primary'), S.prefs.pinHash ? btn('Remover PIN', async () => { await setPin(''); location.reload(); }, 'ghost') : null),
    h('p', { class: 'muted small' }, 'O PIN impede curiosos no mesmo aparelho. Ele não substitui o cuidado de NÃO publicar seus PDFs nem o pacote de flashcards em um site público — veja o LEIA-ME.')));

  // ---- perigo ----
  body.append(h('div', { class: 'card' }, h('h3', null, 'Zona de perigo'), btn('Apagar todo o meu progresso', async () => { if (await confirmDlg('Isso apaga progresso, notas e cronograma deste aparelho. Os PDFs importados permanecem. Continuar?', 'Apagar tudo', true)) { await resetAll(); await db.clear('notes'); sessionStorage.clear(); location.reload(); } }, 'danger'),
    h('p', { class: 'muted small' }, 'Teste de tempo (desenvolvimento): ', h('button', { class: 'btn ghost small', onClick: () => { const n = prompt('Avançar quantos dias no relógio do app? (0 = normal)', String(+localStorage.getItem('cursinho_offset') || 0)); if (n != null) { clock.setDays(+n || 0); location.reload(); } } }, '⏱ simular dias'))));

  async function importBankFiles() {
    const files = await pickFile('.jsonl,.gz,.bin,.json,application/octet-stream,application/gzip', true); if (!files.length) return;
    const msg = h('p', null, 'Preparando…'); const bar2 = h('progress', { max: 100, value: 0, style: { width: '100%' } });
    const m = modal(h('div', null, msg, bar2, h('p', { class: 'muted small' }, 'Não feche esta aba até terminar.')), { title: 'Importando pacote de questões' });
    try {
      const qf = files.filter(f => !/\.bin$/i.test(f.name)), imf = files.filter(f => /\.bin$/i.test(f.name));
      for (const f of qf) { msg.textContent = `Questões: lendo ${f.name}…`; const n = await importBank(f, (b, t, k) => { bar2.value = 100 * b / Math.max(1, t); msg.textContent = `Questões: ${k.toLocaleString('pt-BR')} importadas…`; }); msg.textContent = `${n.toLocaleString('pt-BR')} questões importadas.`; }
      for (const f of imf) { msg.textContent = 'Figuras: importando…'; bar2.value = 0; const n = await importBankImages(f, (k, t) => { bar2.value = 100 * k / t; msg.textContent = `Figuras: ${k.toLocaleString('pt-BR')}/${t.toLocaleString('pt-BR')}…`; }); msg.textContent = `${n.toLocaleString('pt-BR')} figuras importadas.`; }
      m.close(); toast('Pacote importado', 'Reiniciando…', 'ok'); setTimeout(() => location.reload(), 700);
    } catch (e) { m.close(); toast('Falha ao importar', String(e.message || e), 'info', 9000); }
  }
  function importQ() {
    const ta = h('textarea', { rows: 12, placeholder: MODEL });
    const m = modal(h('div', { class: 'form' }, h('p', { class: 'muted' }, 'Cole texto no formato abaixo (ou escolha um arquivo .txt/.json). Uma questão por bloco começando em “@”.'), ta,
      h('div', { class: 'row wrap' }, h('button', { class: 'btn ghost', onClick: async () => { const [f] = await pickFile('.txt,.json,.md'); if (f) ta.value = await f.text(); } }, 'Escolher arquivo'), h('span', { class: 'sp' }), h('button', { class: 'btn primary', onClick: async () => {
        let list = [];
        try { const t = ta.value.trim(); if (t.startsWith('[')) { list = JSON.parse(t).map(q => ({ id: q.id || 'imp-' + uid(), src: 'importada', d: 2, t: 0, ...q })); } else list = parseQuestions(t); } catch (e) { toast('Erro no formato', String(e.message), 'info'); return; }
        if (!list.length) { toast('Nenhuma questão reconhecida', 'Confira o formato.', 'info'); return; }
        const cur = (await db.get('kv', 'qbank_custom')) || []; await db.set('kv', 'qbank_custom', cur.concat(list)); toast('Importadas', `${list.length} questões`, 'ok'); m.close(); setTimeout(() => location.reload(), 500);
      } }, 'Importar'))), { title: 'Importar questões', wide: true });
  }
  function exportCsv() {
    import('../planner.js').then(({ getPlan }) => { const p = getPlan(); const rows = [['data', 'tipo', 'titulo', 'detalhe', 'minutos']]; for (const d of p.days) for (const b of d.blocks) rows.push([d.date, b.type, b.title, b.sub || '', b.min]); download(`cronograma-${todayKey()}.csv`, rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n'), 'text/csv'); });
  }
}
const MODEL = `@ CM|Insuficiência cardíaca crônica|2
Homem de 68 anos, dispneia aos esforços e edema de MMII. FEVE 30%. Qual medicação reduz mortalidade?
A) Digoxina
B) Sacubitril-valsartana
C) Furosemida
D) Anlodipino
= B
> Comentário: ARNI, betabloqueador, ARM e iSGLT2 reduzem mortalidade na ICFEr. Diuréticos tratam sintomas.

(área = CM, CIR, PED, GO, COL, MFC ou SM; depois o número ou parte do título do tópico; dificuldade 1–3 é opcional)`;
