import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { adminBots, adminOverview, adminPlayers, deleteBot, saveBot, saveBotSettings, useIsAdmin, type AdminPlayer, type Bot, type BotSettings, type Overview } from '../lib/admin'
import { useAuth } from '../lib/auth'
import { formatTime } from '../lib/social'
import { Spinner } from '../platform/GameShell'
import { GAMES } from '../platform/registry'
import { Switch } from '../platform/ui'

const gameName = (key: string | null) => { const g = GAMES.find((x) => x.key === key); return g ? `${g.emoji} ${g.name}` : (key ?? '–') }
const ago = (iso: string | null) => {
  if (!iso) return 'never'
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60_000)
  return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.floor(m / 60)} h ago` : `${Math.floor(m / 1440)} d ago`
}
const TABS = { overview: '📊 Overview', players: '👥 Players', bots: '🤖 Bots' } as const

export default function Admin() {
  const { user, loading } = useAuth()
  const admin = useIsAdmin()
  const [tab, setTab] = useState<keyof typeof TABS>('overview')
  if (loading || admin === null) return <Spinner />
  if (!admin) {
    return (
      <div className="card mx-auto max-w-lg space-y-3 text-center">
        <p className="text-5xl">🔒</p>
        <h1 className="text-xl font-bold">Owners only</h1>
        <p className="text-slate-400">{user ? 'This account is not an admin. The README explains how to add one in Supabase.' : 'Sign in with the owner’s account to see this page.'}</p>
        <Link to={user ? '/' : '/login'} className="btn-primary">{user ? 'Go home' : 'Sign in'}</Link>
      </div>
    )
  }
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">🛠️ Admin</h1>
        <div className="flex gap-1 rounded-full border border-slate-800 bg-slate-900/70 p-1" role="tablist">
          {(Object.keys(TABS) as (keyof typeof TABS)[]).map((k) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`rounded-full px-4 py-1.5 text-sm ${tab === k ? 'bg-emerald-500/20 font-semibold text-emerald-300' : 'text-slate-400 hover:text-slate-100'}`}>{TABS[k]}</button>)}
        </div>
      </div>
      {tab === 'overview' ? <OverviewTab /> : tab === 'players' ? <PlayersTab /> : <BotsTab />}
    </div>
  )
}

function Tile({ value, label, sub, big }: { value: ReactNode; label: string; sub?: ReactNode; big?: boolean }) {
  return (
    <div className="card p-4">
      <p className="text-sm text-slate-400">{label}</p>
      <p className={`${big ? 'text-5xl' : 'text-3xl'} mt-1 font-extrabold tabular-nums`}>{value}</p>
      {sub && <p className="mt-1 text-xs text-slate-500">{sub}</p>}
    </div>
  )
}

function OverviewTab() {
  const [days, setDays] = useState(30)
  const [o, setO] = useState<Overview | null>(null)
  const [error, setError] = useState('')
  const [at, setAt] = useState(0)
  useEffect(() => {
    let live = true
    const load = () => adminOverview(days).then((d) => { if (live) { setO(d); setAt(Date.now()); setError('') } }).catch((e: Error) => live && setError(e.message))
    load()
    const id = window.setInterval(() => !document.hidden && load(), 30_000)
    return () => { live = false; clearInterval(id) }
  }, [days])
  if (error && !o) return <p className="card text-red-400">{error}</p>
  if (!o) return <Spinner />
  const p = o.people, diff = p.new_7d - p.new_prev_7d
  const day = (d: string) => new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', timeZone: 'UTC' })
  return (
    <div className="space-y-5">
      <div className="grid gap-4 md:grid-cols-[2fr_1fr]">
        <section className="card border-emerald-500/40" aria-label="Real players">
          <h2 className="mb-3 flex items-center gap-2 font-semibold"><span className="h-3 w-3 rounded-full bg-emerald-500" /> Real players</h2>
          <div className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
            {([['Online now', p.online_now, ''], ['Last 24 hours', p.last_24h, ''], ['Last 7 days', p.last_7d, ''], ['All accounts', p.total, ''], ['New this week', p.new_7d, diff === 0 ? 'same as last week' : `${diff > 0 ? '▲' : '▼'} ${Math.abs(diff)} vs last week`], ['Last 30 days', p.last_30d, ''], ['Hours this week', p.hours_7d, ''], ['Results in 24 h', p.results_24h, '']] as const).map(([l, v, s], i) => (
              <div key={l}><p className={`${i === 0 ? 'text-5xl text-emerald-300' : 'text-3xl'} font-extrabold tabular-nums leading-none`}>{v.toLocaleString()}</p><p className="mt-1 text-sm text-slate-400">{l}</p>{s && <p className="text-xs text-slate-500">{s}</p>}</div>
            ))}
          </div>
        </section>
        <section className="card" aria-label="Bots">
          <h2 className="mb-3 flex items-center gap-2 font-semibold"><span className="h-3 w-3 rounded-full bg-slate-500" /> Bots <span className="text-xs font-normal text-slate-500">never counted as players</span></h2>
          <p className="text-5xl font-extrabold tabular-nums leading-none text-slate-300">{o.settings.enabled ? o.bots.awake : 0}</p>
          <p className="mt-1 text-sm text-slate-400">awake now</p>
          <p className="mt-4 text-sm text-slate-400">{o.bots.enabled} of {o.bots.total} switched on{!o.settings.enabled && ' · all paused'}</p>
        </section>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-slate-400">Show</span>
        {[7, 30, 90].map((d) => <button key={d} onClick={() => setDays(d)} className={`rounded-full px-3 py-1 ${days === d ? 'bg-emerald-500/20 font-semibold text-emerald-300' : 'bg-slate-800 text-slate-300'}`}>{d} days</button>)}
        <span className="ml-auto text-xs text-slate-500">Updated {new Date(at).toLocaleTimeString()} · refreshes every 30 seconds{error && ` · ${error}`}</span>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Bars title="Real players active each day" unit="players" data={o.days.map((d) => [day(d.day), d.active])} />
        <Bars title="Real players online, last 24 hours" unit="at the busiest moment" data={o.online_hours.map((h) => [new Date(h.hour).toLocaleTimeString(undefined, { hour: 'numeric' }), h.peak])} />
        <Bars title="New accounts each day" unit="new" data={o.days.map((d) => [day(d.day), d.joined])} />
        <Bars title="Hours played each day" unit="hours" data={o.days.map((d) => [day(d.day), d.hours])} />
      </div>
      <section className="card overflow-x-auto p-0">
        <h2 className="p-4 pb-2 font-semibold">Games, last {days} days</h2>
        <table className="w-full min-w-[560px] text-sm">
          <thead className="text-left text-xs text-slate-500"><tr><th className="px-4 py-2">Game</th><th className="w-1/3 px-4 py-2">Hours played</th><th className="px-4 py-2 text-right">Players</th><th className="px-4 py-2 text-right">Results</th><th className="px-4 py-2 text-right">🤖 Bots now</th></tr></thead>
          <tbody>
            {o.games.map((g) => (
              <tr key={g.game} className="border-t border-slate-800">
                <td className="px-4 py-2 font-medium">{gameName(g.game)}</td>
                <td className="px-4 py-2"><span className="flex items-center gap-2"><span className="h-2.5 rounded-r bg-emerald-500" style={{ width: `${(g.hours / Math.max(0.1, ...o.games.map((x) => x.hours))) * 75}%` }} /><span className="tabular-nums">{g.hours}</span></span></td>
                <td className="px-4 py-2 text-right tabular-nums">{g.players}</td><td className="px-4 py-2 text-right tabular-nums">{g.results}</td><td className="px-4 py-2 text-right tabular-nums text-slate-500">{g.bots_now}</td>
              </tr>
            ))}
            {!o.games.length && <tr><td colSpan={5} className="px-4 py-6 text-center text-slate-400">Nobody has played yet.</td></tr>}
          </tbody>
        </table>
      </section>
      <section className="card">
        <h2 className="mb-2 font-semibold">Latest results from real players</h2>
        <ul className="divide-y divide-slate-800 text-sm">
          {o.recent.map((r, i) => <li key={i} className="flex flex-wrap items-center gap-x-3 py-2"><b>{r.username ?? 'No name yet'}</b><span className="text-slate-400">{gameName(r.game)} · {r.mode}</span><span className="ml-auto tabular-nums">{r.score ?? formatTime(r.time_ms)}</span><span className="w-24 text-right text-xs text-slate-500">{ago(r.created_at)}</span></li>)}
          {!o.recent.length && <li className="py-3 text-slate-400">None yet.</li>}
        </ul>
      </section>
    </div>
  )
}

/** One series of bars with a value on hover, keyboard focus or touch. */
function Bars({ title, unit, data }: { title: string; unit: string; data: [string, number][] }) {
  const [on, setOn] = useState<number | null>(null)
  const max = Math.max(1, ...data.map((d) => d[1]))
  const sel = on === null ? null : data[on]
  const total = data.reduce((a, d) => a + d[1], 0)
  return (
    <figure className="card">
      <figcaption className="mb-3 flex items-baseline justify-between gap-3"><span className="font-semibold">{title}</span><span className="text-sm tabular-nums text-slate-300" aria-live="polite">{sel ? <>{sel[0]}: <b>{sel[1].toLocaleString()}</b> {unit}</> : <span className="text-slate-500">highest {Math.max(...data.map((d) => d[1])).toLocaleString()}</span>}</span></figcaption>
      <div className="relative">
        <span className="absolute inset-x-0 top-0 border-t border-dashed border-slate-800" aria-hidden />
        <div className="flex h-36 items-stretch border-b border-slate-700" onPointerLeave={() => setOn(null)} role="img" aria-label={`${title}: ${data.map((d) => `${d[0]} ${d[1]}`).join(', ')}`}>
          {data.map((d, i) => (
            <span key={i} className="flex flex-1 items-end px-px" onPointerEnter={() => setOn(i)} onPointerDown={() => setOn(i)}>
              <span className={`w-full rounded-t transition-[height] duration-500 ${on === i ? 'bg-emerald-300' : 'bg-emerald-500'}`} style={{ height: `${(d[1] / max) * 100}%`, minHeight: d[1] > 0 ? 3 : 0 }} />
            </span>
          ))}
        </div>
      </div>
      <div className="mt-1 flex justify-between text-xs text-slate-500"><span>{data[0]?.[0]}</span>{total === 0 && <span>nothing yet</span>}<span>{data.at(-1)?.[0]}</span></div>
    </figure>
  )
}

function PlayersTab() {
  const [q, setQ] = useState('')
  const [online, setOnline] = useState(false)
  const [rows, setRows] = useState<AdminPlayer[] | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    const t = setTimeout(() => adminPlayers(q.trim(), online).then((r) => { setRows(r); setError('') }).catch((e: Error) => setError(e.message)), 250)
    return () => clearTimeout(t)
  }, [q, online])
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <input className="input flex-1" placeholder="Search by username" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search players" />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="accent-emerald-500" checked={online} onChange={(e) => setOnline(e.target.checked)} /> Online now</label>
      </div>
      <p className="text-sm text-slate-400">Real accounts only. Bots are in their own tab.</p>
      {error && <p className="text-red-400">{error}</p>}
      <div className="card overflow-x-auto p-0">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="text-left text-xs text-slate-500"><tr>{['Player', 'Last seen', 'Joined', 'Favourite game'].map((h) => <th key={h} className="px-4 py-2">{h}</th>)}<th className="px-4 py-2 text-right">Hours</th><th className="px-4 py-2 text-right">Results</th></tr></thead>
          <tbody>
            {rows?.map((r) => (
              <tr key={r.id} className="border-t border-slate-800">
                <td className="px-4 py-2 font-medium">{r.username ? <Link to={`/u/${r.username}`} className="hover:text-emerald-300">{r.username}</Link> : <span className="text-slate-500">No name yet</span>}{r.on_hold && <span className="ml-2 rounded-full bg-amber-500/20 px-2 text-xs text-amber-300">fair-play hold</span>}</td>
                <td className="px-4 py-2">{r.online ? <span className="text-emerald-300">● Online</span> : ago(r.last_seen_at)}</td>
                <td className="px-4 py-2 text-slate-400">{new Date(r.created_at).toLocaleDateString()}</td><td className="px-4 py-2">{gameName(r.top_game)}</td>
                <td className="px-4 py-2 text-right tabular-nums">{r.hours}</td><td className="px-4 py-2 text-right tabular-nums">{r.results}</td>
              </tr>
            ))}
            {rows?.length === 0 && <tr><td colSpan={6} className="px-4 py-6 text-center text-slate-400">No players found.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function BotsTab() {
  const [bots, setBots] = useState<Bot[] | null>(null)
  const [s, setS] = useState<BotSettings | null>(null)
  const [error, setError] = useState('')
  const [name, setName] = useState('')
  const load = useCallback(() => Promise.all([adminBots(), adminOverview(7)]).then(([b, o]) => { setBots(b); setS(o.settings) }).catch((e: Error) => setError(e.message)), [])
  useEffect(() => { load() }, [load])
  const run = (p: Promise<unknown>) => p.then(() => { setError(''); return load() }).catch((e: Error) => setError(/duplicate/.test(e.message) ? 'There is already a bot with that name.' : /bots_name_check/.test(e.message) ? 'Use 2 to 24 letters and spaces.' : e.message))
  if (!bots || !s) return error ? <p className="card text-red-400">{error}</p> : <Spinner />
  const change = (x: Partial<BotSettings>) => { const n = { ...s, ...x }; setS(n); run(saveBotSettings(n)) }
  const awake = bots.filter((b) => b.awake).length
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3"><Tile value={awake} label="Awake now" /><Tile value={bots.filter((b) => b.enabled).length} label="Switched on" /><Tile value={bots.length} label="Total" /></div>
      <div className="card">
        <Switch on={s.enabled} onChange={(v) => change({ enabled: v })} label="Bots" hint="Master switch. Off hides every bot in the portal." />
        <Switch on={s.on_leaderboards} onChange={(v) => change({ on_leaderboards: v })} label="Show on leaderboards" hint="As targets to beat, marked 🤖 Bot and without a rank" />
        <Switch on={s.show_online} onChange={(v) => change({ show_online: v })} label="Show “bots ready to play” on the home page" hint="Beside the number of real players online, never added to it" />
        <label className="block py-2 text-sm">How many are awake at once: about <b>{s.activity}%</b>
          <input type="range" min={0} max={100} step={5} value={s.activity} className="mt-2 w-full accent-emerald-500" onChange={(e) => setS({ ...s, activity: Number(e.target.value) })} onPointerUp={() => change({})} onKeyUp={() => change({})} />
        </label>
        <p className="text-xs text-slate-500">Visitors always see that bots are bots. The mix changes every half hour.</p>
      </div>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (name.trim()) run(saveBot({ id: null, name, skill: 0.5, enabled: true })).then(() => setName('')) }}>
        <input className="input flex-1" placeholder="New bot’s name" value={name} maxLength={24} onChange={(e) => setName(e.target.value)} aria-label="New bot’s name" /><button className="btn-primary">Add bot</button>
      </form>
      {error && <p className="text-red-400">{error}</p>}
      <div className="card overflow-x-auto p-0">
        <table className="w-full min-w-[560px] text-sm">
          <thead className="text-left text-xs text-slate-500"><tr>{['Bot', 'Now', 'Skill', 'On', ''].map((h, i) => <th key={i} className="px-4 py-2">{h}</th>)}</tr></thead>
          <tbody>
            {bots.map((b) => (
              <tr key={b.id} className={`border-t border-slate-800 ${b.enabled ? '' : 'opacity-50'}`}>
                <td className="px-4 py-2 font-medium">🤖 {b.name}</td>
                <td className="px-4 py-2 text-slate-400">{b.awake ? gameName(b.game_key) : 'asleep'}</td>
                <td className="px-4 py-2"><select className="input py-1" aria-label={`Skill of ${b.name}`} value={b.skill < 0.35 ? 0.2 : b.skill < 0.65 ? 0.5 : b.skill < 0.85 ? 0.75 : 0.95} onChange={(e) => run(saveBot({ ...b, skill: Number(e.target.value) }))}><option value={0.2}>Beginner</option><option value={0.5}>Average</option><option value={0.75}>Good</option><option value={0.95}>Expert</option></select></td>
                <td className="px-4 py-2"><input type="checkbox" className="h-5 w-5 accent-emerald-500" checked={b.enabled} aria-label={`${b.name} on`} onChange={(e) => run(saveBot({ ...b, enabled: e.target.checked }))} /></td>
                <td className="px-4 py-2 text-right"><button className="text-slate-500 hover:text-red-400" onClick={() => confirm(`Remove ${b.name}?`) && run(deleteBot(b.id))}>Remove</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
