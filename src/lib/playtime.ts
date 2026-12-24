// Tracks how long each game is actually played (tab visible and the player active in
// the last 2 minutes), plus XP and levels across all games for the dashboard.
import { useEffect, useRef } from 'react'
import { supabase } from './supabase'
import { useAuth } from './auth'
import { gameForPath } from '../platform/registry'
import type { GameStats } from '../platform/types'

/** Any registered game's key (see src/games/<key>/manifest.ts). */
export type GameKey = string

const LOCAL_KEY = 'mindgames.playtime' // { 'YYYY-MM-DD': { chess: seconds, ... } }
const today = () => new Date().toISOString().slice(0, 10)

type LocalTime = Record<string, Record<GameKey, number>>
const readLocal = (): LocalTime => {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_KEY) ?? '{}')
  } catch {
    return {}
  }
}

function addLocal(game: GameKey, seconds: number) {
  const all = readLocal()
  const d = today()
  all[d] = { ...all[d], [game]: (all[d]?.[game] ?? 0) + seconds }
  // Keep about a year.
  const keys = Object.keys(all).sort()
  for (const k of keys.slice(0, Math.max(0, keys.length - 400))) delete all[k]
  localStorage.setItem(LOCAL_KEY, JSON.stringify(all))
}

/** Count active play time on game pages. Call once, in the layout. */
export function usePlayTimeTracker(pathname: string) {
  const { user } = useAuth()
  const meta = gameForPath(pathname)
  const game = meta?.key ?? null
  const idleLimit = (meta?.idleMinutes ?? 2) * 60_000
  const lastInput = useRef(Date.now())
  const pending = useRef(0)

  useEffect(() => {
    const mark = () => (lastInput.current = Date.now())
    const evs = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const
    evs.forEach((e) => window.addEventListener(e, mark, { passive: true }))
    return () => evs.forEach((e) => window.removeEventListener(e, mark))
  }, [])

  useEffect(() => {
    if (!game) return
    lastInput.current = Date.now()
    const flush = () => {
      const s = Math.round(pending.current)
      if (s < 1) return
      pending.current = 0
      addLocal(game, s)
      if (supabase && user) supabase.rpc('add_play_time', { p_game: game, p_seconds: Math.min(s, 300) }).then(({ error }) => error && console.warn(error.message))
    }
    const tick = window.setInterval(() => {
      // Thinking time counts too: games can set a longer idle limit in their manifest.
      if (!document.hidden && Date.now() - lastInput.current < idleLimit) pending.current += 5
      if (pending.current >= 60) flush()
    }, 5000)
    const onHide = () => document.hidden && flush()
    document.addEventListener('visibilitychange', onHide)
    window.addEventListener('pagehide', flush)
    return () => {
      clearInterval(tick)
      document.removeEventListener('visibilitychange', onHide)
      window.removeEventListener('pagehide', flush)
      flush()
    }
  }, [game, user, idleLimit])
}

// ---------------------------------------------------------------------------
// Dashboard data
// ---------------------------------------------------------------------------

export type ModeStats = GameStats['modes'][string]

export interface DashboardData {
  /** Chess-specific numbers from its own tables. */
  chess: Record<string, unknown>
  /** Finished rounds of every score-based game: scores[game][mode]. */
  scores: Record<GameKey, Record<string, ModeStats>>
  time: { day: string; game: GameKey; seconds: number }[]
  streak: number
  achievements: number
}

/** Older databases (before the platform migration) return per-game blocks instead of `scores`. */
function normalize(raw: Record<string, unknown>): DashboardData {
  const d = raw as unknown as DashboardData & {
    sudoku?: { by_mode: Record<string, number>; best: Record<string, number> }
    memory?: { by_mode: Record<string, number>; best_moves: Record<string, number> }
  }
  if (!d.scores) {
    d.scores = {}
    if (d.sudoku) d.scores.sudoku = Object.fromEntries(Object.entries(d.sudoku.by_mode).map(([m, n]) => [m, { plays: n, best_time: d.sudoku!.best[m] ?? null, best_low: null, best_high: null }]))
    if (d.memory) d.scores.memory = Object.fromEntries(Object.entries(d.memory.by_mode).map(([m, n]) => [m, { plays: n, best_time: null, best_low: d.memory!.best_moves[m] ?? null, best_high: null }]))
  }
  return d
}

