// Lets the installed app open without internet. Pages always come from the network first, so nobody sees
// old content while online. The admin panel, photos, videos and Supabase requests are never handled here.
const PAGES = 'pages-v2';
const FILES = 'files-v1';
const OFFLINE = '/offline.html';

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(PAGES).then((c) => c.addAll([OFFLINE, '/icon.svg'])).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (![PAGES, FILES].includes(key)) await caches.delete(key);
    await self.clients.claim();
  })());
});

async function save(name, request, response, max) {
  const cache = await caches.open(name);
  await cache.put(request, response);
  const keys = (await cache.keys()).filter((k) => ![OFFLINE, '/icon.svg'].includes(new URL(k.url).pathname));
  for (const old of keys.slice(0, Math.max(0, keys.length - max))) await cache.delete(old);
}

async function page(event) {
  const url = new URL(event.request.url);
  const key = url.origin + url.pathname;
  try {
    const response = await fetch(event.request);
    if (response.ok && !response.redirected) event.waitUntil(save(PAGES, key, response.clone(), 30));
    return response;
  } catch {
    return (await caches.match(key)) ?? caches.match(OFFLINE);
  }
}

async function file(event) {
  const saved = await caches.match(event.request);
  if (saved) return saved;
  const response = await fetch(event.request);
  if (response.ok) event.waitUntil(save(FILES, event.request, response.clone(), 120));
  return response;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/admin')) return;
  if (request.mode === 'navigate') event.respondWith(page(event));
  // Files here have a unique name for every version, so a saved copy is never out of date.
  else if (url.pathname.startsWith('/_astro/')) event.respondWith(file(event));
  else if (url.pathname === '/icon.svg') event.respondWith(fetch(request).catch(() => caches.match('/icon.svg')));
});
