// CRIT-043 — minimal app-shell cache so offline reloads boot cleanly
// with all localStorage data intact. Hashed Vite assets under /assets/
// are cache-first; navigation / HTML is network-first with cache fallback.
// v2 — purge shells cached by v1 (pre-fix bundles kept serving from the
// cache-first asset path in long-lived tabs).
// v3 — purge v2 shells (home dropped its duplicate app preview; the shell
// changed, so long-lived tabs must not keep serving the v2 bundle).
// v4 — purge v3 shells (mobile drawer navigation, thumb-friendly screens,
// and installable desktop/mobile web app manifest + icons).
// v5 — purge v4 shells (multi-browser/mobile AI models, auto-listen meeting
// detector, silence auto-save, background wake-lock/media-session, and
// graceful in-app SW updates).
// v6 — purge v5 shells (global app-wide auto-listen, spoken "don't do it"
// cancel, Settings Auto-listen setup checklist, SW notification actions).
const CACHE_NAME = 'nano-hub-shell-v6'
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
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_URLS)),
  )
})

self.addEventListener('message', (event) => {
  const data = event.data
  if (!data || typeof data !== 'object') return
  if (data.type === 'SKIP_WAITING') {
    self.skipWaiting()
  } else if (data.type === 'GET_VERSION' && event.ports && event.ports[0]) {
    event.ports[0].postMessage({ cache: CACHE_NAME })
  }
})

self.addEventListener('notificationclick', (event) => {
  const action = event.action || 'focus'
  event.notification.close()
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      const target = clients[0]
      if (target) {
        target.postMessage({ type: 'MEETING_ACTION', action })
        if ('focus' in target && action !== 'ignore') return target.focus()
        return undefined
      }
      if (action !== 'ignore' && self.clients.openWindow) {
        return self.clients.openWindow('/#/summary')
      }
      return undefined
    }),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      // Only our own shell caches: deleting every other cache would wipe
      // Transformers.js model weights ('transformers-cache') on update.
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('nano-hub-shell-') && k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
      .then(() => self.clients.matchAll({ type: 'window', includeUncontrolled: false }))
      .then((clients) => {
        for (const client of clients) {
          client.postMessage({ type: 'SW_UPDATED', cache: CACHE_NAME })
        }
      }),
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
