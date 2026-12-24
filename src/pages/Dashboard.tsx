import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { ACHIEVEMENTS, getStreak } from '../lib/training'
import { formatTime } from '../lib/social'
import {
  GAME_META,
  formatDuration,
  levelOf,
  loadDashboard,
  titleFor,
  xpFor,
  type DashboardData,
  type GameKey,
} from '../lib/playtime'

const GAMES: GameKey[] = ['chess', 'sudoku', 'memory']

export default function Dashboard() {
  const { user, profile, loading } = useAuth()
  const [data, setData] = useState<DashboardData | null>(null)
  const [streak, setStreak] = useState(0)

  useEffect(() => {
    if (loading) return
    const uid = user?.id ?? null
    loadDashboard(uid).then(setData)
    getStreak(uid).then(setStreak)
  }, [user, loading])

  const xp = useMemo(() => (data ? xpFor(data) : null), [data])
  if (!data || !xp) return <p className="text-slate-400">Loading your dashboard…</p>

  const totalXp = xp.chess + xp.sudoku + xp.memory
  const overall = levelOf(totalXp)
  const seconds: Record<GameKey, number> = { chess: 0, sudoku: 0, memory: 0 }
  for (const t of data.time) seconds[t.game] = (seconds[t.game] ?? 0) + t.seconds
  const totalSeconds = seconds.chess + seconds.sudoku + seconds.memory
  const name = profile?.username ?? (user ? user.email?.split('@')[0] : 'Guest')

  return (
    <div className="space-y-6">
      {/* Hero */}
      <section className="card relative overflow-hidden p-6 sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-emerald-500/20 blur-3xl" />
        <div className="relative flex flex-wrap items-center gap-6">
          <LevelRing level={overall.level} progress={overall.progress} />
          <div className="min-w-0 flex-1">
            <p className="text-sm text-slate-400">Hi {name}! You are a</p>
            <h1 className="text-3xl font-extrabold sm:text-4xl">
              Level {overall.level} <span className="text-emerald-300">{titleFor(overall.level)}</span>
            </h1>
            <div className="mt-3 max-w-md">
              <div className="mb-1 flex justify-between text-xs text-slate-400">
                <span>{totalXp.toLocaleString()} XP</span>
                <span>{(overall.need - overall.into).toLocaleString()} XP to level {overall.level + 1}</span>
              </div>
              <div className="h-3 overflow-hidden rounded-full bg-slate-800">
                <div className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-emerald-600 transition-all duration-700" style={{ width: `${overall.progress * 100}%` }} />
              </div>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3 text-center">
            <Stat icon="⏱️" value={formatDuration(totalSeconds)} label="Played" />
            <Stat icon={streak ? '🔥' : '💤'} value={String(streak)} label="Day streak" />
            <Stat icon="🏅" value={String(data.achievements)} label={`of ${ACHIEVEMENTS.length} badges`} />
          </div>
        </div>
        {!user && (
          <p className="relative mt-4 text-sm text-slate-400">
            You’re playing as a guest, so progress is saved on this device only.{' '}
            <Link to="/login?next=/dashboard" className="text-emerald-400 hover:underline">Sign in once</Link> to keep every game’s progress together on any device.
          </p>
        )}
      </section>

      {/* Per game */}
      <section className="grid gap-4 md:grid-cols-3">
        {GAMES.map((g) => {
          const lv = levelOf(xp[g])
          const meta = GAME_META[g]
          return (
            <Link key={g} to={meta.path} className="card flex flex-col gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-12 w-12 items-center justify-center rounded-xl text-2xl" style={{ background: `color-mix(in oklab, ${meta.color} 22%, transparent)` }}>
                  {meta.emoji}
                </span>
                <div className="flex-1">
                  <h2 className="text-lg font-bold">{meta.name}</h2>
                  <p className="text-xs text-slate-400">Level {lv.level} · {titleFor(lv.level)}</p>
                </div>
                <span className="text-right text-xs text-slate-400">
                  <span className="block text-base font-semibold text-slate-100">{formatDuration(seconds[g])}</span>
                  played
                </span>
              </div>
              <div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-800">
                  <div className="h-full rounded-full transition-all duration-700" style={{ width: `${lv.progress * 100}%`, background: meta.color }} />
                </div>
                <p className="mt-1 text-xs text-slate-500">{xp[g].toLocaleString()} XP · {lv.need - lv.into} to next level</p>
              </div>
              <GameStats game={g} data={data} />
            </Link>
          )
        })}
      </section>

      <section className="card">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-bold">Play time, last 14 days</h2>
          <Legend />
        </div>
        <TimeChart data={data} />
      </section>

      <section className="card">
        <h2 className="mb-2 text-lg font-bold">How to earn XP</h2>
        <div className="grid gap-2 text-sm text-slate-300 sm:grid-cols-3">
          <p>♞ <b>Chess:</b> win 30 · draw 15 · finish a game 10 · solve a puzzle 5 · finish a lesson 40 · drill an opening line 4</p>
          <p>🔢 <b>Sudoku:</b> Tiny 5 · Junior 10 · Easy 20 · Medium 30 · Hard 45 · Expert 60 · Daily 35</p>
          <p>🧠 <b>Memory:</b> Easy 10 · Medium 20 · Hard 35</p>
        </div>
      </section>
    </div>
  )
}

