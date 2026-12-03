// IndexedDB: kv (estado/JSON), files (PDFs e imagens como Blob), notes, qb (corpo das questões do pacote privado)
const NAME = 'cursinho-residencia', VER = 2;
let _db;
function open() {
  if (_db) return _db;
  _db = new Promise((res, rej) => {
    const r = indexedDB.open(NAME, VER);
    r.onupgradeneeded = () => {
      const d = r.result;
      for (const s of ['kv', 'files', 'notes', 'qb']) if (!d.objectStoreNames.contains(s)) d.createObjectStore(s);
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  return _db;
}
function tx(store, mode, fn) {
  return open().then(db => new Promise((res, rej) => {
    const t = db.transaction(store, mode);
    const st = t.objectStore(store);
    let out;
    const rq = fn(st);
    if (rq) rq.onsuccess = () => { out = rq.result; };
    t.oncomplete = () => res(out);
    t.onerror = () => rej(t.error);
    t.onabort = () => rej(t.error);
  }));
}
export const db = {
  get: (store, k) => tx(store, 'readonly', s => s.get(k)),
  set: (store, k, v) => tx(store, 'readwrite', s => s.put(v, k)),
  del: (store, k) => tx(store, 'readwrite', s => s.delete(k)),
  getMany: (store, keys) => open().then(d => new Promise((res, rej) => {
    const t = d.transaction(store, 'readonly'); const st = t.objectStore(store); const out = new Array(keys.length);
    keys.forEach((k, i) => { const r = st.get(k); r.onsuccess = () => { out[i] = r.result; }; });
    t.oncomplete = () => res(out); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error);
  })),
  putMany: (store, entries) => open().then(d => new Promise((res, rej) => {
    const t = d.transaction(store, 'readwrite'); const st = t.objectStore(store);
    for (const [k, v] of entries) st.put(v, k);
    t.oncomplete = () => res(entries.length); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error);
  })),
  keys: store => tx(store, 'readonly', s => s.getAllKeys()),
  all: store => open().then(d => new Promise((res, rej) => {
    const out = {}; const t = d.transaction(store, 'readonly'); const s = t.objectStore(store);
    const c = s.openCursor();
    c.onsuccess = () => { const cur = c.result; if (cur) { out[cur.key] = cur.value; cur.continue(); } else res(out); };
    c.onerror = () => rej(c.error);
  })),
  clear: store => tx(store, 'readwrite', s => s.clear()),
  async persist() { try { return await navigator.storage?.persist?.(); } catch { return false; } },
  async estimate() { try { return await navigator.storage?.estimate?.(); } catch { return null; } },
};
