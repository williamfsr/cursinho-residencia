// Service worker: guarda o "casco" do app para funcionar offline. Não guarda PDFs nem o pacote privado.
const VERSION = 'modular-med-v1.4.0';
const SHELL = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'js/main.js', 'js/util.js', 'js/db.js', 'js/fsrs.js', 'js/data.js', 'js/store.js', 'js/planner.js', 'js/ui.js', 'js/pdf.js', 'js/practice.js', 'js/actions.js', 'js/sessions.js', 'js/richnote.js', 'js/track.js', 'js/torrent.js', 'js/media.js', 'js/icons.js', 'js/logo.js', 'js/theme.js', 'js/streamsrv.js',
  'js/views/home.js', 'js/views/plan.js', 'js/views/edital.js', 'js/views/tema.js', 'js/views/reader.js', 'js/views/flashcards.js', 'js/views/questoes.js',
  'js/views/simulados.js', 'js/views/praticar.js', 'js/views/stats.js', 'js/views/library.js', 'js/views/notes.js', 'js/views/extras.js', 'js/views/settings.js', 'js/views/revisao.js', 'js/views/midias.js',
  'data/syllabus.json', 'data/questions.json', 'data/curiosities.json', 'data/exams.json', 'data/termos.json',
  'vendor/pdfjs/pdf.min.mjs', 'vendor/pdfjs/pdf.worker.min.mjs',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', 'icons/favicon.svg', 'icons/favicon-32.png', 'icons/logo.svg',
  'fonts/inter-400.woff', 'fonts/inter-500.woff', 'fonts/inter-600.woff', 'fonts/crimson-400.woff', 'fonts/crimson-400i.woff', 'fonts/crimson-600.woff',
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => Promise.all(SHELL.map(u => c.add(u).catch(() => { })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  // rede primeiro para HTML/JS/JSON (pega atualizações), cache como reserva offline; cmaps/fonts do pdf.js: cache primeiro
  const heavy = /\/vendor\/pdfjs\/(cmaps|standard_fonts|wasm|iccs)\//.test(url.pathname);
  if (heavy) {
    e.respondWith(caches.open(VERSION).then(async c => { const m = await c.match(req); if (m) return m; const r = await fetch(req); if (r.ok) c.put(req, r.clone()); return r; }));
    return;
  }
  e.respondWith(fetch(req).then(r => { if (r.ok) { const cp = r.clone(); caches.open(VERSION).then(c => c.put(req, cp)); } return r; }).catch(() => caches.match(req).then(m => m || caches.match('index.html'))));
});
