// Camada de dados das Mídias: links magnet, arquivos .torrent, vídeos do dispositivo e links diretos.
// Tudo fica guardado no navegador (IndexedDB) até o usuário excluir. O rastreio liga cada arquivo às trilhas (tópicos do edital).
import { db } from './db.js';
import { uid } from './util.js';
import { loadIndex, trackPath } from './track.js';
import { parseTorrent, parseMagnet, isMagnet, baseName, isVideo } from './torrent.js';

const DOC_RX = /\.(mp4|m4v|webm|mov|mkv|avi|ogv|mpg|mpeg|ts|wmv|flv|mp3|m4a|ogg|wav|pdf|docx?|pptx?|epub|txt|md)$/i;
export const isTrackable = p => DOC_RX.test(p);
export const isPdf = p => /\.pdf$/i.test(p);
export const isAudio = p => /\.(mp3|m4a|ogg|wav)$/i.test(p);

export async function listMedia() { return (await db.get('kv', 'media')) || []; }
async function putMedia(list) { await db.set('kv', 'media', list); }
export async function getMedia(id) { return (await listMedia()).find(m => m.id === id) || null; }
export async function updateMedia(id, fn) {
  const list = await listMedia(); const it = list.find(m => m.id === id); if (!it) return null;
  fn(it); await putMedia(list); return it;
}

// ---------- posição de cada vídeo (retomar de onde parou) ----------
export async function getPos(id, i) { const p = (await db.get('kv', 'mediapos')) || {}; return p[id + ':' + i] || null; }
export async function setPos(id, i, t, d) { const p = (await db.get('kv', 'mediapos')) || {}; p[id + ':' + i] = { t: Math.round(t), d: Math.round(d || 0), ts: Date.now() }; await db.set('kv', 'mediapos', p); }
export async function allPos() { return (await db.get('kv', 'mediapos')) || {}; }

// ---------- rastreio ----------
// guarda, por arquivo: tids = vínculos [{t, s, m:'auto'|'manual', v?:'pasta'}], sug = sugestões, ex = tópicos que o usuário removeu (não voltam sozinhos)
export async function trackItem(item, { force = false } = {}) {
  const idx = await loadIndex('data/termos.json', (await db.get('kv', 'livros'))?.termos || null);
  for (const f of item.files || []) {
    if (!isTrackable(f.path)) { f.tids = f.tids || []; f.sug = f.sug || []; continue; }
    const manual = (f.tids || []).filter(l => l.m === 'manual');
    if (f.tids && f.tids.length && !force && !f.tids.some(l => l.m === 'auto')) continue;   // só manuais: não mexe
    const r = trackPath(idx, f.path); const ex = new Set(f.ex || []);
    const auto = r.links.filter(l => !ex.has(l.t) && !manual.some(m => m.t === l.t)).map(l => ({ t: l.t, s: l.s, m: 'auto', ...(l.v ? { v: l.v } : {}) }));
    f.tids = [...manual, ...auto];
    f.sug = r.sug.filter(x => !ex.has(x.t) && !f.tids.some(l => l.t === x.t));
  }
  return item;
}
export async function retrackAll() {
  const list = await listMedia();
  for (const it of list) await trackItem(it, { force: true });
  await putMedia(list); return list;
}
export async function linkTopic(id, i, tid) {
  return updateMedia(id, it => { const f = it.files.find(x => x.i === i); if (!f) return; f.ex = (f.ex || []).filter(t => t !== tid); f.tids = (f.tids || []).filter(l => l.t !== tid); f.tids.push({ t: tid, s: 2, m: 'manual' }); f.sug = (f.sug || []).filter(x => x.t !== tid); });
}
export async function unlinkTopic(id, i, tid) {
  return updateMedia(id, it => { const f = it.files.find(x => x.i === i); if (!f) return; f.tids = (f.tids || []).filter(l => l.t !== tid); f.ex = [...new Set([...(f.ex || []), tid])]; });
}
// vincula/desvincula todos os arquivos de uma pasta de uma vez (ex.: "toda a pasta Cardiologia → tópico X")
export async function linkMany(id, idxs, tid) { for (const i of idxs) await linkTopic(id, i, tid); }

// arquivos ligados a um tópico (para a página do tema)
export async function linksFor(tid) {
  const out = [];
  for (const it of await listMedia()) for (const f of it.files || []) { const l = (f.tids || []).find(x => x.t === tid); if (l) out.push({ item: it, file: f, link: l }); }
  return out;
}
export async function mediaCounts() { const c = {}; for (const it of await listMedia()) for (const f of it.files || []) for (const l of f.tids || []) c[l.t] = (c[l.t] || 0) + 1; return c; }

