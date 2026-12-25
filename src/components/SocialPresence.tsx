import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { isSupabaseConfigured } from '../lib/supabase'
import { touchPresence } from '../lib/social'
import { acceptChallenge, declineChallenge, describeTc, displayName, incomingChallenges, watch, type Challenge } from '../games/chess/core/online'

/** Keeps "online" status fresh and pops up direct challenges from other players. */
export default function SocialPresence() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [incoming, setIncoming] = useState<Challenge[]>([])
  const [error, setError] = useState('')

  useEffect(() => {
    if (!user || !isSupabaseConfigured) return
    touchPresence()
    const ping = window.setInterval(() => !document.hidden && touchPresence(), 60000)
    const load = () => incomingChallenges(user.id).then(setIncoming).catch(() => undefined)
    load()
    const stop = watch('incoming', 'challenges', `opponent_id=eq.${user.id}`, () => load())
    const poll = window.setInterval(load, 20000) // backup if Realtime is off
    return () => {
      clearInterval(ping)
      clearInterval(poll)
      stop()
    }
  }, [user])

  // Hide rematch offers here: the game page shows those.
  const shown = incoming.filter((c) => !c.rematch_of)
  if (!shown.length) return null

  return (
    <div className="fixed bottom-4 left-4 z-50 flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2" role="alert">
      {shown.map((c) => (
        <div key={c.id} className="rounded-xl border border-emerald-500/50 bg-slate-900 p-4 shadow-2xl shadow-black/50">
          <p className="text-xs uppercase tracking-wide text-emerald-300">⚔️ Challenge</p>
          <p className="font-semibold">{displayName(c.challenger, c.challenger_id)} wants to play</p>
          <p className="text-sm text-slate-400">
            {describeTc(c)} · {c.rated ? 'Rated' : 'Casual'}
          </p>
          {error && <p className="mt-1 text-xs text-red-400">{error}</p>}
          <div className="mt-3 flex gap-2">
            <button
              className="btn-primary flex-1 text-sm"
              onClick={async () => {
                try {
                  const gid = await acceptChallenge(c.id)
                  setIncoming((l) => l.filter((x) => x.id !== c.id))
                  navigate(`/chess/game/${gid}`)
                } catch (e) {
                  setError((e as Error).message)
                }
              }}
            >
              Accept
            </button>
            <button
              className="btn-ghost text-sm"
              onClick={async () => {
                setIncoming((l) => l.filter((x) => x.id !== c.id))
                await declineChallenge(c.id).catch(() => undefined)
              }}
            >
              Decline
            </button>
          </div>
        </div>
      ))}
    </div>
  )
}
