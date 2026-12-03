// Acesso aos PDFs guardados no aparelho (IndexedDB) e renderização por página -------
import { db } from './db.js';
import { D } from './data.js';

let lib = null;
async function pdfjs() {
  if (lib) return lib;
  lib = await import('../vendor/pdfjs/pdf.min.mjs');
  lib.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdfjs/pdf.worker.min.mjs', import.meta.url).href;
  return lib;
}
const base = p => new URL('../vendor/pdfjs/' + p, import.meta.url).href;

let haveSet = null;
export async function refreshHave() { haveSet = new Set((await db.keys('files')).filter(k => String(k).startsWith('pdf:')).map(k => String(k).slice(4))); D.have = new Set(haveSet); return haveSet; }
export async function haveBook(id) { if (!haveSet) await refreshHave(); return haveSet.has(id); }
export async function importBook(id, file) {
  await db.set('files', 'pdf:' + id, file);
  await db.set('kv', 'pdfmeta:' + id, { name: file.name, size: file.size, ts: Date.now() });
  docCache.delete(id); await refreshHave();
}
export async function removeBook(id) { await db.del('files', 'pdf:' + id); await db.del('kv', 'pdfmeta:' + id); docCache.delete(id); await refreshHave(); }
export const bookMeta = id => db.get('kv', 'pdfmeta:' + id);

const docCache = new Map(); // id -> Promise<{doc, num}>
export function openDoc(id) {
  if (docCache.has(id)) return docCache.get(id);
  const pr = (async () => {
    const blob = await db.get('files', 'pdf:' + id);
    if (!blob) throw new Error('PDF não importado');
    const L = await pdfjs();
    const data = new Uint8Array(await blob.arrayBuffer());
    const task = L.getDocument({ data, cMapUrl: base('cmaps/'), cMapPacked: true, standardFontDataUrl: base('standard_fonts/'), wasmUrl: base('wasm/'), iccUrl: base('iccs/'), isEvalSupported: false, enableXfa: false });
    const doc = await task.promise;
    return { doc, num: doc.numPages };
  })();
  docCache.set(id, pr);
  // mantém no máximo 2 documentos abertos
  if (docCache.size > 2) { const first = docCache.keys().next().value; const old = docCache.get(first); docCache.delete(first); old.then(o => o.doc.destroy()).catch(() => { }); }
  pr.catch(() => docCache.delete(id));
  return pr;
}

// cache de páginas renderizadas (LRU)
const pageCache = new Map(); const LIM = 14;
export async function pageBitmap(id, num, boxW, boxH, dpr = 1) {
  const key = `${id}:${num}:${Math.round(boxW)}x${Math.round(boxH)}@${dpr}`;
  if (pageCache.has(key)) { const v = pageCache.get(key); pageCache.delete(key); pageCache.set(key, v); return v; }
  const pr = (async () => {
    const { doc, num: n } = await openDoc(id);
    if (num < 1 || num > n) return null;
    const page = await doc.getPage(num);
    const v1 = page.getViewport({ scale: 1 });
    const s = Math.min(boxW / v1.width, boxH / v1.height) * dpr;
    const vp = page.getViewport({ scale: s });
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.floor(vp.width)); c.height = Math.max(1, Math.floor(vp.height));
    const ctx = c.getContext('2d', { alpha: false }); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
    await page.render({ canvasContext: ctx, viewport: vp, canvas: c }).promise;
    page.cleanup();
    return c;
  })();
  pageCache.set(key, pr);
  if (pageCache.size > LIM) pageCache.delete(pageCache.keys().next().value);
  pr.catch(() => pageCache.delete(key));
  return pr;
}
export async function pageAspect(id, num) {
  const { doc } = await openDoc(id); const p = await doc.getPage(Math.max(1, num)); const v = p.getViewport({ scale: 1 }); p.cleanup(); return v.width / v.height;
}
export function clearPageCache() { pageCache.clear(); }

// busca de texto (varre as páginas aos poucos)
export async function searchBook(id, query, onHit, onProg, signal, from = 1) {
  const { doc, num } = await openDoc(id);
  const q = query.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  let hits = 0;
  for (let k = 0; k < num; k++) {
    if (signal.aborted) return hits;
    const p = ((from - 1 + k) % num) + 1;
    const pg = await doc.getPage(p);
    const tc = await pg.getTextContent();
    const txt = tc.items.map(i => i.str).join(' ');
    pg.cleanup();
    const n = txt.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    const i = n.indexOf(q);
    if (i >= 0) { hits++; onHit({ p, snip: txt.slice(Math.max(0, i - 50), i + 90).replace(/\s+/g, ' ') }); if (hits >= 40) return hits; }
    if (k % 25 === 0) onProg(k, num);
  }
  return hits;
}
export function chapterAt(bookId, p) {
  const b = D.bookById[bookId]; if (!b) return null; let best = null;
  for (const c of b.ch) if (c[1] <= p && (!best || c[1] >= best[1])) best = c;
  return best;
}
