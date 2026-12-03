// Mídias: links magnet, arquivos .torrent, vídeos do dispositivo e links diretos. Lista os arquivos, baixa ou assiste em streaming,
// liga cada arquivo às trilhas (tópicos do edital) e tem notas estilo Word durante o vídeo.
import { h, clear, norm, pickFile, fmtDur } from '../util.js';
import { D, bookName } from '../data.js';
import { header, toast, modal, confirmDlg, bar, areaChip, empty } from '../ui.js';
import { mountNote } from '../richnote.js';
import { logAct } from '../store.js';
import * as M from '../media.js';
import { createTorrentFrame, isVideo, baseName, fmtSize, parseMagnet } from '../torrent.js';
import * as SS from '../streamsrv.js';

const tfmt = s => { s = Math.max(0, Math.floor(s || 0)); const hh = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), ss = s % 60; return hh ? `${hh}:${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}` : `${m}:${String(ss).padStart(2, '0')}`; };
const topicName = t => D.topicById[t]?.t || ('Tópico ' + t);
// Aviso quando o torrent fica sem nenhum par: devolve o texto (ou '') a cada atualização de progresso.
function peerWatch(item, viaServer = false) {
  let since = 0;
  return p => {
    if (p.peers || p.done) { since = 0; return ''; }
    since ||= Date.now();
    const s = Math.round((Date.now() - since) / 1000);
    if (s < 25) return '';
    if (viaServer) return `Nenhum par encontrado há ${s} s. O servidor de streaming está funcionando, mas este torrent não tem ninguém compartilhando agora (sem seeds) ou a rede bloqueia o BitTorrent. Tente de novo mais tarde, outro torrent ou outro magnet do mesmo conteúdo.`;
    let semWs = false; try { const m = parseMagnet(item.magnet || ''); semWs = !m.trackers.some(t => /^wss?:/i.test(t)) && !m.ws.length; } catch { }
    return `Nenhum par encontrado há ${s} s. O navegador só conecta a pares WebRTC, e a maioria dos torrents comuns não tem nenhum — por isso fica em 0 bytes.${semWs ? ' Este magnet só traz trackers comuns (udp/http); o app já tentou também os trackers web públicos.' : ''} Saídas: (1) baixe num cliente de torrent e use “Vídeo do dispositivo”; ou (2) use “Link direto de vídeo” com o endereço HTTP do arquivo.`;
  };
}
const kindIcon = k => ({ magnet: '🧲', torrent: '📄', local: '🎞', url: '🔗' }[k] || '🎬');
const fileIcon = p => isVideo(p) ? '🎬' : M.isAudio(p) ? '🎧' : M.isPdf(p) ? '📕' : /\.(pptx?|docx?|epub|txt|md)$/i.test(p) ? '📎' : '📁';
const playable = p => isVideo(p) || M.isAudio(p);
function saveToDisk(blob, name) { const u = URL.createObjectURL(blob); const a = h('a', { href: u, download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); }
const speedTxt = n => fmtSize(n) + '/s';

export default async function ({ root, args, q }) {
  const [id, fi] = args;
  if (!id) return listView(root);
  const item = await M.getMedia(id);
  if (!item) { root.append(empty('🎬', 'Mídia não encontrada', 'Ela pode ter sido excluída.', h('a', { class: 'btn primary', href: '#/midias' }, 'Ver mídias'))); return; }
  if (fi == null || fi === '') return itemView(root, item);
  return playerView(root, item, +fi, q);
}

// ---------- escolher um tópico do edital ----------
export function topicPicker(title, onPick) {
  const inp = h('input', { type: 'search', class: 'search', placeholder: 'Buscar tópico do edital…', 'aria-label': 'Buscar tópico' });
  const list = h('div', { class: 'stack' });
  const m = modal(h('div', null, inp, list), { title });
  const draw = () => {
    const t = norm(inp.value); clear(list);
    for (const x of D.topics.filter(x => !t || norm(x.t + ' ' + x.sub).includes(t)).slice(0, 14))
      list.append(h('button', { class: 'btn ghost', style: { justifyContent: 'flex-start', textAlign: 'left', width: '100%' }, onClick: async () => { m.close(); await onPick(x.id); } }, areaChip(x.a), h('span', null, ' ' + x.t)));
  };
  inp.addEventListener('input', draw); draw(); setTimeout(() => inp.focus(), 60);
}

// ---------- chips de tópicos ligados ----------
function topicChips(item, f, refresh) {
  const out = [];
  for (const l of f.tids || []) {
    const auto = l.m !== 'manual';
    out.push(h('span', { class: 'chip tl ' + (auto ? 'auto' : 'man'), title: auto ? `Vínculo automático (${l.s >= 0.9 ? 'confiança alta' : 'confiança média'}${l.v === 'pasta' ? ', pela pasta' : ''}). Clique no × se estiver errado.` : 'Vínculo feito por você' },
      h('a', { href: '#/tema/' + l.t }, (auto ? '🤖 ' : '✋ ') + topicName(l.t)),
      h('button', { class: 'x', title: 'Remover este vínculo', 'aria-label': 'Remover vínculo', onClick: async () => { await M.unlinkTopic(item.id, f.i, l.t); const it = await M.getMedia(item.id); Object.assign(item, it); refresh(); } }, '×')));
  }
  for (const s of (f.sug || []).slice(0, 2)) out.push(h('button', { class: 'chip sug', title: 'Possível tópico — clique para vincular', onClick: async () => { await M.linkTopic(item.id, f.i, s.t); Object.assign(item, await M.getMedia(item.id)); refresh(); } }, '＋ ' + topicName(s.t)));
  out.push(h('button', { class: 'chip add', title: 'Vincular a um tópico do edital', onClick: () => topicPicker('Vincular a qual tópico?', async tid => { await M.linkTopic(item.id, f.i, tid); Object.assign(item, await M.getMedia(item.id)); refresh(); }) }, '🔗 tópico'));
  return out;
}

// =====================================================================================
// LISTA
// =====================================================================================
async function listView(root) {
  const tbox = h('textarea', { rows: 2, placeholder: 'Cole aqui um link magnet (magnet:?xt=urn:btih:…)', 'aria-label': 'Link magnet' });
  const listEl = h('div', { class: 'stack' });
  const addMagnet = async () => {
    const v = tbox.value.trim(); if (!v) { toast('Cole um link magnet primeiro', '', 'info'); return; }
    try { const { item, dup } = await M.addMagnet(v); tbox.value = ''; toast(dup ? 'Esse link já estava guardado' : 'Link guardado', item.name, 'ok'); location.hash = '#/midias/' + item.id; }
    catch (e) { toast('Link inválido', String(e.message || e), 'info', 6000); }
  };
  const addFiles = async files => {
    for (const f of files) {
      try {
        if (/\.torrent$/i.test(f.name)) { const { item, dup } = await M.addTorrentFile(f); toast(dup ? 'Torrent já guardado' : 'Torrent lido', `${item.files.length} arquivo(s) em “${item.name}”`, 'ok'); }
        else if (/\.(mp4|m4v|webm|mov|mkv|avi|ogv|mp3|m4a|ogg|wav|pdf)$/i.test(f.name) || /^(video|audio)\//.test(f.type)) { const it = await M.addLocalFile(f); toast('Arquivo guardado', it.name, 'ok'); }
        else toast('Tipo não aceito', f.name, 'info');
      } catch (e) { toast('Não consegui ler ' + f.name, String(e.message || e), 'info', 6000); }
    }
    draw();
  };
  const drop = h('div', { class: 'drop' },
    h('div', { class: 'row center' },
      h('button', { class: 'btn ghost', onClick: async () => addFiles(await pickFile('.torrent,application/x-bittorrent', true)) }, '📄 Arquivo .torrent'),
      h('button', { class: 'btn ghost', onClick: async () => addFiles(await pickFile('video/*,audio/*,.mkv,.avi,.pdf', true)) }, '🎞 Vídeo do dispositivo'),
      h('button', { class: 'btn ghost', onClick: () => urlDialog() }, '🔗 Link direto de vídeo')),
    h('p', { class: 'muted small' }, 'Ou arraste aqui arquivos .torrent, vídeos ou um link magnet.'));
  drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('over'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('over'));
  drop.addEventListener('drop', async e => {
    e.preventDefault(); drop.classList.remove('over');
    const txt = e.dataTransfer.getData('text/plain'); if (txt && /^magnet:\?/i.test(txt.trim())) { tbox.value = txt.trim(); return addMagnet(); }
    addFiles([...e.dataTransfer.files]);
  });
  function urlDialog() {
    const inp = h('input', { type: 'url', placeholder: 'https://…/aula.mp4', style: { width: '100%' } });
    const m = modal(h('div', { class: 'stack' }, h('p', { class: 'muted small' }, 'Um endereço direto para o arquivo de vídeo (termina em .mp4, .webm…). Páginas de YouTube e similares não funcionam.'), inp,
      h('div', { class: 'row end' }, h('button', { class: 'btn primary', onClick: async () => { try { const it = await M.addUrl(inp.value.trim()); m.close(); toast('Link guardado', it.name, 'ok'); draw(); } catch (e) { toast('Link inválido', String(e.message || e), 'info'); } } }, 'Guardar'))), { title: 'Link direto de vídeo' });
  }
  const how = h('details', { class: 'card' }, h('summary', null, 'ℹ️ Como funciona e quais são os limites'), h('div', { class: 'stack small' },
    h('p', null, 'O link/arquivo fica guardado aqui, só no seu navegador, até você excluir. Ao abrir, o app lê a lista de arquivos do torrent, deixa você baixar ou assistir em streaming e liga cada aula à trilha da doença correspondente (você pode corrigir com o ×).'),
    h('p', null, '🧲 Servidor de streaming (recomendado para torrents comuns): rode o programa “Modular Med Stream” no computador e cole o endereço em Ajustes. Ele faz o papel do “streaming server” do Stremio: fala com o BitTorrent de verdade, e o vídeo chega ao app por http://127.0.0.1.'),
    h('p', null, '⚠️ Sem o servidor, o navegador só fala com pares que usam WebRTC (webseeds ou outros navegadores). Torrents comuns (só TCP/UDP) podem não achar nenhum par — nesse caso, baixe o vídeo num cliente de torrent e use “Vídeo do dispositivo”; o rastreio e as notas funcionam igual.'),
    h('p', null, 'Arquivos .mkv/.avi muitas vezes não tocam no navegador. O arquivo baixado fica na memória enquanto é montado: vídeos muito grandes (acima de ~1 GB) podem travar o aparelho.'),
    h('p', null, 'Ao usar torrent seu endereço de IP fica visível para os outros pares. Use só com conteúdo que você tem direito de acessar.')));
  const ssLine = h('p', { class: 'muted small', role: 'status' }, '');
  SS.ping().then(r => {
    ssLine.textContent = '';
    if (r.ok) ssLine.append(h('span', null, `🧲 Streaming: servidor local conectado (motor ${r.engine}). Torrents comuns funcionam.`));
    else if (r.reason === 'sem-config') ssLine.append(h('span', null, '🧲 Streaming: usando o torrent do navegador (só pares WebRTC; a maioria dos torrents comuns não funciona assim). Para torrents comuns, configure o servidor local em '), h('a', { href: '#/config' }, 'Ajustes → Servidor de streaming'), h('span', null, '.'));
    else ssLine.append(h('span', null, '⚠️ Servidor de streaming configurado, mas não responde. Abra o programa Modular Med Stream no computador ou revise em '), h('a', { href: '#/config' }, 'Ajustes'), h('span', null, '.'));
  });
  root.append(header('Mídias', 'Torrents, magnets e vídeos de aula: baixe ou assista em streaming, com rastreio automático por doença e notas durante o vídeo.',
    h('button', { class: 'btn ghost small', title: 'Refaz o vínculo automático (não mexe nos que você fez à mão)', onClick: async () => { await M.retrackAll(); toast('Rastreio refeito', '', 'ok'); draw(); } }, '🔄 Refazer rastreio')),
    h('div', { class: 'card stack' }, h('h3', null, '＋ Adicionar'), tbox, h('div', { class: 'row' }, h('button', { class: 'btn primary', onClick: addMagnet }, '🧲 Guardar link magnet'), h('span', { class: 'sp' })), drop), ssLine, how, listEl);

  async function draw() {
    clear(listEl);
    const list = await M.listMedia(); const pos = await M.allPos();
    if (!list.length) { listEl.append(empty('🎬', 'Nada guardado ainda', 'Cole um link magnet, escolha um .torrent ou adicione um vídeo do aparelho.')); return; }
    for (const it of list) {
      const fl = it.files || []; const linked = fl.filter(f => (f.tids || []).length).length;
      const seen = fl.filter(f => { const p = pos[it.id + ':' + f.i]; return p && p.d && p.t / p.d > 0.9; }).length;
      listEl.append(h('div', { class: 'card mitem' },
        h('div', { class: 'row wrap' },
          h('div', { class: 'sp' }, h('a', { class: 'mname', href: '#/midias/' + it.id }, kindIcon(it.kind) + ' ' + it.name),
            h('div', { class: 'muted small' }, it.metaOk ? `${fl.length} arquivo(s)` + (it.size ? ' · ' + fmtSize(it.size) : '') + ` · ${linked} ligado(s) a trilhas` + (seen ? ` · ${seen} assistido(s)` : '') : 'Lista de arquivos ainda não lida — abra e conecte para ler')),
          h('a', { class: 'btn primary small', href: '#/midias/' + it.id }, 'Abrir'),
          it.kind === 'magnet' || it.kind === 'torrent' ? h('button', { class: 'btn ghost small', title: 'Copiar o link magnet', onClick: async () => { try { await navigator.clipboard.writeText(M.itemMagnet(it)); toast('Link magnet copiado', '', 'ok'); } catch { toast('Não consegui copiar', M.itemMagnet(it), 'info', 9000); } } }, '📋') : null,
          h('button', { class: 'btn ghost small', title: 'Renomear', onClick: async () => { const n = prompt('Novo nome', it.name); if (n) { await M.renameMedia(it.id, n); draw(); } } }, '✎'),
          h('button', { class: 'icon', title: 'Excluir', 'aria-label': 'Excluir', onClick: () => askDelete(it, draw) }, '🗑'))));
    }
  }
  await draw();
}
async function askDelete(it, after) {
  if (!(await confirmDlg(`Excluir “${it.name}”? O link, a lista de arquivos, as posições dos vídeos e os arquivos guardados no app serão apagados. As notas que você escreveu nas aulas continuam salvas em Notas.`, 'Excluir', true))) return;
  await M.removeMedia(it.id); toast('Excluído', it.name, 'ok'); after();
}

// =====================================================================================
// ITEM: lista de arquivos
// =====================================================================================
async function itemView(root, item) {
  let sess = null, chain = Promise.resolve(), dead = false, filt = '';
  const dlBox = h('div', { class: 'card dl', hidden: true });
  const info = h('div', { class: 'stack' });
  const filesEl = h('div', { class: 'stack' });
  const search = h('input', { type: 'search', class: 'search', placeholder: 'Filtrar arquivos…', 'aria-label': 'Filtrar arquivos', onInput: e => { filt = norm(e.target.value); drawFiles(); } });

  function dlStat(text, err = false, p = null) {
    dlBox.hidden = false; clear(dlBox);
    dlBox.append(h('div', { class: 'row wrap' }, h('div', { class: 'sp' }, h('b', { class: err ? 'bad' : '' }, err ? '⚠️ ' : '⬇ '), text), h('button', { class: 'btn ghost small', onClick: closeSession }, 'Encerrar conexão')), ...(p != null ? [bar(p)] : []));
  }
  function closeSession() { if (sess) { sess.fr.destroy(); sess = null; } dlBox.hidden = true; }
  let sessInit = null, viaServer = false;
  async function session() {
    if (sess) return sess;
    return (sessInit ||= (async () => {
      const cfg = await SS.available();
      viaServer = !!cfg;
      const fr = cfg ? SS.createServerFrame(cfg) : createTorrentFrame(); fr.el.classList.add('mini'); document.body.append(fr.el);
      const st = { fr };
      st.metaP = new Promise(res => fr.on('meta', async m => {
        if (!item.metaOk) { const it = await M.applyMeta(item.id, { name: m.name, files: m.files, tf: m.tf }); if (it) Object.assign(item, it); drawAll(); }
        else if (!(await M.torrentBytes(item.id)) && m.tf && m.tf.length) { /* guarda o .torrent para abrir mais rápido na próxima vez */ await M.applyMeta(item.id, { name: item.name, files: item.files, tf: m.tf }); }
        dlStat(`Conectado: ${m.files.length} arquivo(s) no torrent.`); res(m);
      }));
      const pw = peerWatch(item, viaServer);
      fr.on('prog', p => { if (dead) return; const w = pw(p); if (w) dlStat(w, true); else dlStat(`${fmtSize(p.done)} baixados · ${p.peers} par(es) · ${speedTxt(p.down)}`, false, p.fprog != null ? p.fprog : p.progress); });
      fr.on('err', m => dlStat(m.msg, true));
      dlStat(cfg ? 'Procurando pares pelo servidor de streaming…' : 'Procurando pares… (só conecta a pares WebRTC)');
      const src = (await M.torrentBytes(item.id)) || M.itemMagnet(item);
      fr.send({ t: 'add', src });
      sess = st;
      return st;
    })().finally(() => { sessInit = null; }));
  }
  const queue = fn => (chain = chain.then(fn, fn));
  async function fetchBlob(f) {
    let blob = await M.getBlobSaved(item.id, f.i); if (blob) return blob;
    if (item.kind === 'url') return null;
    const s = await session(); await s.metaP;
    dlStat('Baixando ' + baseName(f.path) + '…', false, 0);
    const r = await s.fr.ask({ t: 'save', i: f.i }, 12 * 3600e3);
    if (!r || !r.blob) throw new Error('Não consegui baixar este arquivo (sem pares?).');
    return r.blob;
  }
  const bigWarn = async f => f.len > 8e8 ? confirmDlg(`Este arquivo tem ${fmtSize(f.len)}. Ele é montado na memória do navegador e pode travar o aparelho. Continuar mesmo assim?`, 'Continuar') : true;
  async function doDownload(f) {
    if (item.kind === 'url') { window.open(f.url, '_blank', 'noopener'); return; }
    if (!(await bigWarn(f))) return;
    queue(async () => { try { const b = await fetchBlob(f); if (b) { saveToDisk(b, baseName(f.path)); dlStat('Pronto: ' + baseName(f.path)); } } catch (e) { toast('Falha no download', String(e.message || e), 'info', 7000); } });
  }
  async function doStore(f) {
    if (!(await bigWarn(f))) return;
    queue(async () => { try { const b = await fetchBlob(f); if (b) { await M.saveBlob(item.id, f.i, b); toast('Guardado no app', baseName(f.path) + ' — agora toca sem internet', 'ok'); Object.assign(item, await M.getMedia(item.id)); drawFiles(); } } catch (e) { toast('Falha ao guardar', String(e.message || e), 'info', 7000); } });
  }
  async function doOpen(f) {   // PDFs e documentos: baixa e abre numa nova aba
    queue(async () => { try { const b = await fetchBlob(f); if (b) { const u = URL.createObjectURL(b); window.open(u, '_blank', 'noopener'); setTimeout(() => URL.revokeObjectURL(u), 120000); } } catch (e) { toast('Falha ao abrir', String(e.message || e), 'info', 7000); } });
  }

  function drawInfo() {
    clear(info);
    if (!item.metaOk) info.append(h('div', { class: 'card stack' }, h('h3', null, '🔎 Ler a lista de arquivos'),
      h('p', null, 'Este link magnet ainda não teve a lista de arquivos lida. O app precisa conectar a algum par para buscar essa informação (leva de alguns segundos a alguns minutos, e só funciona se houver pares WebRTC).'),
      h('div', { class: 'row' }, h('button', { class: 'btn primary', onClick: () => { session(); } }, 'Conectar e ler arquivos'))));
  }
  function drawFiles() {
    clear(filesEl); if (!item.metaOk) return;
    M.allPos().then(pos => {
      if (dead) return; clear(filesEl);
      const groups = new Map();
      for (const f of item.files) {
        if (filt && !norm(f.path).includes(filt)) continue;
        const parts = f.path.split('/'); const dir = parts.slice(0, -1).join(' › ') || '(raiz)';
        if (!groups.has(dir)) groups.set(dir, []); groups.get(dir).push(f);
      }
      if (!groups.size) { filesEl.append(h('p', { class: 'muted' }, 'Nenhum arquivo encontrado.')); return; }
      for (const [dir, fs] of groups) {
        const body = h('div', { class: 'stack' });
        for (const f of fs) {
          const p = pos[item.id + ':' + f.i]; const pct = p && p.d ? Math.min(1, p.t / p.d) : 0; const stored = item.saved && item.saved[f.i];
          const vid = playable(f.path); const nm = baseName(f.path);
          body.append(h('div', { class: 'mrow' },
            h('div', { class: 'row wrap' },
              h('span', { class: 'fic' }, fileIcon(f.path)),
              h('div', { class: 'sp mfn' }, vid ? h('a', { href: `#/midias/${item.id}/${f.i}`, class: 'mname' }, nm) : h('span', { class: 'mname' }, nm),
                h('div', { class: 'muted small' }, (f.len ? fmtSize(f.len) : '') + (stored ? ' · 💾 guardado no app' : '') + (pct > 0.9 ? ' · ✔ assistido' : pct > 0.02 ? ` · parou em ${tfmt(p.t)}` : ''))),
              vid ? h('a', { class: 'btn primary small', href: `#/midias/${item.id}/${f.i}` }, pct > 0.02 && pct <= 0.9 ? '▶ Continuar' : '▶ Assistir') : (M.isPdf(f.path) ? h('button', { class: 'btn primary small', onClick: () => doOpen(f) }, '📖 Abrir') : null),
              h('button', { class: 'btn ghost small', title: 'Baixar para o aparelho', onClick: () => doDownload(f) }, '⬇'),
              item.kind !== 'url' && item.kind !== 'local' && !stored ? h('button', { class: 'btn ghost small', title: 'Guardar dentro do app (toca sem internet)', onClick: () => doStore(f) }, '💾') : null),
            pct > 0.02 ? bar(pct) : null,
            h('div', { class: 'row wrap tl-row' }, ...topicChips(item, f, drawFiles))));
        }
        const head = fs.length > 1 && dir !== '(raiz)' ? h('div', { class: 'row wrap' }, h('b', { class: 'sp' }, '📁 ' + dir + ' ', h('span', { class: 'muted small' }, `(${fs.length})`)),
          h('button', { class: 'btn ghost small', title: 'Vincular todos os arquivos desta pasta a um tópico', onClick: () => topicPicker('Vincular toda a pasta a qual tópico?', async tid => { await M.linkMany(item.id, fs.map(x => x.i), tid); Object.assign(item, await M.getMedia(item.id)); drawFiles(); toast('Pasta vinculada', topicName(tid), 'ok'); }) }, '🔗 vincular pasta')) : (dir !== '(raiz)' ? h('b', null, '📁 ' + dir) : null);
        filesEl.append(h('div', { class: 'card' }, head, body));
      }
    });
  }
  function drawAll() { drawInfo(); drawFiles(); }

  const fl = item.files || []; const linked = fl.filter(f => (f.tids || []).length).length;
  root.append(...[
    header(kindIcon(item.kind) + ' ' + item.name, item.metaOk ? `${fl.length} arquivo(s)${item.size ? ' · ' + fmtSize(item.size) : ''} · ${linked} ligado(s) a trilhas` : 'Lista de arquivos ainda não lida',
      h('a', { class: 'btn ghost small', href: '#/midias' }, '‹ Mídias'),
      h('button', { class: 'btn ghost small', title: 'Refaz o vínculo automático (não mexe nos que você fez à mão)', onClick: async () => { const it = await M.trackItem(item, { force: true }); await M.updateMedia(item.id, x => { x.files = it.files; }); toast('Rastreio refeito', '', 'ok'); drawFiles(); } }, '🔄 Refazer rastreio'),
      h('button', { class: 'icon', title: 'Excluir', onClick: () => askDelete(item, () => { location.hash = '#/midias'; }) }, '🗑')),
    dlBox, info,
    item.metaOk && fl.length > 8 ? search : null, filesEl,
    item.metaOk ? h('p', { class: 'muted small' }, '🤖 = vínculo automático (confira; clique no × se estiver errado) · ✋ = vínculo seu · “＋ tópico” = sugestão que você pode aceitar.') : null].filter(Boolean));
  drawAll();
  return () => { dead = true; if (sess) { sess.fr.destroy(); sess = null; } };
}

// =====================================================================================
// PLAYER + NOTAS
// =====================================================================================
async function playerView(root, item, i, q) {
  const f = (item.files || []).find(x => x.i === i);
  if (!f) { root.append(empty('🎬', 'Arquivo não encontrado', '', h('a', { class: 'btn primary', href: '#/midias/' + item.id }, 'Voltar'))); return; }
  const vids = item.files.filter(x => playable(x.path)); const vi = vids.findIndex(x => x.i === i);
  const prev = vi > 0 ? vids[vi - 1] : null, next = vi >= 0 && vi < vids.length - 1 ? vids[vi + 1] : null;
  const saved = await M.getPos(item.id, i);
  let startAt = +q.get('t') || (saved && saved.d && saved.t / saved.d < 0.95 ? saved.t : 0);
  let dead = false, cur = 0, dur = 0, paused = true, watched = 0, lastT = null, logged = 0, objUrl = null, pl = null, fr = null, noteEd = null;

  const stage = h('div', { class: 'mstage' });
  const status = h('div', { class: 'muted small mstat' });
  const timeEl = h('span', { class: 'mono' }, '0:00');
  const chips = h('div', { class: 'row wrap tl-row' });
  const drawChips = () => { clear(chips); chips.append(...topicChips(item, f, () => M.getMedia(item.id).then(it => { Object.assign(item, it); drawChips(); }))); };

  // ----- controlador do player (nativo para arquivos guardados/locais/links; iframe isolado para torrent) -----
  const blob = await M.getBlobSaved(item.id, i);
  const isTorrent = !blob && item.kind !== 'url' && item.kind !== 'local';
  const srvCfg = isTorrent ? await SS.available() : null;           // servidor local de streaming (opcional)
  const srvConfigured = isTorrent && !srvCfg && !!SS.getCfg();       // configurado, mas desligado agora
  let srvTimer = null;
  if (blob || item.kind === 'url' || item.kind === 'local' || srvCfg) {
    const v = h('video', { controls: true, playsinline: true, preload: 'metadata' });
    if (srvCfg) v.crossOrigin = 'anonymous';                          // permite o botão "print" do vídeo
    if (blob) { objUrl = URL.createObjectURL(blob); v.src = objUrl; } else if (!srvCfg) v.src = f.url;
    v.addEventListener('loadedmetadata', () => { dur = v.duration || 0; if (startAt > 1) { try { v.currentTime = startAt; } catch { } } });
    v.addEventListener('timeupdate', () => { cur = v.currentTime || 0; paused = v.paused; });
    v.addEventListener('play', () => { paused = false; }); v.addEventListener('pause', () => { paused = true; });
    v.addEventListener('ended', () => { M.setPos(item.id, i, dur, dur); });
    v.addEventListener('error', () => { status.textContent = '⚠️ O navegador não conseguiu tocar este formato. Tente baixar e abrir em outro player.'; });
    stage.append(v);
    pl = { seek: s => { v.currentTime = s; }, skip: d => { v.currentTime = Math.max(0, v.currentTime + d); }, rate: r => { v.playbackRate = r; },
      capture: async () => { try { const c = document.createElement('canvas'); c.width = v.videoWidth || 640; c.height = v.videoHeight || 360; c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.9); } catch { return null; } },
      destroy() { clearInterval(srvTimer); try { v.pause(); v.removeAttribute('src'); v.load(); } catch { } if (objUrl) URL.revokeObjectURL(objUrl); } };
    status.textContent = blob ? '💾 Tocando do arquivo guardado no app.' : (item.kind === 'url' ? '🔗 Tocando do link direto.' : '');
    if (srvCfg) {
      status.textContent = 'Conectando ao servidor de streaming…';
      const src = (await M.torrentBytes(item.id)) || M.itemMagnet(item);
      const pw = peerWatch(item, true);
      SS.prepare(srvCfg, src, t => { if (dead) return; const w = pw(t); status.textContent = w ? '⚠️ ' + w : t.peers ? `Conectado a ${t.peers} par(es); lendo a lista de arquivos…` : 'Procurando pares…'; }, () => dead)
        .then(t => {
          if (dead) return;
          const file = t.files.find(x => x.i === i);
          if (!file) { status.textContent = '⚠️ Este arquivo não está no torrent (a lista mudou?). Volte e abra “Refazer rastreio”.'; return; }
          if (!item.metaOk) M.applyMeta(item.id, { name: t.name, files: t.files, tf: null });
          v.src = SS.streamUrl(srvCfg, t.ih, i);
          srvTimer = setInterval(async () => {
            if (dead) return;
            try { const x = await SS.info(srvCfg, t.ih); const fp = (x.files.find(y => y.i === i) || {}).progress || 0; status.textContent = `${x.peers} par(es) · ↓ ${speedTxt(x.down)} · arquivo ${Math.round(fp * 100)}% baixado (servidor de streaming)`; } catch { }
          }, 1500);
        })
        .catch(e => { if (!dead) status.textContent = '⚠️ ' + (e && e.message === 'cancelado' ? '' : (e.message || e)); });
    }
  } else {
    fr = createTorrentFrame(); stage.append(fr.el);
    status.textContent = srvConfigured ? 'Servidor de streaming desligado — usando o torrent do navegador (só pares WebRTC)…' : 'Conectando aos pares… (só pares WebRTC)';
    fr.on('meta', async m => {
      if (!item.metaOk || !(await M.torrentBytes(item.id))) { const it = await M.applyMeta(item.id, { name: m.name, files: m.files, tf: m.tf }); if (it) Object.assign(item, it); }
      status.textContent = 'Conectado. Carregando o vídeo…'; fr.send({ t: 'play', i, pos: startAt });
    });
    const pw = peerWatch(item);
    fr.on('prog', p => { if (dead) return; const w = pw(p); status.textContent = w && !dur ? '⚠️ ' + w : `${p.peers} par(es) · ↓ ${speedTxt(p.down)} · arquivo ${Math.round((p.fprog ?? p.progress) * 100)}% baixado`; });
    fr.on('time', m => { cur = m.cur; dur = m.dur || dur; paused = m.paused; });
    fr.on('ended', () => { M.setPos(item.id, i, dur, dur); });
    fr.on('err', m => { status.textContent = '⚠️ ' + m.msg; });
    pl = { seek: s => fr.send({ t: 'seek', s }), skip: d => fr.send({ t: 'skip', s: d }), rate: r => fr.send({ t: 'rate', v: r }),
      capture: async () => { const r = await fr.ask({ t: 'capture' }, 8000); return r && r.data; }, destroy() { fr.destroy(); } };
    const src = (await M.torrentBytes(item.id)) || M.itemMagnet(item); fr.send({ t: 'add', src });
  }

  // ----- relógio: posição, tempo assistido e atualização do tempo na tela -----
  const tick = setInterval(() => {
    timeEl.textContent = dur ? `${tfmt(cur)} / ${tfmt(dur)}` : tfmt(cur);
    if (!paused && lastT != null && cur > lastT && cur - lastT < 3) watched += cur - lastT;
    lastT = cur;
  }, 1000);
  const savePos = setInterval(() => { if (cur > 1) M.setPos(item.id, i, cur, dur); }, 5000);
  const flushWatch = () => { const m = watched / 60 - logged; if (m >= 0.5) { logAct({ min: m }); logged += m; } };

  // ----- notas -----
  const markTime = api => { const t = Math.floor(cur); api.insertHtml(`<a href="#/midias/${item.id}/${i}?t=${t}" data-ref="1">⏱ ${tfmt(t)}</a>&nbsp;`); };
  const snap = async api => { const d = await pl.capture(); if (d) api.insertImg(d); else toast('Não consegui capturar', item.kind === 'url' ? 'Vídeos de links externos não permitem print.' : 'Espere o vídeo carregar e tente de novo.', 'info'); };
  const noteHost = h('div', { style: { display: 'flex', flexDirection: 'column' } });
  const firstT = (f.tids || [])[0]?.t;
  const edP = mountNote(noteHost, {
    key: `m:${item.id}:${i}`, meta: { tid: firstT, label: '🎬 ' + baseName(f.path) }, title: () => baseName(f.path).replace(/\.[a-z0-9]{2,4}$/i, ''), nameOf: bookName,
    placeholder: 'Anotações desta aula. Use o botão do relógio para inserir o minuto atual (clicar depois volta ao ponto do vídeo) e o botão da câmera para colar um print do vídeo.', minHeight: '320px',
    extras: [{ label: '⏱', title: 'Inserir link do minuto atual', run: markTime }, { label: '📷', title: 'Inserir print do vídeo (quadro atual)', run: snap }],
    onRef: href => { const m = /^#\/midias\/([^/]+)\/(\d+)\?t=(\d+)/.exec(href); if (m && m[1] === item.id && +m[2] === i) pl.seek(+m[3]); else location.hash = href; },
  }).then(e => (noteEd = e));

  const sel = h('select', { 'aria-label': 'Velocidade', onChange: e => pl.rate(+e.target.value) }, ...[0.75, 1, 1.25, 1.5, 1.75, 2].map(x => h('option', { value: x, selected: x === 1 }, x + '×')));
  const ctrls = h('div', { class: 'row wrap mctl' },
    h('button', { class: 'btn ghost small', onClick: () => pl.skip(-10), title: 'Voltar 10 segundos' }, '⏪ 10s'), h('button', { class: 'btn ghost small', onClick: () => pl.skip(10), title: 'Avançar 10 segundos' }, '10s ⏩'), sel,
    h('button', { class: 'btn ghost small', onClick: async () => { await edP; markTime(noteEd); }, title: 'Inserir o minuto atual na nota' }, '⏱ marcar'),
    h('button', { class: 'btn ghost small', onClick: async () => { await edP; snap(noteEd); }, title: 'Inserir print do vídeo na nota' }, '📷 print'), h('span', { class: 'sp' }), timeEl);
  const nav = h('div', { class: 'row wrap' },
    prev ? h('a', { class: 'btn ghost small', href: `#/midias/${item.id}/${prev.i}`, title: baseName(prev.path) }, '‹ anterior') : null, h('span', { class: 'sp' }),
    next ? h('a', { class: 'btn ghost small', href: `#/midias/${item.id}/${next.i}`, title: baseName(next.path) }, 'próximo ›') : null);

  drawChips();
  root.append(
    header('🎬 ' + baseName(f.path).replace(/\.[a-z0-9]{2,4}$/i, ''), item.name, h('a', { class: 'btn ghost small', href: '#/midias/' + item.id }, '‹ Arquivos')),
    h('div', { class: 'mplay' },
      h('div', { class: 'stack msticky' }, stage, status, ctrls, h('div', null, h('div', { class: 'muted small' }, 'Trilhas ligadas a esta aula:'), chips), nav),
      h('div', { class: 'card' }, h('h3', null, '📝 Notas da aula'), noteHost)));

  return () => {
    dead = true; clearInterval(tick); clearInterval(savePos);
    if (cur > 1) M.setPos(item.id, i, cur, dur); flushWatch();
    try { pl && pl.destroy(); } catch { } edP.then(e => e && e.destroy());
  };
}
