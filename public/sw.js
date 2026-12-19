// Static shell cache only. Part data always comes from the API.
const CACHE = 'compactshelf-shell-v2'
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['/', '/logo.svg', '/manifest.webmanifest']))))
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))))
self.addEventListener('fetch', (e) => {
  if (e.request.url.includes('/api/')) return
  e.respondWith(fetch(e.request).then((res) => {
    if (res.ok) {
      const copy = res.clone()
      caches.open(CACHE).then((c) => c.put(e.request, copy))
    }
    return res
  }).catch(() => caches.match(e.request))))
})
