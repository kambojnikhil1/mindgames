import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { isSupabaseConfigured } from '../lib/supabase'
import {
  lastSeen,
  myFriends,
  removeFriend,
  respondFriendRequest,
  searchPlayers,
  sendFriendRequest,
  type Friend,
  type PlayerHit,
} from '../lib/social'
import ChallengeDialog from '../components/ChallengeDialog'

export default function Friends() {
  const { user, loading } = useAuth()
  const navigate = useNavigate()
  const [friends, setFriends] = useState<Friend[]>([])
  const [query, setQuery] = useState('')
  const [hits, setHits] = useState<PlayerHit[]>([])
  const [msg, setMsg] = useState('')
  const [challenge, setChallenge] = useState<{ id: string; username: string } | null>(null)

  const refresh = useCallback(() => myFriends().then(setFriends).catch((e) => setMsg(e.message)), [])
  useEffect(() => {
    if (!user) return
    refresh()
    const t = window.setInterval(refresh, 30000)
    return () => clearInterval(t)
  }, [user, refresh])

  useEffect(() => {
    if (query.trim().length < 2) {
      setHits([])
      return
    }
    const t = window.setTimeout(() => searchPlayers(query).then(setHits).catch(() => setHits([])), 250)
    return () => clearTimeout(t)
  }, [query])

  if (!isSupabaseConfigured) return <p className="card text-slate-400">Friends need Supabase. See the README to connect it.</p>
  if (!loading && !user) {
    return (
      <div className="card mx-auto max-w-md space-y-3 text-center">
        <h1 className="text-xl font-bold">Friends</h1>
        <p className="text-slate-400">Sign in to add friends, see who is online and challenge them.</p>
        <Link to="/login?next=/friends" className="btn-primary">Sign in</Link>
      </div>
    )
  }

  const act = async (fn: () => Promise<unknown>, ok?: string) => {
    try {
      await fn()
      if (ok) setMsg(ok)
      refresh()
    } catch (e) {
      setMsg((e as Error).message)
    }
  }

  const incoming = friends.filter((f) => f.status === 'pending' && f.incoming)
  const outgoing = friends.filter((f) => f.status === 'pending' && !f.incoming)
  const accepted = friends.filter((f) => f.status === 'accepted')
  const known = new Map(friends.map((f) => [f.user_id, f]))

  return (
    <div className="grid gap-6 lg:grid-cols-[3fr_2fr]">
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold">👥 Friends</h1>
          <p className="text-slate-400">See who is online, watch their games, and challenge them directly.</p>
        </div>
        {msg && <p className="text-sm text-emerald-300">{msg}</p>}

        {incoming.length > 0 && (
          <div className="card border-emerald-500/40">
            <h2 className="mb-2 font-semibold">Friend requests</h2>
            {incoming.map((f) => (
              <div key={f.user_id} className="flex items-center justify-between gap-2 py-1.5">
                <Link to={`/u/${f.username}`} className="font-medium hover:text-emerald-300">{f.username}</Link>
                <div className="flex gap-2">
                  <button className="btn-primary text-sm" onClick={() => act(() => respondFriendRequest(f.user_id, true), `You and ${f.username} are now friends`)}>Accept</button>
                  <button className="btn-ghost text-sm" onClick={() => act(() => respondFriendRequest(f.user_id, false))}>Decline</button>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="card">
          <h2 className="mb-3 font-semibold">Your friends ({accepted.length})</h2>
          {accepted.length === 0 ? (
            <p className="text-sm text-slate-400">No friends yet. Search for players on the right to add them.</p>
          ) : (
            <ul className="divide-y divide-slate-800">
              {accepted.map((f) => (
                <li key={f.user_id} className="flex flex-wrap items-center gap-3 py-2">
                  <span className={`h-2.5 w-2.5 rounded-full ${f.online ? 'bg-emerald-400' : 'bg-slate-600'}`} title={f.online ? 'Online' : 'Offline'} />
                  <div className="min-w-0 flex-1">
                    <Link to={`/u/${f.username}`} className="font-medium hover:text-emerald-300">{f.username}</Link>
                    <p className="text-xs text-slate-400">
                      {lastSeen(f.last_seen_at, f.online)}
                      {f.blitz ? ` · blitz ${f.blitz}` : ''}
                      {f.rapid ? ` · rapid ${f.rapid}` : ''}
                    </p>
                  </div>
                  {f.playing && (
                    <button className="btn-ghost text-sm" onClick={() => navigate(`/chess/game/${f.playing}`)}>👁 Watch</button>
                  )}
                  <button className="btn-primary text-sm" onClick={() => setChallenge({ id: f.user_id, username: f.username })}>⚔️ Challenge</button>
                  <button
                    className="text-sm text-slate-500 hover:text-red-400"
                    title="Remove friend"
                    onClick={() => confirm(`Remove ${f.username} from your friends?`) && act(() => removeFriend(f.user_id))}
                  >
                    ✕
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {outgoing.length > 0 && (
          <div className="card">
            <h2 className="mb-2 font-semibold">Sent requests</h2>
            {outgoing.map((f) => (
              <div key={f.user_id} className="flex items-center justify-between py-1.5 text-sm">
                <Link to={`/u/${f.username}`} className="hover:text-emerald-300">{f.username}</Link>
                <button className="text-slate-400 hover:text-red-400" onClick={() => act(() => removeFriend(f.user_id))}>Cancel</button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-4">
        <div className="card">
          <h2 className="mb-2 font-semibold">Find players</h2>
          <input className="input w-full" placeholder="Search by username…" value={query} onChange={(e) => setQuery(e.target.value)} />
          <ul className="mt-3 space-y-1">
            {hits
              .filter((h) => h.id !== user?.id)
              .map((h) => {
                const k = known.get(h.id)
                return (
                  <li key={h.id} className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-slate-800">
                    <span className={`h-2 w-2 rounded-full ${h.online ? 'bg-emerald-400' : 'bg-slate-600'}`} />
                    <Link to={`/u/${h.username}`} className="flex-1 hover:text-emerald-300">
                      {h.username} <span className="text-xs text-slate-500">{h.blitz ? `blitz ${h.blitz}` : ''}</span>
                    </Link>
                    {k ? (
                      <span className="text-xs text-slate-400">{k.status === 'accepted' ? 'Friend' : k.incoming ? 'Wants to be friends' : 'Requested'}</span>
                    ) : (
                      <button
                        className="btn-ghost text-xs"
                        onClick={() => act(async () => {
                          const r = await sendFriendRequest(h.id)
                          setMsg(r === 'accepted' ? `You and ${h.username} are now friends` : `Friend request sent to ${h.username}`)
                        })}
                      >
                        + Add
                      </button>
                    )}
                  </li>
                )
              })}
            {query.trim().length >= 2 && hits.length === 0 && <li className="text-sm text-slate-500">No players found.</li>}
          </ul>
        </div>
        <p className="text-xs text-slate-500">
          Tip: set a username on your <Link to="/profile" className="text-emerald-400">profile</Link> so friends can find you.
        </p>
      </div>
      {challenge && <ChallengeDialog opponent={challenge} onClose={() => setChallenge(null)} />}
    </div>
  )
}
