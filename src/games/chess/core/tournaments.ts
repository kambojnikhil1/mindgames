// Arena tournaments: join any time during the event, get paired as soon as you are free,
// win 2 / draw 1 / loss 0, double points on a streak of two or more wins.
import { supabase } from '../../../lib/supabase'

const db = () => {
  if (!supabase) throw new Error('Supabase is not configured')
  return supabase
}
const errMsg = (e: { message?: string } | null) => e?.message?.replace(/^.*?ERROR:\s*/, '') ?? 'Something went wrong'

export type TournamentStatus = 'upcoming' | 'running' | 'finished'

export interface Tournament {
  id: string
  name: string
  description: string | null
  initial_ms: number
  increment_ms: number
  rated: boolean
  starts_at: string
  duration_min: number
  players: number
  status: TournamentStatus
  official: boolean
  joined: boolean
  created_by?: string | null
}

export interface Standing {
  user_id: string
  score: number
  games: number
  wins: number
  streak: number
  results: string
  active: boolean
  rating: number
  profile: { username: string | null } | null
}

export const tcLabel = (t: Pick<Tournament, 'initial_ms' | 'increment_ms'>) => `${t.initial_ms / 60000}+${t.increment_ms / 1000}`
export const endsAt = (t: Pick<Tournament, 'starts_at' | 'duration_min'>) => new Date(new Date(t.starts_at).getTime() + t.duration_min * 60000)

export function statusOf(t: Pick<Tournament, 'starts_at' | 'duration_min'>, now = Date.now()): TournamentStatus {
  if (now < new Date(t.starts_at).getTime()) return 'upcoming'
  return now < endsAt(t).getTime() ? 'running' : 'finished'
}

export async function listTournaments(): Promise<Tournament[]> {
  await db().rpc('ensure_scheduled_tournaments')
  const { data, error } = await db().rpc('list_tournaments')
  if (error) throw new Error(errMsg(error))
  return (data as Tournament[]) ?? []
}

export async function getTournament(id: string): Promise<Tournament | null> {
  const { data, error } = await db().from('tournaments').select('*').eq('id', id).maybeSingle()
  if (error) throw new Error(errMsg(error))
  if (!data) return null
  return { ...(data as Tournament), status: statusOf(data as Tournament), official: !data.created_by, players: 0, joined: false }
}

export async function standings(id: string): Promise<Standing[]> {
  const { data, error } = await db()
    .from('tournament_players')
    .select('user_id, score, games, wins, streak, results, active, rating, profile:profiles!tournament_players_user_id_fkey(username)')
    .eq('tournament_id', id)
    .order('score', { ascending: false })
    .order('rating', { ascending: false })
    .limit(200)
  if (error) throw new Error(errMsg(error))
  return (data as unknown as Standing[]) ?? []
}

export async function createTournament(t: {
  name: string
  description: string
  initialMs: number
  incrementMs: number
  rated: boolean
  startsAt: Date
  durationMin: number
}): Promise<string> {
  const { data, error } = await db().rpc('create_tournament', {
    p_name: t.name,
    p_description: t.description,
    p_initial_ms: t.initialMs,
    p_increment_ms: t.incrementMs,
    p_rated: t.rated,
    p_starts_at: t.startsAt.toISOString(),
    p_duration_min: t.durationMin,
  })
  if (error) throw new Error(errMsg(error))
  return data as string
}

export async function joinTournament(id: string) {
  const { error } = await db().rpc('join_tournament', { p_tournament: id })
  if (error) throw new Error(errMsg(error))
}

export async function withdrawTournament(id: string) {
  const { error } = await db().rpc('withdraw_tournament', { p_tournament: id })
  if (error) throw new Error(errMsg(error))
}

export type PairResult = { game_id: string } | { waiting: true } | { status: 'not_joined' | 'upcoming' | 'finished' }

export async function pairMe(id: string): Promise<PairResult> {
  const { data, error } = await db().rpc('tournament_pair', { p_tournament: id })
  if (error) throw new Error(errMsg(error))
  return data as PairResult
}

export function countdown(ms: number) {
  if (ms <= 0) return '0:00'
  const s = Math.floor(ms / 1000)
  const d = Math.floor(s / 86400)
  const h = Math.floor((s % 86400) / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = String(s % 60).padStart(2, '0')
  if (d) return `${d}d ${h}h`
  if (h) return `${h}:${String(m).padStart(2, '0')}:${sec}`
  return `${m}:${sec}`
}
