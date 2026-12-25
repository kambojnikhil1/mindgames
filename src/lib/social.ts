// Friends, presence, public profiles, leaderboards, scores and fair-play reports.
import { supabase } from './supabase'

const db = () => {
  if (!supabase) throw new Error('Supabase is not configured')
  return supabase
}
const errMsg = (e: { message?: string } | null) => e?.message?.replace(/^.*?ERROR:\s*/, '') ?? 'Something went wrong'

async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await db().rpc(fn, args)
  if (error) throw new Error(errMsg(error))
  return data as T
}

// ---------------------------------------------------------------------------
// Presence & friends
// ---------------------------------------------------------------------------

export const touchPresence = () => rpc<void>('touch_presence').catch(() => undefined)

export interface PlayerHit {
  id: string
  username: string
  blitz: number | null
  rapid: number | null
  online: boolean
}
export const searchPlayers = (q: string) => rpc<PlayerHit[]>('search_players', { p_query: q })

export interface Friend {
  user_id: string
  username: string
  status: 'pending' | 'accepted'
  incoming: boolean
  online: boolean
  last_seen_at: string | null
  blitz: number | null
  rapid: number | null
  playing: string | null
}
export const myFriends = () => rpc<Friend[]>('my_friends')
export const sendFriendRequest = (userId: string) => rpc<'pending' | 'accepted'>('send_friend_request', { p_user: userId })
export const respondFriendRequest = (userId: string, accept: boolean) => rpc<void>('respond_friend_request', { p_user: userId, p_accept: accept })
export const removeFriend = (userId: string) => rpc<void>('remove_friend', { p_user: userId })

export function lastSeen(iso: string | null, online: boolean) {
  if (online) return 'Online'
  if (!iso) return 'Offline'
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000)
  if (mins < 60) return `Seen ${mins} min ago`
  const h = Math.floor(mins / 60)
  if (h < 24) return `Seen ${h} h ago`
  return `Seen ${Math.floor(h / 24)} d ago`
}

// ---------------------------------------------------------------------------
// Profiles
// ---------------------------------------------------------------------------

export interface PlayerProfile {
  id: string
  username: string
  country: string | null
  bio: string | null
  created_at: string
  online: boolean
  last_seen_at: string | null
  ratings: { category: string; rating: number; rd: number; games: number }[]
  stats: { games: number; wins: number; draws: number }
  puzzles_solved: number
  achievements: string[]
  friendship: { status: 'pending' | 'accepted' | 'blocked'; incoming: boolean } | null
  playing: string | null
}
export const playerProfile = (username: string) => rpc<PlayerProfile | null>('player_profile', { p_username: username })

export interface PublicGame {
  id: string
  white: { username: string | null } | null
  black: { username: string | null } | null
  white_id: string
  black_id: string
  result: string | null
  termination: string | null
  time_control: string | null
  rated: boolean
  ended_at: string | null
  white_rating: number | null
  black_rating: number | null
}
export async function recentGames(userId: string, limit = 20): Promise<PublicGame[]> {
  const { data, error } = await db()
    .from('games')
    .select(
      'id, white_id, black_id, result, termination, time_control, rated, ended_at, white_rating, black_rating, white:profiles!games_white_id_fkey(username), black:profiles!games_black_id_fkey(username)',
    )
    .eq('opponent_type', 'human')
    .eq('status', 'finished')
    .or(`white_id.eq.${userId},black_id.eq.${userId}`)
    .order('ended_at', { ascending: false })
    .limit(limit)
  if (error) throw new Error(errMsg(error))
  return (data as unknown as PublicGame[]) ?? []
}

// ---------------------------------------------------------------------------
// Leaderboards & scores
// ---------------------------------------------------------------------------

export interface BoardRow {
  rank: number
  user_id: string
  username: string
  rating: number
  games: number
  online: boolean
}
export const leaderboard = (category: string, friendsOnly = false, game = 'chess') =>
  rpc<BoardRow[]>('leaderboard', game === 'chess' ? { p_category: category, p_friends_only: friendsOnly, p_limit: 100 } : { p_category: category, p_friends_only: friendsOnly, p_limit: 100, p_game: game })

