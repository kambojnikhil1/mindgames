import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../lib/auth'
import { isSupabaseConfigured } from '../../lib/supabase'
import {
  TIME_CONTROLS,
  acceptChallenge,
  createChallenge,
  describeTc,
  displayName,
  listOpenChallenges,
  myActiveGames,
  watch,
  type Challenge,
  type LiveGame,
} from '../../chess/online'

export default function Online() {
  const { user, loading } = useAuth()
  const navigate = useNavigate()
  const [tc, setTc] = useState(() => localStorage.getItem('mindgames.chess.tc') ?? '5+3')
  const [color, setColor] = useState<'w' | 'b' | 'random'>('random')
  const [rated, setRated] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [open, setOpen] = useState<Challenge[]>([])
  const [active, setActive] = useState<LiveGame[]>([])

  useEffect(() => {
    if (!isSupabaseConfigured || loading) return
    const refresh = () => listOpenChallenges().then(setOpen)
    refresh()
    if (user) myActiveGames(user.id).then(setActive)
    return watch('lobby', 'challenges', undefined, refresh)
  }, [user, loading])

  if (!isSupabaseConfigured) {
    return <p className="card text-slate-400">Online play needs Supabase. See the README to connect it.</p>
  }
  if (!loading && !user) {
    return (
      <div className="card mx-auto max-w-md space-y-3 text-center">
        <div className="text-5xl">⚔️</div>
        <h1 className="text-2xl font-bold">Play people online</h1>
        <p className="text-slate-400">Sign in to challenge a friend with a link, or join an open game. Your games and ratings are saved to your account.</p>
        <Link to="/login?next=/chess/online" className="btn-primary">Sign in to play</Link>
      </div>
    )
  }

  const selected = TIME_CONTROLS.find((t) => t.label === tc) ?? TIME_CONTROLS[5]

  const create = async () => {
    if (!user) return
    setBusy(true)
    setError(null)
    localStorage.setItem('mindgames.chess.tc', tc)
    try {
      const id = await createChallenge(user.id, selected, color, rated)
      navigate(`/chess/challenge/${id}`)
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }

  const join = async (c: Challenge) => {
    try {
      const gid = await acceptChallenge(c.id)
      navigate(`/chess/game/${gid}`)
    } catch (e) {
      setError((e as Error).message)
    }
  }

  const categories = [...new Set(TIME_CONTROLS.map((t) => t.category))]
  const others = open.filter((c) => c.challenger_id !== user?.id)
  const mine = open.filter((c) => c.challenger_id === user?.id)

  return (
    <div className="grid gap-6 lg:grid-cols-[3fr_2fr]">
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold">Play online</h1>
          <p className="text-slate-400">Create a game and send the link to a friend, or join someone’s open game.</p>
        </div>

        {active.length > 0 && (
          <div className="card border-emerald-500/40">
            <h2 className="mb-2 font-semibold">Your games in progress</h2>
            <div className="space-y-2">
              {active.map((g) => {
                const meWhite = g.white_id === user?.id
                const opp = meWhite ? g.black : g.white
                const myTurn = (g.turn === 'w') === meWhite
                return (
                  <Link key={g.id} to={`/chess/game/${g.id}`} className="flex items-center justify-between rounded-lg bg-slate-950/60 px-3 py-2 hover:bg-slate-800">
                    <span className="text-sm">vs <b>{displayName(opp)}</b> · {g.time_control}</span>
                    <span className={`text-xs ${myTurn ? 'text-emerald-300' : 'text-slate-400'}`}>{myTurn ? 'Your move →' : 'Their move'}</span>
                  </Link>
                )
              })}
            </div>
          </div>
        )}

        <div className="card space-y-5">
          <div>
            <p className="mb-2 text-sm font-medium text-slate-300">Time control</p>
            <div className="space-y-2">
              {categories.map((cat) => (
                <div key={cat} className="flex flex-wrap items-center gap-2">
                  <span className="w-20 text-xs text-slate-500">{cat}</span>
                  {TIME_CONTROLS.filter((t) => t.category === cat).map((t) => (
                    <button
                      key={t.label}
                      onClick={() => setTc(t.label)}
                      className={`rounded-lg border px-3 py-1.5 text-sm transition ${tc === t.label ? 'border-emerald-500 bg-emerald-500/10' : 'border-slate-700 hover:border-slate-500'}`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-2 text-sm font-medium text-slate-300">Your color</p>
            <div className="flex gap-2">
              {(
                [
                  ['w', '♔ White'],
                  ['random', '🎲 Random'],
                  ['b', '♚ Black'],
                ] as const
              ).map(([c, label]) => (
                <button
                  key={c}
                  onClick={() => setColor(c)}
                  className={`flex-1 rounded-lg border px-3 py-2 text-sm transition ${color === c ? 'border-emerald-500 bg-emerald-500/10' : 'border-slate-700 hover:border-slate-500'}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <label className={`flex items-center gap-3 ${selected.initialMs === null ? 'opacity-50' : 'cursor-pointer'}`}>
            <input
              type="checkbox"
              checked={rated && selected.initialMs !== null}
              disabled={selected.initialMs === null}
              onChange={(e) => setRated(e.target.checked)}
              className="h-4 w-4 accent-emerald-500"
            />
            <span className="text-sm">
              Rated <span className="text-slate-400">(changes your {selected.category.toLowerCase()} rating. Unlimited games are always casual.)</span>
            </span>
          </label>
          {error && <p className="text-sm text-red-400">{error}</p>}
          <button className="btn-primary w-full py-3 text-base" onClick={create} disabled={busy}>
            {busy ? 'Creating…' : '🔗 Create game link'}
          </button>
        </div>
      </div>

      <div className="space-y-4">
        <div className="card">
          <h2 className="mb-1 font-semibold">Open games</h2>
          <p className="mb-3 text-xs text-slate-500">Anyone can join these. The list updates live.</p>
          {others.length === 0 ? (
            <p className="text-sm text-slate-400">No open games right now. Create one!</p>
          ) : (
            <div className="space-y-2">
              {others.map((c) => (
                <div key={c.id} className="flex items-center justify-between rounded-lg bg-slate-950/60 px-3 py-2">
                  <div className="text-sm">
                    <b>{displayName(c.challenger, c.challenger_id)}</b>
                    <div className="text-xs text-slate-400">
                      {describeTc(c)} · {c.rated ? 'Rated' : 'Casual'} · {c.color === 'random' ? 'random colors' : `they play ${c.color === 'w' ? 'White' : 'Black'}`}
                    </div>
                  </div>
                  <button className="btn-primary px-3 py-1.5" onClick={() => join(c)}>Join</button>
                </div>
              ))}
            </div>
          )}
        </div>
        {mine.length > 0 && (
          <div className="card">
            <h2 className="mb-2 font-semibold">Your open links</h2>
            <div className="space-y-2">
              {mine.map((c) => (
                <Link key={c.id} to={`/chess/challenge/${c.id}`} className="flex items-center justify-between rounded-lg bg-slate-950/60 px-3 py-2 text-sm hover:bg-slate-800">
                  <span>{describeTc(c)} · {c.rated ? 'Rated' : 'Casual'}</span>
                  <span className="text-xs text-emerald-300">Waiting… →</span>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
