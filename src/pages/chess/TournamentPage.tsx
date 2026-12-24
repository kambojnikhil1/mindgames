import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../../lib/auth'
import { watch } from '../../chess/online'
import {
  countdown,
  endsAt,
  getTournament,
  joinTournament,
  pairMe,
  standings,
  statusOf,
  tcLabel,
  withdrawTournament,
  type Standing,
  type Tournament,
} from '../../chess/tournaments'

export default function TournamentPage() {
  const { id = '' } = useParams()
  const { user, loading } = useAuth()
  const navigate = useNavigate()
  const [t, setT] = useState<Tournament | null | undefined>(undefined)
  const [rows, setRows] = useState<Standing[]>([])
  const [now, setNow] = useState(() => Date.now())
  const [state, setState] = useState<'idle' | 'waiting'>('idle')
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  const pairing = useRef(false)

  const refresh = useCallback(() => standings(id).then(setRows).catch(console.error), [id])

  useEffect(() => {
    getTournament(id).then(setT).catch(() => setT(null))
    refresh()
    const stop = watch('tournament', 'tournament_players', `tournament_id=eq.${id}`, () => refresh())
    const poll = window.setInterval(refresh, 10000) // in case Realtime is off
    const clock = window.setInterval(() => setNow(Date.now()), 1000)
    return () => {
      stop()
      clearInterval(poll)
      clearInterval(clock)
    }
  }, [id, refresh])

  const me = rows.find((r) => r.user_id === user?.id)
  const joined = !!me?.active
  const status = t ? statusOf(t, now) : 'upcoming'

  // While joined and the arena runs, keep asking the server for a pairing.
  useEffect(() => {
    if (!joined || status !== 'running' || loading) return
    pairing.current = true
    setState('waiting')
    let timer: number | undefined
    const loop = async () => {
      if (!pairing.current) return
      try {
        const r = await pairMe(id)
        if ('game_id' in r) {
          pairing.current = false
          navigate(`/chess/game/${r.game_id}`)
          return
        }
        if ('status' in r && r.status !== 'upcoming') {
          setState('idle')
          return
        }
      } catch (e) {
        setError((e as Error).message)
      }
      timer = window.setTimeout(loop, 2000)
    }
    loop()
    return () => {
      pairing.current = false
      clearTimeout(timer)
    }
  }, [joined, status, id, navigate, loading])

  if (t === undefined) return <p className="text-slate-400">Loading…</p>
  if (t === null) return <p className="card text-slate-400">Tournament not found.</p>

  const act = async (fn: () => Promise<void>) => {
    setError('')
    try {
      await fn()
      await refresh()
    } catch (e) {
      setError((e as Error).message)
    }
  }

  const share = async () => {
    const url = window.location.href
    if (navigator.share) navigator.share({ title: t.name, url }).catch(() => undefined)
    else {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[2fr_3fr]">
      <div className="space-y-4">
        <Link to="/chess/tournaments" className="text-sm text-slate-400 hover:text-slate-50">← Tournaments</Link>
        <div className="card space-y-2">
          <h1 className="text-2xl font-bold">{t.name}</h1>
          <p className="text-slate-400">
            {tcLabel(t)} · {t.duration_min} min · {t.rated ? 'Rated' : 'Casual'} arena
          </p>
          {t.description && <p className="text-sm text-slate-300">{t.description}</p>}
          <div className="rounded-xl bg-slate-950/60 p-4 text-center">
            {status === 'upcoming' && (
              <>
                <p className="text-xs uppercase tracking-wide text-slate-500">Starts in</p>
                <p className="font-mono text-3xl font-bold">{countdown(new Date(t.starts_at).getTime() - now)}</p>
                <p className="text-xs text-slate-500">{new Date(t.starts_at).toLocaleString()}</p>
              </>
            )}
            {status === 'running' && (
              <>
                <p className="text-xs uppercase tracking-wide text-emerald-400">Playing now · ends in</p>
                <p className="font-mono text-3xl font-bold">{countdown(endsAt(t).getTime() - now)}</p>
              </>
            )}
            {status === 'finished' && <p className="text-lg font-semibold">🏁 Finished</p>}
          </div>

          {status !== 'finished' &&
            (!user ? (
              <Link to={`/login?next=/chess/tournaments/${t.id}`} className="btn-primary w-full">Sign in to join</Link>
            ) : joined ? (
              <div className="space-y-2">
                {status === 'running' && state === 'waiting' && (
                  <p className="animate-pulse text-center font-semibold text-emerald-300">⚡ Waiting for your next opponent…</p>
                )}
                {status === 'upcoming' && <p className="text-center text-emerald-300">✓ You’re in. Keep this page open when it starts and you’ll be paired automatically.</p>}
                <button className="btn-ghost w-full" onClick={() => act(() => withdrawTournament(t.id))}>
                  {status === 'running' ? '⏸ Pause / leave' : 'Withdraw'}
                </button>
              </div>
            ) : (
              <button className="btn-primary w-full py-3 text-base" onClick={() => act(() => joinTournament(t.id))}>
                {me ? '▶ Rejoin' : '✓ Join tournament'}
              </button>
            ))}
          {error && <p className="text-sm text-red-400">{error}</p>}
          <button className="btn-ghost w-full text-sm" onClick={share}>{copied ? '✓ Link copied' : '🔗 Share tournament link'}</button>
        </div>
        <div className="card text-sm text-slate-400">
          <p className="mb-1 font-semibold text-slate-200">How arena scoring works</p>
          <ul className="list-inside list-disc space-y-0.5">
            <li>Win 2, draw 1, loss 0</li>
            <li>Two wins in a row puts you 🔥 on fire: every result scores double until you fail to win</li>
            <li>You’re paired with someone free and close in score, as soon as your game ends</li>
            <li>Games still running at the end count when they finish</li>
          </ul>
        </div>
      </div>

      <div className="card overflow-x-auto p-0">
        <div className="flex items-center justify-between px-4 py-3">
          <h2 className="font-semibold">Standings</h2>
          <span className="text-xs text-slate-500">{rows.length} players</span>
        </div>
        {rows.length === 0 ? (
          <p className="px-4 pb-4 text-sm text-slate-400">No players yet. Be the first to join!</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="w-12 px-4 py-2">#</th>
                <th className="px-4 py-2">Player</th>
                <th className="px-4 py-2">Results</th>
                <th className="px-4 py-2 text-right">Score</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.user_id} className={`border-t border-slate-800 ${r.user_id === user?.id ? 'bg-emerald-500/10' : ''} ${r.active ? '' : 'opacity-50'}`}>
                  <td className="px-4 py-2 font-semibold">{status === 'finished' && i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1}</td>
                  <td className="px-4 py-2">
                    <Link to={`/u/${r.profile?.username}`} className="hover:text-emerald-300">{r.profile?.username ?? 'Player'}</Link>
                    <span className="ml-1 text-xs text-slate-500">{r.rating}</span>
                    {r.streak >= 2 && <span title="On fire: double points">🔥</span>}
                    {!r.active && <span className="ml-1 text-xs text-slate-500">(paused)</span>}
                  </td>
                  <td className="max-w-[14rem] truncate px-4 py-2 font-mono text-xs text-slate-400">
                    {r.results.split(' ').filter(Boolean).map((x, k) => (
                      <span key={k} className={x === '0' ? 'text-red-400' : x === '1' ? 'text-slate-300' : Number(x) >= 4 ? 'text-amber-300' : 'text-emerald-300'}>
                        {x}{' '}
                      </span>
                    ))}
                  </td>
                  <td className="px-4 py-2 text-right font-mono text-base font-bold">{r.score}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
