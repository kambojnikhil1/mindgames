import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { ACHIEVEMENTS, getStreak } from '../lib/training'
import { formatDuration, levelOf, loadDashboard, statsFor, titleFor, type DashboardData } from '../lib/playtime'
import { LIVE_GAMES } from '../platform/registry'
import type { GameManifest } from '../platform/types'

/** Validated series colours (see index.css); games beyond the top three fold into "Other". */
const SERIES = ['var(--game-chess)', 'var(--game-sudoku)', 'var(--game-memory)']
const OTHER = 'var(--s-500)'
const gameColor = (g: GameManifest) => g.colors[0]

interface GameRow {
  game: GameManifest
  xp: number
  seconds: number
  summary: [string, string][]
}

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

  const rows = useMemo<GameRow[] | null>(() => {
    if (!data) return null
    const seconds: Record<string, number> = {}
    for (const t of data.time) seconds[t.game] = (seconds[t.game] ?? 0) + t.seconds
    return LIVE_GAMES.map((game) => {
      const st = statsFor(game.key, data)
      return { game, xp: game.xp ? game.xp(st) : st.plays * 10, seconds: seconds[game.key] ?? 0, summary: game.summary?.(st) ?? [['Played', String(st.plays)]] }
    }).sort((a, b) => b.xp - a.xp || b.seconds - a.seconds)
  }, [data])
  if (!data || !rows) return <p className="text-slate-400">Loading your dashboard…</p>

  const totalXp = rows.reduce((a, r) => a + r.xp, 0)
  const overall = levelOf(totalXp)
  const totalSeconds = rows.reduce((a, r) => a + r.seconds, 0)
  const played = rows.filter((r) => r.xp > 0 || r.seconds > 0)
  const shown = played.length ? played : rows.slice(0, 3)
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
      <section>
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-lg font-bold">{played.length ? `Your games (${played.length})` : 'Start with one of these'}</h2>
          <Link to="/games" className="text-sm text-emerald-400 hover:underline">All games →</Link>
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {shown.map(({ game, xp, seconds, summary }) => {
            const lv = levelOf(xp)
            return (
              <Link key={game.key} to={game.path} className="card flex flex-col gap-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-12 w-12 items-center justify-center rounded-xl text-2xl" style={{ background: `linear-gradient(135deg, ${game.colors[0]}, ${game.colors[1]})` }}>
                    {game.emoji}
                  </span>
                  <div className="flex-1">
                    <h3 className="text-lg font-bold">{game.name}</h3>
                    <p className="text-xs text-slate-400">Level {lv.level} · {titleFor(lv.level)}</p>
                  </div>
                  <span className="text-right text-xs text-slate-400">
                    <span className="block text-base font-semibold text-slate-100">{formatDuration(seconds)}</span>
                    played
                  </span>
                </div>
                <div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-800">
                    <div className="h-full rounded-full transition-all duration-700" style={{ width: `${lv.progress * 100}%`, background: gameColor(game) }} />
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{xp.toLocaleString()} XP · {lv.need - lv.into} to next level</p>
                </div>
                <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
                  {summary.slice(0, 6).map(([k, v]) => (
                    <div key={k} className="contents">
                      <dt className="text-slate-400">{k}</dt>
                      <dd className="text-right font-medium">{v}</dd>
                    </div>
                  ))}
                </dl>
              </Link>
            )
          })}
        </div>
      </section>

      <section className="card">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-bold">Play time, last 14 days</h2>
        </div>
        <TimeChart data={data} />
      </section>

      <section className="card">
        <h2 className="mb-2 text-lg font-bold">How to earn XP</h2>
        <div className="grid gap-2 text-sm text-slate-300 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map(({ game }) => (
            <p key={game.key}>{game.emoji} <b>{game.name}:</b> {game.xpHelp ?? '10 XP for every finished round'}</p>
          ))}
        </div>
        <p className="mt-2 text-xs text-slate-500">Your overall level adds up XP from every game.</p>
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

/** Stacked bars: minutes per day by game, with a hover tooltip and a table for screen readers. */
function TimeChart({ data }: { data: DashboardData }) {
  const [hover, setHover] = useState<number | null>(null)
  const { days, series } = useMemo(() => {
    const out: { day: string; label: string; v: Record<string, number> }[] = []
    for (let i = 13; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86_400_000)
      out.push({ day: d.toISOString().slice(0, 10), label: d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric' }), v: {} })
    }
    const totals: Record<string, number> = {}
    for (const t of data.time) {
      const row = out.find((o) => o.day === t.day)
      if (!row) continue
      totals[t.game] = (totals[t.game] ?? 0) + t.seconds
    }
    // Top three games get a colour each; the rest are summed as "Other".
    const top = Object.entries(totals).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k]) => k)
    const series = top.map((k, i) => ({ key: k, name: LIVE_GAMES.find((g) => g.key === k)?.name ?? k, color: SERIES[i] }))
    if (Object.keys(totals).length > 3) series.push({ key: 'other', name: 'Other games', color: OTHER })
    for (const t of data.time) {
      const row = out.find((o) => o.day === t.day)
      if (!row) continue
      const k = top.includes(t.game) ? t.game : 'other'
      row.v[k] = (row.v[k] ?? 0) + t.seconds / 60
    }
    return { days: out, series }
  }, [data.time])
  const sum = (d: { v: Record<string, number> }) => Object.values(d.v).reduce((a, b) => a + b, 0)

  const max = Math.max(10, ...days.map(sum))
  const niceMax = Math.ceil(max / 10) * 10
  const W = 700, H = 220, padL = 36, padB = 26, padT = 10
  const bw = (W - padL) / days.length
  const y = (m: number) => H - padB - (m / niceMax) * (H - padB - padT)
  const total = days.reduce((a, d) => a + sum(d), 0)

  if (total < 0.5) {
    return <p className="py-8 text-center text-sm text-slate-400">No play time recorded yet. Play any game and it shows up here.</p>
  }

  return (
    <div className="relative">
      {series.length > 1 && (
        <div className="mb-2 flex flex-wrap gap-3 text-xs text-slate-300">
          {series.map((g) => (
            <span key={g.key} className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ background: g.color }} />
              {g.name}
            </span>
          ))}
        </div>
      )}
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
          const segs = series.filter((g) => (d.v[g.key] ?? 0) > 0)
          return (
            <g key={d.day} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              <rect x={padL + i * bw} y={padT} width={bw} height={H - padB - padT} fill={hover === i ? 'var(--s-800)' : 'transparent'} opacity="0.5" />
              {segs.map((g, k) => {
                const y0 = y(acc)
                acc += d.v[g.key]
                const y1 = y(acc)
                const top = k === segs.length - 1
                const h = Math.max(0, y0 - y1 - (k > 0 ? 2 : 0))
                return (
                  <path
                    key={g.key}
                    d={roundedTop(x, y1, w, h, top ? 4 : 0)}
                    fill={g.color}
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
          {series.map((g) => (
            <p key={g.key} className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-sm" style={{ background: g.color }} />
              {g.name}: {formatDuration((days[hover].v[g.key] ?? 0) * 60)}
            </p>
          ))}
        </div>
      )}
      <table className="sr-only">
        <caption>Minutes played per day</caption>
        <thead>
          <tr><th>Day</th>{series.map((g) => <th key={g.key}>{g.name}</th>)}</tr>
        </thead>
        <tbody>
          {days.map((d) => (
            <tr key={d.day}><td>{d.label}</td>{series.map((g) => <td key={g.key}>{Math.round(d.v[g.key] ?? 0)}</td>)}</tr>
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