export interface ScoreRow {
  /** Null for bots: only people are ranked. */
  rank: number | null
  user_id: string
  username: string
  time_ms: number
  score: number | null
  created_at: string
  is_bot?: boolean
}
/** Best result per player, with computer players mixed in as targets (`is_bot`). */
export const scoreLeaderboard = (game: string, mode: string, higherIsBetter = false) =>
  rpc<ScoreRow[]>('score_board', { p_game: game, p_mode: mode, p_limit: 100, p_higher_better: higherIsBetter })
    // Databases set up before bots existed only have the people-only version.
    .catch(() => peopleLeaderboard(game, mode, higherIsBetter))
const peopleLeaderboard = (game: string, mode: string, higherIsBetter: boolean) =>
  rpc<ScoreRow[]>('score_leaderboard', higherIsBetter ? { p_game: game, p_mode: mode, p_limit: 100, p_higher_better: true } : { p_game: game, p_mode: mode, p_limit: 100 })

/**
 * Save a finished round of any game. Always keeps a local best; also saves to the
 * account when signed in. `score` is optional (time-only games); set
 * `higherIsBetter` for points-style games.
 */
export async function submitScore(userId: string | null, game: string, mode: string, timeMs: number, score: number | null = null, higherIsBetter = false) {
  const key = `mindgames.${game}.best.${mode}`
  const prev = JSON.parse(localStorage.getItem(key) ?? 'null') as { timeMs: number; score: number | null } | null
  const s = score ?? 0
  const p = prev?.score ?? 0
  const better = !prev || (higherIsBetter ? s > p : s < p) || (s === p && timeMs < prev.timeMs)
  if (better) localStorage.setItem(key, JSON.stringify({ timeMs, score }))
  // History for the dashboard (guests) and XP.
  try {
    const log = JSON.parse(localStorage.getItem('mindgames.scorelog') ?? '[]') as unknown[]
    log.push({ game, mode, timeMs, score, at: new Date().toISOString() })
    localStorage.setItem('mindgames.scorelog', JSON.stringify(log.slice(-2000)))
  } catch {
    // ignore storage errors
  }
  if (supabase && userId) {
    const row = { user_id: userId, game_key: game, mode, time_ms: Math.max(0, Math.round(timeMs)), score }
    const ok = navigator.onLine && (await supabase.from('game_scores').insert(row).then(({ error }) => !error, () => false))
    // Offline (or the server could not be reached): keep it and send it later.
    if (!ok) queueScore(row)
  }
  return { best: better, prev }
}

const QUEUE = 'mindgames.scorequeue'
type QueuedScore = { user_id: string; game_key: string; mode: string; time_ms: number; score: number | null }
function queueScore(row: QueuedScore) {
  try {
    const q = JSON.parse(localStorage.getItem(QUEUE) ?? '[]') as QueuedScore[]
    q.push(row)
    localStorage.setItem(QUEUE, JSON.stringify(q.slice(-500)))
  } catch {
    // ignore storage errors
  }
}

/** Send scores that were made while offline. */
export async function flushScoreQueue() {
  if (!supabase || !navigator.onLine) return
  const q = JSON.parse(localStorage.getItem(QUEUE) ?? '[]') as QueuedScore[]
  if (!q.length) return
  const { error } = await supabase.from('game_scores').insert(q)
  if (!error) localStorage.removeItem(QUEUE)
}

export function localBest(game: string, mode: string): { timeMs: number; score: number | null } | null {
  return JSON.parse(localStorage.getItem(`mindgames.${game}.best.${mode}`) ?? 'null')
}

export function formatTime(ms: number) {
  const s = Math.floor(ms / 1000)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = String(s % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`
}

// ---------------------------------------------------------------------------
// Fair play
// ---------------------------------------------------------------------------

export type ReportReason = 'engine' | 'sandbagging' | 'abuse' | 'other'
export const REPORT_REASONS: { key: ReportReason; label: string }[] = [
  { key: 'engine', label: 'Using a chess engine / outside help' },
  { key: 'sandbagging', label: 'Losing on purpose to lower their rating' },
  { key: 'abuse', label: 'Abusive name or behaviour' },
  { key: 'other', label: 'Something else' },
]
export const reportPlayer = (userId: string, gameId: string | null, reason: ReportReason, details: string) =>
  rpc<void>('report_player', { p_user: userId, p_game: gameId, p_reason: reason, p_details: details })
