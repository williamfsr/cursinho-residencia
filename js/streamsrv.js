// Servidor local de streaming (opcional) — "Modular Med Stream".
// É a mesma ideia do Stremio: o app (navegador) não fala com o BitTorrent; quem fala é um programinha no seu computador
// (pasta modular-med-stream), que entrega o vídeo por HTTP em http://127.0.0.1. Assim funcionam torrents comuns (TCP/UDP/DHT).
// Este módulo guarda o endereço, testa a conexão e oferece uma "ponte" com a mesma interface do cliente WebTorrent do navegador.

const KEY = 'mm_stream';      // fica só neste aparelho (localStorage); não vai para o backup

export function getCfg() {
  try { const c = JSON.parse(localStorage.getItem(KEY) || 'null'); return c && c.base && c.key ? c : null; } catch { return null; }
}
export function parseAddr(txt) {
  let u; try { u = new URL(String(txt || '').trim()); } catch { throw new Error('Endereço inválido. Cole o endereço completo que aparece na janela do servidor.'); }
  if (!/^https?:$/.test(u.protocol)) throw new Error('O endereço deve começar com http://');
  const key = u.searchParams.get('k');
  if (!key) throw new Error('Faltou a chave (a parte “?k=…”). Cole o endereço inteiro que aparece na janela do servidor.');
  return { base: u.origin, key };
}
export function setCfg(txt) { const c = parseAddr(txt); localStorage.setItem(KEY, JSON.stringify(c)); okCache = null; return c; }
export function clearCfg() { localStorage.removeItem(KEY); okCache = null; }

const url = (cfg, p) => `${cfg.base}${p}${p.includes('?') ? '&' : '?'}k=${encodeURIComponent(cfg.key)}`;
export const streamUrl = (cfg, ih, i) => url(cfg, `/s/${ih}/${i}`);

async function call(cfg, path, opts = {}, ms = 10000) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url(cfg, path), { ...opts, signal: ctl.signal });
    const body = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(body.error || `O servidor respondeu ${r.status}`), { status: r.status });
    return body;
  } finally { clearTimeout(t); }
}

// testa a conexão: { ok:true, version, engine } ou { ok:false, reason:'sem-config'|'offline'|'chave'|'outro', msg }
export async function ping(cfg = getCfg()) {
  if (!cfg) return { ok: false, reason: 'sem-config', msg: 'Nenhum servidor configurado.' };
  try { const r = await call(cfg, '/status', {}, 3500); return r && r.app === 'modular-med-stream' ? { ok: true, version: r.version, engine: r.engine } : { ok: false, reason: 'outro', msg: 'Esse endereço não é do Modular Med Stream.' }; }
  catch (e) {
    if (e.status === 401) return { ok: false, reason: 'chave', msg: 'A chave não confere. Copie de novo o endereço que aparece na janela do servidor.' };
    return { ok: false, reason: 'offline', msg: 'Não consegui falar com o servidor. Ele está aberto? (janela do Modular Med Stream) O navegador pode ter pedido permissão para acessar a rede local: permita.' };
  }
}

// devolve a configuração se o servidor responde agora (resultado guardado por alguns segundos), senão null
let okCache = null;
export async function available(force = false) {
  const cfg = getCfg(); if (!cfg) return null;
  if (!force && okCache && okCache.k === cfg.key + cfg.base && Date.now() - okCache.t < 8000) return okCache.ok ? cfg : null;
  const r = await ping(cfg); okCache = { k: cfg.key + cfg.base, t: Date.now(), ok: r.ok };
  return r.ok ? cfg : null;
}

export const info = (cfg, ih) => call(cfg, `/t/${ih}`);
export async function addSrc(cfg, src) {
  return typeof src === 'string'
    ? call(cfg, '/add', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ src }) })
    : call(cfg, '/add-file', { method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: src }, 30000);
}
export const removeTorrent = (cfg, ih) => call(cfg, `/t/${ih}`, { method: 'DELETE' });

// adiciona o item ao servidor e espera até a lista de arquivos estar pronta (precisa de pares). onTick(info) a cada segundo.
export async function prepare(cfg, src, onTick, isDead) {
  let t = await addSrc(cfg, src);
  for (; ;) {
    if (isDead && isDead()) throw new Error('cancelado');
    if (t.error) throw new Error(t.error);
    if (t.ready) return t;
    if (onTick) onTick(t);
    await new Promise(r => setTimeout(r, 1000));
    try { t = await info(cfg, t.ih); }
    catch (e) { if (e.status === 404) t = await addSrc(cfg, src); else throw e; }
  }
}

// Mesma interface do createTorrentFrame() (el, send, on, ask, destroy), mas falando com o servidor local.
// Mensagens que emite: 'meta' (lista de arquivos), 'prog' (progresso/pares), 'err'.
export function createServerFrame(cfg) {
  const handlers = {}; let dead = false, timer = null, ih = null, metaSent = false, src = null;
  const emit = (t, m) => (handlers[t] || []).forEach(f => f(m));
  const el = document.createElement('div'); el.hidden = true; el.className = 'tframe-srv';
  async function tick() {
    if (dead) return;
    try {
      const t = await info(cfg, ih);
      if (t.error) emit('err', { msg: t.error });
      if (t.ready && !metaSent) { metaSent = true; emit('meta', { name: t.name, ih, files: t.files.map(f => ({ i: f.i, path: f.path, len: f.len })), tf: null }); }
      emit('prog', { progress: t.progress || 0, fprog: null, down: t.down || 0, up: t.up || 0, peers: t.peers || 0, done: t.done || 0 });
    } catch (e) {
      if (e.status === 404 && src) { try { await addSrc(cfg, src); } catch { } }
      else emit('err', { msg: 'Perdi a conexão com o servidor de streaming. Ele continua aberto?' });
    }
    if (!dead) timer = setTimeout(tick, 1000);
  }
  async function start(s) {
    src = s;
    try { const t = await addSrc(cfg, s); ih = t.ih; tick(); }
    catch (e) { emit('err', { msg: String(e.message || e) }); }
  }
  const api = {
    el,
    send(m) { if (m && m.t === 'add') start(m.src); },
    on(t, f) { (handlers[t] ||= []).push(f); return api; },
    async ask(m) {
      if (!m || m.t !== 'save' || !ih) return null;
      try { const r = await fetch(streamUrl(cfg, ih, m.i)); if (!r.ok) return null; return { blob: await r.blob() }; } catch { return null; }
    },
    destroy() { dead = true; clearTimeout(timer); el.remove(); },
  };
  return api;
}
