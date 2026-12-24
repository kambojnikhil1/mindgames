// Every game registers itself: any src/games/<key>/manifest.ts is picked up here.
import type { GameManifest } from './types'

const found = import.meta.glob<{ default: GameManifest }>('../games/*/manifest.ts', { eager: true })

const KEY_RE = /^[a-z][a-z0-9-]{1,29}$/

export const GAMES: GameManifest[] = Object.values(found)
  .map((m) => m.default)
  .filter((g) => {
    if (!KEY_RE.test(g.key)) console.error(`Game key "${g.key}" is invalid: use lowercase letters, digits and dashes.`)
    return KEY_RE.test(g.key)
  })
  .sort((a, b) => (a.status === 'soon' ? 1 : 0) - (b.status === 'soon' ? 1 : 0) || a.name.localeCompare(b.name))

{
  const seen = new Set<string>()
  for (const g of GAMES) {
    if (seen.has(g.key)) console.error(`Two games use the key "${g.key}".`)
    seen.add(g.key)
  }
}

export const LIVE_GAMES = GAMES.filter((g) => g.status !== 'soon')
export const getGame = (key: string) => GAMES.find((g) => g.key === key)

/** The game that owns a URL path, if any. */
export function gameForPath(pathname: string): GameManifest | undefined {
  return LIVE_GAMES.find((g) => pathname === g.path || pathname.startsWith(g.path + '/'))
}

export const isNew = (g: GameManifest, days = 30) => Date.now() - new Date(g.added).getTime() < days * 86_400_000
