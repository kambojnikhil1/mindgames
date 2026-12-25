import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Chess } from 'chess.js'
import Board from '../core/Board'
import { Captured, MoveList } from '../core/widgets'
import { playMoveSound, sounds } from '../../../lib/sound'
import { useAuth } from '../../../lib/auth'
import { checkAchievements } from '../../../lib/training'
import ReportDialog from '../../../components/ReportDialog'
import Celebrate from '../../../components/Celebrate'
import {
  abortGame,
  acceptChallenge,
  claimAbandoned,
  claimTimeout,
  createRematch,
  declineChallenge,
  displayName,
  getLiveGame,
  heartbeat,
  joinPresence,
  offerDraw,
  offerTakeback,
  resignGame,
  respondDraw,
  respondTakeback,
  sendMove,
  serverOffset,
  watch,
  type LiveGame,
} from '../core/online'
import { supabase } from '../../../lib/supabase'

const ABANDON_MS = 60_000

function fmtClock(ms: number | null) {
  if (ms === null) return '∞'
  const t = Math.max(0, ms)
  const m = Math.floor(t / 60000)
  const s = Math.floor((t % 60000) / 1000)
  if (t < 10000) return `${m}:${String(s).padStart(2, '0')}.${Math.floor((t % 1000) / 100)}`
  return `${m}:${String(s).padStart(2, '0')}`
}

