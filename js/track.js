// Rastreio automático: liga nomes de arquivos/vídeos às trilhas (tópicos do edital) por termos, sinônimos e siglas.
// Sem dependências do navegador (roda também no Node para testes).

export const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

export function compileIndex(J) {
  const df = new Map();
  for (const terms of Object.values(J.topics)) for (const [rx] of terms) df.set(rx, (df.get(rx) || 0) + 1);
  const topics = [];
  for (const [tid, terms] of Object.entries(J.topics)) {
    const list = [];
    for (const [rx, w, kind] of terms) { try { list.push({ re: new RegExp(rx, 'i'), w, kind, df: df.get(rx) }); } catch { } }
    topics.push({ id: +tid, terms: list });
  }
  const acr = new Map(Object.entries(J.acr || {}).map(([k, [u, x]]) => [k, { u: !!u, x }]));
  const meta = new Map(Object.entries(J.meta || {}).map(([k, [a, q]]) => [+k, { a, q: !!q }]));
  return { topics, acr, meta };
}

// ---------- limpeza do nome do arquivo ----------
const TECH = /\b(?:\d{3,4}p|[hx]\.?26[45]|hevc|hdr|web-?dl|web-?rip|blu-?ray|brrip|dvdrip|dublado|legendado|aac|ac3|www\.[a-z0-9.-]+|[a-z0-9-]+\.(?:com|net|org|biz|info)(?:\.br)?)\b/gi;
function clean(s) {
  return String(s || '')
    .replace(/\[[^\]]*\]/g, ' ')            // [tags de site]
    .replace(TECH, ' ')
    .replace(/[_.]+/g, ' ')
    .replace(/\b(?:aula|aulas|parte|pt|cap|capitulo|modulo|mod|semana|dia|video|videos|vol|volume|ep|episodio|bloco|live)\s*\.?\s*\d+\b/gi, ' ')
    .replace(/^\s*\d+\s*[-–—.)]*\s*/, ' ')     // numeração no começo
    .replace(/\s+/g, ' ').trim();
}
export function prepare(path) {
  const parts = String(path || '').split('/').filter(Boolean);
  const file = clean((parts.pop() || '').replace(/\.[a-z0-9]{2,4}$/i, ''));
  const folders = parts.map(clean).filter(Boolean);
  return { file, folders };
}

// siglas: o token vira o texto por extenso e "acende" os termos dos tópicos
function expand(idx, text) {
  const extra = [];
  for (const tok of text.match(/[A-Za-z][A-Za-z0-9]{1,7}/g) || []) {
    const e = idx.acr.get(tok.toLowerCase()); if (!e) continue;
    if (e.u && !(tok === tok.toUpperCase() && tok.length >= 2)) continue;     // "ar", "ic", "fa" em minúsculas são palavras comuns
    extra.push(...e.x);
  }
  return extra.join(' ; ');
}
// pistas de contexto (área) no caminho: pasta "Pediatria", "Obstetrícia", "Cirurgia"...
const CTX = [
  ['PED', /\b(?:pediatri\w*|crianca\w*|infanti\w*|infancia|neonat\w*|recem[- ]?nascid\w*|lactente\w*|escolar|adolescen\w*|puericultura)\b/],
  ['GO', /\b(?:obstetric\w*|gestac\w*|gestante\w*|gravidez|gravida\w*|pre[- ]?natal|puerper\w*|parto|ginecolog\w*|mastolog\w*)\b/],
  ['CIR', /\b(?:cirurgi\w*|cirurgia|trauma\w*|urologi\w*|ortoped\w*|otorrino\w*|orl|oftalmolog\w*|proctolog\w*)\b/],
  ['COL', /\b(?:preventiva|saude coletiva|saude publica|sus|epidemiolog\w*|bioetica|bioestatistica)\b/],
  ['MFC', /\b(?:medicina de familia|mfc|atencao primaria|aps)\b/],
  ['SM', /\b(?:psiquiatri\w*|saude mental)\b/],
  ['CM', /\b(?:clinica medica|medicina interna|cardiologi\w*|pneumologi\w*|gastro\w*|nefrologi\w*|endocrin\w*|hematolog\w*|infectolog\w*|reumatolog\w*|neurologi\w*|geriatri\w*|adulto)\b/],
];
function context(text) {
  const n = norm(text), out = new Set();
  for (const [a, rx] of CTX) if (rx.test(n)) out.add(a);
  return out;
}
const variants = t => { const n = norm(t); return [n, n.replace(/-/g, ' ')]; };

