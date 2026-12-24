// Per-game settings, stored under prefs.games[<key>] so every game keeps its own
// themes and options (synced to the account like the rest of the preferences).
import { useCallback } from 'react'
import { useTheme } from '../lib/theme'

export function useGameSettings<T extends object>(key: string, defaults: T): [T, (patch: Partial<T>) => void] {
  const { prefs, setGamePrefs } = useTheme()
  const saved = (prefs.games?.[key] ?? {}) as Partial<T>
  const value = { ...defaults, ...saved } as T
  const set = useCallback((patch: Partial<T>) => setGamePrefs(key, patch as Record<string, unknown>), [key, setGamePrefs])
  return [value, set]
}
