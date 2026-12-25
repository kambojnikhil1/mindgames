import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { isSupabaseConfigured } from '../lib/supabase'
import { formatTime, leaderboard, scoreLeaderboard, type BoardRow, type ScoreRow } from '../lib/social'
import { LIVE_GAMES, getGame } from '../platform/registry'

const GAMES = LIVE_GAMES.filter((g) => g.leaderboard)
const medal = (rank: number) => (rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : rank)

const BotBadge = () => <span className="ml-1 inline-block whitespace-nowrap rounded-full border border-slate-600 bg-slate-800 px-2 py-px text-[11px] font-semibold text-slate-300" title="Computer player">🤖 Bot</span>

export default function Leaderboard() {
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  // Old links used ?board=sudoku; chess boards were ?board=blitz.
  const legacy = params.get('board')
  const game = getGame(params.get('game') ?? (legacy && getGame(legacy) ? legacy : '')) ?? GAMES[0]
  const lb = game?.leaderboard
  const boards = lb?.kind === 'rating' ? lb.boards : lb?.modes() ?? []
  const boardKey = boards.find((b) => b.key === (params.get('mode') ?? params.get('board')))?.key ?? boards[0]?.key
  const friendsOnly = params.get('friends') === '1'
  const [rows, setRows] = useState<BoardRow[] | ScoreRow[] | null>(null)
  const [error, setError] = useState('')
  const [bots, setBots] = useState(true)

  useEffect(() => {
    if (!isSupabaseConfigured || !lb || !boardKey) return
    setRows(null)
    setError('')
    const p = lb.kind === 'rating' ? leaderboard(boardKey, friendsOnly, game.key) : scoreLeaderboard(game.key, boardKey, lb.rank === 'score_desc')
    p.then(setRows).catch((e) => setError(e.message))
  }, [game?.key, lb, boardKey, friendsOnly])

  const set = (next: Record<string, string | null>) => {
    const p = new URLSearchParams(params)
    p.delete('board')
    for (const [k, v] of Object.entries(next)) {
      if (v === null) p.delete(k)
      else p.set(k, v)
    }
    setParams(p)
  }

  if (!isSupabaseConfigured) return <p className="card text-slate-400">Leaderboards need Supabase. See the README to connect it.</p>
  if (!game || !lb) return <p className="card text-slate-400">No leaderboards yet.</p>

  const isBot = (r: BoardRow | ScoreRow) => 'is_bot' in r && !!r.is_bot
  const shown = (rows ?? []).filter((r) => bots || !isBot(r))
  const note = lb.kind === 'rating' ? lb.note?.(boardKey) : lb.note
  const playPath = lb.kind === 'rating' ? (lb.playPath?.(boardKey) ?? game.path) : game.path
  const scoreCol = lb.kind === 'rating' ? 'Rating' : lb.rank === 'time' ? 'Time' : (lb.scoreLabel ?? 'Score')
  const secondCol = lb.kind === 'rating' ? (boardKey === 'puzzle' ? 'Puzzles' : 'Games') : lb.rank === 'time' ? 'When' : 'Time'

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div>
        <h1 className="text-2xl font-bold">🏆 Leaderboards</h1>
        {note && <p className="text-slate-400">{note}</p>}
      </div>
      <label className="flex items-center gap-2 text-sm sm:hidden">
        <span className="text-slate-400">Game</span>
        <select className="input" value={game.key} onChange={(e) => set({ game: e.target.value, mode: null })}>
          {GAMES.map((g) => <option key={g.key} value={g.key}>{g.emoji} {g.name}</option>)}
        </select>
      </label>
      <div className="hidden flex-wrap gap-2 sm:flex">
        {GAMES.map((g) => (
          <button
            key={g.key}
            onClick={() => set({ game: g.key, mode: null })}
            className={`rounded-lg border px-3 py-1.5 text-sm ${g.key === game.key ? 'border-emerald-500 bg-emerald-500/10' : 'border-slate-700 hover:border-slate-500'}`}
          >
            {g.emoji} {g.name}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {boards.map((m) => (
          <button
            key={m.key}
            onClick={() => set({ mode: m.key })}
            className={`rounded-full px-3 py-1 text-xs ${m.key === boardKey ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}`}
          >
            {m.label}
          </button>
        ))}
        {lb.kind === 'rating' && user && (
          <label className="flex items-center gap-2 text-sm text-slate-400">
            <input type="checkbox" className="accent-emerald-500" checked={friendsOnly} onChange={(e) => set({ friends: e.target.checked ? '1' : null })} />
            Friends only
          </label>
        )}
      </div>

      {rows?.some(isBot) && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-400">
          <span><BotBadge /> are computer players: targets to beat. Only people are ranked.</span>
          <label className="flex items-center gap-2"><input type="checkbox" className="accent-emerald-500" checked={bots} onChange={(e) => setBots(e.target.checked)} /> Show bots</label>
        </div>
      )}

      <div className="card overflow-x-auto p-0">
        {error ? (
          <p className="p-4 text-red-400">{error}</p>
        ) : rows === null ? (
          <p className="p-4 text-slate-400">Loading…</p>
        ) : shown.length === 0 ? (
          <p className="p-6 text-center text-slate-400">
            No one here yet. <Link to={playPath} className="text-emerald-400">Be the first!</Link>
          </p>
        ) : (
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="w-14 px-4 py-2">#</th>
                <th className="px-4 py-2">Player</th>
                <th className="px-4 py-2 text-right">{scoreCol}</th>
                <th className="px-4 py-2 text-right">{secondCol}</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.user_id} className={`border-t border-slate-800 ${r.user_id === user?.id ? 'bg-emerald-500/10' : isBot(r) ? 'text-slate-400' : ''}`}>
                  <td className="px-4 py-2 font-semibold">{r.rank === null ? <span title="Computer player, not ranked">–</span> : medal(r.rank)}</td>
                  <td className="px-4 py-2">
                    {isBot(r) ? <>{r.username} <BotBadge /></> : <Link to={`/u/${r.username}`} className="hover:text-emerald-300">{r.username}</Link>}
                    {'online' in r && r.online && <span className="ml-2 inline-block h-2 w-2 rounded-full bg-emerald-400" title="Online" />}
                  </td>
                  {'rating' in r ? (
                    <>
                      <td className="px-4 py-2 text-right font-mono font-semibold">{r.rating}</td>
                      <td className="px-4 py-2 text-right text-slate-400">{r.games}</td>
                    </>
                  ) : lb.kind === 'score' && lb.rank !== 'time' ? (
                    <>
                      <td className="px-4 py-2 text-right font-mono font-semibold">{r.score}</td>
                      <td className="px-4 py-2 text-right text-slate-400">{formatTime(r.time_ms)}</td>
                    </>
                  ) : (
                    <>
                      <td className="px-4 py-2 text-right font-mono font-semibold">{formatTime(r.time_ms)}</td>
                      <td className="px-4 py-2 text-right text-slate-400">{isBot(r) ? '' : new Date(r.created_at).toLocaleDateString()}</td>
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
