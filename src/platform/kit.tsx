// Shared pieces for puzzle, board and arcade games: seeded random numbers, daily puzzles,
// a pausing clock, start screen, result card, sharing, and saving a finished round.
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useAuth } from '../lib/auth'
import { celebrate } from '../lib/celebrate'
import { playSound } from '../lib/sound'
import { submitScore } from '../lib/social'
import { logActivity } from '../lib/training'

/* eslint-disable react-refresh/only-export-components */

/** Repeatable random numbers in [0, 1): the same seed always gives the same puzzle. */
export function rng(seed: number) {
  let s = seed | 0
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
export function shuffled<T>(a: readonly T[], rand: () => number = Math.random): T[] {
  const out = a.slice()
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}
export const randomSeed = () => Math.floor(Math.random() * 2 ** 31)

/** 20261225: the same for everyone (UTC), used as the daily seed and leaderboard key. */
export const dayKey = (d = new Date()) => Number(d.toISOString().slice(0, 10).replace(/-/g, ''))
/** Days since 1 January 2026, for "Daily #360". */
export const dayNumber = (d = new Date()) => Math.floor(d.getTime() / 86_400_000) - 20454

/** Play clock that stops while the tab is hidden or the round is not running. */
export function useClock(running: boolean) {
  const [ms, setMs] = useState(0)
  const total = useRef(0)
  const since = useRef<number | null>(null)
  const get = useCallback(() => total.current + (since.current === null ? 0 : Date.now() - since.current), [])
  useEffect(() => {
    if (!running) return
    const go = () => {
      if (!document.hidden && since.current === null) since.current = Date.now()
    }
    const stop = () => {
      if (since.current !== null) total.current += Date.now() - since.current
      since.current = null
    }
    const vis = () => (document.hidden ? stop() : go())
    go()
    const id = window.setInterval(() => setMs(get()), 250)
    document.addEventListener('visibilitychange', vis)
    return () => {
      stop()
      setMs(get())
      clearInterval(id)
      document.removeEventListener('visibilitychange', vis)
    }
  }, [running, get])
  const reset = useCallback((to = 0) => {
    total.current = to
    if (since.current !== null) since.current = Date.now()
    setMs(to)
  }, [])
  return { ms, get, reset }
}

/** Saves a finished round (leaderboard, XP, streak) and celebrates. Resolves to true for a new best. */
export function useFinish(game: string) {
  const { user } = useAuth()
  return useCallback(
    async (mode: string, timeMs: number, score: number | null = null, higherIsBetter = false) => {
      celebrate(90)
      playSound('win')
      logActivity()
      return (await submitScore(user?.id ?? null, game, mode, timeMs, score, higherIsBetter)).best
    },
    [game, user],
  )
}

export async function share(text: string): Promise<'shared' | 'copied' | 'failed'> {
  try {
    if (navigator.share && /Android|iPhone|iPad/i.test(navigator.userAgent)) {
      await navigator.share({ text })
      return 'shared'
    }
    await navigator.clipboard.writeText(text)
    return 'copied'
  } catch {
    return 'failed'
  }
}
export function ShareButton({ text }: { text: string }) {
  const [msg, setMsg] = useState('')
  return (
    <button className="btn-ghost" onClick={async () => { setMsg({ shared: '✓ Shared', copied: '✓ Copied', failed: 'Could not copy' }[await share(text)]); setTimeout(() => setMsg(''), 1800) }}>
      {msg || '📤 Share'}
    </button>
  )
}

export interface StartOption {
  key: string
  emoji: string
  label: string
  sub?: string
  bg: string
  /** Small line at the bottom, e.g. the best result. */
  foot?: ReactNode
}
/** First screen of a game: title, one line, big colourful mode cards. */
export function StartScreen({ emoji, title, intro, options, onPick, children }: { emoji: string; title: string; intro: string; options: StartOption[]; onPick: (key: string) => void; children?: ReactNode }) {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="text-center">
        <h1 className="text-4xl font-extrabold"><span className="tile-bob inline-block">{emoji}</span> {title}</h1>
        <p className="mx-auto mt-1 max-w-2xl text-slate-400">{intro}</p>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fit,minmax(190px,1fr))] sm:gap-4">
        {options.map((o) => (
          <button key={o.key} onClick={() => onPick(o.key)} className="group relative overflow-hidden rounded-3xl p-4 text-left text-white shadow-xl transition hover:-translate-y-1 hover:shadow-2xl sm:p-5" style={{ background: o.bg }}>
            <span className="absolute -bottom-5 -right-3 text-7xl opacity-20 transition duration-300 group-hover:rotate-12 group-hover:scale-110" aria-hidden>{o.emoji}</span>
            <span className="text-3xl drop-shadow">{o.emoji}</span>
            <span className="mt-2 block text-lg font-extrabold leading-tight">{o.label}</span>
            {o.sub && <span className="block text-sm text-white/85">{o.sub}</span>}
            {o.foot && <span className="mt-2 inline-block rounded-full bg-black/25 px-2 py-0.5 text-xs font-semibold">{o.foot}</span>}
          </button>
        ))}
      </div>
      {children}
    </div>
  )
}
export const BG = {
  green: 'linear-gradient(135deg,#34d399,#047857)',
  blue: 'linear-gradient(135deg,#38bdf8,#1d4ed8)',
  violet: 'linear-gradient(135deg,#a78bfa,#5b21b6)',
  orange: 'linear-gradient(135deg,#fb923c,#c2410c)',
  pink: 'linear-gradient(135deg,#f472b6,#be185d)',
  gold: 'linear-gradient(135deg,#fbbf24,#b45309)',
  red: 'linear-gradient(135deg,#f87171,#b91c1c)',
  slate: 'linear-gradient(135deg,#64748b,#1e293b)',
}

