// Cloud saves for any game: progress lives on this device and, when signed in, in the
// account (table game_saves), so it follows the player to any device.
import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'

const localKey = (game: string, slot: string) => `mindgames.save.${game}.${slot}`

interface Envelope<T> {
  data: T
  at: string
}

function readLocal<T>(game: string, slot: string): Envelope<T> | null {
  try {
    return JSON.parse(localStorage.getItem(localKey(game, slot)) ?? 'null')
  } catch {
    return null
  }
}

/**
 * const [save, setSave, { loading, clear }] = useGameSave('my-game', { level: 1 })
 * Newest copy wins between this device and the account. Writes to the account are
 * debounced, so calling setSave on every move is fine.
 */
export function useGameSave<T>(game: string, initial: T, slot = 'main') {
  const { user } = useAuth()
  const [state, setState] = useState<T>(() => readLocal<T>(game, slot)?.data ?? initial)
  const [loading, setLoading] = useState(!!user)
  const [dirty, setDirty] = useState(false)

  useEffect(() => {
    if (!supabase || !user) {
      setLoading(false)
      return
    }
    let live = true
    supabase
      .from('game_saves')
      .select('data, updated_at')
      .eq('user_id', user.id)
      .eq('game_key', game)
      .eq('slot', slot)
      .maybeSingle()
      .then(({ data }) => {
        if (!live) return
        const local = readLocal<T>(game, slot)
        if (data && (!local || data.updated_at > local.at)) {
          setState(data.data as T)
          localStorage.setItem(localKey(game, slot), JSON.stringify({ data: data.data, at: data.updated_at }))
        }
        setLoading(false)
      })
    return () => {
      live = false
    }
  }, [game, slot, user])

  useEffect(() => {
    if (!dirty || !supabase || !user) return
    const t = window.setTimeout(() => {
      setDirty(false)
      supabase!
        .from('game_saves')
        .upsert({ user_id: user.id, game_key: game, slot, data: state, updated_at: new Date().toISOString() })
        .then(({ error }) => error && console.warn('Could not save progress', error.message))
    }, 1500)
    return () => clearTimeout(t)
  }, [dirty, state, game, slot, user])

  const save = useCallback(
    (next: T | ((cur: T) => T)) => {
      setState((cur) => {
        const v = typeof next === 'function' ? (next as (c: T) => T)(cur) : next
        localStorage.setItem(localKey(game, slot), JSON.stringify({ data: v, at: new Date().toISOString() }))
        return v
      })
      setDirty(true)
    },
    [game, slot],
  )

  const clear = useCallback(() => {
    localStorage.removeItem(localKey(game, slot))
    setState(initial)
    if (supabase && user) supabase.from('game_saves').delete().eq('user_id', user.id).eq('game_key', game).eq('slot', slot).then(() => undefined)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game, slot, user])

  return [state, save, { loading, clear }] as const
}