// ---------- adicionar ----------
const mkItem = o => ({ id: uid(), added: Date.now(), files: [], ...o });
async function finish(item) { await trackItem(item); const list = await listMedia(); list.unshift(item); await putMedia(list); return item; }
async function findIh(ih) { return (await listMedia()).find(m => m.ih && m.ih === ih) || null; }

export async function addMagnet(uri) {
  const m = parseMagnet(uri); const dup = await findIh(m.ih); if (dup) return { item: dup, dup: true };
  const item = mkItem({ kind: 'magnet', ih: m.ih, name: m.dn || ('Torrent ' + m.ih.slice(0, 8)), magnet: String(uri).trim(), trackers: m.trackers, ws: m.ws, size: 0, metaOk: false });
  return { item: await finish(item), dup: false };
}
export async function addTorrentFile(file) {
  const buf = new Uint8Array(await file.arrayBuffer()); const t = await parseTorrent(buf);
  const dup = await findIh(t.ih); if (dup) { if (!dup.metaOk) await applyMeta(dup.id, { name: t.name, files: t.files, tf: buf }); return { item: await getMedia(dup.id), dup: true }; }
  const item = mkItem({ kind: 'torrent', ih: t.ih, name: t.name, trackers: t.trackers, ws: t.ws, size: t.size, metaOk: true, files: t.files.map(f => ({ ...f, tids: [], sug: [] })) });
  await db.set('files', 'torrent:' + item.id, new Blob([buf]));
  return { item: await finish(item), dup: false };
}
// os metadados de um magnet chegam quando o iframe conecta a algum par
export async function applyMeta(id, { name, files, tf }) {
  const list = await listMedia(); const it = list.find(m => m.id === id); if (!it) return null;
  const prev = new Map((it.files || []).map(f => [f.i, f]));
  it.files = files.map(f => ({ i: f.i, path: f.path, len: f.len, tids: prev.get(f.i)?.tids || [], sug: prev.get(f.i)?.sug || [], ex: prev.get(f.i)?.ex || [] }));
  if (name && (!it.name || /^Torrent [0-9a-f]{8}$/.test(it.name))) it.name = name;
  it.size = files.reduce((a, f) => a + f.len, 0); it.metaOk = true;
  await trackItem(it); await putMedia(list);
  if (tf && tf.length) await db.set('files', 'torrent:' + id, new Blob([tf]));
  return it;
}
export async function torrentBytes(id) { const b = await db.get('files', 'torrent:' + id); return b ? new Uint8Array(await b.arrayBuffer()) : null; }

export async function addLocalFile(file) {
  const item = mkItem({ kind: 'local', name: file.name, size: file.size, metaOk: true, files: [{ i: 0, path: file.name, len: file.size, tids: [], sug: [] }], saved: { 0: true } });
  await db.set('files', `mfile:${item.id}:0`, file);
  return finish(item);
}
export async function addUrl(url) {
  let u; try { u = new URL(url); } catch { throw new Error('Link inválido.'); }
  if (!/^https?:$/.test(u.protocol)) throw new Error('Só links http(s) diretos para um arquivo de vídeo.');
  const name = decodeURIComponent(baseName(u.pathname)) || u.hostname;
  const item = mkItem({ kind: 'url', name, size: 0, metaOk: true, files: [{ i: 0, path: name, len: 0, url: u.href, tids: [], sug: [] }] });
  return finish(item);
}

// ---------- arquivos guardados no app (modo offline) ----------
export const savedKey = (id, i) => `mfile:${id}:${i}`;
export async function saveBlob(id, i, blob) { await db.set('files', savedKey(id, i), blob); await updateMedia(id, it => { (it.saved ||= {})[i] = true; }); }
export const getBlobSaved = (id, i) => db.get('files', savedKey(id, i));
export async function dropSaved(id, i) { await db.del('files', savedKey(id, i)); await updateMedia(id, it => { if (it.saved) delete it.saved[i]; }); }

// ---------- excluir (as notas escritas nas aulas continuam salvas) ----------
export async function removeMedia(id) {
  const list = await listMedia(); const it = list.find(m => m.id === id); if (!it) return;
  for (const f of it.files || []) await db.del('files', savedKey(id, f.i));
  await db.del('files', 'torrent:' + id);
  const pos = await allPos(); for (const k of Object.keys(pos)) if (k.startsWith(id + ':')) delete pos[k];
  await db.set('kv', 'mediapos', pos);
  await putMedia(list.filter(m => m.id !== id));
}
export async function renameMedia(id, name) { return updateMedia(id, it => { it.name = name.trim() || it.name; }); }
export const itemMagnet = it => it.magnet || (it.ih ? `magnet:?xt=urn:btih:${it.ih}` : '');
