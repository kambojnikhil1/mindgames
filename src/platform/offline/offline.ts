// Offline play: registers the service worker and downloads / removes games for offline use.
// The build writes offline.json (see scripts/offline-plugin.ts) listing each game's files.
// A downloaded game lives in a cache named mg-game-<key>; the service worker serves from it.
import { useEffect, useState, useSyncExternalStore } from 'react'

const BASE = import.meta.env.BASE_URL
const STORE = 'mindgames.offline'

export interface OfflineIndex { version: string; core: string[]; coreBytes: number; games: Record<string, { files: string[]; bytes: number }> }
type Records = Record<string, { version: string; at: string; bytes: number }>

export const offlineSupported = !import.meta.env.DEV && typeof window !== 'undefined' && 'serviceWorker' in navigator && 'caches' in window

let indexPromise: Promise<OfflineIndex | null> | null = null
export function offlineIndex() {
  indexPromise ??= fetch(`${BASE}offline.json`, { cache: 'no-cache' })
    .then((r) => (r.ok ? (r.json() as Promise<OfflineIndex>) : null))
    .catch(() => caches.match(`${BASE}offline.json`).then((r) => (r ? (r.json() as Promise<OfflineIndex>) : null)))
  return indexPromise
}

// ---- tiny store so every button updates together --------------------------------

interface State { records: Records; progress: Record<string, number>; errors: Record<string, string> }
let state: State = { records: readRecords(), progress: {}, errors: {} }
const listeners = new Set<() => void>()
function set(patch: Partial<State>) {
  state = { ...state, ...patch }
  listeners.forEach((l) => l())
}
function readRecords(): Records {
  try {
    return JSON.parse(localStorage.getItem(STORE) ?? '{}') as Records
  } catch {
    return {}
  }
}
function saveRecords(records: Records) {
  localStorage.setItem(STORE, JSON.stringify(records))
  set({ records })
}
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}
export const useOfflineState = () => useSyncExternalStore(subscribe, () => state)

// ---- downloading ----------------------------------------------------------------

const abs = (p: string) => (/^https?:/.test(p) ? p : new URL(BASE + p, location.origin).href)

async function saveUrl(cache: Cache, url: string): Promise<number> {
  if (await cache.match(url, { ignoreVary: true })) return 0
  const res = await fetch(url, { cache: 'reload', mode: url.startsWith(location.origin) ? 'same-origin' : 'cors' })
  if (!res.ok) throw new Error(`${res.status} ${url}`)
  const blob = await res.clone().blob()
  await cache.put(url, res.clone())
  let n = blob.size
  if (new URL(url).hostname === 'fonts.googleapis.com') {
    const css = await blob.text()
    for (const m of css.matchAll(/url\((https:[^)]+)\)/g)) n += await saveUrl(cache, m[1]).catch(() => 0)
  }
  return n
}

/** Make sure the site shell is saved too (the service worker normally does this on install). */
async function ensureCore(idx: OfflineIndex) {
  const cache = await caches.open(`mg-core-${idx.version}`)
  for (const p of idx.core) await saveUrl(cache, abs(p)).catch(() => 0)
}

export async function downloadGame(key: string) {
  const idx = await offlineIndex()
  const entry = idx?.games[key]
  if (!idx || !entry) throw new Error('Offline files are not available for this game.')
  if (state.progress[key] !== undefined) return
  set({ progress: { ...state.progress, [key]: 0 }, errors: { ...state.errors, [key]: '' } })
  try {
    navigator.storage?.persist?.().catch(() => undefined)
    // Start afresh so files from an older version don't pile up.
    const old = await caches.open(`mg-game-${key}`)
    const wanted = new Set(entry.files.map(abs))
    for (const req of await old.keys()) if (!wanted.has(req.url) && !req.url.startsWith('https://fonts.')) await old.delete(req)
    let bytes = 0
    const files = entry.files.map(abs)
    for (let i = 0; i < files.length; i++) {
      bytes += await saveUrl(old, files[i])
      set({ progress: { ...state.progress, [key]: (i + 1) / (files.length + 1) } })
    }
    await ensureCore(idx)
    saveRecords({ ...readRecords(), [key]: { version: idx.version, at: new Date().toISOString(), bytes: Math.max(bytes, entry.bytes) } })
  } catch (err) {
    set({ errors: { ...state.errors, [key]: navigator.onLine ? 'Download failed. Please try again.' : 'You are offline. Connect to download.' } })
    console.error(err)
  } finally {
    const { [key]: _, ...rest } = state.progress
    void _
    set({ progress: rest })
  }
}