export default function LiveGamePage() {
  const { id = '' } = useParams()
  const { user, loading } = useAuth()
  const navigate = useNavigate()
  const [game, setGame] = useState<LiveGame | null | undefined>(undefined)
  const [optimistic, setOptimistic] = useState<{ pgn: string; ply: number } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [offset, setOffset] = useState(0)
  const [now, setNow] = useState(Date.now())
  const [online, setOnline] = useState<Set<string>>(new Set())
  const [orientation, setOrientation] = useState<'white' | 'black' | null>(null)
  const [viewPly, setViewPly] = useState<number | null>(null)
  const [rematch, setRematch] = useState<{ incoming?: string; outgoing?: string } | null>(null)
  const [arenaReturn, setArenaReturn] = useState<number | null>(null)
  const [reporting, setReporting] = useState(false)
  const prevPly = useRef<number | null>(null)
  const prevStatus = useRef<string | null>(null)

  const refresh = useCallback(() => getLiveGame(id).then(setGame), [id])

  // Load + live updates. Realtime may omit large unchanged columns, so refetch the row.
  useEffect(() => {
    if (loading) return
    refresh()
    serverOffset().then(setOffset)
    return watch('game', 'games', `id=eq.${id}`, () => refresh())
  }, [id, loading, refresh])

  const me: 'w' | 'b' | null = game && user ? (user.id === game.white_id ? 'w' : user.id === game.black_id ? 'b' : null) : null
  const active = game?.status === 'active'

  // Presence + heartbeat (server uses heartbeats to judge abandonment).
  useEffect(() => {
    if (!user || !me || !active) return
    const leave = joinPresence(id, user.id, setOnline)
    heartbeat(id).catch(() => undefined)
    const t = setInterval(() => heartbeat(id).catch(() => undefined), 15000)
    return () => {
      leave()
      clearInterval(t)
    }
  }, [id, user, me, active])

  // Ticking clock
  useEffect(() => {
    if (!active) return
    const t = setInterval(() => setNow(Date.now()), 100)
    return () => clearInterval(t)
  }, [active])

  // Sounds and resetting optimistic state when the server catches up
  useEffect(() => {
    if (!game) return
    if (optimistic && game.ply >= optimistic.ply) setOptimistic(null)
    if (prevPly.current !== null && game.ply > prevPly.current) {
      const c = new Chess()
      c.loadPgn(game.pgn)
      const last = c.history({ verbose: true }).at(-1)
      // Our own move already played a sound when we made it.
      if (last && last.color !== me) playMoveSound(last)
    }
    if (prevStatus.current === 'active' && game.status !== 'active') {
      sounds.end()
      if (me && user) checkAchievements(user.id)
      // Arena: head back for the next pairing automatically.
      if (me && game.tournament_id && game.status === 'finished') setArenaReturn(Date.now() + 5000)
    }
    prevPly.current = game.ply
    prevStatus.current = game.status
  }, [game]) // eslint-disable-line react-hooks/exhaustive-deps

  // Arena games: return to the tournament for the next pairing.
  useEffect(() => {
    if (!arenaReturn || !game?.tournament_id) return
    const tid = game.tournament_id
    const t = setInterval(() => {
      setNow(Date.now())
      if (Date.now() >= arenaReturn) navigate(`/chess/tournaments/${tid}`)
    }, 250)
    return () => clearInterval(t)
  }, [arenaReturn, game?.tournament_id, navigate])

  // Rematch offers
  useEffect(() => {
    if (!game || active || !user || !me || !supabase) return
    const check = async () => {
      const { data } = await supabase!
        .from('challenges')
        .select('id, challenger_id, status, game_id')
        .eq('rematch_of', game.id)
        .order('created_at', { ascending: false })
      const rows = (data ?? []) as { id: string; challenger_id: string; status: string; game_id: string | null }[]
      const started = rows.find((r) => r.status === 'accepted' && r.game_id)
      if (started) {
        navigate(`/chess/game/${started.game_id}`)
        return
      }
      const openRows = rows.filter((r) => r.status === 'open')
      setRematch({
        incoming: openRows.find((r) => r.challenger_id !== user.id)?.id,
        outgoing: openRows.find((r) => r.challenger_id === user.id)?.id,
      })
    }
    check()
    return watch('rematch', 'challenges', `rematch_of=eq.${game.id}`, check)
  }, [game?.id, active, user, me, navigate]) // eslint-disable-line react-hooks/exhaustive-deps

  const pgn = optimistic?.pgn ?? game?.pgn ?? ''
  const { history, fen } = useMemo(() => {
    const c = new Chess()
    if (pgn) c.loadPgn(pgn)
    return { history: c.history({ verbose: true }), fen: c.fen() }
  }, [pgn])

  // Clocks: the side to move loses time since last_move_at (server time).
  const clocks = useMemo(() => {
    if (!game || game.initial_ms === null) return { w: null, b: null }
    let w = game.white_ms
    let b = game.black_ms
    if (active && game.ply >= 2 && game.last_move_at) {
      const elapsed = now + offset - new Date(game.last_move_at).getTime()
      if (game.turn === 'w') w = (w ?? 0) - elapsed
      else b = (b ?? 0) - elapsed
    }
    return { w, b }
  }, [game, now, offset, active])

  // Ask the server to end the game when a clock hits zero.
  const flagSent = useRef(false)
  useEffect(() => {
    if (!game || !active || !me) return
    const runningOut = (game.turn === 'w' ? clocks.w : clocks.b) ?? 1
    const firstMoveStale = game.ply < 2 && game.last_move_at && now + offset - new Date(game.last_move_at).getTime() > 46000
    if ((runningOut <= 0 || firstMoveStale) && !flagSent.current) {
      flagSent.current = true
      claimTimeout(game.id)
        .then(() => refresh())
        .finally(() => setTimeout(() => (flagSent.current = false), 2000))
    }
  }, [clocks, game, active, me, now, offset, refresh])

  if (game === undefined) return <p className="text-slate-400">Loading game…</p>
  if (game === null) {
    return (
      <div className="card mx-auto max-w-md text-center">
        <p className="mb-3">Game not found, or you don’t have access to it.</p>
        <Link to="/chess/online" className="btn-primary">Play online</Link>
      </div>
    )
  }

  const flip = orientation ?? (me === 'b' ? 'black' : 'white')
  const topColor: 'w' | 'b' = flip === 'white' ? 'b' : 'w'
  const bottomColor: 'w' | 'b' = flip === 'white' ? 'w' : 'b'
  const turn = optimistic ? (optimistic.ply % 2 === 0 ? 'w' : 'b') : game.turn
  const myTurn = active && me === turn && !optimistic
  const opp = me === 'w' ? game.black_id : game.white_id
  const oppSeen = me === 'w' ? game.black_seen_at : game.white_seen_at
  const oppOnline = online.has(opp)
  const oppGoneMs = oppSeen ? now + offset - new Date(oppSeen).getTime() : now + offset - new Date(game.created_at).getTime()
  const canClaimWin = active && me && !oppOnline && oppGoneMs > ABANDON_MS
  const last = history.at(-1)

  const onMove = (mv: { from: string; to: string; promotion?: string }) => {
    if (!myTurn || viewPly !== null) return false
    const c = new Chess()
    if (game.pgn) c.loadPgn(game.pgn)
    let m
    try {
      m = c.move(mv)
    } catch {
      return false
    }
    playMoveSound(m)
    const ply = game.ply + 1
    setOptimistic({ pgn: c.pgn(), ply })
    setError(null)
    sendMove(game.id, m.from + m.to + (m.promotion ?? ''), ply).then((res) => {
      if (!res.ok) {
        setError(res.error ?? 'Move rejected')
        setOptimistic(null)
      }
      refresh()
    })
    return true
  }

  const act = (fn: () => Promise<unknown>) => () => {
    setError(null)
    fn()
      .then(() => refresh())
      .catch((e: Error) => setError(e.message))
  }

  const player = (c: 'w' | 'b') => {
    const p = c === 'w' ? game.white : game.black
    const pid = c === 'w' ? game.white_id : game.black_id
    const rating = c === 'w' ? game.white_rating : game.black_rating
    const diff = c === 'w' ? game.white_rating_diff : game.black_rating_diff
    const clock = c === 'w' ? clocks.w : clocks.b
    const running = active && turn === c && game.ply >= 2
    const isOnline = pid === user?.id || online.has(pid)
    return (
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${active ? (isOnline ? 'bg-emerald-400' : 'bg-slate-600') : 'bg-transparent'}`} title={isOnline ? 'Online' : 'Offline'} />
          <span className="truncate text-sm font-medium">{displayName(p, pid)}</span>
          {game.rated && (
            <span className="text-xs text-slate-400">
              {rating ?? '1500?'}
              {diff != null && <span className={diff >= 0 ? 'text-emerald-400' : 'text-red-400'}> {diff >= 0 ? '+' : ''}{diff}</span>}
            </span>
          )}
          <Captured fen={fen} color={c} />
        </div>
        <div
          className={`rounded-lg px-3 py-1 font-mono text-xl tabular-nums ${
            running ? (clock !== null && clock < 20000 ? 'bg-red-600 text-white' : 'bg-slate-100 text-slate-900') : 'bg-slate-800 text-slate-400'
          }`}
        >
          {fmtClock(clock)}
        </div>
      </div>
    )
  }

  const resultText = () => {
    if (game.status === 'aborted') return 'Game aborted'
    if (game.result === '1/2-1/2') return `Draw · ${game.termination}`
    const winner = game.result === '1-0' ? 'w' : 'b'
    const who = me ? (winner === me ? 'You won' : 'You lost') : `${winner === 'w' ? 'White' : 'Black'} won`
    return `${who} · by ${game.termination}`
  }

  const shownFen = viewPly === null ? fen : (() => {
    const c = new Chess()
    for (const m of history.slice(0, viewPly)) c.move(m.san)
    return c.fen()
  })()
  const ply = viewPly ?? history.length

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,560px)_1fr]">
      <div className="space-y-2">
        {player(topColor)}
        <Board
          fen={shownFen}
          orientation={flip}
          movableColor={myTurn && viewPly === null ? me : null}
          lastMove={viewPly === null && last ? { from: last.from, to: last.to } : null}
          onMove={onMove}
        />
        {player(bottomColor)}
      </div>

      <div className="space-y-4">
        <div className="card">
          <div className="flex items-center justify-between text-sm text-slate-400">
            <span>
              {game.time_control ?? 'Unlimited'} · {game.rated ? `Rated ${game.rating_category}` : 'Casual'}
            </span>
            {!me && <span className="rounded bg-slate-800 px-2 py-0.5 text-xs">Spectating</span>}
          </div>
          {active && me && (
            <p className={`mt-2 text-lg font-semibold ${myTurn ? 'text-emerald-300' : 'text-slate-300'}`}>
              {game.ply < 2 && myTurn ? 'Your move: make your first move to start the clock' : myTurn ? 'Your move' : 'Waiting for opponent…'}
            </p>
          )}
          {!active && <p className="mt-2 text-lg font-semibold">{resultText()}</p>}
          <Celebrate when={!active && !!me && game.status === 'finished' && ((game.result === '1-0' && me === 'w') || (game.result === '0-1' && me === 'b'))} />
          {error && <p className="mt-2 text-sm text-red-400">{error}</p>}
        </div>

        {active && me && game.draw_offer && game.draw_offer !== me && (
          <div className="card flex items-center justify-between border-sky-500/50">
            <span className="text-sm">🤝 Your opponent offers a draw</span>
            <div className="flex gap-2">
              <button className="btn-primary px-3 py-1.5" onClick={act(() => respondDraw(game.id, true))}>Accept</button>
              <button className="btn-ghost px-3 py-1.5" onClick={act(() => respondDraw(game.id, false))}>Decline</button>
            </div>
          </div>
        )}
        {active && me && game.takeback_offer && game.takeback_offer !== me && (
          <div className="card flex items-center justify-between border-amber-500/50">
            <span className="text-sm">↶ Your opponent asks to take back a move</span>
            <div className="flex gap-2">
              <button className="btn-primary px-3 py-1.5" onClick={act(() => respondTakeback(game.id, true))}>Allow</button>
              <button className="btn-ghost px-3 py-1.5" onClick={act(() => respondTakeback(game.id, false))}>Decline</button>
            </div>
          </div>
        )}
        {canClaimWin && (
          <div className="card flex items-center justify-between border-red-500/50">
            <span className="text-sm">Your opponent left the game.</span>
            <button className="btn-primary px-3 py-1.5" onClick={act(() => claimAbandoned(game.id))}>
              {game.ply < 2 ? 'Abort game' : 'Claim victory'}
            </button>
          </div>
        )}

        <div className="card space-y-3">
          <MoveList sans={history.map((m) => m.san)} current={ply} onSelect={(p) => setViewPly(p === history.length ? null : p)} />
          <div className="flex gap-1">
            <button className="btn-ghost flex-1" onClick={() => setViewPly(0)} disabled={ply === 0}>⏮</button>
            <button className="btn-ghost flex-1" onClick={() => setViewPly(Math.max(0, ply - 1))} disabled={ply === 0}>◀</button>
            <button className="btn-ghost flex-1" onClick={() => setViewPly(ply + 1 >= history.length ? null : ply + 1)} disabled={viewPly === null}>▶</button>
            <button className="btn-ghost flex-1" onClick={() => setViewPly(null)} disabled={viewPly === null}>⏭</button>
          </div>
        </div>

        <div className="card flex flex-wrap gap-2">
          {active && me && (
            game.ply < 2 ? (
              <button className="btn-ghost" onClick={act(() => abortGame(game.id))}>✕ Abort</button>
            ) : (
              <>
                <button className="btn-ghost" onClick={act(() => offerDraw(game.id))} disabled={game.draw_offer === me}>
                  {game.draw_offer === me ? 'Draw offered…' : '½ Offer draw'}
                </button>
                <button className="btn-ghost" onClick={act(() => offerTakeback(game.id))} disabled={game.takeback_offer === me}>
                  {game.takeback_offer === me ? 'Takeback asked…' : '↶ Takeback'}
                </button>
                <button
                  className="btn-ghost text-red-300"
                  onClick={() => {
                    if (confirm('Resign this game?')) act(() => resignGame(game.id))()
                  }}
                >
                  ⚑ Resign
                </button>
              </>
            )
          )}
          <button className="btn-ghost" onClick={() => setOrientation(flip === 'white' ? 'black' : 'white')}>⇅ Flip</button>
          {!active && (
            <>
              {game.status === 'finished' && (
                <button className="btn-primary" onClick={() => navigate(`/chess/analysis?id=${game.id}`, { state: { pgn: game.pgn } })}>🔍 Review game</button>
              )}
              {me && game.tournament_id && (
                <Link to={`/chess/tournaments/${game.tournament_id}`} className="btn-primary">
                  🏟️ Back to tournament{arenaReturn ? ` (${Math.max(0, Math.ceil((arenaReturn - now) / 1000))})` : ''}
                </Link>
              )}
              {me && !game.tournament_id &&
                (rematch?.incoming ? (
                  <>
                    <button className="btn-primary" onClick={act(async () => navigate(`/chess/game/${await acceptChallenge(rematch.incoming!)}`))}>
                      ✓ Accept rematch
                    </button>
                    <button className="btn-ghost" onClick={act(() => declineChallenge(rematch.incoming!))}>Decline</button>
                  </>
                ) : rematch?.outgoing ? (
                  <button className="btn-ghost" disabled>Rematch offered…</button>
                ) : (
                  <button
                    className="btn-ghost"
                    onClick={act(async () => {
                      const r = await createRematch(game.id)
                      if (r.game_id) navigate(`/chess/game/${r.game_id}`)
                    })}
                  >
                    ↻ Rematch
                  </button>
                ))}
              {!game.tournament_id && <Link to="/chess/online" className="btn-ghost">New opponent</Link>}
            </>
          )}
          {me && (game.white_id && game.black_id) && (
            <button className="text-sm text-slate-500 hover:text-red-400" onClick={() => setReporting(true)}>⚑ Report opponent</button>
          )}
        </div>
      </div>
      {reporting && me && (
        <ReportDialog
          player={{ id: me === 'w' ? game.black_id : game.white_id, username: displayName(me === 'w' ? game.black : game.white) }}
          gameId={game.id}
          onClose={() => setReporting(false)}
        />
      )}
    </div>
  )
}