/** Shown beside the board when a round ends. */
export function ResultCard({ emoji, title, children, stats = [], best }: { emoji: string; title: string; children?: ReactNode; stats?: [string, ReactNode][]; best?: boolean }) {
  return (
    <div className="card pop space-y-3 text-center" role="status">
      <p className="text-5xl">{emoji}</p>
      <h2 className="text-2xl font-extrabold">{title}</h2>
      {best && <p className="mx-auto w-fit rounded-full bg-amber-400/20 px-3 py-0.5 text-sm font-bold text-amber-300">⭐ New personal best</p>}
      {stats.length > 0 && <StatRow items={stats} />}
      <div className="flex flex-wrap justify-center gap-2">{children}</div>
    </div>
  )
}
export function StatRow({ items }: { items: [string, ReactNode][] }) {
  return (
    <div className="flex flex-wrap justify-center gap-2">
      {items.map(([k, v]) => (
        <div key={k} className="min-w-20 flex-1 rounded-xl bg-slate-800/70 px-3 py-2 text-center">
          <div className="text-xl font-extrabold tabular-nums">{v}</div>
          <div className="text-xs text-slate-400">{k}</div>
        </div>
      ))}
    </div>
  )
}
/** Round on/off pill used in side panels. */
export const pill = (on: boolean) => `rounded-full border px-3 py-1 text-sm transition ${on ? 'border-emerald-500 bg-emerald-500/20 font-semibold text-emerald-300' : 'border-slate-700 text-slate-300 hover:border-slate-500'}`

/** Computer opponents. Always shown with 🤖 so nobody mistakes them for people. */
export const BOTS = [
  { name: 'Pip', avatar: '🐣', label: 'Beginner', level: 1 },
  { name: 'Maya', avatar: '🦊', label: 'Casual', level: 2 },
  { name: 'Arjun', avatar: '🐯', label: 'Strong', level: 3 },
  { name: 'Oracle', avatar: '🦉', label: 'Expert', level: 4 },
]
