import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { isSupabaseConfigured } from '../lib/supabase'
import { ACHIEVEMENTS } from '../lib/training'
import {
  lastSeen,
  playerProfile,
  recentGames,
  removeFriend,
  respondFriendRequest,
  sendFriendRequest,
  type PlayerProfile as Profile,
  type PublicGame,
} from '../lib/social'
import ChallengeDialog from '../components/ChallengeDialog'
import ReportDialog from '../components/ReportDialog'

const CATEGORY_ICON: Record<string, string> = { bullet: '🚅', blitz: '⚡', rapid: '🐇', classical: '🐢', puzzle: '🧩' }

export default function PlayerProfile() {
  const { username = '' } = useParams()
  const { user } = useAuth()
  const [p, setP] = useState<Profile | null | undefined>(undefined)
  const [games, setGames] = useState<PublicGame[]>([])
  const [dialog, setDialog] = useState<'challenge' | 'report' | null>(null)
  const [msg, setMsg] = useState('')

  const load = useCallback(() => {
    playerProfile(username)
      .then((prof) => {
        setP(prof)
        if (prof) recentGames(prof.id).then(setGames).catch(console.error)
      })
      .catch(() => setP(null))
  }, [username])
  useEffect(() => {
    if (isSupabaseConfigured) load()
  }, [load])

  if (!isSupabaseConfigured) return <p className="card text-slate-400">Player profiles need Supabase.</p>
  if (p === undefined) return <p className="text-slate-400">Loading…</p>
  if (p === null) return <p className="card text-slate-400">No player called “{username}”.</p>

  const me = user?.id === p.id
  const act = async (fn: () => Promise<unknown>, ok: string) => {
    try {
      await fn()
      setMsg(ok)
      load()
    } catch (e) {
      setMsg((e as Error).message)
    }
  }
  const losses = p.stats.games - p.stats.wins - p.stats.draws

  return (
    <div className="space-y-6">
      <div className="card flex flex-wrap items-center gap-4">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-700 text-3xl font-bold">{p.username[0]?.toUpperCase()}</div>
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold">{p.username}</h1>
          <p className="text-sm text-slate-400">
            <span className={p.online ? 'text-emerald-400' : ''}>{lastSeen(p.last_seen_at, p.online)}</span>
            {' · '}member since {new Date(p.created_at).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })}
            {p.country ? ` · ${p.country}` : ''}
          </p>
          {p.bio && <p className="mt-1 text-sm text-slate-300">{p.bio}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          {p.playing && <Link to={`/chess/game/${p.playing}`} className="btn-ghost">👁 Watch live game</Link>}
          {user && !me && (
            <>
              <button className="btn-primary" onClick={() => setDialog('challenge')}>⚔️ Challenge</button>
              {!p.friendship && <button className="btn-ghost" onClick={() => act(() => sendFriendRequest(p.id), 'Friend request sent')}>+ Add friend</button>}
              {p.friendship?.status === 'pending' && p.friendship.incoming && (
                <button className="btn-ghost" onClick={() => act(() => respondFriendRequest(p.id, true), 'You are now friends')}>✓ Accept friend request</button>
              )}
              {p.friendship?.status === 'pending' && !p.friendship.incoming && <span className="self-center text-sm text-slate-400">Friend request sent</span>}
              {p.friendship?.status === 'accepted' && (
                <button className="btn-ghost" onClick={() => confirm(`Remove ${p.username} from your friends?`) && act(() => removeFriend(p.id), 'Removed from friends')}>✓ Friends</button>
              )}
              <button className="text-sm text-slate-500 hover:text-red-400" onClick={() => setDialog('report')}>⚑ Report</button>
            </>
          )}
          {me && <Link to="/profile" className="btn-ghost">Edit profile</Link>}
        </div>
      </div>
      {msg && <p className="text-sm text-emerald-300">{msg}</p>}

      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {['bullet', 'blitz', 'rapid', 'classical', 'puzzle'].map((cat) => {
          const r = p.ratings.find((x) => x.category === cat)
          return (
            <div key={cat} className="card p-4">
              <p className="text-xs uppercase tracking-wide text-slate-500">{CATEGORY_ICON[cat]} {cat}</p>
              <p className="text-2xl font-bold">{r ? r.rating : '–'}{r && r.rd >= 150 ? <span className="text-sm text-slate-500">?</span> : null}</p>
              <p className="text-xs text-slate-500">{r ? `${r.games} ${cat === 'puzzle' ? 'puzzles' : 'games'}` : 'Not played'}</p>
            </div>
          )
        })}
        <div className="card p-4">
          <p className="text-xs uppercase tracking-wide text-slate-500">Online games</p>
          <p className="text-2xl font-bold">{p.stats.games}</p>
          <p className="text-xs text-slate-500">
            <span className="text-emerald-400">{p.stats.wins}W</span> · {p.stats.draws}D · <span className="text-red-400">{losses}L</span>
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[3fr_2fr]">
        <div className="card">
          <h2 className="mb-3 font-semibold">Recent games</h2>
          {games.length === 0 ? (
            <p className="text-sm text-slate-400">No finished online games yet.</p>
          ) : (
            <ul className="divide-y divide-slate-800 text-sm">
              {games.map((g) => {
                const white = g.white_id === p.id
                const won = (white && g.result === '1-0') || (!white && g.result === '0-1')
                const draw = g.result === '1/2-1/2'
                const opp = white ? g.black?.username : g.white?.username
                return (
                  <li key={g.id} className="flex items-center gap-3 py-2">
                    <span className={`w-12 font-semibold ${won ? 'text-emerald-400' : draw ? 'text-slate-300' : 'text-red-400'}`}>{won ? 'Won' : draw ? 'Draw' : 'Lost'}</span>
                    <span className="flex-1">
                      {white ? '♔' : '♚'} vs{' '}
                      {opp ? <Link to={`/u/${opp}`} className="hover:text-emerald-300">{opp}</Link> : 'Unknown'}
                      <span className="ml-2 text-xs text-slate-500">{g.time_control} · {g.rated ? 'rated' : 'casual'} · {g.termination}</span>
                    </span>
                    <Link to={`/chess/analysis?id=${g.id}`} className="text-xs text-emerald-400 hover:underline">Review</Link>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
        <div className="card">
          <h2 className="mb-3 font-semibold">Achievements ({p.achievements.length})</h2>
          <div className="flex flex-wrap gap-2">
            {p.achievements.length === 0 && <p className="text-sm text-slate-400">None yet.</p>}
            {p.achievements.map((k) => {
              const a = ACHIEVEMENTS.find((x) => x.key === k)
              return a ? (
                <span key={k} className="rounded-lg bg-slate-800 px-2 py-1 text-sm" title={a.description}>
                  {a.icon} {a.name}
                </span>
              ) : null
            })}
          </div>
          <p className="mt-3 text-xs text-slate-500">{p.puzzles_solved} puzzles solved</p>
        </div>
      </div>
      {dialog === 'challenge' && <ChallengeDialog opponent={{ id: p.id, username: p.username }} onClose={() => setDialog(null)} />}
      {dialog === 'report' && <ReportDialog player={{ id: p.id, username: p.username }} gameId={null} onClose={() => setDialog(null)} />}
    </div>
  )
}
