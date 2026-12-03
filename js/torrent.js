// Leitura local de links magnet e arquivos .torrent (sem rede) + ponte com o cliente WebTorrent, que roda isolado num iframe.
// O código de terceiros (WebTorrent) NÃO roda na página do app: fica num iframe "sandbox" sem acesso às suas notas, livros e progresso.

const td = new TextDecoder('utf-8');
const str = u8 => td.decode(u8);

// ---------- bencode ----------
function dec(u8, i, ctx, depth) {
  const c = u8[i];
  if (i >= u8.length || depth > 64) throw new Error('Arquivo .torrent inválido');
  if (c === 0x69) { let j = i + 1; while (j < u8.length && u8[j] !== 0x65) j++; if (j >= u8.length) throw new Error('Arquivo .torrent inválido'); return [Number(str(u8.subarray(i + 1, j))), j + 1]; }
  if (c === 0x6c) { const a = []; i++; while (i < u8.length && u8[i] !== 0x65) { const [v, n] = dec(u8, i, ctx, depth + 1); a.push(v); i = n; } return [a, i + 1]; }
  if (c === 0x64) {
    const o = {}; i++;
    while (i < u8.length && u8[i] !== 0x65) {
      const [k, n] = dec(u8, i, ctx, depth + 1); const key = str(k);
      const [v, n2] = dec(u8, n, ctx, depth + 1);
      if (depth === 0 && key === 'info') { ctx.s = n; ctx.e = n2; }
      o[key] = v; i = n2;
    }
    return [o, i + 1];
  }
  if (c >= 0x30 && c <= 0x39) { let j = i; while (j < u8.length && u8[j] !== 0x3a) j++; if (j >= u8.length) throw new Error('Arquivo .torrent inválido'); const len = Number(str(u8.subarray(i, j))); return [u8.subarray(j + 1, j + 1 + len), j + 1 + len]; }
  throw new Error('Arquivo .torrent inválido');
}
const hex = u8 => [...u8].map(b => b.toString(16).padStart(2, '0')).join('');
async function sha1hex(u8) { return hex(new Uint8Array(await crypto.subtle.digest('SHA-1', u8))); }
const sOf = (o, ...ks) => { for (const k of ks) if (o[k]) return str(o[k]); return ''; };

// lê um .torrent (Uint8Array) e devolve {ih, name, size, files:[{i,path,len}], trackers, ws}
export async function parseTorrent(buf) {
  try { return await parseTorrentRaw(buf); } catch (e) { throw /inválido/.test(String(e && e.message)) ? e : new Error('Este arquivo não parece ser um .torrent válido.'); }
}
async function parseTorrentRaw(buf) {
  const u8 = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  const ctx = {}; let top;
  try { [top] = dec(u8, 0, ctx, 0); } catch { throw new Error('Este arquivo não parece ser um .torrent válido.'); }
  const info = top?.info; if (!info || ctx.s == null) throw new Error('Este arquivo não parece ser um .torrent válido.');
  const name = sOf(info, 'name.utf-8', 'name') || 'torrent';
  const files = [];
  if (Array.isArray(info.files)) {
    info.files.forEach((f, i) => {
      const parts = (f['path.utf-8'] || f.path || []).map(str);
      files.push({ i, path: [name, ...parts].join('/'), len: Number(f.length) || 0 });
    });
  } else files.push({ i: 0, path: name, len: Number(info.length) || 0 });
  const trackers = new Set();
  if (top.announce) trackers.add(str(top.announce));
  for (const tier of top['announce-list'] || []) for (const t of (Array.isArray(tier) ? tier : [tier])) trackers.add(str(t));
  const ws = top['url-list'] ? (Array.isArray(top['url-list']) ? top['url-list'] : [top['url-list']]).map(str) : [];
  return { ih: await sha1hex(u8.subarray(ctx.s, ctx.e)), name, size: files.reduce((a, f) => a + f.len, 0), files, trackers: [...trackers], ws };
}

