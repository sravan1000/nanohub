// CRIT-043 — minimal app-shell cache so offline reloads boot cleanly
// with all localStorage data intact. Hashed Vite assets under /assets/
// are cache-first; navigation / HTML is network-first with cache fallback.
// v2 — purge shells cached by v1 (pre-fix bundles kept serving from the
// cache-first asset path in long-lived tabs).
// v3 — purge v2 shells (home dropped its duplicate app preview; the shell
// changed, so long-lived tabs must not keep serving the v2 bundle).
// v4 — purge v3 shells (mobile drawer navigation, thumb-friendly screens,
// and installable desktop/mobile web app manifest + icons).
const CACHE_NAME = 'nano-hub-shell-v4'
const SHELL_URLS = [
  '/',
  '/index.html',
  '/favicon.svg',
  '/manifest.webmanifest',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-maskable-512.png',
  '/icons/apple-touch-icon.png',
]

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_URLS)).then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      // Only our own shell caches: deleting every other cache would wipe
      // Transformers.js model weights ('transformers-cache') on update.
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('nano-hub-shell-') && k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone()
            caches.open(CACHE_NAME).then((cache) => cache.put('/index.html', copy))
          }
          return res
        })
        .catch(() => caches.match('/index.html').then((r) => r || caches.match('/'))),
    )
    return
  }

  if (url.pathname.startsWith('/assets/') || SHELL_URLS.includes(url.pathname)) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached
        return fetch(req).then((res) => {
          if (res.ok) {
            const copy = res.clone()
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy))
          }
          return res
        })
      }),
    )
  }
})
