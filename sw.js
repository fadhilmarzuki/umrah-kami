const CACHE = 'umrahkami-v31';
const ASSETS = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png', './lib/hafs.woff2', './lib/quran.json'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

function timeout(ms, p) {
  return new Promise((res, rej) => { const t = setTimeout(() => rej(new Error('timeout')), ms); p.then(v => { clearTimeout(t); res(v); }, e => { clearTimeout(t); rej(e); }); });
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Firebase / API calls: never cache
  if (/firestore|googleapis\.com\/(identitytoolkit|v1)|firebase/i.test(url.href) && !/fonts\.googleapis/.test(url.href)) return;
  // API dinamik (kumpulan khatam, al-Quran): jangan cache dalam service worker
  if (/script\.google\.com|script\.googleusercontent\.com|api\.alquran\.cloud|nominatim\.openstreetmap\.org|tile\.openstreetmap\.org/.test(url.hostname)) return;

  if (req.mode === 'navigate') {
    // network first (short timeout), fallback to cache — so updates arrive but app still opens offline
    e.respondWith(
      timeout(3500, fetch(req)).then(r => { const cp = r.clone(); caches.open(CACHE).then(c => c.put('./index.html', cp)); return r; })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }
  // everything else: cache first, then network (and store, incl. Google Fonts)
  e.respondWith(
    caches.match(req).then(hit => hit || fetch(req).then(r => {
      if (r && (r.ok || r.type === 'opaque')) { const cp = r.clone(); caches.open(CACHE).then(c => c.put(req, cp)); }
      return r;
    }).catch(() => hit))
  );
});