export async function removeGame(key: string) {
  await caches.delete(`mg-game-${key}`)
  const { [key]: _, ...rest } = readRecords()
  void _
  saveRecords(rest)
}

/** After a site update, quietly refresh the games the player downloaded. */
export async function syncDownloads() {
  if (!offlineSupported || !navigator.onLine) return
  const idx = await offlineIndex()
  if (!idx) return
  for (const [key, rec] of Object.entries(readRecords())) {
    if (!idx.games[key]) await removeGame(key)
    else if (rec.version !== idx.version) await downloadGame(key)
  }
}

export function registerOffline() {
  if (!offlineSupported) return
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register(`${BASE}sw.js`, { scope: BASE })
      .then(() => syncDownloads())
      .catch((e) => console.error('Offline support failed to start', e))
  })
  window.addEventListener('online', () => void syncDownloads())
}

// ---- hooks --------------------------------------------------------------------

export function useOnline() {
  return useSyncExternalStore(
    (l) => {
      window.addEventListener('online', l)
      window.addEventListener('offline', l)
      return () => {
        window.removeEventListener('online', l)
        window.removeEventListener('offline', l)
      }
    },
    () => navigator.onLine,
  )
}

export function useOfflineIndex() {
  const [idx, setIdx] = useState<OfflineIndex | null>(null)
  useEffect(() => {
    if (offlineSupported) offlineIndex().then(setIdx)
  }, [])
  return idx
}

export type OfflineStatus = 'unsupported' | 'none' | 'downloading' | 'ready' | 'updating'
export function useOfflineGame(key: string) {
  const s = useOfflineState()
  const idx = useOfflineIndex()
  const rec = s.records[key]
  const progress = s.progress[key]
  const status: OfflineStatus = !offlineSupported ? 'unsupported' : progress !== undefined ? (rec ? 'updating' : 'downloading') : rec ? 'ready' : 'none'
  return {
    status,
    progress: progress ?? 0,
    error: s.errors[key] || '',
    bytes: rec?.bytes ?? idx?.games[key]?.bytes ?? 0,
    available: !!idx?.games[key]?.files.length,
    download: () => downloadGame(key),
    remove: () => removeGame(key),
  }
}

export const formatBytes = (n: number) => (n < 1e6 ? `${Math.max(1, Math.round(n / 1e3))} KB` : `${(n / 1e6).toFixed(1)} MB`)

// ---- "Install app" ----------------------------------------------------------------

interface InstallEvent extends Event { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }
let deferred: InstallEvent | null = null
const installListeners = new Set<() => void>()
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    deferred = e as InstallEvent
    installListeners.forEach((l) => l())
  })
  window.addEventListener('appinstalled', () => {
    deferred = null
    installListeners.forEach((l) => l())
  })
}

export function useInstall() {
  const canPrompt = useSyncExternalStore(
    (l) => {
      installListeners.add(l)
      return () => installListeners.delete(l)
    },
    () => !!deferred,
  )
  const installed = typeof window !== 'undefined' && (window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true)
  const ios = typeof navigator !== 'undefined' && /iphone|ipad|ipod/i.test(navigator.userAgent)
  return {
    canPrompt,
    installed,
    ios,
    install: async () => {
      if (!deferred) return false
      await deferred.prompt()
      const r = await deferred.userChoice
      deferred = null
      installListeners.forEach((l) => l())
      return r.outcome === 'accepted'
    },
  }
}
