import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { puzzleStats, themeName, type PuzzleStats } from '../../chess/puzzles'
import { listGames, type SavedGame } from '../../chess/games'
import { AI_LEVELS } from '../../chess/engine'
import { useAuth } from '../../lib/auth'
import { supabase } from '../../lib/supabase'

const dayKey = (d: Date) => d.toISOString().slice(0, 10)

function outcome(g: SavedGame) {
  if (g.result === '1/2-1/2') return 'draw'
  if (g.result === '*') return null
  return (g.result === '1-0') === (g.user_color === 'w') ? 'win' : 'loss'
}

export default function Progress() {
  const { user, loading } = useAuth()
  const [stats, setStats] = useState<PuzzleStats | null>(null)
  const [games, setGames] = useState<SavedGame[]>([])
  const [online, setOnline] = useState<{ category: string; rating: number; games_played: number }[]>([])

  useEffect(() => {
    if (loading) return
    const id = user?.id ?? null
    puzzleStats(id).then(setStats)
    listGames(id).then(setGames)
    if (supabase && id) {
      supabase
        .from('ratings')
        .select('category, rating, games_played')
        .eq('user_id', id)
        .in('category', ['bullet', 'blitz', 'rapid', 'classical'])
        .then(({ data }) => setOnline((data ?? []) as typeof online))
    }
  }, [user, loading])

  // Merge puzzle activity with game dates (guest stats don't include games).
  const activity = useMemo(() => {
    const m = new Map<string, number>()
    for (const a of stats?.activity ?? []) m.set(a.day, (m.get(a.day) ?? 0) + a.puzzles + (user ? a.games : 0))
    if (!user) for (const g of games) m.set(g.created_at.slice(0, 10), (m.get(g.created_at.slice(0, 10)) ?? 0) + 1)
    return m
  }, [stats, games, user])

  const streak = useMemo(() => {
    let n = 0
    const d = new Date()
    if (!activity.get(dayKey(d))) d.setUTCDate(d.getUTCDate() - 1) // today not done yet doesn't break it
    while (activity.get(dayKey(d))) {
      n++
      d.setUTCDate(d.getUTCDate() - 1)
    }
    return n
  }, [activity])

  const gameStats = useMemo(() => {
    const res = { win: 0, loss: 0, draw: 0 }
    const accs: number[] = []
    const byLevel = new Map<number, { win: number; loss: number; draw: number }>()
    for (const g of games) {
      const o = outcome(g)
      if (!o) continue
      res[o]++
      if (g.ai_level) {
        const e = byLevel.get(g.ai_level) ?? { win: 0, loss: 0, draw: 0 }
        e[o]++
        byLevel.set(g.ai_level, e)
      }
      const acc = g.user_color === 'w' ? g.accuracy_white : g.accuracy_black
      if (acc != null) accs.push(Number(acc))
    }
    const recent = accs.slice(0, 10)
    return { ...res, total: res.win + res.loss + res.draw, avgAcc: recent.length ? recent.reduce((a, b) => a + b, 0) / recent.length : null, byLevel }
  }, [games])

  const themeRows = useMemo(
    () =>
      (stats?.themes ?? [])
        .filter((t) => t.attempts >= 3 && !['short', 'long', 'oneMove', 'veryLong', 'crushing', 'advantage', 'equality', 'mate', 'master', 'masterVsMaster', 'superGM'].includes(t.theme))
        .map((t) => ({ ...t, rate: t.solved / t.attempts })),
    [stats],
  )
  const weakest = [...themeRows].sort((a, b) => a.rate - b.rate).slice(0, 3)
  const strongest = [...themeRows].sort((a, b) => b.rate - a.rate).slice(0, 3)

  if (!stats) return <p className="text-slate-400">Loading…</p>

  const solveRate = stats.attempts ? Math.round((stats.solved / stats.attempts) * 100) : 0

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">My progress</h1>
        <p className="text-slate-400">{user ? 'Everything you’ve trained, in one place.' : 'Guest progress is saved in this browser. Sign in to keep it everywhere.'}</p>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <Tile label="Puzzle rating" value={stats.attempts ? String(stats.rating) : '-'} sub={stats.attempts ? `± ${stats.rd}` : 'solve a puzzle to start'} />
        <Tile label="Puzzles solved" value={String(stats.solved)} sub={stats.attempts ? `${solveRate}% of ${stats.attempts}` : 'none yet'} />
        <Tile label="Games vs AI" value={String(gameStats.total)} sub={`${gameStats.win}W · ${gameStats.loss}L · ${gameStats.draw}D`} />
        <Tile label="Avg accuracy" value={gameStats.avgAcc != null ? `${gameStats.avgAcc.toFixed(1)}%` : '-'} sub="last 10 reviewed games" />
        <Tile label="Streak" value={`${streak} 🔥`} sub={streak === 1 ? 'day' : 'days in a row'} />
      </div>

      {user && (
        <div className="card">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">Online ratings</h2>
            <Link to="/chess/online" className="text-sm text-emerald-400 hover:underline">Play rated →</Link>
          </div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {['bullet', 'blitz', 'rapid', 'classical'].map((c) => {
              const r = online.find((o) => o.category === c)
              return (
                <div key={c} className="rounded-lg bg-slate-950/60 p-3">
                  <p className="text-xs capitalize text-slate-400">{c}</p>
                  <p className="text-xl font-bold tabular-nums">{r ? Math.round(r.rating) : '-'}</p>
                  <p className="text-xs text-slate-500">{r ? `${r.games_played} rated games` : 'not played yet'}</p>
                </div>
              )
            })}
          </div>
        </div>
      )}

      <Recommendations stats={stats} weakest={weakest} streak={streak} gamesTotal={gameStats.total} />

      <div className="grid gap-6 lg:grid-cols-[3fr_2fr]">
        <div className="card">
          <h2 className="mb-3 font-semibold">Puzzle rating</h2>
          <RatingChart points={stats.history} />
        </div>
        <div className="card">
          <h2 className="mb-3 font-semibold">Training activity <span className="text-xs font-normal text-slate-500">· last 26 weeks</span></h2>
          <Heatmap activity={activity} />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card">
          <h2 className="mb-1 font-semibold">Tactics by theme</h2>
          <p className="mb-3 text-xs text-slate-500">Solve rate per theme (themes with at least 3 attempts).</p>
          {themeRows.length === 0 ? (
            <p className="text-sm text-slate-400">Solve a few puzzles to see your strengths and weaknesses.</p>
          ) : (
            <div className="space-y-4">
              <ThemeGroup title="Needs work" rows={weakest} />
              <ThemeGroup title="Strongest" rows={strongest} />
              <details>
                <summary className="cursor-pointer text-xs text-slate-400 hover:text-slate-200">All themes ({themeRows.length})</summary>
                <table className="mt-2 w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-slate-500">
                      <th className="py-1 font-normal">Theme</th>
                      <th className="py-1 text-right font-normal">Solved</th>
                      <th className="py-1 text-right font-normal">Rate</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...themeRows].sort((a, b) => b.attempts - a.attempts).map((t) => (
                      <tr key={t.theme} className="border-t border-slate-800">
                        <td className="py-1">{themeName(t.theme)}</td>
                        <td className="py-1 text-right tabular-nums text-slate-400">{t.solved}/{t.attempts}</td>
                        <td className="py-1 text-right tabular-nums">{Math.round(t.rate * 100)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </details>
            </div>
          )}
        </div>

        <div className="card">
          <h2 className="mb-1 font-semibold">Results vs computer</h2>
          <p className="mb-3 text-xs text-slate-500">Wins, draws and losses at each level.</p>
          {gameStats.byLevel.size === 0 ? (
            <p className="text-sm text-slate-400">
              No games yet. <Link className="text-emerald-400 hover:underline" to="/chess/play">Play the computer →</Link>
            </p>
          ) : (
            <div className="space-y-2">
              {AI_LEVELS.filter((l) => gameStats.byLevel.has(l.id)).map((l) => {
                const e = gameStats.byLevel.get(l.id)!
                const n = e.win + e.draw + e.loss
                return (
                  <div key={l.id} className="grid grid-cols-[6.5rem_1fr_4.5rem] items-center gap-3 text-sm">
                    <span>{l.name}</span>
                    <div className="flex h-3 gap-[2px] overflow-hidden rounded" title={`${e.win} wins · ${e.draw} draws · ${e.loss} losses`}>
                      {e.win > 0 && <div className="rounded-sm bg-emerald-500" style={{ width: `${(e.win / n) * 100}%` }} />}
                      {e.draw > 0 && <div className="rounded-sm bg-slate-500" style={{ width: `${(e.draw / n) * 100}%` }} />}
                      {e.loss > 0 && <div className="rounded-sm bg-red-500/80" style={{ width: `${(e.loss / n) * 100}%` }} />}
                    </div>
                    <span className="text-right tabular-nums text-slate-400">{e.win}/{e.draw}/{e.loss}</span>
                  </div>
                )
              })}
              <div className="flex gap-4 pt-2 text-xs text-slate-400">
                <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-emerald-500" />Win</span>
                <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-slate-500" />Draw</span>
                <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-red-500/80" />Loss</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function Tile({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="card p-4">
      <p className="text-xs uppercase tracking-wide text-slate-400">{label}</p>
      <p className="mt-1 text-2xl font-bold tabular-nums">{value}</p>
      <p className="text-xs text-slate-500">{sub}</p>
    </div>
  )
}

function Recommendations({ stats, weakest, streak, gamesTotal }: { stats: PuzzleStats; weakest: { theme: string; rate: number }[]; streak: number; gamesTotal: number }) {
  const items: { text: string; to: string; cta: string }[] = []
  if (stats.dueReviews > 0) items.push({ text: `${stats.dueReviews} missed puzzle${stats.dueReviews > 1 ? 's are' : ' is'} due for review.`, to: '/chess/puzzles?mode=review', cta: 'Review now' })
  if (weakest[0] && weakest[0].rate < 0.7) items.push({ text: `Your weakest theme is ${themeName(weakest[0].theme)} (${Math.round(weakest[0].rate * 100)}% solved).`, to: `/chess/puzzles?theme=${weakest[0].theme}`, cta: 'Train it' })
  if (stats.attempts < 10) items.push({ text: 'Solve 10 puzzles so we can find your level and weak spots.', to: '/chess/puzzles', cta: 'Start' })
  if (gamesTotal === 0) items.push({ text: 'Play a game and review it to see your accuracy.', to: '/chess/play', cta: 'Play' })
  if (streak === 0 && stats.attempts > 0) items.push({ text: 'Do today’s daily puzzle to start a new streak.', to: '/chess/puzzles?mode=daily', cta: 'Daily puzzle' })
  if (items.length === 0) items.push({ text: 'Keep it up! Try a Puzzle Rush to test your speed.', to: '/chess/puzzles/rush', cta: 'Puzzle Rush' })
  return (
    <div className="card border-emerald-500/30">
      <h2 className="mb-2 font-semibold">Suggested next</h2>
      <ul className="space-y-2">
        {items.slice(0, 3).map((i) => (
          <li key={i.text} className="flex items-center justify-between gap-3 text-sm">
            <span className="text-slate-300">{i.text}</span>
            <Link to={i.to} className="btn-primary shrink-0 px-3 py-1.5">{i.cta}</Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

function ThemeGroup({ title, rows }: { title: string; rows: { theme: string; attempts: number; solved: number; rate: number }[] }) {
  return (
    <div>
      <p className="mb-1.5 text-xs uppercase tracking-wide text-slate-500">{title}</p>
      <div className="space-y-1.5">
        {rows.map((t) => (
          <Link key={t.theme} to={`/chess/puzzles?theme=${t.theme}`} className="group grid grid-cols-[9rem_1fr_3rem] items-center gap-3 text-sm" title={`${t.solved} of ${t.attempts} solved. Click to train`}>
            <span className="truncate group-hover:text-emerald-300">{themeName(t.theme)}</span>
            <div className="h-2.5 rounded bg-slate-800">
              <div className="h-full rounded bg-emerald-500" style={{ width: `${Math.max(2, t.rate * 100)}%` }} />
            </div>
            <span className="text-right tabular-nums text-slate-300">{Math.round(t.rate * 100)}%</span>
          </Link>
        ))}
      </div>
    </div>
  )
}

/** Single-series line with crosshair tooltip. */
function RatingChart({ points }: { points: { rating: number; at: string }[] }) {
  const [hover, setHover] = useState<number | null>(null)
  if (points.length < 2) return <p className="py-10 text-center text-sm text-slate-400">Your rating graph appears after a couple of rated puzzles.</p>
  const W = 600
  const H = 200
  const pad = { l: 40, r: 10, t: 10, b: 20 }
  const vals = points.map((p) => p.rating)
  const min = Math.floor((Math.min(...vals) - 20) / 50) * 50
  const max = Math.ceil((Math.max(...vals) + 20) / 50) * 50
  const x = (i: number) => pad.l + (i / (points.length - 1)) * (W - pad.l - pad.r)
  const y = (v: number) => pad.t + (1 - (v - min) / (max - min)) * (H - pad.t - pad.b)
  const ticks = [min, Math.round((min + max) / 2 / 50) * 50, max]
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.rating).toFixed(1)}`).join('')
  const h = hover !== null ? points[hover] : null
  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full"
        onMouseMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect()
          const px = ((e.clientX - r.left) / r.width) * W
          const i = Math.round(((px - pad.l) / (W - pad.l - pad.r)) * (points.length - 1))
          setHover(Math.max(0, Math.min(points.length - 1, i)))
        }}
        onMouseLeave={() => setHover(null)}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="#1e293b" strokeWidth="1" />
            <text x={pad.l - 6} y={y(t) + 4} textAnchor="end" className="fill-slate-500 text-[11px]">{t}</text>
          </g>
        ))}
        <path d={path} fill="none" stroke="#10b981" strokeWidth="2" strokeLinejoin="round" />
        <circle cx={x(points.length - 1)} cy={y(vals[vals.length - 1])} r="4" fill="#10b981" stroke="#0f172a" strokeWidth="2" />
        {h && (
          <g>
            <line x1={x(hover!)} x2={x(hover!)} y1={pad.t} y2={H - pad.b} stroke="#64748b" strokeWidth="1" />
            <circle cx={x(hover!)} cy={y(h.rating)} r="5" fill="#10b981" stroke="#0f172a" strokeWidth="2" />
          </g>
        )}
      </svg>
      {h && (
        <div
          className="pointer-events-none absolute top-0 rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-xs"
          style={{ left: `${(x(hover!) / W) * 100}%`, transform: `translateX(${hover! > points.length / 2 ? '-105%' : '5%'})` }}
        >
          <div className="font-semibold tabular-nums text-slate-100">{h.rating}</div>
          <div className="text-slate-400">{new Date(h.at).toLocaleDateString()}</div>
        </div>
      )}
    </div>
  )
}

/** GitHub-style calendar: one cell per day, one emerald hue light→dark by count. */
function Heatmap({ activity }: { activity: Map<string, number> }) {
  const [hover, setHover] = useState<string | null>(null)
  const weeks = 26
  const end = new Date()
  const start = new Date(end)
  start.setUTCDate(end.getUTCDate() - (weeks * 7 - 1) - end.getUTCDay())
  const days: Date[] = []
  for (const d = new Date(start); d <= end; d.setUTCDate(d.getUTCDate() + 1)) days.push(new Date(d))
  const level = (n: number) => (n === 0 ? 0 : n < 3 ? 1 : n < 8 ? 2 : n < 15 ? 3 : 4)
  const COLORS = ['#1e293b', '#065f46', '#047857', '#10b981', '#6ee7b7']
  const total = [...activity.values()].reduce((a, b) => a + b, 0)
  return (
    <div>
      <div className="grid grid-flow-col grid-rows-7 gap-[3px]" onMouseLeave={() => setHover(null)}>
        {days.map((d) => {
          const k = dayKey(d)
          const n = activity.get(k) ?? 0
          return <div key={k} className="aspect-square rounded-[3px]" style={{ background: COLORS[level(n)] }} onMouseEnter={() => setHover(k)} />
        })}
      </div>
      <div className="mt-3 flex items-center justify-between text-xs text-slate-400">
        <span>{hover ? `${new Date(hover).toLocaleDateString()}: ${activity.get(hover) ?? 0} activities` : `${total} puzzles & games`}</span>
        <span className="flex items-center gap-1">
          Less {COLORS.map((c) => <span key={c} className="h-2.5 w-2.5 rounded-[2px]" style={{ background: c }} />)} More
        </span>
      </div>
    </div>
  )
}