/** What a game's manifest sees: its plays per mode, plus its own extra data (chess). */
export function statsFor(game: GameKey, d: DashboardData): GameStats {
  const modes = d.scores[game] ?? {}
  const plays = Object.values(modes).reduce((a, m) => a + m.plays, 0)
  const extra = (d as unknown as Record<string, unknown>)[game]
  return { plays, modes, extra: extra && typeof extra === 'object' && !Array.isArray(extra) ? (extra as Record<string, unknown>) : undefined }
}

/** Level n needs 100·n(n+1)/2 XP in total: 100, 300, 600, 1000… */
export function levelOf(xp: number) {
  const level = Math.floor((Math.sqrt(1 + (8 * xp) / 100) - 1) / 2) + 1
  const start = (100 * (level - 1) * level) / 2
  const next = (100 * level * (level + 1)) / 2
  return { level, xp, into: xp - start, need: next - start, progress: (xp - start) / (next - start) }
}

const TITLES = ['Rookie', 'Explorer', 'Thinker', 'Puzzler', 'Strategist', 'Mastermind', 'Champion', 'Grandmaster', 'Legend', 'Mind Wizard']
export const titleFor = (level: number) => TITLES[Math.min(TITLES.length - 1, Math.floor((level - 1) / 3))]

export async function loadDashboard(userId: string | null): Promise<DashboardData> {
  if (supabase && userId) {
    const { data, error } = await supabase.rpc('my_dashboard')
    if (!error && data) return normalize(data as Record<string, unknown>)
    console.warn('Dashboard RPC failed, using this device only', error?.message)
  }
  return localDashboard()
}

function readJson<T>(key: string, fallback: T): T {
  try {
    return (JSON.parse(localStorage.getItem(key) ?? 'null') as T) ?? fallback
  } catch {
    return fallback
  }
}

/** Guest mode: everything is computed from this browser's saved data. */
export function localDashboard(): DashboardData {
  const games = readJson<{ result: string; user_color: 'w' | 'b' }[]>('mindgames.chess.games', [])
  const wins = games.filter((g) => (g.result === '1-0' && g.user_color === 'w') || (g.result === '0-1' && g.user_color === 'b')).length
  const draws = games.filter((g) => g.result === '1/2-1/2').length
  const pz = readJson<{ rating: { rating: number }; attempts: { solved: boolean }[] }>('mindgames.chess.puzzles', { rating: { rating: 1500 }, attempts: [] })
  const lessons = Object.values(readJson<Record<string, { completed: boolean }>>('mindgames.lessons', {})).filter((l) => l.completed).length
  const drills = readJson<{ reviews: number }[]>('mindgames.chess.repertoire', []).reduce((a, r) => a + (r.reviews ?? 0), 0)
  const log = readJson<{ game: string; mode: string; timeMs: number; score: number | null }[]>('mindgames.scorelog', [])
  const scores: DashboardData['scores'] = {}
  for (const e of log) {
    const m = ((scores[e.game] ??= {})[e.mode] ??= { plays: 0, best_time: null, best_low: null, best_high: null })
    m.plays++
    m.best_time = Math.min(m.best_time ?? Infinity, e.timeMs)
    if (e.score != null) {
      m.best_low = Math.min(m.best_low ?? Infinity, e.score)
      m.best_high = Math.max(m.best_high ?? -Infinity, e.score)
    }
  }
  const time: DashboardData['time'] = []
  for (const [day, g] of Object.entries(readLocal())) for (const [game, seconds] of Object.entries(g)) time.push({ day, game, seconds: seconds ?? 0 })
  return {
    chess: {
      games: games.length,
      wins,
      draws,
      online_games: 0,
      puzzles_solved: pz.attempts.filter((a) => a.solved).length,
      puzzles_failed: pz.attempts.filter((a) => !a.solved).length,
      lessons,
      drills,
      ratings: pz.attempts.length ? { puzzle: Math.round(pz.rating.rating) } : {},
    },
    scores,
    time,
    streak: 0,
    achievements: readJson<string[]>('mindgames.achievements', []).length,
  }
}

export function formatDuration(seconds: number) {
  if (seconds < 60) return `${Math.round(seconds)}s`
  const m = Math.round(seconds / 60)
  if (m < 60) return `${m} min`
  const h = Math.floor(m / 60)
  return `${h}h ${String(m % 60).padStart(2, '0')}m`
}
