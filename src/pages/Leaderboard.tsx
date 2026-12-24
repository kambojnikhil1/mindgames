import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { isSupabaseConfigured } from '../lib/supabase'
import { formatTime, leaderboard, scoreLeaderboard, type BoardRow, type ScoreRow } from '../lib/social'
import { dailySeed } from '../games/sudoku/engine'

const BOARDS = [
  { key: 'blitz', label: '⚡ Blitz', kind: 'chess' },
  { key: 'rapid', label: '🐇 Rapid', kind: 'chess' },
  { key: 'bullet', label: '🚅 Bullet', kind: 'chess' },
  { key: 'classical', label: '🐢 Classical', kind: 'chess' },
  { key: 'puzzle', label: '🧩 Puzzles', kind: 'chess' },
  { key: 'sudoku', label: '🔢 Sudoku', kind: 'score' },
  { key: 'memory', label: '🧠 Memory', kind: 'score' },
] as const

const MODES: Record<'sudoku' | 'memory', { key: string; label: string }[]> = {
  sudoku: [
    { key: `daily-${dailySeed()}`, label: 'Today’s daily' },
    { key: 'easy', label: 'Easy' },
    { key: 'medium', label: 'Medium' },
    { key: 'hard', label: 'Hard' },
    { key: 'expert', label: 'Expert' },
  ],
  memory: [
    { key: '4x4', label: 'Easy (8 pairs)' },
    { key: '4x6', label: 'Medium (12 pairs)' },
    { key: '6x6', label: 'Hard (18 pairs)' },
  ],
}

const medal = (rank: number) => (rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : rank)

export default function Leaderboard() {
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  const board = BOARDS.find((b) => b.key === params.get('board')) ?? BOARDS[0]
  const friendsOnly = params.get('friends') === '1'
  const modes = board.kind === 'score' ? MODES[board.key as 'sudoku' | 'memory'] : []
  const mode = modes.find((m) => m.key === params.get('mode'))?.key ?? modes[0]?.key
  const [rows, setRows] = useState<BoardRow[] | ScoreRow[] | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!isSupabaseConfigured) return
    setRows(null)
    setError('')
    const p = board.kind === 'chess' ? leaderboard(board.key, friendsOnly) : scoreLeaderboard(board.key as 'sudoku' | 'memory', mode!)
    p.then(setRows).catch((e) => setError(e.message))
  }, [board.key, board.kind, friendsOnly, mode])

  const set = (next: Record<string, string | null>) => {
    const p = new URLSearchParams(params)
    for (const [k, v] of Object.entries(next)) {
      if (v === null) p.delete(k)
      else p.set(k, v)
    }
    setParams(p)
  }

  if (!isSupabaseConfigured) return <p className="card text-slate-400">Leaderboards need Supabase. See the README to connect it.</p>

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div>
        <h1 className="text-2xl font-bold">🏆 Leaderboards</h1>
        <p className="text-slate-400">
          {board.kind === 'chess'
            ? `Established ${board.key} ratings: at least ${board.key === 'puzzle' ? 20 : 5} ${board.key === 'puzzle' ? 'puzzles' : 'rated games'} and a settled rating.`
            : board.key === 'sudoku'
              ? 'Fastest solves (hints add 30 seconds each). Each player’s best time.'
              : 'Fewest moves to find every pair, then fastest time.'}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {BOARDS.map((b) => (
          <button
            key={b.key}
            onClick={() => set({ board: b.key, mode: null })}
            className={`rounded-lg border px-3 py-1.5 text-sm ${b.key === board.key ? 'border-emerald-500 bg-emerald-500/10' : 'border-slate-700 hover:border-slate-500'}`}
          >
            {b.label}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {modes.map((m) => (
          <button
            key={m.key}
            onClick={() => set({ mode: m.key })}
            className={`rounded-full px-3 py-1 text-xs ${m.key === mode ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}`}
          >
            {m.label}
          </button>
        ))}
        {board.kind === 'chess' && user && (
          <label className="flex items-center gap-2 text-sm text-slate-400">
            <input type="checkbox" className="accent-emerald-500" checked={friendsOnly} onChange={(e) => set({ friends: e.target.checked ? '1' : null })} />
            Friends only
          </label>
        )}
      </div>

      <div className="card overflow-x-auto p-0">
        {error ? (
          <p className="p-4 text-red-400">{error}</p>
        ) : rows === null ? (
          <p className="p-4 text-slate-400">Loading…</p>
        ) : rows.length === 0 ? (
          <p className="p-6 text-center text-slate-400">
            No one here yet.{' '}
            {board.kind === 'chess' ? (
              <Link to={board.key === 'puzzle' ? '/chess/puzzles' : '/chess/online'} className="text-emerald-400">Be the first!</Link>
            ) : (
              <Link to={`/${board.key}`} className="text-emerald-400">Play now</Link>
            )}
          </p>
        ) : (
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="w-14 px-4 py-2">#</th>
                <th className="px-4 py-2">Player</th>
                <th className="px-4 py-2 text-right">{board.kind === 'chess' ? 'Rating' : board.key === 'memory' ? 'Moves' : 'Time'}</th>
                <th className="px-4 py-2 text-right">{board.kind === 'chess' ? (board.key === 'puzzle' ? 'Puzzles' : 'Games') : board.key === 'memory' ? 'Time' : 'When'}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.user_id} className={`border-t border-slate-800 ${r.user_id === user?.id ? 'bg-emerald-500/10' : ''}`}>
                  <td className="px-4 py-2 font-semibold">{medal(r.rank)}</td>
                  <td className="px-4 py-2">
                    <Link to={`/u/${r.username}`} className="hover:text-emerald-300">{r.username}</Link>
                    {'online' in r && r.online && <span className="ml-2 inline-block h-2 w-2 rounded-full bg-emerald-400" title="Online" />}
                  </td>
                  {'rating' in r ? (
                    <>
                      <td className="px-4 py-2 text-right font-mono font-semibold">{r.rating}</td>
                      <td className="px-4 py-2 text-right text-slate-400">{r.games}</td>
                    </>
                  ) : board.key === 'memory' ? (
                    <>
                      <td className="px-4 py-2 text-right font-mono font-semibold">{r.score}</td>
                      <td className="px-4 py-2 text-right text-slate-400">{formatTime(r.time_ms)}</td>
                    </>
                  ) : (
                    <>
                      <td className="px-4 py-2 text-right font-mono font-semibold">{formatTime(r.time_ms)}</td>
                      <td className="px-4 py-2 text-right text-slate-400">{new Date(r.created_at).toLocaleDateString()}</td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
