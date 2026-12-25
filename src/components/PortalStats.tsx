import { LIVE_GAMES } from '../platform/registry'
import { useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'

interface Stats {
  players: number
  online_now: number
  /** Computer players awake now; never part of online_now. */
  bots_online?: number
  chess_games: number
  puzzles_solved: number
  sudoku_solved: number
  memory_played: number
  /** Every finished round of every score-based game (newer databases). */
  rounds_played?: number
  lessons_done: number
  hours_played: number
}

/** Counts up to `to` when first scrolled into view. */
function CountUp({ to, decimals = 0 }: { to: number; decimals?: number }) {
  const [v, setV] = useState(0)
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const reduce = document.documentElement.dataset.motion === 'off'
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return
      io.disconnect()
      if (reduce) return setV(to)
      const start = performance.now()
      const step = (now: number) => {
        const p = Math.min(1, (now - start) / 1400)
        setV(to * (1 - Math.pow(1 - p, 3)))
        if (p < 1) requestAnimationFrame(step)
      }
      requestAnimationFrame(step)
    })
    io.observe(el)
    return () => io.disconnect()
  }, [to])
  return <span ref={ref}>{v.toLocaleString(undefined, { maximumFractionDigits: decimals, minimumFractionDigits: decimals })}</span>
}

/** Live numbers for the whole portal. Hidden if they can't be loaded. */
export default function PortalStats() {
  const [s, setS] = useState<Stats | null>(null)
  useEffect(() => {
    supabase?.rpc('portal_stats').then(({ data, error }) => !error && data && setS(data as Stats))
  }, [])
  if (!s) return null
  const games = s.chess_games + (s.rounds_played ?? s.sudoku_solved + s.memory_played)
  const items = [
    { icon: '👥', value: s.players, label: 'players' },
    { icon: '🟢', value: s.online_now, label: 'online now' },
    ...(s.bots_online ? [{ icon: '🤖', value: s.bots_online, label: 'bots ready to play' }] : []),
    { icon: '🎮', value: games, label: 'games played' },
    { icon: '🕹️', value: LIVE_GAMES.length, label: LIVE_GAMES.length === 1 ? 'game' : 'games to play' },
    { icon: '🧩', value: s.puzzles_solved, label: 'puzzles solved' },
    { icon: '📖', value: s.lessons_done, label: 'lessons finished' },
    { icon: '⏱️', value: s.hours_played, label: 'hours of thinking', decimals: s.hours_played < 100 ? 1 : 0 },
  ]
  return (
    <section aria-labelledby="stats-h">
      <h2 id="stats-h" className="mb-4 text-2xl font-bold">🌍 The portal right now</h2>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {items.map((it) => (
          <div key={it.label} className="card p-4 text-center">
            <div className={`text-2xl ${it.label === 'online now' && it.value > 0 ? 'animate-pulse' : ''}`}>{it.icon}</div>
            <div className="text-2xl font-extrabold tabular-nums" style={{ fontFamily: 'var(--font-display)' }}>
              <CountUp to={it.value} decimals={it.decimals} />
            </div>
            <div className="text-xs text-slate-400">{it.label}</div>
          </div>
        ))}
      </div>
    </section>
  )
}
