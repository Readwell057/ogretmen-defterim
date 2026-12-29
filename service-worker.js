const CACHE_NAME = 'ogretmen-defteri-v4';
const ASSETS = [
  './', './index.html', './manifest.json', './firebase-config.js',
  './icon-192.png', './icon-512.png', './icon-maskable-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.all(ASSETS.map((url) => cache.add(url).catch(()=>{})))
    )
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// Sadece kendi dosyalarımızı ve Firebase SDK dosyalarını (çevrimdışı açılış için) yönet.
// Firestore / Auth ağ istekleri service worker'dan GEÇMEZ (senkron bozulmasın diye).
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if(req.method !== 'GET') return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  const isFirebaseSdk = url.hostname === 'www.gstatic.com' && url.pathname.startsWith('/firebasejs/');
  if(!sameOrigin && !isFirebaseSdk) return;

  const put = (response) => {
    if(response && response.ok){
      const copy = response.clone();
      caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(()=>{});
    }
    return response;
  };

  // Ayar dosyası: önce internet (değişiklik hemen görünsün), yoksa önbellek
  if(sameOrigin && url.pathname.endsWith('/firebase-config.js')){
    event.respondWith(fetch(req).then(put).catch(() => caches.match(req)));
    return;
  }

  // Diğerleri: önbellekten anında aç (internet olmasa da), arka planda tazele
  event.respondWith(
    caches.match(req).then((cached) => {
      const network = fetch(req).then(put).catch(() => cached);
      return cached || network;
    })
  );
});
