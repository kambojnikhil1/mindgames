import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { formatTime, localBest, submitScore } from '../../lib/social'
import { logActivity } from '../../lib/training'
import { useAuth } from '../../lib/auth'
import { sounds } from '../../chess/sound'
import { MEMORY_PACKS, SURFACES, useTheme } from '../../lib/theme'
import { celebrate } from '../../lib/celebrate'

const SIZES = [
  { key: '4x4', label: 'Easy', cols: 4, pairs: 8 },
  { key: '4x6', label: 'Medium', cols: 6, pairs: 12 },
  { key: '6x6', label: 'Hard', cols: 6, pairs: 18 },
] as const
type SizeKey = (typeof SIZES)[number]['key']


interface Card {
  id: number
  symbol: string
  matched: boolean
}

function deal(pairs: number, symbols: string[]): Card[] {
  const pick = [...symbols].sort(() => Math.random() - 0.5).slice(0, pairs)
  return [...pick, ...pick].sort(() => Math.random() - 0.5).map((symbol, id) => ({ id, symbol, matched: false }))
}

export default function Memory() {
  const { user } = useAuth()
  const { prefs, setPrefs } = useTheme()
  const pack = MEMORY_PACKS[prefs.memoryPack] ?? MEMORY_PACKS.mix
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
    setCards(deal(c.pairs, pack.symbols))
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
    sounds.pop()
    const next = [...open, i]
    setOpen(next)
    if (next.length < 2) return
    setMoves((m) => m + 1)
    const [a, b] = next
    if (cards[a].symbol === cards[b].symbol) {
      const updated = cards.map((c, k) => (k === a || k === b ? { ...c, matched: true } : c))
      setCards(updated)
      setOpen([])
      sounds.match()
      if (updated.every((c) => c.matched)) {
        const ms = now - (startedAt ?? now)
        setFinishedMs(ms)
        sounds.win()
        celebrate()
        logActivity()
        // Score = moves (fewer is better); ties broken by time.
        submitScore(user?.id ?? null, 'memory', size!, Math.max(1000, ms), moves + 1).then((r) => setBest({ isBest: r.best, prev: r.prev }))
      }
    } else {
      lock.current = true
      window.setTimeout(() => sounds.miss(), 350)
      window.setTimeout(() => {
        setOpen([])
        lock.current = false
      }, 800)
    }
  }

  if (!cfg) {
    return (
      <div className="mx-auto max-w-2xl space-y-6 text-center">
        <div>
          <h1 className="text-4xl font-extrabold">🧠 Memory</h1>
          <p className="text-slate-400">Flip two cards at a time and find all the pairs in as few moves as you can.</p>
        </div>
        <div className="card space-y-3">
          <p className="text-sm font-semibold text-slate-300">Choose your cards</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {Object.entries(MEMORY_PACKS).map(([k, v]) => (
              <button
                key={k}
                onClick={() => setPrefs({ memoryPack: k })}
                className={`rounded-xl border p-2 text-sm transition hover:-translate-y-0.5 ${prefs.memoryPack === k ? 'border-emerald-500 bg-emerald-500/20' : 'border-slate-700'}`}
              >
                <span className="block font-semibold">{v.label}</span>
                <span className="block truncate text-lg">{v.symbols.slice(0, 4).join('')}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {SIZES.map((s, idx) => {
            const b = localBest('memory', s.key)
            const bg = ['linear-gradient(135deg,#34d399,#059669)', 'linear-gradient(135deg,#60a5fa,#4f46e5)', 'linear-gradient(135deg,#f472b6,#be185d)'][idx]
            return (
              <button key={s.key} className="rounded-2xl p-5 text-white shadow-lg transition hover:-translate-y-1" style={{ background: bg, color: '#fff' }} onClick={() => start(s.key)}>
                <p className="text-3xl">{pack.symbols[idx]}</p>
                <p className="text-lg font-bold">{s.label}</p>
                <p className="text-sm text-white/85">{s.pairs} pairs</p>
                {b && <p className="mt-1 text-xs font-medium text-white">Best: {b.score} moves · {formatTime(b.timeMs)}</p>}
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
        <button className="text-sm text-slate-400 hover:text-slate-50" onClick={() => setSize(null)}>← Memory</button>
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
              className={`flip-card aspect-square ${up ? 'up' : ''} ${c.matched ? 'opacity-80' : ''}`}
            >
              <span className="flip-inner block">
                <span
                  className="flip-face back text-2xl shadow-md transition hover:brightness-110 sm:text-3xl"
                  style={{ background: (SURFACES[prefs.memorySurface] ?? SURFACES.plain).back, border: '2px solid rgba(255,255,255,0.25)' }}
                >
                  <span className="opacity-70">{pack.back}</span>
                </span>
                <span className={`flip-face front text-3xl shadow-md sm:text-5xl ${c.matched ? 'bg-emerald-500/30 ring-2 ring-emerald-400' : 'bg-slate-100'}`} style={c.matched ? undefined : { background: '#fff', color: '#111827' }}>
                  <span className={c.matched ? 'pop' : ''}>{c.symbol}</span>
                </span>
              </span>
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
