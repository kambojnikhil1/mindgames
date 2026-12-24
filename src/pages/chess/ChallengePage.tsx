import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../../lib/auth'
import { acceptChallenge, challengeUrl, declineChallenge, describeTc, displayName, getChallenge, watch, type Challenge } from '../../chess/online'

export default function ChallengePage() {
  const { id = '' } = useParams()
  const { user, loading } = useAuth()
  const navigate = useNavigate()
  const [c, setC] = useState<Challenge | null | undefined>(undefined)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (loading) return
    const load = () =>
      getChallenge(id).then((ch) => {
        setC(ch)
        // When the opponent accepts, both sides jump into the game.
        if (ch?.status === 'accepted' && ch.game_id && user && (ch.challenger_id === user.id || ch.opponent_id === user.id)) {
          navigate(`/chess/game/${ch.game_id}`, { replace: true })
        }
      })
    load()
    return watch('challenge', 'challenges', `id=eq.${id}`, load)
  }, [id, user, loading, navigate])

  if (c === undefined) return <p className="text-slate-400">Loading…</p>
  if (c === null) {
    return (
      <div className="card mx-auto max-w-md text-center">
        <p className="mb-3">This challenge doesn’t exist.</p>
        <Link to="/chess/online" className="btn-primary">Play online</Link>
      </div>
    )
  }

  const mine = user?.id === c.challenger_id
  const url = challengeUrl(c.id)
  const expired = new Date(c.expires_at) < new Date()
  const closed = c.status !== 'open' || expired
  const colorText = c.color === 'random' ? 'Random colors' : mine ? `You play ${c.color === 'w' ? 'White' : 'Black'}` : `You play ${c.color === 'w' ? 'Black' : 'White'}`

  const share = `Play me at chess on MindGames (${describeTc(c)}, ${c.rated ? 'rated' : 'casual'}): ${url}`

  return (
    <div className="mx-auto max-w-lg">
      <div className="card space-y-5 text-center">
        <div className="text-5xl">⚔️</div>
        <div>
          <h1 className="text-2xl font-bold">{mine ? 'Waiting for your opponent' : `${displayName(c.challenger, c.challenger_id)} challenges you`}</h1>
          <p className="mt-1 text-slate-400">
            {describeTc(c)} · {c.rated ? 'Rated' : 'Casual'} · {colorText}
          </p>
        </div>

        {closed ? (
          <p className="rounded-lg bg-slate-800 px-4 py-3 text-sm text-slate-300">
            {c.status === 'accepted' ? 'This challenge was accepted.' : c.status === 'declined' ? 'This challenge was declined.' : c.status === 'cancelled' ? 'This challenge was cancelled.' : 'This challenge has expired.'}
          </p>
        ) : mine ? (
          <>
            <div className="flex gap-2">
              <input className="input font-mono text-xs" readOnly value={url} onFocus={(e) => e.target.select()} />
              <button
                className="btn-primary shrink-0"
                onClick={async () => {
                  await navigator.clipboard.writeText(url)
                  setCopied(true)
                  setTimeout(() => setCopied(false), 1500)
                }}
              >
                {copied ? 'Copied ✓' : 'Copy link'}
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <a className="btn border border-green-600/50 bg-green-600/15 text-green-200 hover:bg-green-600/25" target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(share)}`}>
                Share on WhatsApp
              </a>
              <a className="btn border border-sky-600/50 bg-sky-600/15 text-sky-200 hover:bg-sky-600/25" target="_blank" rel="noreferrer" href={`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent('Play me at chess on MindGames')}`}>
                Share on Telegram
              </a>
            </div>
            <p className="animate-pulse text-sm text-slate-400">The game starts as soon as they open the link and accept. Keep this page open.</p>
            <button className="text-sm text-slate-400 hover:text-red-300" onClick={() => declineChallenge(c.id).then(() => navigate('/chess/online'))}>
              Cancel challenge
            </button>
          </>
        ) : !user ? (
          <Link to={`/login?next=/chess/challenge/${c.id}`} className="btn-primary w-full py-3 text-base">Sign in to accept</Link>
        ) : (
          <div className="flex gap-2">
            <button
              className="btn-primary flex-1 py-3 text-base"
              onClick={async () => {
                setError(null)
                try {
                  const gid = await acceptChallenge(c.id)
                  navigate(`/chess/game/${gid}`)
                } catch (e) {
                  setError((e as Error).message)
                }
              }}
            >
              Accept & play
            </button>
            {c.opponent_id === user.id && (
              <button className="btn-ghost" onClick={() => declineChallenge(c.id).then(() => navigate('/chess'))}>Decline</button>
            )}
          </div>
        )}
        {error && <p className="text-sm text-red-400">{error}</p>}
      </div>
    </div>
  )
}
