/* Cache only this project on the shared GitHub Pages origin. */
const PREFIX = 'controle-financeiro-2-fluxo-';
const CACHE_NAME = PREFIX + '20261217-3';
const scope = new URL(self.registration.scope);
const core = ['', 'index.html', 'login.html', 'fluxo-cards.html', 'manifest.webmanifest',
  'finance-assistant-parser.js', 'finance-assistant-help.js', 'finance-assistant-controller.js', 'finance-assistant-ledger.js',
  'finance-assistant-ui.js', 'finance-assistant-model.js', 'finance-assistant-model-worker.js', 'finance-assistant.css', 'finance-data-guard.js'].map(path => new URL(path,scope).href);
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(core)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key !== CACHE_NAME && (key.startsWith(PREFIX) || key === 'fluxo-v10'))
    .map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const req=event.request, url=new URL(req.url);
  if(req.method!=='GET' || url.origin!==scope.origin || !url.pathname.startsWith(scope.pathname) ||
    !['document','script','style','image','manifest','worker'].includes(req.destination))return;
  event.respondWith((async () => {
    const cache=await caches.open(CACHE_NAME);
    try {
      const fresh=await fetch(req);
      if(fresh.ok && fresh.type==='basic' && !fresh.redirected) {
        try { await cache.put(req,fresh.clone()); } catch (_) { /* Quota: keep the network response. */ }
      }
      return fresh;
    } catch (_) {
      const cached=await cache.match(req,{ignoreSearch:true});
      return cached||new Response('Offline. Reabra o Fluxo com uma conexão.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});
    }
  })());
});
