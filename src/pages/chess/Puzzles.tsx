import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import PuzzleSolver from '../../chess/PuzzleSolver'
import { FILTER_THEMES, nextPuzzle, puzzleStats, recordAttempt, themeName, type AttemptResult, type Puzzle, type PuzzleMode } from '../../chess/puzzles'
import { useAuth } from '../../lib/auth'
import { celebrate } from '../../lib/celebrate'

type Mode = Extract<PuzzleMode, 'rated' | 'review' | 'daily'>

export default function Puzzles() {
  const { user, loading } = useAuth()
  const userId = user?.id ?? null
  const [params, setParams] = useSearchParams()
  const mode = (params.get('mode') as Mode) || 'rated'
  const theme = params.get('theme') || ''

  const [puzzle, setPuzzle] = useState<Puzzle | null>(null)
  const [empty, setEmpty] = useState(false)
  const [rating, setRating] = useState<number | null>(null)
  const [dueReviews, setDueReviews] = useState(0)
  const [result, setResult] = useState<(AttemptResult & { solved: boolean }) | null>(null)
  const [finished, setFinished] = useState(false)
  const [session, setSession] = useState({ solved: 0, failed: 0, streak: 0 })
  const [recent, setRecent] = useState<string[]>([])

  const refreshStats = useCallback(() => {
    puzzleStats(userId).then((s) => {
      setRating(s.rating)
      setDueReviews(s.dueReviews)
    })
  }, [userId])

  const load = useCallback(async () => {
    setResult(null)
    setFinished(false)
    setPuzzle(null)
    setEmpty(false)
    const p = await nextPuzzle(userId, { mode, theme: theme || undefined, exclude: recent })
    if (!p) setEmpty(true)
    else {
      setPuzzle(p)
      setRecent((r) => [...r.slice(-50), p.id])
    }
  }, [userId, mode, theme]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (loading) return
    refreshStats()
    load()
  }, [loading, load, refreshStats])

  const onResult = async (solved: boolean, timeMs: number) => {
    if (!puzzle) return
    if (solved) celebrate(40)
    setSession((s) => ({ solved: s.solved + (solved ? 1 : 0), failed: s.failed + (solved ? 0 : 1), streak: solved ? s.streak + 1 : 0 }))
    try {
      const r = await recordAttempt(userId, puzzle, solved, mode, timeMs)
      setResult({ ...r, solved })
      setRating(r.ratingAfter)
      if (mode === 'review') refreshStats()
    } catch (e) {
      console.error('Could not save attempt', e)
    }
  }

  const setMode = (m: Mode) => setParams(m === 'rated' ? (theme ? { theme } : {}) : { mode: m })
  const setTheme = (t: string) => setParams(t ? { theme: t } : {})

  const delta = result ? result.ratingAfter - result.ratingBefore : 0

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,560px)_1fr]">
      <div>
        {puzzle ? (
          <PuzzleSolver key={puzzle.id + mode} puzzle={puzzle} onResult={onResult} onFinished={() => setFinished(true)} />
        ) : empty ? (
          <div className="card text-center">
            {mode === 'review' ? (
              <>
                <p className="mb-2 text-lg font-semibold">🎉 Nothing to review right now</p>
                <p className="mb-4 text-sm text-slate-400">Puzzles you miss come back after 1, 3, 7 and 21 days until you’ve got them.</p>
                <button className="btn-primary" onClick={() => setMode('rated')}>Solve new puzzles</button>
              </>
            ) : (
              <>
                <p className="mb-2 text-lg font-semibold">No puzzles found</p>
                <p className="text-sm text-slate-400">Try another theme, or import the puzzle database (see README).</p>
              </>
            )}
          </div>
        ) : (
          <div className="aspect-square w-full animate-pulse rounded-[10px] bg-slate-800/60" />
        )}
      </div>

      <div className="space-y-4">
        <div className="card flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-wide text-slate-400">Puzzle rating</p>
            <p className="text-3xl font-bold">
              {rating ?? '…'}
              {result?.rated && delta !== 0 && (
                <span className={`ml-2 text-base ${delta > 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                  {delta > 0 ? '+' : ''}
                  {delta}
                </span>
              )}
            </p>
          </div>
          <div className="text-right text-sm text-slate-400">
            <div>This session: <span className="text-emerald-400">{session.solved}✓</span> <span className="text-red-400">{session.failed}✗</span></div>
            {session.streak >= 2 && <div className="text-orange-300">🔥 {session.streak} in a row</div>}
          </div>
        </div>

        <div className="card space-y-3">
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                ['rated', '🧩 Rated'],
                ['review', `🔁 Review${dueReviews ? ` (${dueReviews})` : ''}`],
                ['daily', '📅 Daily'],
              ] as const
            ).map(([m, label]) => (
              <button key={m} onClick={() => setMode(m)} className={`btn ${mode === m ? 'bg-emerald-500 text-slate-950' : 'btn-ghost'}`}>
                {label}
              </button>
            ))}
          </div>
          {mode === 'rated' && (
            <label className="block text-sm text-slate-300">
              Theme
              <select className="input mt-1" value={theme} onChange={(e) => setTheme(e.target.value)}>
                <option value="">All themes (mixed)</option>
                {FILTER_THEMES.map((t) => (
                  <option key={t} value={t}>{themeName(t)}</option>
                ))}
              </select>
            </label>
          )}
          <Link to="/chess/puzzles/rush" className="btn-ghost w-full">⚡ Puzzle Rush: 3 minutes, as many as you can</Link>
        </div>

        {puzzle && (finished || result) && (
          <div className="card space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-sm text-slate-400">Puzzle rated <span className="font-semibold text-slate-200">{puzzle.rating}</span></p>
              {result && !result.rated && <span className="text-xs text-slate-500">{mode === 'review' ? 'Review: not rated' : 'Already tried: not rated'}</span>}
            </div>
            {finished && (
              <>
                <div className="flex flex-wrap gap-1">
                  {puzzle.themes.map((t) => (
                    <span key={t} className="rounded bg-slate-800 px-2 py-0.5 text-xs text-slate-300">{themeName(t)}</span>
                  ))}
                </div>
                {mode === 'daily' ? (
                  <button className="btn-primary w-full py-3 text-base" onClick={() => setMode('rated')} autoFocus>
                    Continue with rated puzzles →
                  </button>
                ) : (
                  <button className="btn-primary w-full py-3 text-base" onClick={load} autoFocus>
                    Next puzzle →
                  </button>
                )}
              </>
            )}
          </div>
        )}
        {!user && (
          <p className="text-xs text-slate-500">Playing as guest: your rating is saved in this browser. Sign in to keep it everywhere.</p>
        )}
      </div>
    </div>
  )
}
