// Puzzle data and progress. Uses Supabase RPCs when signed in (rating is computed
// on the server), and a bundled sample + localStorage for guests.
import { supabase } from '../../../lib/supabase'
import { DEFAULT_RATING, glicko2, type Rating } from './glicko'
import { checkAchievements, logActivity } from '../../../lib/training'
import { asset } from '../../../lib/paths'

export interface Puzzle {
  id: string
  fen: string
  /** UCI moves. moves[0] is the opponent's move that sets up the puzzle. */
  moves: string[]
  rating: number
  themes: string[]
  /** 'local' = from the bundled sample (guest mode, or no puzzles imported yet). */
  source?: 'local' | 'remote'
}

export type PuzzleMode = 'rated' | 'review' | 'rush' | 'daily'

export interface AttemptResult {
  rated: boolean
  ratingBefore: number
  ratingAfter: number
}

export interface PuzzleStats {
  rating: number
  rd: number
  attempts: number
  solved: number
  dueReviews: number
  history: { rating: number; at: string }[]
  themes: { theme: string; attempts: number; solved: number }[]
  activity: { day: string; puzzles: number; games: number }[]
}

// Friendly names for the most useful Lichess themes.
export const THEMES: Record<string, string> = {
  mateIn1: 'Mate in 1',
  mateIn2: 'Mate in 2',
  mateIn3: 'Mate in 3',
  fork: 'Fork',
  pin: 'Pin',
  skewer: 'Skewer',
  discoveredAttack: 'Discovered attack',
  doubleCheck: 'Double check',
  hangingPiece: 'Hanging piece',
  trappedPiece: 'Trapped piece',
  backRankMate: 'Back-rank mate',
  smotheredMate: 'Smothered mate',
  sacrifice: 'Sacrifice',
  deflection: 'Deflection',
  attraction: 'Attraction',
  clearance: 'Clearance',
  interference: 'Interference',
  intermezzo: 'Intermezzo',
  xRayAttack: 'X-ray attack',
  capturingDefender: 'Remove the defender',
  quietMove: 'Quiet move',
  defensiveMove: 'Defensive move',
  zugzwang: 'Zugzwang',
  promotion: 'Promotion',
  advancedPawn: 'Advanced pawn',
  exposedKing: 'Exposed king',
  kingsideAttack: 'Kingside attack',
  queensideAttack: 'Queenside attack',
  opening: 'Opening',
  middlegame: 'Middlegame',
  endgame: 'Endgame',
  rookEndgame: 'Rook endgame',
  pawnEndgame: 'Pawn endgame',
  queenEndgame: 'Queen endgame',
  bishopEndgame: 'Bishop endgame',
  knightEndgame: 'Knight endgame',
  short: 'Short (2 moves)',
  long: 'Long (3+ moves)',
  crushing: 'Crushing',
  advantage: 'Advantage',
  equality: 'Equality',
}

export const themeName = (t: string) => THEMES[t] ?? t.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase())

// ---------------------------------------------------------------------------
// Guest (local) store
// ---------------------------------------------------------------------------

interface LocalAttempt {
  id: string
  solved: boolean
  at: string
  rated: boolean
  ratingAfter: number
  themes: string[]
}
interface LocalState {
  rating: Rating
  attempts: LocalAttempt[]
  reviews: Record<string, { step: number; next: string }>
}

const LS_KEY = 'mindgames.chess.puzzles'
const REVIEW_DAYS = [1, 3, 7, 21]

function loadLocal(): LocalState {
  try {
    const s = JSON.parse(localStorage.getItem(LS_KEY) ?? 'null')
    if (s) return s as LocalState
  } catch {
    /* ignore */
  }
  return { rating: DEFAULT_RATING, attempts: [], reviews: {} }
}
const saveLocal = (s: LocalState) => localStorage.setItem(LS_KEY, JSON.stringify(s))

let samplePromise: Promise<Puzzle[]> | null = null
function loadSample(): Promise<Puzzle[]> {
  samplePromise ??= fetch(asset('/puzzles/sample.json'))
    .then((r) => (r.ok ? r.json() : []))
    .then((rows: [string, string, string, number, string][]) =>
      rows.map(([id, fen, moves, rating, themes]) => ({ id, fen, moves: moves.split(' '), rating, themes: themes ? themes.split(' ') : [], source: 'local' as const })),
    )
    .catch(() => [])
  return samplePromise
}

const addDays = (d: number) => new Date(Date.now() + d * 86400000).toISOString()

function hashString(s: string) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}

