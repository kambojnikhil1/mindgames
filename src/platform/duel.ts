// Two-player board games: rules in, playable game out. Handles computer opponents,
// two players on one device, and online rooms with a share code.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'

export type Seat = 0 | 1
export interface Rules<S> {
  initial: () => S
  turn: (s: S) => Seat
  /** Legal moves as strings (also what is sent over the network). */
  moves: (s: S) => string[]
  play: (s: S, m: string) => S
  /** Winner seat, 'draw', or null while playing. */
  result: (s: S) => Seat | 'draw' | null
  /** Higher is better for `me`. */
  score: (s: S, me: Seat) => number
  /** Optional: try the most promising moves first. */
  order?: (s: S, moves: string[]) => string[]
}

/** Alpha-beta search with iterative deepening inside a time budget. */
export function bestMove<S>(rules: Rules<S>, s: S, opts: { depth: number; ms: number; slip?: number }): string {
  const list = rules.moves(s)
  if (list.length === 1) return list[0]
  // Weaker opponents sometimes just play any move.
  if (opts.slip && Math.random() < opts.slip) return list[Math.floor(Math.random() * list.length)]
  const me = rules.turn(s)
  const end = performance.now() + opts.ms
  const TIMEOUT = {}
  const search = (st: S, depth: number, a: number, b: number): number => {
    if (performance.now() > end) throw TIMEOUT
    const r = rules.result(st)
    if (r !== null) return r === 'draw' ? 0 : r === me ? 1e6 + depth : -1e6 - depth
    if (depth === 0) return rules.score(st, me)
    const max = rules.turn(st) === me
    const ms = rules.order ? rules.order(st, rules.moves(st)) : rules.moves(st)
    let v = max ? -Infinity : Infinity
    for (const m of ms) {
      const x = search(rules.play(st, m), depth - 1, a, b)
      if (max) { v = Math.max(v, x); a = Math.max(a, v) } else { v = Math.min(v, x); b = Math.min(b, v) }
      if (a >= b) break
    }
    return v
  }
  let ranked = (rules.order ? rules.order(s, list) : list).map((m) => ({ m, v: 0 }))
  let best = ranked[0].m
  try {
    for (let d = 1; d <= opts.depth; d++) {
      let a = -Infinity
      const next: { m: string; v: number }[] = []
      for (const { m } of ranked) {
        const v = search(rules.play(s, m), d - 1, a, Infinity)
        next.push({ m, v })
        a = Math.max(a, v)
      }
      ranked = next.sort((x, y) => y.v - x.v)
      best = ranked[0].m
    }
  } catch (e) {
    if (e !== TIMEOUT) throw e
  }
  return best
}
export const LEVELS: Record<number, { depth: number; ms: number; slip: number }> = {
  1: { depth: 1, ms: 50, slip: 0.45 },
  2: { depth: 2, ms: 100, slip: 0.12 },
  3: { depth: 4, ms: 300, slip: 0 },
  4: { depth: 12, ms: 700, slip: 0 },
}

// ---------------------------------------------------------------------------
// Online rooms: moves are broadcast on a Supabase Realtime channel. Nothing is stored.
// ---------------------------------------------------------------------------
type Msg = { from: string; t: 'hello' | 'sync' | 'move' | 'full' | 'bye' | 'again'; name?: string; to?: string; moves?: string[]; n?: number; m?: string; game?: number }
interface Wire { send: (m: Msg) => void; close: () => void }

function openWire(room: string, onMsg: (m: Msg) => void, onReady: () => void, onError: () => void): Wire {
  if (supabase) {
    const sb = supabase
    const ch = sb.channel(`room-${room}`, { config: { broadcast: { self: false } } })
    ch.on('broadcast', { event: 'm' }, ({ payload }) => onMsg(payload as Msg)).subscribe((st) => {
      if (st === 'SUBSCRIBED') onReady()
      else if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') onError()
    })
    return { send: (m) => void ch.send({ type: 'broadcast', event: 'm', payload: m }), close: () => void sb.removeChannel(ch) }
  }
  // No server configured: two tabs of the same browser can still play.
  const bc = new BroadcastChannel(`room-${room}`)
  bc.onmessage = (e) => onMsg(e.data as Msg)
  setTimeout(onReady, 0)
  return { send: (m) => bc.postMessage(m), close: () => bc.close() }
}
export const newRoomCode = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), (x) => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[x % 31]).join('')

export type Opponent = { kind: 'bot'; level: number; you: Seat } | { kind: 'local' } | { kind: 'online'; code: string; host: boolean }

export interface Duel<S> {
  state: S
  history: string[]
  past: S[]
  result: Seat | 'draw' | null
  /** Seat you control, or null when both players share the device. */
  me: Seat | null
  myTurn: boolean
  thinking: boolean
  play: (m: string) => void
  undo: () => void
  canUndo: boolean
  again: () => void
  hint: () => string | null
  net: { status: 'connecting' | 'waiting' | 'playing' | 'left' | 'full' | 'error'; name: string } | null
}