// ---------- magnet ----------
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
function b32ToHex(s) {
  let bits = ''; for (const c of s.toUpperCase()) { const v = B32.indexOf(c); if (v < 0) return ''; bits += v.toString(2).padStart(5, '0'); }
  let out = ''; for (let i = 0; i + 4 <= bits.length && out.length < 40; i += 4) out += parseInt(bits.slice(i, i + 4), 2).toString(16);
  return out.slice(0, 40);
}
export const isMagnet = s => /^magnet:\?/i.test(String(s || '').trim());
export function parseMagnet(uri) {
  uri = String(uri || '').trim();
  if (!isMagnet(uri)) throw new Error('Isto não é um link magnet (deve começar com “magnet:?”).');
  const q = new URLSearchParams(uri.slice(uri.indexOf('?') + 1));
  const xt = (q.getAll('xt').find(x => /^urn:btih:/i.test(x)) || '').slice(9);
  let ih = '';
  if (/^[0-9a-f]{40}$/i.test(xt)) ih = xt.toLowerCase(); else if (/^[A-Z2-7]{32}$/i.test(xt)) ih = b32ToHex(xt);
  if (!ih) throw new Error('O link magnet não tem um identificador (btih) válido.');
  return { ih, dn: (q.get('dn') || '').trim(), trackers: q.getAll('tr'), ws: q.getAll('ws') };
}
export function magnetOf({ ih, name, trackers = [], ws = [] }) {
  const p = [`xt=urn:btih:${ih}`]; if (name) p.push('dn=' + encodeURIComponent(name));
  for (const t of trackers) p.push('tr=' + encodeURIComponent(t)); for (const w of ws) p.push('ws=' + encodeURIComponent(w));
  return 'magnet:?' + p.join('&');
}

// ---------- tipos de arquivo ----------
export const VIDEO_RX = /\.(mp4|m4v|webm|mov|mkv|avi|ogv|mpg|mpeg|ts|wmv|flv)$/i;
export const PLAYABLE_RX = /\.(mp4|m4v|webm|mov|ogv)$/i;   // o que o navegador costuma tocar sem converter
export const isVideo = p => VIDEO_RX.test(p);
export const isPlayable = p => PLAYABLE_RX.test(p);
export const baseName = p => String(p).split('/').pop();
export function fmtSize(n) { n = Number(n) || 0; if (n >= 1e9) return (n / 1e9).toFixed(2).replace('.', ',') + ' GB'; if (n >= 1e6) return (n / 1e6).toFixed(1).replace('.', ',') + ' MB'; if (n >= 1e3) return Math.round(n / 1e3) + ' KB'; return n + ' B'; }

