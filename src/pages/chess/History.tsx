import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { listGames, type SavedGame } from '../../chess/games'
import { AI_LEVELS } from '../../chess/engine'
import { useAuth } from '../../lib/auth'

function outcome(g: SavedGame): 'win' | 'loss' | 'draw' | 'unfinished' {
  if (g.result === '1/2-1/2') return 'draw'
  if (g.result === '*') return 'unfinished'
  const whiteWon = g.result === '1-0'
  return whiteWon === (g.user_color === 'w') ? 'win' : 'loss'
}

const BADGE = {
  win: 'bg-emerald-500/20 text-emerald-300',
  loss: 'bg-red-500/20 text-red-300',
  draw: 'bg-slate-500/20 text-slate-300',
  unfinished: 'bg-slate-700 text-slate-400',
}

export default function History() {
  const { user, loading } = useAuth()
  const [games, setGames] = useState<SavedGame[] | null>(null)
  const [filter, setFilter] = useState<'all' | 'win' | 'loss' | 'draw'>('all')

  useEffect(() => {
    if (loading) return
    listGames(user?.id ?? null).then(setGames)
  }, [user, loading])

  const shown = games?.filter((g) => filter === 'all' || outcome(g) === filter) ?? []
  const stats = games ? { win: 0, loss: 0, draw: 0, ...Object.fromEntries((['win', 'loss', 'draw'] as const).map((k) => [k, games.filter((g) => outcome(g) === k).length])) } : null

  return (
    <div>
      <h1 className="mb-1 text-2xl font-bold">My games</h1>
      <p className="mb-6 text-slate-400">
        {user ? 'Saved to your account.' : 'Saved in this browser. Sign in to keep your games on every device.'}
      </p>
      {stats && (
        <div className="mb-4 flex flex-wrap gap-2">
          {(['all', 'win', 'loss', 'draw'] as const).map((f) => (
            <button key={f} onClick={() => setFilter(f)} className={`btn ${filter === f ? 'bg-emerald-500 text-slate-950' : 'btn-ghost'}`}>
              {f === 'all' ? `All (${games!.length})` : `${f[0].toUpperCase() + f.slice(1)}s (${stats[f]})`}
            </button>
          ))}
        </div>
      )}
      {!games && <p className="text-slate-400">Loading…</p>}
      {games && shown.length === 0 && (
        <div className="card text-center">
          <p className="mb-3 text-slate-400">No games yet.</p>
          <Link to="/chess/play" className="btn-primary">Play your first game</Link>
        </div>
      )}
      <div className="space-y-2">
        {shown.map((g) => {
          const o = outcome(g)
          const lvl = AI_LEVELS.find((l) => l.id === g.ai_level)
          const acc = g.user_color === 'w' ? g.accuracy_white : g.accuracy_black
          const moves = g.pgn.replace(/\[[^\]]*\]/g, '').match(/\d+\.(?!\.)/g)?.length ?? 0
          return (
            <Link key={g.id} to={`/chess/analysis?id=${g.id}`} className="card flex items-center justify-between gap-4 p-4 transition hover:border-emerald-500/60">
              <div className="flex items-center gap-3">
                <span className={`rounded px-2 py-1 text-xs font-semibold uppercase ${BADGE[o]}`}>{o}</span>
                <div>
                  <div className="text-sm font-medium">
                    {g.user_color === 'w' ? '♔' : '♚'} vs {g.opponent_type === 'ai' ? `Stockfish ${lvl?.name ?? ''}` : (g.opponent_name ?? 'Opponent')}
                    {g.opponent_type === 'human' && <span className="ml-2 text-xs text-slate-400">{g.time_control ?? 'Unlimited'} · {g.rated ? 'rated' : 'casual'}</span>}
                  </div>
                  <div className="text-xs text-slate-400">
                    {new Date(g.created_at).toLocaleString()} · {g.termination} · {moves} moves
                  </div>
                </div>
              </div>
              <div className="text-right text-sm">
                {acc != null ? <span className="font-semibold">{acc}%</span> : <span className="text-xs text-emerald-400">Review →</span>}
              </div>
            </Link>
          )
        })}
      </div>
    </div>
  )
}
