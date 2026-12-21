const cacheName = 'multimedia-hub-shell-' + __CACHE_VERSION__
const precache = new Set(__PRECACHE_URLS__)

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(cacheName).then((cache) => cache.addAll(
      [...precache].map((path) => new Request(path, { cache: 'reload', credentials: 'omit' })),
    )),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys()
    await Promise.all(keys.filter((key) => key.startsWith('multimedia-hub-shell-') && key !== cacheName)
      .map((key) => caches.delete(key)))
    await self.clients.claim()
  })())
})

const appRoutes = /^\/(?:$|courses(?:\/|$)|search$|quizzes\/|attempts\/|dashboard$|bookmarks$|mistakes$|profile$|login$|signup$|forgot-password$|reset-password$|admin(?:\/|$))/

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin || request.headers.has('authorization')) return
  if (request.mode === 'navigate' && appRoutes.test(url.pathname)) {
    event.respondWith(fetch(request).catch(async () => {
      const cache = await caches.open(cacheName)
      return (await cache.match('/index.html')) ?? Response.error()
    }))
  } else if (!url.search && precache.has(url.pathname) && !request.headers.has('range')) {
    event.respondWith((async () => {
      const cache = await caches.open(cacheName)
      return (await cache.match(url.pathname)) ?? fetch(request)
    })())
  }
})