function Stat({ icon, value, label }: { icon: string; value: string; label: string }) {
  return (
    <div className="rounded-xl bg-slate-950/50 px-3 py-2">
      <div className="text-xl">{icon}</div>
      <div className="text-lg font-bold">{value}</div>
      <div className="text-[11px] text-slate-400">{label}</div>
    </div>
  )
}

function LevelRing({ level, progress }: { level: number; progress: number }) {
  const r = 44
  const c = 2 * Math.PI * r
  return (
    <svg width="112" height="112" viewBox="0 0 112 112" role="img" aria-label={`Level ${level}, ${Math.round(progress * 100)}% to next level`}>
      <circle cx="56" cy="56" r={r} fill="none" stroke="var(--s-800)" strokeWidth="10" />
      <circle
        cx="56"
        cy="56"
        r={r}
        fill="none"
        stroke="var(--a-500)"
        strokeWidth="10"
        strokeLinecap="round"
        strokeDasharray={`${c * progress} ${c}`}
        transform="rotate(-90 56 56)"
        style={{ transition: 'stroke-dasharray 0.8s ease' }}
      />
      <text x="56" y="52" textAnchor="middle" fontSize="11" fill="var(--s-400)">LEVEL</text>
      <text x="56" y="76" textAnchor="middle" fontSize="30" fontWeight="800" fill="var(--s-50)" style={{ fontFamily: 'var(--font-display)' }}>{level}</text>
    </svg>
  )
}

function GameStats({ game, data }: { game: GameKey; data: DashboardData }) {
  const rows: [string, string][] = []
  if (game === 'chess') {
    const c = data.chess
    rows.push(['Games', `${c.games} (${c.wins}W ${c.draws}D)`], ['Puzzles solved', String(c.puzzles_solved)], ['Lessons', String(c.lessons)])
    const best = Object.entries(c.ratings).sort((a, b) => b[1] - a[1])[0]
    if (best) rows.push([`Best rating (${best[0]})`, String(best[1])])
  } else if (game === 'sudoku') {
    rows.push(['Puzzles solved', String(data.sudoku.solved)])
    for (const m of ['tiny', 'junior', 'easy', 'medium', 'hard', 'expert']) if (data.sudoku.best[m]) rows.push([`Best ${m}`, formatTime(data.sudoku.best[m])])
  } else {
    rows.push(['Games', String(data.memory.played)])
    const names: Record<string, string> = { '4x4': 'Easy', '4x6': 'Medium', '6x6': 'Hard' }
    for (const [m, n] of Object.entries(data.memory.best_moves)) rows.push([`Best ${names[m] ?? m}`, `${n} moves`])
  }
  return (
    <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
      {rows.slice(0, 6).map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-slate-400">{k}</dt>
          <dd className="text-right font-medium">{v}</dd>
        </div>
      ))}
    </dl>
  )
}

function Legend() {
  return (
    <div className="flex gap-3 text-xs text-slate-300">
      {GAMES.map((g) => (
        <span key={g} className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: GAME_META[g].color }} />
          {GAME_META[g].name}
        </span>
      ))}
    </div>
  )
}

