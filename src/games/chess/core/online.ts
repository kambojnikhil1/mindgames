// Games between people: challenges, live games, actions. Needs Supabase.
import type { RealtimeChannel } from '@supabase/supabase-js'
import { supabase } from '../../../lib/supabase'
import { siteUrl } from '../../../lib/paths'

export interface TimeControl {
  label: string
  initialMs: number | null
  incrementMs: number
  category: string
}

export const TIME_CONTROLS: TimeControl[] = [
  { label: '1+0', initialMs: 60_000, incrementMs: 0, category: 'Bullet' },
  { label: '2+1', initialMs: 120_000, incrementMs: 1_000, category: 'Bullet' },
  { label: '3+0', initialMs: 180_000, incrementMs: 0, category: 'Blitz' },
  { label: '3+2', initialMs: 180_000, incrementMs: 2_000, category: 'Blitz' },
  { label: '5+0', initialMs: 300_000, incrementMs: 0, category: 'Blitz' },
  { label: '5+3', initialMs: 300_000, incrementMs: 3_000, category: 'Blitz' },
  { label: '10+0', initialMs: 600_000, incrementMs: 0, category: 'Rapid' },
  { label: '10+5', initialMs: 600_000, incrementMs: 5_000, category: 'Rapid' },
  { label: '15+10', initialMs: 900_000, incrementMs: 10_000, category: 'Rapid' },
  { label: '30+0', initialMs: 1_800_000, incrementMs: 0, category: 'Classical' },
  { label: '30+20', initialMs: 1_800_000, incrementMs: 20_000, category: 'Classical' },
  { label: 'Unlimited', initialMs: null, incrementMs: 0, category: 'No clock' },
]

export interface PlayerInfo {
  id: string
  username: string | null
}

export interface Challenge {
  id: string
  challenger_id: string
  opponent_id: string | null
  color: 'w' | 'b' | 'random'
  time_control: string | null
  initial_ms: number | null
  increment_ms: number
  rated: boolean
  status: 'open' | 'accepted' | 'declined' | 'cancelled' | 'expired'
  game_id: string | null
  rematch_of: string | null
  created_at: string
  expires_at: string
  challenger?: PlayerInfo | null
}

export interface LiveGame {
  id: string
  tournament_id?: string | null
  status: 'waiting' | 'active' | 'finished' | 'aborted'
  white_id: string
  black_id: string
  fen: string | null
  pgn: string
  ply: number
  turn: 'w' | 'b'
  result: '1-0' | '0-1' | '1/2-1/2' | '*'
  termination: string | null
  rated: boolean
  time_control: string | null
  initial_ms: number | null
  increment_ms: number
  white_ms: number | null
  black_ms: number | null
  last_move_at: string | null
  draw_offer: 'w' | 'b' | null
  takeback_offer: 'w' | 'b' | null
  white_seen_at: string | null
  black_seen_at: string | null
  rating_category: string | null
  white_rating: number | null
  black_rating: number | null
  white_rating_diff: number | null
  black_rating_diff: number | null
  created_at: string
  white?: PlayerInfo | null
  black?: PlayerInfo | null
}

export const displayName = (p: PlayerInfo | null | undefined, fallbackId?: string) =>
  p?.username || `Player-${(p?.id ?? fallbackId ?? '????').slice(0, 4)}`

const db = () => {
  if (!supabase) throw new Error('Online play needs Supabase to be configured.')
  return supabase
}

const GAME_SELECT = '*, white:profiles!games_white_id_fkey(id, username), black:profiles!games_black_id_fkey(id, username)'
const CHALLENGE_SELECT = '*, challenger:profiles!challenges_challenger_id_fkey(id, username)'

const errMsg = (e: { message?: string } | null) => e?.message?.replace(/^.*?ERROR:\s*/, '') ?? 'Something went wrong'

export async function createChallenge(
  userId: string,
  tc: TimeControl,
  color: 'w' | 'b' | 'random',
  rated: boolean,
  opponentId: string | null = null,
): Promise<string> {
  const { data, error } = await db()
    .from('challenges')
    .insert({
      challenger_id: userId,
      opponent_id: opponentId,
      color,
      rated: rated && tc.initialMs !== null,
      time_control: tc.label,
      initial_ms: tc.initialMs,
      increment_ms: tc.incrementMs,
    })
    .select('id')
    .single()
  if (error) throw new Error(errMsg(error))
  return data.id as string
}

export async function getChallenge(id: string): Promise<Challenge | null> {
  const { data } = await db().from('challenges').select(CHALLENGE_SELECT).eq('id', id).maybeSingle()
  return (data as Challenge) ?? null
}

export async function listOpenChallenges(): Promise<Challenge[]> {
  const { data } = await db()
    .from('challenges')
    .select(CHALLENGE_SELECT)
    .eq('status', 'open')
    .is('opponent_id', null)
    .gt('expires_at', new Date().toISOString())
    .order('created_at', { ascending: false })
    .limit(30)
  return (data as Challenge[]) ?? []
}

/** Direct challenges sent to this user that are still open. */
export async function incomingChallenges(userId: string): Promise<Challenge[]> {
  const { data } = await db()
    .from('challenges')
    .select(CHALLENGE_SELECT)
    .eq('status', 'open')
    .eq('opponent_id', userId)
    .gt('expires_at', new Date().toISOString())
    .order('created_at', { ascending: false })
    .limit(10)
  return (data as Challenge[]) ?? []
}