export function useDuel<S>(key: string, rules: Rules<S>, opp: Opponent, myName: string, delay = 700): Duel<S> {
  const [moves, setMoves] = useState<string[]>([])
  const [round, setRound] = useState(0)
  const [net, setNet] = useState<Duel<S>['net']>(opp.kind === 'online' ? { status: 'connecting', name: '' } : null)
  const states = useMemo(() => {
    const out = [rules.initial()]
    for (const m of moves) out.push(rules.play(out[out.length - 1], m))
    return out
  }, [rules, moves])
  const state = states[states.length - 1]
  const result = rules.result(state)
  // Rematches online swap who starts.
  const me: Seat | null = opp.kind === 'bot' ? opp.you : opp.kind === 'online' ? ((((opp.host ? 0 : 1) + round) % 2) as Seat) : null
  const ready = opp.kind !== 'online' || net?.status === 'playing'
  const myTurn = result === null && ready && (me === null || rules.turn(state) === me)

  const wire = useRef<Wire | null>(null)
  const id = useRef('')
  const latest = useRef({ moves, round })
  useEffect(() => { latest.current = { moves, round } }, [moves, round])

  const apply = useCallback((list: string[], m: string) => {
    let s = rules.initial()
    for (const x of list) s = rules.play(s, x)
    if (rules.result(s) !== null || !rules.moves(s).includes(m)) return null
    return [...list, m]
  }, [rules])

  const play = useCallback((m: string) => {
    if (!myTurn) return
    const next = apply(moves, m)
    if (!next) return
    setMoves(next)
    wire.current?.send({ from: id.current, t: 'move', n: moves.length, m, game: round })
  }, [apply, moves, myTurn, round])

  // Computer opponent.
  const botTurn = opp.kind === 'bot' && result === null && rules.turn(state) !== opp.you
  const level = opp.kind === 'bot' ? opp.level : 0
  useEffect(() => {
    if (!botTurn) return
    const t = window.setTimeout(() => {
      const m = bestMove(rules, state, LEVELS[level])
      setMoves((l) => [...l, m])
    }, delay)
    return () => clearTimeout(t)
  }, [botTurn, state, rules, level, delay])

  // Online opponent.
  const code = opp.kind === 'online' ? opp.code : ''
  const host = opp.kind === 'online' && opp.host
  useEffect(() => {
    if (!code) return
    // The same tab keeps its id, so a player who drops out can come back to their seat.
    let mine = sessionStorage.getItem('mindgames.peer')
    if (!mine) sessionStorage.setItem('mindgames.peer', (mine = newRoomCode() + Date.now().toString(36)))
    id.current = mine
    let closed = false
    let other = ''
    let hello = 0
    const send = (m: Omit<Msg, 'from'>) => w.send({ from: id.current, name: myName, ...m })
    const w = openWire(
      `${key}-${code}`,
      (m) => {
        if (closed || m.from === mine || (m.to && m.to !== mine)) return
        if (m.t === 'hello' && host) {
          if (other && m.from !== other) return send({ t: 'full', to: m.from })
          other = m.from
          setNet({ status: 'playing', name: m.name || 'Friend' })
          send({ t: 'sync', to: other, moves: latest.current.moves, game: latest.current.round })
          return
        }
        if (m.t === 'full' && !host && !other) { clearInterval(hello); return setNet({ status: 'full', name: '' }) }
        if (m.t === 'sync' && !host) {
          clearInterval(hello)
          other = m.from
          // Replay to make sure every move is legal.
          let list: string[] = []
          for (const x of m.moves ?? []) { const n = apply(list, x); if (!n) break; list = n }
          setRound(m.game ?? 0)
          setMoves(list)
          return setNet({ status: 'playing', name: m.name || 'Friend' })
        }
        if (m.from !== other) return
        if (m.t === 'move' && m.game === latest.current.round) {
          const l = latest.current.moves
          if (m.n === l.length && m.m) {
            // Only accept moves for the other player's own turn.
            const st = l.reduce((x, y) => rules.play(x, y), rules.initial())
            const n = rules.turn(st) === ((host ? 0 : 1) + latest.current.round) % 2 ? null : apply(l, m.m)
            if (n) setMoves(n)
          } else if ((m.n ?? 0) > l.length && !host) send({ t: 'hello' })
        } else if (m.t === 'again') { setMoves([]); setRound(m.game ?? 0) }
        else if (m.t === 'bye') { if (host) other = ''; setNet((x) => ({ status: 'left', name: x?.name ?? '' })) }
      },
      () => {
        if (closed) return
        setNet({ status: host ? 'waiting' : 'connecting', name: '' })
        if (!host) {
          send({ t: 'hello' })
          hello = window.setInterval(() => send({ t: 'hello' }), 2500)
        }
      },
      () => !closed && setNet({ status: 'error', name: '' }),
    )
    wire.current = w
    const bye = () => send({ t: 'bye' })
    window.addEventListener('pagehide', bye)
    return () => {
      window.removeEventListener('pagehide', bye)
      clearInterval(hello)
      bye()
      closed = true
      // Let the goodbye go out before closing.
      setTimeout(() => w.close(), 300)
      wire.current = null
    }
  }, [code, host, key, myName, apply, rules])

  const again = useCallback(() => {
    setMoves([])
    setRound(round + 1)
    wire.current?.send({ from: id.current, t: 'again', game: round + 1 })
  }, [round])

  const undo = useCallback(() => {
    setMoves((l) => {
      if (opp.kind === 'local') return l.slice(0, -1)
      if (opp.kind !== 'bot') return l
      // Back to your own previous turn.
      let k = l.length - 1
      while (k > 0 && rules.turn(states[k]) !== opp.you) k--
      return k >= 0 && rules.turn(states[k]) === opp.you ? l.slice(0, k) : l
    })
  }, [opp, rules, states])

  return {
    state, history: moves, past: states, result, me, myTurn, thinking: botTurn, play, undo,
    canUndo: opp.kind !== 'online' && !botTurn && moves.some((_, k) => me === null || rules.turn(states[k]) === me),
    again,
    hint: () => (result === null && myTurn ? bestMove(rules, state, LEVELS[4]) : null),
    net,
  }
}