/** Stacked bars: minutes per day by game, with a hover tooltip and a table for screen readers. */
function TimeChart({ data }: { data: DashboardData }) {
  const [hover, setHover] = useState<number | null>(null)
  const days = useMemo(() => {
    const out: { day: string; label: string; v: Record<GameKey, number> }[] = []
    for (let i = 13; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86_400_000)
      const key = d.toISOString().slice(0, 10)
      out.push({ day: key, label: d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric' }), v: { chess: 0, sudoku: 0, memory: 0 } })
    }
    for (const t of data.time) {
      const row = out.find((o) => o.day === t.day)
      if (row) row.v[t.game] += t.seconds / 60
    }
    return out
  }, [data.time])

  const max = Math.max(10, ...days.map((d) => d.v.chess + d.v.sudoku + d.v.memory))
  const niceMax = Math.ceil(max / 10) * 10
  const W = 700, H = 220, padL = 36, padB = 26, padT = 10
  const bw = (W - padL) / days.length
  const y = (m: number) => H - padB - (m / niceMax) * (H - padB - padT)
  const total = days.reduce((a, d) => a + d.v.chess + d.v.sudoku + d.v.memory, 0)

  if (total < 0.5) {
    return <p className="py-8 text-center text-sm text-slate-400">No play time recorded yet. Play any game and it shows up here.</p>
  }

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Minutes played per day for the last 14 days, by game">
        {[0, 0.5, 1].map((f) => (
          <g key={f}>
            <line x1={padL} x2={W} y1={y(niceMax * f)} y2={y(niceMax * f)} stroke="var(--s-800)" strokeWidth="1" />
            <text x={padL - 6} y={y(niceMax * f) + 4} textAnchor="end" fontSize="11" fill="var(--s-400)">{Math.round(niceMax * f)}m</text>
          </g>
        ))}
        {days.map((d, i) => {
          let acc = 0
          const x = padL + i * bw + bw * 0.2
          const w = bw * 0.6
          const segs = GAMES.filter((g) => d.v[g] > 0)
          return (
            <g key={d.day} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              <rect x={padL + i * bw} y={padT} width={bw} height={H - padB - padT} fill={hover === i ? 'var(--s-800)' : 'transparent'} opacity="0.5" />
              {segs.map((g, k) => {
                const y0 = y(acc)
                acc += d.v[g]
                const y1 = y(acc)
                const top = k === segs.length - 1
                const h = Math.max(0, y0 - y1 - (k > 0 ? 2 : 0))
                return (
                  <path
                    key={g}
                    d={roundedTop(x, y1, w, h, top ? 4 : 0)}
                    fill={GAME_META[g].color}
                  />
                )
              })}
              {(i % 2 === 1 || days.length <= 7) && (
                <text x={padL + i * bw + bw / 2} y={H - 8} textAnchor="middle" fontSize="11" fill="var(--s-400)">{d.label}</text>
              )}
            </g>
          )
        })}
      </svg>
      {hover !== null && (
        <div
          className="pointer-events-none absolute top-0 z-10 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs shadow-xl"
          style={{ left: `${((padL + hover * bw + bw / 2) / W) * 100}%`, transform: 'translateX(-50%)' }}
        >
          <p className="mb-1 font-semibold">{days[hover].label}</p>
          {GAMES.map((g) => (
            <p key={g} className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-sm" style={{ background: GAME_META[g].color }} />
              {GAME_META[g].name}: {formatDuration(days[hover].v[g] * 60)}
            </p>
          ))}
        </div>
      )}
      <table className="sr-only">
        <caption>Minutes played per day</caption>
        <thead>
          <tr><th>Day</th>{GAMES.map((g) => <th key={g}>{GAME_META[g].name}</th>)}</tr>
        </thead>
        <tbody>
          {days.map((d) => (
            <tr key={d.day}><td>{d.label}</td>{GAMES.map((g) => <td key={g}>{Math.round(d.v[g])}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function roundedTop(x: number, y: number, w: number, h: number, r: number) {
  if (h <= 0) return ''
  const rr = Math.min(r, h, w / 2)
  return `M${x},${y + h} V${y + rr} Q${x},${y} ${x + rr},${y} H${x + w - rr} Q${x + w},${y} ${x + w},${y + rr} V${y + h} Z`
}
