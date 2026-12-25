// Admin calls. The database checks every one; hiding the page is only for tidiness.
import { useEffect, useState } from 'react'
import { useAuth } from './auth'
import { supabase } from './supabase'

export interface Overview {
  people: { total: number; online_now: number; last_24h: number; last_7d: number; last_30d: number; new_7d: number; new_prev_7d: number; hours_7d: number; results_24h: number }
  bots: { total: number; enabled: number; awake: number }
  settings: BotSettings
  days: { day: string; active: number; joined: number; hours: number }[]
  online_hours: { hour: string; peak: number }[]
  games: { game: string; players: number; hours: number; results: number; bots_now: number }[]
  recent: { username: string | null; game: string; mode: string; time_ms: number; score: number | null; created_at: string }[]
}
export interface BotSettings { enabled: boolean; on_leaderboards: boolean; show_online: boolean; activity: number }
export interface AdminPlayer { id: string; username: string | null; created_at: string; last_seen_at: string | null; online: boolean; hours: number; results: number; top_game: string | null; on_hold: boolean }
export interface Bot { id: string; name: string; skill: number; enabled: boolean; awake: boolean; game_key: string | null }

async function call<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  if (!supabase) throw new Error('Supabase is not connected.')
  const { data, error } = await supabase.rpc(fn, args)
  if (error) throw new Error(error.message)
  return data as T
}
export const adminOverview = (days: number) => call<Overview>('admin_overview', { p_days: days })
export const adminPlayers = (search: string, onlineOnly: boolean) => call<AdminPlayer[]>('admin_players', { p_search: search, p_online_only: onlineOnly, p_limit: 100 })
export const adminBots = () => call<Bot[]>('admin_bots')
export const saveBotSettings = (s: BotSettings) => call<null>('admin_bot_settings', { p_enabled: s.enabled, p_on_leaderboards: s.on_leaderboards, p_show_online: s.show_online, p_activity: s.activity })
export const saveBot = (b: { id: string | null; name: string; skill: number; enabled: boolean }) => call<string>('admin_save_bot', { p_id: b.id, p_name: b.name, p_skill: b.skill, p_enabled: b.enabled })
export const deleteBot = (id: string) => call<null>('admin_delete_bot', { p_id: id })

/** True only for signed-in owners. Null-safe on databases without the admin functions. */
export function useIsAdmin(): boolean | null {
  const { user } = useAuth()
  const id = user?.id
  const [state, setState] = useState<{ id: string; ok: boolean } | null>(null)
  useEffect(() => {
    if (!id || !supabase) return
    let live = true
    supabase.rpc('is_admin').then(({ data, error }) => live && setState({ id, ok: !error && data === true }))
    return () => { live = false }
  }, [id])
  if (!id) return false
  return state?.id === id ? state.ok : null
}
