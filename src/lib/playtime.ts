// Tracks how long each game is actually played (tab visible and the player active in
// the last 2 minutes), plus XP and levels across all games for the dashboard.
import { useEffect, useRef } from 'react'
import { supabase } from './supabase'
import { useAuth } from './auth'

export type GameKey = 'chess' | 'sudoku' | 'memory'

export const GAME_META: Record<GameKey, { name: string; emoji: string; color: string; path: string }> = {
  chess: { name: 'Chess', emoji: '♞', color: 'var(--game-chess)', path: '/chess' },
  sudoku: { name: 'Sudoku', emoji: '🔢', color: 'var(--game-sudoku)', path: '/sudoku' },
  memory: { name: 'Memory', emoji: '🧠', color: 'var(--game-memory)', path: '/memory' },
}

export function gameOfPath(path: string): GameKey | null {
  if (path.startsWith('/chess')) return 'chess'
  if (path.startsWith('/sudoku')) return 'sudoku'
  if (path.startsWith('/memory')) return 'memory'
  return null
}

const LOCAL_KEY = 'mindgames.playtime' // { 'YYYY-MM-DD': { chess: seconds, ... } }
const today = () => new Date().toISOString().slice(0, 10)

type LocalTime = Record<string, Partial<Record<GameKey, number>>>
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
  const game = gameOfPath(pathname)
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
      // Thinking time counts too: a chess player may not touch anything for a while.
      const idleLimit = game === 'chess' ? 5 * 60_000 : 2 * 60_000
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
  }, [game, user])
}

// ---------------------------------------------------------------------------
// Dashboard data
// ---------------------------------------------------------------------------

export interface DashboardData {
  chess: {
    games: number
    wins: number
    draws: number
    online_games: number
    puzzles_solved: number
    puzzles_failed: number
    lessons: number
    drills: number
    ratings: Record<string, number>
  }
  sudoku: { solved: number; by_mode: Record<string, number>; best: Record<string, number> }
  memory: { played: number; by_mode: Record<string, number>; best_moves: Record<string, number> }
  time: { day: string; game: GameKey; seconds: number }[]
  streak: number
  achievements: number
}

/** XP rules, shared by signed-in users and guests. */
export function xpFor(d: DashboardData): Record<GameKey, number> {
  const c = d.chess
  const losses = Math.max(0, c.games - c.wins - c.draws)
  const chess = c.wins * 30 + c.draws * 15 + losses * 10 + c.puzzles_solved * 5 + c.puzzles_failed + c.lessons * 40 + c.drills * 4
  const sudokuPts: Record<string, number> = { tiny: 5, junior: 10, easy: 20, medium: 30, hard: 45, expert: 60 }
  let sudoku = 0
  for (const [mode, n] of Object.entries(d.sudoku.by_mode)) sudoku += n * (mode.startsWith('daily') ? 35 : (sudokuPts[mode] ?? 20))
  const memPts: Record<string, number> = { '4x4': 10, '4x6': 20, '6x6': 35 }
  let memory = 0
  for (const [mode, n] of Object.entries(d.memory.by_mode)) memory += n * (memPts[mode] ?? 10)
  return { chess, sudoku, memory }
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
    if (!error && data) return data as DashboardData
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
  const log = readJson<{ game: 'sudoku' | 'memory'; mode: string; timeMs: number; score: number | null }[]>('mindgames.scorelog', [])
  const sudoku = { solved: 0, by_mode: {} as Record<string, number>, best: {} as Record<string, number> }
  const memory = { played: 0, by_mode: {} as Record<string, number>, best_moves: {} as Record<string, number> }
  for (const e of log) {
    if (e.game === 'sudoku') {
      sudoku.solved++
      sudoku.by_mode[e.mode] = (sudoku.by_mode[e.mode] ?? 0) + 1
      sudoku.best[e.mode] = Math.min(sudoku.best[e.mode] ?? Infinity, e.timeMs)
    } else {
      memory.played++
      memory.by_mode[e.mode] = (memory.by_mode[e.mode] ?? 0) + 1
      if (e.score != null) memory.best_moves[e.mode] = Math.min(memory.best_moves[e.mode] ?? Infinity, e.score)
    }
  }
  const time: DashboardData['time'] = []
  for (const [day, g] of Object.entries(readLocal())) for (const [game, seconds] of Object.entries(g)) time.push({ day, game: game as GameKey, seconds: seconds ?? 0 })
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
    sudoku,
    memory,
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