// ---------- cliente WebTorrent isolado (iframe sandbox) ----------
export const CDN_URL = 'https://cdn.jsdelivr.net/npm/webtorrent@1.9.7/webtorrent.min.js';
function frameHtml(vendorUrl) {
  return `<!doctype html><html><head><meta charset="utf-8"><style>
html,body{margin:0;height:100%;background:#000;color:#cfe;font:14px system-ui,sans-serif;overflow:hidden}
#v{width:100%;height:100%;background:#000;display:none;object-fit:contain}
#m{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;text-align:center;padding:1rem;white-space:pre-line}
</style></head><body><video id="v" controls playsinline></video><div id="m"></div><script>
var client=null,tor=null,cur=null,prog=null,tick=null;
// trackers web (wss) públicos: o navegador só usa estes; sem eles um magnet só com udp/http nunca acha ninguém
var WS=["wss://tracker.openwebtorrent.com","wss://tracker.webtorrent.dev","wss://tracker.files.fm:7073/announce"];
var v=document.getElementById('v'),mEl=document.getElementById('m');
function post(m){parent.postMessage(m,'*');}
function say(t){mEl.style.display=t?'flex':'none';mEl.textContent=t||'';}
function loadLib(cb){
  if(window.WebTorrent)return cb();
  var s=document.createElement('script');s.src=${JSON.stringify(vendorUrl)};
  s.onload=function(){window.WebTorrent?cb():fail();};
  s.onerror=function(){var c=document.createElement('script');c.src=${JSON.stringify(CDN_URL)};c.onload=function(){window.WebTorrent?cb():fail();};c.onerror=fail;document.head.appendChild(c);};
  document.head.appendChild(s);
  function fail(){say('Não consegui carregar o WebTorrent.\\nVerifique a internet ou coloque o arquivo em vendor/webtorrent.min.js');post({t:'err',msg:'Não consegui carregar o WebTorrent (sem internet?).'});}
}
function startProg(){clearInterval(prog);prog=setInterval(function(){if(!tor)return;post({t:'prog',progress:tor.progress||0,fprog:cur?(cur.progress||0):null,down:tor.downloadSpeed||0,up:tor.uploadSpeed||0,peers:tor.numPeers||0,done:tor.downloaded||0});},1000);}
function onMeta(t){
  try{t.deselect(0,t.pieces.length-1,false);}catch(e){}
  var tf=null;try{if(t.torrentFile)tf=new Uint8Array(t.torrentFile);}catch(e){}
  post({t:'meta',name:t.name,ih:t.infoHash,files:t.files.map(function(f,i){return{i:i,path:f.path,len:f.length};}),tf:tf});
}
function getBlob(f,cb){var r=(f.getBlob||f.blob).call(f,cb);if(r&&r.then)r.then(function(b){cb(null,b);},cb);}
window.addEventListener('message',function(e){
  if(e.source!==parent)return; var m=e.data||{};
  if(m.t==='add'){
    say('Procurando pares… (só conecta a pares WebRTC)');
    loadLib(function(){
      try{if(tor){tor.destroy();tor=null;}if(!client){client=new WebTorrent();client.on('error',function(er){post({t:'err',msg:String(er&&er.message||er)});});}
      var src=m.src; if(src&&typeof src!=='string'){try{src=new File([src],'x.torrent');}catch(er){}}
      tor=client.add(src,{announce:WS},onMeta);tor.on('error',function(er){post({t:'err',msg:String(er&&er.message||er)});});
      startProg();}catch(er){post({t:'err',msg:String(er&&er.message||er)});}
    });
  }else if(m.t==='play'){
    if(!tor)return; var f=tor.files[m.i]; if(!f)return; cur=f;
    tor.files.forEach(function(x){if(x!==f)x.deselect();}); f.select();
    v.style.display='block'; say('Carregando o vídeo…');
    var pos=m.pos||0;
    v.onloadedmetadata=function(){say('');if(pos>1){try{v.currentTime=pos;}catch(er){} pos=0;}};
    v.onended=function(){post({t:'ended'});};
    v.onerror=function(){post({t:'err',msg:'O navegador não conseguiu tocar este formato. Use ⬇ Baixar e abra em outro player.'});};
    clearInterval(tick);tick=setInterval(function(){post({t:'time',cur:v.currentTime||0,dur:isFinite(v.duration)?v.duration:0,paused:v.paused});},500);
    try{f.renderTo(v,{autoplay:true,controls:true},function(er){if(er)post({t:'err',msg:String(er.message||er)});});}catch(er){post({t:'err',msg:String(er&&er.message||er)});}
  }else if(m.t==='seek'){try{v.currentTime=m.s;}catch(er){}}
  else if(m.t==='pause'){v.pause();}
  else if(m.t==='rate'){try{v.playbackRate=m.v||1;}catch(er){}}
  else if(m.t==='skip'){try{v.currentTime=Math.max(0,(v.currentTime||0)+(m.s||0));}catch(er){}}
  else if(m.t==='capture'){
    try{var c=document.createElement('canvas');c.width=v.videoWidth||640;c.height=v.videoHeight||360;c.getContext('2d').drawImage(v,0,0,c.width,c.height);post({t:'captured',rid:m.rid,data:c.toDataURL('image/jpeg',0.9)});}
    catch(er){post({t:'captured',rid:m.rid,data:null});}
  }else if(m.t==='save'){
    if(!tor)return; var g=tor.files[m.i]; if(!g)return;
    tor.files.forEach(function(x){if(x!==g)x.deselect();}); g.select(); cur=g; say('Baixando '+g.name+'…');
    getBlob(g,function(er,b){say('');if(er||!b)return post({t:'err',msg:'Falha ao baixar o arquivo.'});post({t:'blob',rid:m.rid,name:g.name,blob:b});});
  }else if(m.t==='stop'){
    clearInterval(prog);clearInterval(tick);try{v.pause();v.removeAttribute('src');v.load();}catch(er){} v.style.display='none';say('');
    try{if(tor){tor.destroy();tor=null;}}catch(er){}
  }
});
post({t:'ready'});
</script></body></html>`;
}

// controlador do iframe (lado do app)
export function createTorrentFrame() {
  const fr = document.createElement('iframe');
  fr.setAttribute('sandbox', 'allow-scripts allow-presentation');   // sem allow-same-origin: o iframe não enxerga os dados do app
  fr.setAttribute('allow', 'fullscreen; autoplay; picture-in-picture'); fr.allowFullscreen = true;
  fr.title = 'Player de torrent'; fr.className = 'tframe';
  fr.srcdoc = frameHtml(new URL('vendor/webtorrent.min.js', location.href).href);
  const handlers = {}; const waits = new Map(); let rid = 0; let readyP;
  const onMsg = e => {
    if (e.source !== fr.contentWindow) return;
    const m = e.data || {}; if (!m.t) return;
    if (m.rid && waits.has(m.rid)) { waits.get(m.rid)(m); waits.delete(m.rid); return; }
    (handlers[m.t] || []).forEach(f => f(m));
  };
  window.addEventListener('message', onMsg);
  readyP = new Promise(res => { (handlers.ready ||= []).push(res); });
  const send = m => readyP.then(() => fr.contentWindow?.postMessage(m, '*'));
  return {
    el: fr, send,
    on(t, f) { (handlers[t] ||= []).push(f); return this; },
    ask(m, ms = 15000) { return new Promise(res => { const id = ++rid; waits.set(id, res); setTimeout(() => { if (waits.delete(id)) res(null); }, ms); send({ ...m, rid: id }); }); },
    destroy() { try { fr.contentWindow?.postMessage({ t: 'stop' }, '*'); } catch { } window.removeEventListener('message', onMsg); setTimeout(() => fr.remove(), 50); },
  };
}