const localStore = {
  async next(opts: { theme?: string; min?: number; max?: number; exclude?: string[]; mode: PuzzleMode }): Promise<Puzzle | null> {
    const all = await loadSample()
    if (!all.length) return null
    const st = loadLocal()
    if (opts.mode === 'daily') {
      const pool = all.filter((p) => p.rating >= 1300 && p.rating <= 1900)
      const list = pool.length ? pool : all
      return list[hashString(new Date().toISOString().slice(0, 10)) % list.length]
    }
    if (opts.mode === 'review') {
      const now = new Date().toISOString()
      const due = Object.entries(st.reviews)
        .filter(([, r]) => r.next <= now)
        .sort((a, b) => a[1].next.localeCompare(b[1].next))
      const p = due.length ? all.find((x) => x.id === due[0][0]) : null
      return p ?? null
    }
    const tried = new Set(st.attempts.map((a) => a.id))
    const exclude = new Set(opts.exclude ?? [])
    const r = Math.round(st.rating.rating)
    for (let widen = 0; widen < 6; widen++) {
      const lo = (opts.min ?? r - 150) - widen * 200
      const hi = (opts.max ?? r + 150) + widen * 200
      const fits = (p: Puzzle) => p.rating >= lo && p.rating <= hi && (!opts.theme || p.themes.includes(opts.theme)) && !exclude.has(p.id)
      let pool = all.filter((p) => fits(p) && !tried.has(p.id))
      if (!pool.length && widen >= 3) pool = all.filter(fits) // allow repeats once the sample runs out
      if (pool.length) return pool[Math.floor(Math.random() * pool.length)]
    }
    return null
  },

  async record(p: Puzzle, solved: boolean, mode: PuzzleMode): Promise<AttemptResult> {
    const st = loadLocal()
    const firstTry = !st.attempts.some((a) => a.id === p.id)
    const rated = firstTry && (mode === 'rated' || mode === 'daily')
    const before = st.rating.rating
    if (rated) st.rating = glicko2(st.rating, { rating: p.rating, rd: 80 }, solved ? 1 : 0)
    st.attempts.push({ id: p.id, solved, at: new Date().toISOString(), rated, ratingAfter: st.rating.rating, themes: p.themes })
    st.attempts = st.attempts.slice(-3000)
    const rev = st.reviews[p.id]
    if (!solved) st.reviews[p.id] = { step: 0, next: addDays(1) }
    else if (rev && rev.next <= new Date().toISOString()) {
      if (rev.step + 1 >= REVIEW_DAYS.length) delete st.reviews[p.id]
      else st.reviews[p.id] = { step: rev.step + 1, next: addDays(REVIEW_DAYS[rev.step + 1]) }
    }
    saveLocal(st)
    return { rated, ratingBefore: Math.round(before), ratingAfter: Math.round(st.rating.rating) }
  },

  async stats(): Promise<PuzzleStats> {
    const st = loadLocal()
    const now = new Date().toISOString()
    const themes = new Map<string, { attempts: number; solved: number }>()
    const days = new Map<string, number>()
    for (const a of st.attempts) {
      for (const t of a.themes) {
        const e = themes.get(t) ?? { attempts: 0, solved: 0 }
        e.attempts++
        if (a.solved) e.solved++
        themes.set(t, e)
      }
      const d = a.at.slice(0, 10)
      days.set(d, (days.get(d) ?? 0) + 1)
    }
    return {
      rating: Math.round(st.rating.rating),
      rd: Math.round(st.rating.rd),
      attempts: st.attempts.length,
      solved: st.attempts.filter((a) => a.solved).length,
      dueReviews: Object.values(st.reviews).filter((r) => r.next <= now).length,
      history: st.attempts.filter((a) => a.rated).map((a) => ({ rating: Math.round(a.ratingAfter), at: a.at })),
      themes: [...themes.entries()].map(([theme, v]) => ({ theme, ...v })).sort((a, b) => b.attempts - a.attempts),
      activity: [...days.entries()].map(([day, puzzles]) => ({ day, puzzles, games: 0 })),
    }
  },
}

// ---------------------------------------------------------------------------
// Supabase store
// ---------------------------------------------------------------------------

function rowToPuzzle(row: { id: string; fen: string; moves: string[]; rating: number; themes: string[] } | undefined | null): Puzzle | null {
  return row ? { id: row.id, fen: row.fen, moves: row.moves, rating: row.rating, themes: row.themes ?? [], source: 'remote' } : null
}

