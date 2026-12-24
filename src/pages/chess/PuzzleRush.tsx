import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import PuzzleSolver from '../../chess/PuzzleSolver'
import { nextPuzzle, recordAttempt, type Puzzle } from '../../chess/puzzles'
import { sounds } from '../../chess/sound'
import { useAuth } from '../../lib/auth'

const DURATION = 180 // seconds
const MAX_STRIKES = 3
const BEST_KEY = 'mindgames.chess.rushBest'

/** Puzzle difficulty climbs with each solve: 600, 700, ... */
const ratingFor = (solvedCount: number) => 600 + solvedCount * 90

export default function PuzzleRush() {
  const { user } = useAuth()
  const userId = user?.id ?? null
  const [phase, setPhase] = useState<'ready' | 'playing' | 'over'>('ready')
  const [puzzle, setPuzzle] = useState<Puzzle | null>(null)
  const [score, setScore] = useState(0)
  const [strikes, setStrikes] = useState(0)
  const [left, setLeft] = useState(DURATION)
  const [best, setBest] = useState(() => Number(localStorage.getItem(BEST_KEY) ?? 0))
  const [log, setLog] = useState<{ id: string; rating: number; ok: boolean }[]>([])
  const seen = useRef<string[]>([])
  const scoreRef = useRef(0)

  const loadNext = async (solvedCount: number) => {
    const target = ratingFor(solvedCount)
    const p = await nextPuzzle(userId, { mode: 'rush', min: target - 60, max: target + 60, exclude: seen.current })
    if (p) seen.current.push(p.id)
    setPuzzle(p)
  }

  const start = () => {
    setScore(0)
    scoreRef.current = 0
    setStrikes(0)
    setLeft(DURATION)
    setLog([])
    seen.current = []
    setPhase('playing')
    loadNext(0)
  }

  const end = () => {
    setPhase('over')
    sounds.end()
    if (scoreRef.current > best) {
      setBest(scoreRef.current)
      localStorage.setItem(BEST_KEY, String(scoreRef.current))
    }
  }

  // Countdown
  useEffect(() => {
    if (phase !== 'playing') return
    const t = setInterval(() => {
      setLeft((s) => {
        if (s <= 1) {
          clearInterval(t)
          end()
          return 0
        }
        return s - 1
      })
    }, 1000)
    return () => clearInterval(t)
  }, [phase]) // eslint-disable-line react-hooks/exhaustive-deps

  const onResult = (solved: boolean, timeMs: number) => {
    if (!puzzle || phase !== 'playing') return
    recordAttempt(userId, puzzle, solved, 'rush', timeMs).catch(() => undefined)
    setLog((l) => [...l, { id: puzzle.id, rating: puzzle.rating, ok: solved }])
    if (solved) {
      scoreRef.current += 1
      setScore(scoreRef.current)
      setTimeout(() => loadNext(scoreRef.current), 300)
    } else {
      const s = strikes + 1
      setStrikes(s)
      if (s >= MAX_STRIKES) end()
      else setTimeout(() => loadNext(scoreRef.current), 600)
    }
  }

  const mm = Math.floor(left / 60)
  const ss = String(left % 60).padStart(2, '0')

  if (phase === 'ready') {
    return (
      <div className="mx-auto max-w-md text-center">
        <div className="card space-y-4 py-10">
          <div className="text-6xl">⚡</div>
          <h1 className="text-3xl font-bold">Puzzle Rush</h1>
          <p className="text-slate-400">Solve as many puzzles as you can in 3 minutes. They get harder as you go. Three mistakes and you’re out.</p>
          {best > 0 && <p className="text-sm">Your best: <span className="font-bold text-emerald-400">{best}</span></p>}
          <button className="btn-primary px-8 py-3 text-base" onClick={start}>Start</button>
          <div><Link to="/chess/puzzles" className="text-sm text-slate-400 hover:text-slate-50">← Back to puzzles</Link></div>
        </div>
      </div>
    )
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,560px)_1fr]">
      <div className="relative">
        {puzzle ? (
          <PuzzleSolver key={puzzle.id} puzzle={puzzle} onResult={onResult} allowHelp={false} />
        ) : (
          <div className="aspect-square w-full animate-pulse rounded-[10px] bg-slate-800/60" />
        )}
        {phase === 'over' && (
          <div className="absolute inset-0 z-20 flex items-center justify-center rounded-[10px] bg-black/70">
            <div className="card space-y-3 bg-slate-900 text-center">
              <p className="text-sm text-slate-400">{left === 0 ? 'Time’s up!' : 'Three strikes!'}</p>
              <p className="text-5xl font-extrabold">{score}</p>
              <p className="text-sm">{score >= best && score > 0 ? '🏆 New personal best!' : `Best: ${best}`}</p>
              <div className="flex gap-2">
                <button className="btn-primary" onClick={start}>Play again</button>
                <Link to="/chess/puzzles" className="btn-ghost">Puzzles</Link>
              </div>
            </div>
          </div>
        )}
      </div>
      <div className="space-y-4">
        <div className="card grid grid-cols-3 text-center">
          <div>
            <p className="text-xs text-slate-400">Time</p>
            <p className={`text-3xl font-bold tabular-nums ${left <= 20 ? 'text-red-400' : ''}`}>{mm}:{ss}</p>
          </div>
          <div>
            <p className="text-xs text-slate-400">Score</p>
            <p className="text-3xl font-bold text-emerald-400">{score}</p>
          </div>
          <div>
            <p className="text-xs text-slate-400">Strikes</p>
            <p className="text-3xl">
              {Array.from({ length: MAX_STRIKES }, (_, i) => (
                <span key={i} className={i < strikes ? 'text-red-500' : 'text-slate-700'}>✗</span>
              ))}
            </p>
          </div>
        </div>
        <div className="card">
          <p className="mb-2 text-sm text-slate-400">Puzzles</p>
          <div className="flex flex-wrap gap-1.5">
            {log.map((l, i) => (
              <span key={i} className={`rounded px-2 py-1 text-xs font-semibold ${l.ok ? 'bg-emerald-500/20 text-emerald-300' : 'bg-red-500/20 text-red-300'}`}>
                {l.rating}
              </span>
            ))}
            {log.length === 0 && <span className="text-xs text-slate-500">Solve your first one!</span>}
          </div>
        </div>
      </div>
    </div>
  )
}
