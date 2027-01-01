// Abre sem internet: tenta a rede primeiro e usa a cópia guardada quando ela falha.
const CACHE = 'app-v10';
const BASE = ['./', 'index.html', 'dados.js', 'trabalho.js', 'firebase-config.js', 'instalar.js', 'manifest.webmanifest', 'icone-180.png', 'icone-192.png', 'icone-512.png'];
// Já guarda o Firebase na primeira visita, para abrir sem internet logo depois de instalar.
const FIREBASE = ['app', 'auth', 'firestore'].map(n => `https://www.gstatic.com/firebasejs/10.12.2/firebase-${n}.js`);
self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(async c => {
    await c.addAll(BASE.map(u => new Request(u, { cache: 'no-cache' })));
    await Promise.allSettled(FIREBASE.map(u => c.add(u)));
  }));
});
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k.startsWith('app-')).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || (u.origin !== location.origin && !/^(fonts\.googleapis|fonts\.gstatic|www\.gstatic)\.com$/.test(u.hostname))) return;
  const pedido = u.origin === location.origin && e.request.mode !== 'navigate' ? new Request(e.request, { cache: 'no-cache' }) : e.request;
  e.respondWith(fetch(pedido).then(r => {
    if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(CACHE).then(x => x.put(e.request, c))); }
    return r;
  }).catch(async () => await caches.match(e.request, { ignoreSearch: true }) || Response.error()));
});
