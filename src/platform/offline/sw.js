/* MindGames service worker. scripts/offline-plugin.ts fills in VERSION and CORE at build time.
 *  - The site shell (CORE) is saved on install, so the portal opens without internet.
 *  - Games the player downloads are saved by the page in caches named mg-game-<key>.
 *  - Hashed files (assets/…) are served from any cache first; other files try the network first.
 */
const VERSION = '__VERSION__'
const CORE = __CORE__
const CORE_CACHE = `mg-core-${VERSION}`
const RUNTIME = 'mg-runtime'
const FONTS = 'mg-fonts'
const scope = self.registration.scope
const abs = (p) => new URL(p, scope).href
const isFontHost = (h) => h === 'fonts.googleapis.com' || h === 'fonts.gstatic.com'
const keep = (r) => r && (r.ok || r.type === 'opaque')

/** Save a URL; for Google Fonts CSS also save the font files it points to. */
async function save(cache, url) {
  const res = await fetch(url, { cache: 'reload', mode: url.startsWith(scope) ? 'same-origin' : 'cors' })
  if (!res.ok) return
  await cache.put(url, res.clone())
  if (new URL(url).hostname === 'fonts.googleapis.com') {
    const css = await res.text()
    await Promise.all([...css.matchAll(/url\((https:[^)]+)\)/g)].map((m) => save(cache, m[1]).catch(() => undefined)))
  }
}

self.addEventListener('install', (e) => {
  e.waitUntil(
    (async () => {
      const cache = await caches.open(CORE_CACHE)
      await Promise.all(CORE.map((p) => save(cache, /^https:/.test(p) ? p : abs(p)).catch(() => undefined)))
      await self.skipWaiting()
    })(),
  )
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    (async () => {
      for (const k of await caches.keys()) if ((k.startsWith('mg-core-') && k !== CORE_CACHE) || k === RUNTIME) await caches.delete(k)
      await self.clients.claim()
    })(),
  )
})

async function cacheFirst(req, into) {
  const hit = await caches.match(req, { ignoreVary: true })
  if (hit) return hit
  const res = await fetch(req)
  if (into && keep(res)) caches.open(into).then((c) => c.put(req, res.clone()))
  return res
}

async function networkFirst(req, fallback) {
  try {
    const res = await fetch(req)
    if (res.ok || res.status === 404) return res
    throw new Error(String(res.status))
  } catch (err) {
    const hit = (await caches.match(req, { ignoreVary: true, ignoreSearch: true })) || (fallback && (await caches.match(fallback)))
    if (hit) return hit
    throw err
  }
}

self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin === self.location.origin) {
    if (!req.url.startsWith(scope) || url.pathname.endsWith('/sw.js')) return
    if (req.mode === 'navigate') e.respondWith(networkFirst(req, abs('index.html')))
    else if (url.pathname.includes('/assets/')) e.respondWith(cacheFirst(req, RUNTIME))
    else e.respondWith(networkFirst(req))
  } else if (isFontHost(url.hostname)) {
    e.respondWith(cacheFirst(req, FONTS))
  }
})

self.addEventListener('message', (e) => {
  if (e.data === 'version') e.source?.postMessage({ version: VERSION })
})
