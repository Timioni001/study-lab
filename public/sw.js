// Study Lab offline support. Your notebooks and cards already live on this device (IndexedDB),
// so the only thing to keep is the app itself: its pages and their scripts.
const VERSION = new URL(self.location.href).searchParams.get('v') || 'v1';
const CACHE = `studylab-${VERSION}`;
const PAGES = ['/', '/review', '/plan', '/progress', '/settings', '/method'];

async function precache() {
  const cache = await caches.open(CACHE);
  const assets = new Set(['/icon-192.png', '/icon-512.png', '/sql-wasm.wasm', '/pdf.worker.min.mjs']);
  for (const page of PAGES) {
    try {
      const res = await fetch(page, { cache: 'no-cache' });
      if (!res.ok) continue;
      const html = await res.clone().text();
      await cache.put(page, res);
      for (const m of html.matchAll(/\/_next\/static\/[^"'\s)\\]+/g)) assets.add(m[0]);
    } catch { /* offline during install: try again next time */ }
  }
  await Promise.all([...assets].map((u) => cache.add(u).catch(() => {})));
}

self.addEventListener('install', (e) => {
  e.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('studylab-') && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

async function fromNetwork(req) {
  const cache = await caches.open(CACHE);
  try {
    const res = await fetch(req);
    if (res.ok && res.type === 'basic') cache.put(req, res.clone());
    return res;
  } catch (err) {
    const hit = (await cache.match(req)) || (req.mode === 'navigate' && ((await cache.match(req, { ignoreSearch: true })) || (await cache.match('/'))));
    if (hit) return hit;
    throw err;
  }
}

async function fromCache(req) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok && res.type === 'basic') cache.put(req, res.clone());
  return res;
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;
  // Pages: fresh when online, the saved copy when not.
  if (req.mode === 'navigate') return e.respondWith(fromNetwork(req));
  // Next's page data for in-app links. Let a failure fall through so Next loads the saved page.
  if (req.headers.get('RSC') === '1' || url.searchParams.has('_rsc')) return;
  // Built files never change under the same name.
  if (url.pathname.startsWith('/_next/static/')) return e.respondWith(fromCache(req));
  e.respondWith(fromNetwork(req));
});
