import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../lib/auth'
import { isSupabaseConfigured } from '../../lib/supabase'
import { TIME_CONTROLS } from '../../chess/online'
import { countdown, createTournament, endsAt, listTournaments, statusOf, tcLabel, type Tournament } from '../../chess/tournaments'

export default function Tournaments() {
  const { user } = useAuth()
  const [list, setList] = useState<Tournament[] | null>(null)
  const [error, setError] = useState('')
  const [creating, setCreating] = useState(false)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (!isSupabaseConfigured) return
    const load = () => listTournaments().then(setList).catch((e) => setError(e.message))
    load()
    const t = window.setInterval(load, 30000)
    const c = window.setInterval(() => setNow(Date.now()), 1000)
    return () => {
      clearInterval(t)
      clearInterval(c)
    }
  }, [])

  if (!isSupabaseConfigured) return <p className="card text-slate-400">Tournaments need Supabase. See the README to connect it.</p>

  const groups: { title: string; items: Tournament[] }[] = [
    { title: '🔴 Playing now', items: (list ?? []).filter((t) => statusOf(t, now) === 'running') },
    { title: '📅 Upcoming', items: (list ?? []).filter((t) => statusOf(t, now) === 'upcoming') },
    { title: '🏁 Recently finished', items: (list ?? []).filter((t) => statusOf(t, now) === 'finished') },
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">🏟️ Arena tournaments</h1>
          <p className="max-w-2xl text-slate-400">
            Join any time while it runs. You are paired again as soon as your game ends. Win = 2 points, draw = 1, and after two wins in a row you are 🔥 on fire: points
            double until you stop winning.
          </p>
        </div>
        {user && (
          <button className="btn-primary" onClick={() => setCreating(true)}>
            + Create tournament
          </button>
        )}
      </div>
      {error && <p className="text-red-400">{error}</p>}
      {list === null && !error && <p className="text-slate-400">Loading…</p>}
      {groups.map(
        (g) =>
          g.items.length > 0 && (
            <section key={g.title}>
              <h2 className="mb-2 text-lg font-semibold">{g.title}</h2>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {g.items.map((t) => {
                  const st = statusOf(t, now)
                  return (
                    <Link key={t.id} to={`/chess/tournaments/${t.id}`} className={`card flex flex-col gap-1 p-4 transition hover:border-emerald-500/60 ${st === 'running' ? 'border-emerald-500/40' : ''}`}>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-semibold">{t.name}</h3>
                        {t.official && <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-xs text-emerald-300">Official</span>}
                      </div>
                      <p className="text-sm text-slate-400">
                        {tcLabel(t)} · {t.duration_min} min · {t.rated ? 'Rated' : 'Casual'} · {t.players} player{t.players === 1 ? '' : 's'}
                      </p>
                      <p className="text-sm">
                        {st === 'upcoming' && <span className="text-slate-300">Starts in {countdown(new Date(t.starts_at).getTime() - now)} · {new Date(t.starts_at).toLocaleString(undefined, { weekday: 'short', hour: '2-digit', minute: '2-digit' })}</span>}
                        {st === 'running' && <span className="text-emerald-300">Ends in {countdown(endsAt(t).getTime() - now)}</span>}
                        {st === 'finished' && <span className="text-slate-500">Finished {endsAt(t).toLocaleDateString()}</span>}
                      </p>
                      {t.joined && st !== 'finished' && <p className="text-xs text-emerald-400">✓ You joined</p>}
                    </Link>
                  )
                })}
              </div>
            </section>
          ),
      )}
      {creating && <CreateDialog onClose={() => setCreating(false)} />}
    </div>
  )
}

function CreateDialog({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate()
  const timed = TIME_CONTROLS.filter((t) => t.initialMs !== null && t.initialMs <= 1_800_000)
  const [name, setName] = useState('My Arena')
  const [description, setDescription] = useState('')
  const [tc, setTc] = useState('3+2')
  const [duration, setDuration] = useState(30)
  const [startIn, setStartIn] = useState(5)
  const [rated, setRated] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async () => {
    const t = timed.find((x) => x.label === tc)!
    setBusy(true)
    try {
      const id = await createTournament({
        name,
        description,
        initialMs: t.initialMs!,
        incrementMs: t.incrementMs,
        rated,
        startsAt: new Date(Date.now() + startIn * 60000),
        durationMin: duration,
      })
      navigate(`/chess/tournaments/${id}`)
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={onClose}>
      <div className="w-full max-w-md space-y-3 rounded-2xl border border-slate-700 bg-slate-900 p-6" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Create tournament">
        <h2 className="text-lg font-semibold">Create an arena</h2>
        <label className="block text-sm">
          Name
          <input className="input mt-1 w-full" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="block text-sm">
          Description <span className="text-slate-500">(optional)</span>
          <input className="input mt-1 w-full" maxLength={500} value={description} onChange={(e) => setDescription(e.target.value)} />
        </label>
        <div className="text-sm">
          Time control
          <div className="mt-1 flex flex-wrap gap-2">
            {timed.map((t) => (
              <button key={t.label} onClick={() => setTc(t.label)} className={`rounded-lg border px-2.5 py-1 ${tc === t.label ? 'border-emerald-500 bg-emerald-500/10' : 'border-slate-700'}`}>
                {t.label}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 text-sm">
          <label>
            Length
            <select className="input mt-1 w-full" value={duration} onChange={(e) => setDuration(Number(e.target.value))}>
              {[15, 20, 30, 45, 60, 90, 120].map((m) => (
                <option key={m} value={m}>{m} minutes</option>
              ))}
            </select>
          </label>
          <label>
            Starts
            <select className="input mt-1 w-full" value={startIn} onChange={(e) => setStartIn(Number(e.target.value))}>
              {[
                [1, 'In 1 minute'],
                [5, 'In 5 minutes'],
                [15, 'In 15 minutes'],
                [30, 'In 30 minutes'],
                [60, 'In 1 hour'],
                [180, 'In 3 hours'],
                [1440, 'Tomorrow'],
              ].map(([v, l]) => (
                <option key={v} value={v}>{l}</option>
              ))}
            </select>
          </label>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="accent-emerald-500" checked={rated} onChange={(e) => setRated(e.target.checked)} /> Rated
        </label>
        <p className="text-xs text-slate-500">Share the tournament link with friends so they can join.</p>
        {error && <p className="text-sm text-red-400">{error}</p>}
        <div className="flex gap-2">
          <button className="btn-primary flex-1" disabled={busy || name.trim().length < 3} onClick={submit}>Create</button>
          <button className="btn-ghost" onClick={onClose}>Cancel</button>
        </div>
      </div>
    </div>
  )
}
