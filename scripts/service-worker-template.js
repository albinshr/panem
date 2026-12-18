const VERSION = '__CACHE_VERSION__';
const CORE_URLS = __CORE_URLS__;
const PAGE_CACHE = `panem-pages-${VERSION}`;
const ASSET_CACHE = `panem-assets-${VERSION}`;
const DATA_CACHE = `panem-data-${VERSION}`;
const CURRENT_CACHES = new Set([PAGE_CACHE, ASSET_CACHE, DATA_CACHE]);

function cacheNameFor(url) {
  if (url.pathname.startsWith('/assets/') && url.pathname.endsWith('.json')) return DATA_CACHE;
  if (url.pathname.startsWith('/_meta/')) return DATA_CACHE;
  return ASSET_CACHE;
}

function isStaticAsset(url) {
  return url.pathname.startsWith('/images/')
    || url.pathname.startsWith('/og/')
    || url.pathname.startsWith('/arena-scenes/')
    || url.pathname.endsWith('.woff2')
    || ['/favicon.svg', '/atlas-seal.svg', '/apple-touch-icon.png', '/manifest.webmanifest', '/not-found.css'].includes(url.pathname);
}

function validPath(value) {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//')) return null;
  const url = new URL(value, self.location.origin);
  return url.origin === self.location.origin ? url.pathname : null;
}

async function cachePage(path) {
  const clean = validPath(path);
  if (!clean) return;
  try {
    const response = await fetch(clean, { cache: 'no-cache' });
    if (response.ok && response.headers.get('content-type')?.includes('text/html')) {
      await (await caches.open(PAGE_CACHE)).put(clean, response);
    }
  } catch { /* Offline cache warming is best-effort. */ }
}

async function cacheAsset(value) {
  try {
    const url = new URL(value, self.location.origin);
    if (url.origin !== self.location.origin || !url.pathname.startsWith('/assets/')) return;
    const cache = await caches.open(cacheNameFor(url));
    if (await cache.match(url.pathname)) return;
    const response = await fetch(url.pathname, { cache: 'no-cache' });
    if (response.ok) await cache.put(url.pathname, response);
  } catch { /* Offline cache warming is best-effort. */ }
}

async function cacheCore(url) {
  if (url === '/') return cachePage(url);
  if (url.startsWith('/assets/')) return cacheAsset(url);
  try {
    const cache = await caches.open(ASSET_CACHE);
    if (await cache.match(url)) return;
    const response = await fetch(url, { cache: 'no-cache' });
    if (response.ok) await cache.put(url, response);
  } catch { /* Offline cache warming is best-effort. */ }
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    await Promise.all(CORE_URLS.map(cacheCore));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (!CURRENT_CACHES.has(name)) await caches.delete(name);
    }
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    await self.clients.claim();
    await Promise.all(windows.map((client) => cachePage(new URL(client.url).pathname)));
  })());
});

self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || data.type !== 'panem-cache-visit') return;
  event.waitUntil((async () => {
    await cachePage(data.path);
    const assets = Array.isArray(data.assets) ? data.assets.slice(0, 150) : [];
    await Promise.all(assets.map(cacheAsset));
  })());
});

async function cachedOfflineSections(pageCache) {
  const keys = await pageCache.keys();
  const cached = new Set(keys.map((request) => new URL(request.url).pathname));
  const sections = [
    ['/', 'Map'],
    ['/districts/', 'Districts'],
    ['/games/', 'Games'],
    ['/people/', 'People'],
    ['/reading-room/', 'Reading room'],
  ].filter(([path]) => cached.has(path));
  if (sections.length) return sections;
  return Array.from(cached).slice(0, 8).map((path) => [path, path]);
}

async function offlineFallback(pageCache) {
  const sections = await cachedOfflineSections(pageCache);
  const links = sections.map(([path, label]) => `<a href="${path}">${label}</a>`).join('');
  return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Offline — Panem.io</title><style>body{margin:0;padding:2rem;background:#101713;color:#e5e2cf;font:16px system-ui,sans-serif}a{display:inline-block;margin:.4rem .8rem .4rem 0;color:#ceaf78}main{max-width:34rem}</style></head><body><main><h1>You are offline</h1><p>This page is not stored in this browser yet. These cached archive sections are still available:</p><nav>${links}</nav></main></body></html>`, {
    status: 200,
    headers: { 'content-type': 'text/html; charset=utf-8' },
  });
}

async function navigation(request) {
  const path = new URL(request.url).pathname;
  const pageCache = await caches.open(PAGE_CACHE);
  try {
    const response = await fetch(request);
    if (response.ok && response.headers.get('content-type')?.includes('text/html')) await pageCache.put(path, response.clone());
    return response;
  } catch (error) {
    const cached = await pageCache.match(path);
    if (cached) return cached;
    return offlineFallback(pageCache);
  }
}

async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const key = new URL(request.url).pathname;
  const cached = await cache.match(key);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) await cache.put(key, response.clone());
  return response;
}

async function networkFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const key = new URL(request.url).pathname;
  try {
    const response = await fetch(request);
    if (response.ok) await cache.put(key, response.clone());
    return response;
  } catch (error) {
    const cached = await cache.match(key);
    if (cached) return cached;
    throw error;
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;

  if (request.mode === 'navigate') {
    event.respondWith(navigation(request));
  } else if (url.pathname.startsWith('/assets/')) {
    event.respondWith(cacheFirst(request, cacheNameFor(url)));
  } else if (url.pathname.startsWith('/_meta/')) {
    event.respondWith(networkFirst(request, DATA_CACHE));
  } else if (isStaticAsset(url)) {
    event.respondWith(cacheFirst(request, ASSET_CACHE));
  }
});