export async function myActiveGames(userId: string): Promise<LiveGame[]> {
  const { data } = await db()
    .from('games')
    .select(GAME_SELECT)
    .eq('opponent_type', 'human')
    .eq('status', 'active')
    .or(`white_id.eq.${userId},black_id.eq.${userId}`)
    .order('created_at', { ascending: false })
  return (data as LiveGame[]) ?? []
}

export async function getLiveGame(id: string): Promise<LiveGame | null> {
  const { data } = await db().from('games').select(GAME_SELECT).eq('id', id).maybeSingle()
  return (data as LiveGame) ?? null
}

async function rpc<T = unknown>(fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await db().rpc(fn, args)
  if (error) throw new Error(errMsg(error))
  return data as T
}

export const acceptChallenge = (id: string) => rpc<string>('accept_challenge', { p_challenge: id })
export const declineChallenge = (id: string) => rpc('decline_challenge', { p_challenge: id })
export const resignGame = (id: string) => rpc('resign_game', { p_game: id })
export const abortGame = (id: string) => rpc('abort_game', { p_game: id })
export const offerDraw = (id: string) => rpc('offer_draw', { p_game: id })
export const respondDraw = (id: string, accept: boolean) => rpc('respond_draw', { p_game: id, p_accept: accept })
export const offerTakeback = (id: string) => rpc('offer_takeback', { p_game: id })
export const respondTakeback = (id: string, accept: boolean) => rpc('respond_takeback', { p_game: id, p_accept: accept })
export const heartbeat = (id: string) => rpc('game_heartbeat', { p_game: id })
export const claimTimeout = (id: string) => rpc<string>('claim_timeout', { p_game: id })
export const claimAbandoned = (id: string) => rpc<string>('claim_abandoned', { p_game: id })
export const createRematch = (id: string) => rpc<{ challenge_id?: string; game_id?: string }>('create_rematch', { p_game: id })

/** Difference between the server clock and ours, in ms (server = local + offset). */
export async function serverOffset(): Promise<number> {
  const t0 = Date.now()
  const { data } = await db().rpc('server_now')
  const t1 = Date.now()
  if (!data) return 0
  return new Date(data as string).getTime() - (t0 + t1) / 2
}

/** Send a move through the Edge Function, which validates it. */
export async function sendMove(gameId: string, uci: string, ply: number): Promise<{ ok: boolean; error?: string }> {
  const { data, error } = await db().functions.invoke('chess-game', { body: { game_id: gameId, uci, ply } })
  if (error) {
    let message = error.message
    try {
      const ctx = (error as { context?: Response }).context
      if (ctx) message = (await ctx.json()).error ?? message
    } catch {
      /* ignore */
    }
    if (/Failed to send|not found|404/i.test(message)) message = 'Move server is not deployed yet (see README: deploy the chess-game Edge Function).'
    return { ok: false, error: message }
  }
  return data as { ok: boolean; error?: string }
}

/** Watch one table with a filter; returns an unsubscribe function. */
export function watch(
  name: string,
  table: 'games' | 'challenges' | 'tournament_players',
  filter: string | undefined,
  onChange: (row: Record<string, unknown>, event: string) => void,
): () => void {
  const channel: RealtimeChannel = db()
    .channel(`${name}-${Math.random().toString(36).slice(2)}`)
    .on('postgres_changes', { event: '*', schema: 'public', table, ...(filter ? { filter } : {}) }, (payload) =>
      onChange((payload.new ?? payload.old) as Record<string, unknown>, payload.eventType),
    )
    .subscribe()
  return () => {
    db().removeChannel(channel)
  }
}

/** Presence: who is on the game page right now. */
export function joinPresence(gameId: string, userId: string, onSync: (online: Set<string>) => void): () => void {
  const channel = db().channel(`presence-game-${gameId}`, { config: { presence: { key: userId } } })
  channel
    .on('presence', { event: 'sync' }, () => onSync(new Set(Object.keys(channel.presenceState()))))
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') channel.track({ at: Date.now() })
    })
  return () => {
    db().removeChannel(channel)
  }
}

export function challengeUrl(id: string) {
  return siteUrl(`/chess/challenge/${id}`)
}

export function describeTc(c: { time_control: string | null; initial_ms: number | null }) {
  if (c.initial_ms === null) return 'Unlimited'
  return c.time_control ?? `${c.initial_ms / 60000} min`
}

// ---------------------------------------------------------------------------
// Matchmaking (quick pairing)
// ---------------------------------------------------------------------------

export type MatchResult = { game_id: string } | { waiting: true; range: number; rating: number }

/** Join or stay in the queue; call every ~2 seconds until it returns a game_id. */
export async function findMatch(tc: TimeControl, rated: boolean): Promise<MatchResult> {
  const { data, error } = await supabase!.rpc('find_match', { p_initial_ms: tc.initialMs, p_increment_ms: tc.incrementMs, p_rated: rated })
  if (error) throw error
  return data as MatchResult
}

export async function leaveQueue() {
  await supabase?.rpc('leave_queue')
}

export async function queueCounts(): Promise<Record<string, number>> {
  const { data } = (await supabase?.rpc('queue_counts')) ?? { data: null }
  const out: Record<string, number> = {}
  for (const r of (data ?? []) as { initial_ms: number | null; increment_ms: number; players: number }[]) {
    const tc = TIME_CONTROLS.find((t) => t.initialMs === r.initial_ms && t.incrementMs === r.increment_ms)
    if (tc) out[tc.label] = Number(r.players)
  }
  return out
}