const remoteStore = {
  async next(opts: { theme?: string; min?: number; max?: number; exclude?: string[]; mode: PuzzleMode }): Promise<Puzzle | null> {
    const db = supabase!
    if (opts.mode === 'daily') {
      const { data } = await db.rpc('daily_puzzle')
      return rowToPuzzle(data?.[0])
    }
    if (opts.mode === 'review') {
      const { data } = await db.rpc('next_review_puzzle')
      return rowToPuzzle(data?.[0])
    }
    const { data, error } = await db.rpc('next_puzzle', {
      p_theme: opts.theme ?? null,
      p_min: opts.min ?? null,
      p_max: opts.max ?? null,
      p_exclude: opts.exclude ?? [],
    })
    if (error) console.error(error)
    return rowToPuzzle(data?.[0])
  },

  async record(p: Puzzle, solved: boolean, mode: PuzzleMode, timeMs: number): Promise<AttemptResult> {
    const { data, error } = await supabase!.rpc('record_puzzle_attempt', {
      p_puzzle_id: p.id,
      p_solved: solved,
      p_time_ms: Math.round(timeMs),
      p_mode: mode,
    })
    if (error || !data) throw error ?? new Error('No result')
    return { rated: data.rated, ratingBefore: data.rating_before, ratingAfter: data.rating_after }
  },

  async stats(userId: string): Promise<PuzzleStats> {
    const db = supabase!
    const nowIso = new Date().toISOString()
    const [rating, history, themes, activity, attempts, solved, due] = await Promise.all([
      db.from('ratings').select('rating, rd').eq('user_id', userId).eq('game_key', 'chess').eq('category', 'puzzle').maybeSingle(),
      db.from('rating_history').select('rating, recorded_at').eq('user_id', userId).eq('category', 'puzzle').order('recorded_at').limit(1000),
      db.rpc('puzzle_theme_stats'),
      db.rpc('activity_days', { p_days: 182 }),
      db.from('puzzle_attempts').select('id', { count: 'exact', head: true }).eq('user_id', userId),
      db.from('puzzle_attempts').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('solved', true),
      db.from('puzzle_reviews').select('puzzle_id', { count: 'exact', head: true }).eq('user_id', userId).lte('next_review_at', nowIso),
    ])
    return {
      rating: Math.round(rating.data?.rating ?? 1500),
      rd: Math.round(rating.data?.rd ?? 350),
      attempts: attempts.count ?? 0,
      solved: solved.count ?? 0,
      dueReviews: due.count ?? 0,
      history: (history.data ?? []).map((h) => ({ rating: Math.round(h.rating), at: h.recorded_at })),
      themes: ((themes.data ?? []) as { theme: string; attempts: number; solved: number }[]).map((t) => ({
        theme: t.theme,
        attempts: Number(t.attempts),
        solved: Number(t.solved),
      })),
      activity: ((activity.data ?? []) as { day: string; puzzles: number; games: number }[]).map((a) => ({
        day: a.day,
        puzzles: Number(a.puzzles),
        games: Number(a.games),
      })),
    }
  },
}

// ---------------------------------------------------------------------------
// Public API: picks the store based on sign-in state
// ---------------------------------------------------------------------------

const isRemote = (userId: string | null) => Boolean(supabase && userId)

export async function nextPuzzle(
  userId: string | null,
  opts: { theme?: string; min?: number; max?: number; exclude?: string[]; mode: PuzzleMode },
): Promise<Puzzle | null> {
  if (isRemote(userId)) {
    const p = await remoteStore.next(opts).catch(() => null)
    // Reviews only come from the DB; for other modes fall back to the bundled
    // sample if the puzzles table hasn't been imported yet.
    if (p || opts.mode === 'review') return p
  }
  return localStore.next(opts)
}

export async function recordAttempt(userId: string | null, p: Puzzle, solved: boolean, mode: PuzzleMode, timeMs: number) {
  const r = await (isRemote(userId) && p.source === 'remote' ? remoteStore.record(p, solved, mode, timeMs) : localStore.record(p, solved, mode))
  logActivity()
  checkAchievements(userId)
  return r
}

export function puzzleStats(userId: string | null) {
  return isRemote(userId) ? remoteStore.stats(userId!) : localStore.stats()
}

/** Theme list available for filtering (all known themes; remote DB has them all). */
export const FILTER_THEMES = [
  'mateIn1', 'mateIn2', 'mateIn3', 'fork', 'pin', 'skewer', 'discoveredAttack', 'hangingPiece',
  'backRankMate', 'sacrifice', 'deflection', 'attraction', 'trappedPiece', 'promotion',
  'endgame', 'rookEndgame', 'pawnEndgame', 'opening', 'middlegame', 'zugzwang', 'quietMove', 'defensiveMove',
]
