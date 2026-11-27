const CACHE = 'cc-v3-2026-11-27';
const NET_TIMEOUT = 3000;

const ASSETS = [
  './',
  'index.html',
  'manifest.webmanifest',
  'icon-192.png',
  'icon-512.png',
  'favicon.svg'
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => Promise.all(ASSETS.map(a => c.add(a).catch(() => null))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  if (req.mode === 'navigate') {
    e.respondWith(navNetworkFirst(req));
  } else {
    e.respondWith(assetCacheFirst(req));
  }
});

function fetchWithTimeout(req, ms) {
  return Promise.race([
    fetch(req),
    new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms))
  ]);
}

async function navNetworkFirst(req) {
  try {
    const res = await fetchWithTimeout(req, NET_TIMEOUT);
    if (res && res.ok) {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(req, copy));
      return res;
    }
    throw new Error('respuesta no válida');
  } catch (err) {
    const cached = await caches.match(req);
    if (cached) return cached;
    const fallback = await caches.match('index.html');
    if (fallback) return fallback;
    const root = await caches.match('./');
    if (root) return root;
    return new Response('<!doctype html><meta charset="utf-8"><title>Sin conexión</title><p style="font-family:sans-serif;padding:2rem">Sin conexión. Vuelve a intentar cuando tengas señal.</p>', {
      status: 503,
      headers: { 'Content-Type': 'text/html; charset=utf-8' }
    });
  }
}

async function assetCacheFirst(req) {
  const cached = await caches.match(req);
  const update = fetch(req).then(res => {
    if (res && (res.ok || res.type === 'opaque')) {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(req, copy));
    }
    return res;
  }).catch(() => null);
  if (cached) return cached;
  const res = await update;
  if (res) return res;
  return new Response('', { status: 504, statusText: 'Sin conexión' });
}