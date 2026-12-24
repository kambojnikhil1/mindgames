import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { formatTime, localBest, submitScore } from '../../lib/social'
import { logActivity } from '../../lib/training'
import { useAuth } from '../../lib/auth'
import { sounds } from '../../chess/sound'

const SIZES = [
  { key: '4x4', label: 'Easy', cols: 4, pairs: 8 },
  { key: '4x6', label: 'Medium', cols: 6, pairs: 12 },
  { key: '6x6', label: 'Hard', cols: 6, pairs: 18 },
] as const
type SizeKey = (typeof SIZES)[number]['key']

const SYMBOLS = ['♞', '♛', '♜', '♝', '♚', '♟', '🧠', '🎯', '🧩', '⚡', '🔥', '🌙', '⭐', '🍀', '🎲', '🪐', '🦉', '🐙', '🌵', '🍉', '🎈', '🔔', '🚀', '🎵']

interface Card {
  id: number
  symbol: string
  matched: boolean
}

function deal(pairs: number): Card[] {
  const pick = [...SYMBOLS].sort(() => Math.random() - 0.5).slice(0, pairs)
  return [...pick, ...pick].sort(() => Math.random() - 0.5).map((symbol, id) => ({ id, symbol, matched: false }))
}

export default function Memory() {
  const { user } = useAuth()
  const [size, setSize] = useState<SizeKey | null>(null)
  const [cards, setCards] = useState<Card[]>([])
  const [open, setOpen] = useState<number[]>([])
  const [moves, setMoves] = useState(0)
  const [startedAt, setStartedAt] = useState<number | null>(null)
  const [finishedMs, setFinishedMs] = useState<number | null>(null)
  const [best, setBest] = useState<{ isBest: boolean; prev: { timeMs: number; score: number | null } | null } | null>(null)
  const [, setTick] = useState(0)
  const lock = useRef(false)

  const cfg = SIZES.find((s) => s.key === size)

  const start = (k: SizeKey) => {
    const c = SIZES.find((s) => s.key === k)!
    setSize(k)
    setCards(deal(c.pairs))
    setOpen([])
    setMoves(0)
    setStartedAt(null)
    setFinishedMs(null)
    setBest(null)
    lock.current = false
  }

  useEffect(() => {
    if (!startedAt || finishedMs !== null) return
    const t = window.setInterval(() => setTick((x) => x + 1), 1000)
    return () => clearInterval(t)
  }, [startedAt, finishedMs])

  const flip = (i: number) => {
    if (lock.current || cards[i].matched || open.includes(i) || finishedMs !== null) return
    const now = Date.now()
    if (!startedAt) setStartedAt(now)
    sounds.move()
    const next = [...open, i]
    setOpen(next)
    if (next.length < 2) return
    setMoves((m) => m + 1)
    const [a, b] = next
    if (cards[a].symbol === cards[b].symbol) {
      const updated = cards.map((c, k) => (k === a || k === b ? { ...c, matched: true } : c))
      setCards(updated)
      setOpen([])
      if (updated.every((c) => c.matched)) {
        const ms = now - (startedAt ?? now)
        setFinishedMs(ms)
        sounds.end()
        logActivity()
        // Score = moves (fewer is better); ties broken by time.
        submitScore(user?.id ?? null, 'memory', size!, Math.max(1000, ms), moves + 1).then((r) => setBest({ isBest: r.best, prev: r.prev }))
      }
    } else {
      lock.current = true
      window.setTimeout(() => {
        setOpen([])
        lock.current = false
      }, 800)
    }
  }

  if (!cfg) {
    return (
      <div className="mx-auto max-w-xl space-y-6 text-center">
        <div>
          <h1 className="text-3xl font-bold">🧠 Memory</h1>
          <p className="text-slate-400">Flip two cards at a time and find all the pairs in as few moves as you can.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {SIZES.map((s) => {
            const b = localBest('memory', s.key)
            return (
              <button key={s.key} className="card p-5 transition hover:border-emerald-500/60" onClick={() => start(s.key)}>
                <p className="text-lg font-semibold">{s.label}</p>
                <p className="text-sm text-slate-400">{s.pairs} pairs</p>
                {b && <p className="mt-1 text-xs text-amber-300">Best: {b.score} moves · {formatTime(b.timeMs)}</p>}
              </button>
            )
          })}
        </div>
        <Link to="/leaderboard?board=memory" className="text-sm text-emerald-400 hover:underline">🏆 Memory leaderboard</Link>
      </div>
    )
  }

  const elapsed = finishedMs ?? (startedAt ? Date.now() - startedAt : 0)
  const found = cards.filter((c) => c.matched).length / 2

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button className="text-sm text-slate-400 hover:text-white" onClick={() => setSize(null)}>← Memory</button>
        <p className="text-sm text-slate-300">
          {cfg.label} · pairs {found}/{cfg.pairs} · moves <b>{moves}</b> · <span className="font-mono">{formatTime(elapsed)}</span>
        </p>
        <button className="btn-ghost text-sm" onClick={() => start(cfg.key)}>↺ Restart</button>
      </div>
      <div className="mx-auto grid gap-2 sm:gap-3" style={{ gridTemplateColumns: `repeat(${cfg.cols}, minmax(0, 1fr))`, maxWidth: cfg.cols * 104 }}>
        {cards.map((c, i) => {
          const up = c.matched || open.includes(i)
          return (
            <button
              key={c.id}
              onClick={() => flip(i)}
              aria-label={up ? c.symbol : 'Hidden card'}
              className={`flex aspect-square items-center justify-center rounded-xl text-3xl transition-all duration-200 sm:text-4xl ${
                c.matched ? 'scale-95 bg-emerald-700/40 opacity-70' : up ? 'bg-slate-200 text-slate-900' : 'bg-gradient-to-br from-emerald-700 to-slate-800 hover:from-emerald-600'
              }`}
            >
              {up ? c.symbol : <span className="text-lg text-emerald-200/40">?</span>}
            </button>
          )
        })}
      </div>
      {finishedMs !== null && (
        <div className="card space-y-2 text-center">
          <p className="text-4xl">🎉</p>
          <p className="text-lg font-semibold">All pairs found in {moves} moves and {formatTime(finishedMs)}</p>
          <p className="text-sm text-slate-400">A perfect memory needs {cfg.pairs} moves.</p>
          {best?.isBest && <p className="text-amber-300">🏅 New personal best!</p>}
          {!user && <p className="text-xs text-slate-500"><Link to="/login?next=/memory" className="text-emerald-400">Sign in</Link> to appear on the leaderboard.</p>}
          <div className="flex justify-center gap-2">
            <button className="btn-primary" onClick={() => start(cfg.key)}>Play again</button>
            <Link to={`/leaderboard?board=memory&mode=${cfg.key}`} className="btn-ghost">Leaderboard</Link>
          </div>
        </div>
      )}
    </div>
  )
}