// devolve [{t, s}] ordenado; s ~ 0..2
export function matchPath(idx, path) {
  const { file, folders } = prepare(path);
  const srcs = [
    { text: file, w: 1.0 }, { text: expand(idx, file), w: 0.85 },
    { text: folders.join(' ; '), w: 0.45 }, { text: expand(idx, folders.join(' ; ')), w: 0.38 },
  ].filter(x => x.text).map(x => ({ v: variants(x.text), w: x.w }));
  const ctx = context(file + ' ; ' + folders.join(' ; ') + ' ; ' + (idx.acr ? expand(idx, file) : ''));
  // 1ª passada: acertos de cada tópico, com a posição do trecho casado
  const all = [];
  for (const T of idx.topics) {
    const hits = new Map();
    for (const term of T.terms) {
      let best = 0, span = null;
      for (let si = 0; si < srcs.length; si++) { const s = srcs[si]; if (s.w <= best) continue;
        for (let vi = 0; vi < s.v.length; vi++) { const m = term.re.exec(s.v[vi]); if (m) { best = s.w; span = [si, vi, m.index, m.index + m[0].length]; break; } } }
      if (!best) continue;
      const val = term.w * best / (1 + 0.45 * (term.df - 1));
      const k = term.re.source; if (!hits.has(k) || hits.get(k).val < val) hits.set(k, { val, span });
    }
    if (hits.size) all.push({ T, hits: [...hits.values()] });
  }
  // 2ª passada: "o termo mais longo vence" — trecho contido em outro mais longo de outro tópico perde força
  const len = h => h.span[3] - h.span[2];
  const contained = (a, b) => a.span[0] === b.span[0] && a.span[1] === b.span[1] && b.span[2] <= a.span[2] && b.span[3] >= a.span[3] && len(b) > len(a);
  const out = [];
  for (const { T, hits } of all) {
    const vals = hits.map(h => {
      let v = h.val;
      for (const o of all) { if (o.T === T) continue;
        if (o.hits.some(h2 => contained(h, h2)) && !hits.some(h3 => len(h3) >= len(h) && h3 !== h && contained(h, h3) === false && h3.span[0] === h.span[0] && len(h3) >= len(o.hits.find(h2 => contained(h, h2))))) { v *= 0.45; break; } }
      return v;
    }).sort((a, b) => b - a);
    let s = vals[0] + 0.35 * (vals[1] || 0) + 0.15 * Math.min(1, vals.slice(2).reduce((a, b) => a + b, 0));
    const m = idx.meta && idx.meta.get(T.id);
    if (m) {
      if (ctx.size) s *= ctx.has(m.a) ? 1.25 : 0.8;             // pasta/arquivo diz a área: favorece o tópico da mesma área
      else if (m.q) s *= 0.85;                                   // sem pista: tópicos "na infância/na gestação" ficam atrás do geral
    }
    out.push({ t: T.id, s: Math.round(s * 100) / 100 });
  }
  return out.sort((a, b) => b.s - a.s);
}

export const AUTO_MIN = 0.55, SUG_MIN = 0.3;
export const confLabel = s => s >= 0.9 ? 'alta' : s >= AUTO_MIN ? 'média' : 'baixa';
// decide o que vira vínculo automático e o que fica só como sugestão
export function decide(res) {
  const links = [], sug = [];
  if (res[0] && res[0].s >= AUTO_MIN) {
    links.push({ t: res[0].t, s: res[0].s, m: 'auto' });
    if (res[1] && res[1].s >= Math.max(AUTO_MIN, 0.85 * res[0].s)) links.push({ t: res[1].t, s: res[1].s, m: 'auto' });
  }
  for (const r of res.slice(0, 4)) if (r.s >= SUG_MIN && !links.some(l => l.t === r.t)) sug.push({ t: r.t, s: r.s });
  return { links, sug: sug.slice(0, 3) };
}
// decide para um caminho completo; se o nome do arquivo não diz nada ("Aula 05.mp4"), tenta a pasta onde ele está
export function trackPath(idx, path) {
  const own = decide(matchPath(idx, path));
  if (own.links.length) return { ...own, via: 'arquivo' };
  const parts = String(path || '').split('/').filter(Boolean); parts.pop();
  if (parts.length) {
    const res = matchPath(idx, parts.join('/')).map(r => ({ ...r, s: Math.round(r.s * 0.9 * 100) / 100 }));
    const d = decide(res);
    if (d.links.length) { const seen = new Set(d.links.map(l => l.t)); return { links: d.links, sug: [...d.sug, ...own.sug].filter(x => !seen.has(x.t)).slice(0, 3), via: 'pasta' }; }
  }
  return { ...own, via: own.sug.length ? 'arquivo' : '' };
}
export function trackFiles(idx, files) { return files.map(f => trackPath(idx, f.path)); }

let cached = null;
// extra: termos que vêm do pacote privado de livros ({tid: [[regex, peso, tipo], ...]}) — títulos de capítulos, só no aparelho do usuário
export async function loadIndex(url = 'data/termos.json', extra = null) {
  if (cached) return cached;
  const J = await fetch(url).then(r => { if (!r.ok) throw new Error('termos.json ' + r.status); return r.json(); });
  if (extra) for (const [tid, L] of Object.entries(extra)) (J.topics[tid] ||= []).push(...L);
  return (cached = compileIndex(J));
}
export const resetIndex = () => { cached = null; };
