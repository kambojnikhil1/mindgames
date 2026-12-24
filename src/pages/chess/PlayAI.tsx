import { useChessPrefs } from '../../games/chess/prefs'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Chess } from 'chess.js'
import Board, { type BoardArrow } from '../../chess/Board'
import { AI_LEVELS, getEngine } from '../../chess/engine'
import { Captured, EvalBar, MoveBadge, MoveList, WinGraph } from '../../chess/widgets'
import { useLiveCoach } from '../../chess/coach'
import { CLASS_STYLE } from '../../chess/analysis'
import { useTheme } from '../../lib/theme'
import { playMoveSound, sounds } from '../../chess/sound'
import { saveGame } from '../../chess/games'
import { useAuth } from '../../lib/auth'
import Celebrate from '../../components/Celebrate'

type ColorChoice = 'w' | 'b' | 'random'

interface Settings {
  id: number
  level: number
  color: 'w' | 'b'
  practice: boolean
}

function gameOverReason(c: Chess): string | null {
  if (c.isCheckmate()) return 'checkmate'
  if (c.isStalemate()) return 'stalemate'
  if (c.isThreefoldRepetition()) return 'threefold repetition'
  if (c.isInsufficientMaterial()) return 'insufficient material'
  if (c.isDraw()) return '50-move rule'
  return null
}

export default function PlayAI() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [setup, setSetup] = useState<{ level: number; color: ColorChoice; practice: boolean }>(() => {
    const saved = localStorage.getItem('mindgames.chess.aiSetup')
    return saved ? JSON.parse(saved) : { level: 3, color: 'w', practice: true }
  })
  const [settings, setSettings] = useState<Settings | null>(null)

  const start = () => {
    localStorage.setItem('mindgames.chess.aiSetup', JSON.stringify(setup))
    const color = setup.color === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : setup.color
    setSettings({ id: Date.now(), level: setup.level, color, practice: setup.practice })
  }

  if (!settings) {
    return (
      <div className="mx-auto max-w-xl">
        <h1 className="mb-1 text-2xl font-bold">Play vs Computer</h1>
        <p className="mb-6 text-slate-400">Pick a level a little above yours. Practice mode lets you undo and ask for hints.</p>
        <div className="card space-y-6">
          <div>
            <p className="mb-2 text-sm font-medium text-slate-300">Strength</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {AI_LEVELS.map((l) => (
                <button
                  key={l.id}
                  onClick={() => setSetup({ ...setup, level: l.id })}
                  className={`rounded-lg border px-3 py-2 text-left transition ${setup.level === l.id ? 'border-emerald-500 bg-emerald-500/10' : 'border-slate-700 hover:border-slate-500'}`}
                >
                  <div className="text-sm font-semibold">{l.name}</div>
                  <div className="text-xs text-slate-400">{l.approxElo}</div>
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-2 text-sm font-medium text-slate-300">Play as</p>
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
                  onClick={() => setSetup({ ...setup, color: c })}
                  className={`flex-1 rounded-lg border px-3 py-2 text-sm transition ${setup.color === c ? 'border-emerald-500 bg-emerald-500/10' : 'border-slate-700 hover:border-slate-500'}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <label className="flex cursor-pointer items-center gap-3">
            <input
              type="checkbox"
              checked={setup.practice}
              onChange={(e) => setSetup({ ...setup, practice: e.target.checked })}
              className="h-4 w-4 accent-emerald-500"
            />
            <span className="text-sm">
              Practice mode <span className="text-slate-400">(undo, hints, threat warnings)</span>
            </span>
          </label>
          <button className="btn-primary w-full py-3 text-base" onClick={start}>
            Start game
          </button>
        </div>
      </div>
    )
  }

  return (
    <GameView
      key={settings.id}
      settings={settings}
      userId={user?.id ?? null}
      onNewGame={() => setSettings(null)}
      onAnalyze={(pgn, id) => navigate(`/chess/analysis${id ? `?id=${id}` : ''}`, { state: { pgn } })}
    />
  )
}

function GameView({
  settings,
  userId,
  onNewGame,
  onAnalyze,
}: {
  settings: Settings
  userId: string | null
  onNewGame: () => void
  onAnalyze: (pgn: string, id: string | null) => void
}) {
  const level = AI_LEVELS.find((l) => l.id === settings.level)!
  const [chessPrefs] = useChessPrefs()
  const gameRef = useRef(new Chess())
  const [fen, setFen] = useState(gameRef.current.fen())
  const [orientation, setOrientation] = useState<'white' | 'black'>(settings.color === 'w' ? 'white' : 'black')
  const [thinking, setThinking] = useState(false)
  const [hint, setHint] = useState<BoardArrow | null>(null)
  const [threat, setThreat] = useState<BoardArrow | null>(null)
  const [result, setResult] = useState<{ result: '1-0' | '0-1' | '1/2-1/2'; reason: string } | null>(null)
  const [savedId, setSavedId] = useState<string | null>(null)
  const [viewPly, setViewPlyRaw] = useState<number | null>(null) // null = live position
  const [pinned, setPinned] = useState<number | null>(null) // move the coach keeps explaining while browsing
  const setViewPly = (p: number | null) => {
    setPinned(null)
    setViewPlyRaw(p)
  }
  const token = useRef(0) // invalidates engine replies after undo / new game

  const game = gameRef.current
  const history = useMemo(() => game.history({ verbose: true }), [fen]) // eslint-disable-line react-hooks/exhaustive-deps
  const userTurn = game.turn() === settings.color && !result
  const { prefs, setPrefs } = useTheme()
  const coachOn = prefs.liveCoach
  const coach = useLiveCoach(history, coachOn)

  const finish = (res: '1-0' | '0-1' | '1/2-1/2', reason: string) => {
    setResult({ result: res, reason })
    sounds.end()
    game.setHeader('Event', 'MindGames vs Computer')
    game.setHeader('White', settings.color === 'w' ? 'You' : `Stockfish ${level.name}`)
    game.setHeader('Black', settings.color === 'b' ? 'You' : `Stockfish ${level.name}`)
    game.setHeader('Date', new Date().toISOString().slice(0, 10).replace(/-/g, '.'))
    game.setHeader('Result', res)
    saveGame(
      {
        opponent_type: 'ai',
        ai_level: level.id,
        user_color: settings.color,
        result: res,
        termination: reason,
        pgn: game.pgn(),
      },
      userId,
    ).then(setSavedId)
  }

  const afterMove = () => {
    setFen(game.fen())
    setHint(null)
    setThreat(null)
    setViewPly(null)
    const reason = gameOverReason(game)
    if (reason) {
      const res = reason === 'checkmate' ? (game.turn() === 'w' ? '0-1' : '1-0') : '1/2-1/2'
      finish(res, reason)
    }
  }

  // Engine replies when it's its turn.
  useEffect(() => {
    if (result || game.turn() === settings.color) return
    const myToken = ++token.current
    setThinking(true)
    const started = Date.now()
    getEngine()
      .bestMove(game.fen(), level)
      .then((uci) => {
        // Wait at least the chosen delay so you can see your own move land first.
        const wait = Math.max(0, chessPrefs.replyDelay - (Date.now() - started))
        setTimeout(() => {
          if (myToken !== token.current || !uci) return
          const m = game.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
          playMoveSound(m)
          setThinking(false)
          afterMove()
        }, wait)
      })
  }, [fen, result]) // eslint-disable-line react-hooks/exhaustive-deps

  // Practice mode: show what the opponent threatens (their best move if they could move again).
  useEffect(() => {
    if (!settings.practice || !userTurn || game.inCheck()) return
    const parts = game.fen().split(' ')
    parts[1] = parts[1] === 'w' ? 'b' : 'w'
    parts[3] = '-'
    const nullMoveFen = parts.join(' ')
    const myToken = token.current
    getEngine()
      .evaluate(nullMoveFen, { depth: 8 })
      .then((e) => {
        if (myToken !== token.current || !e.bestMove) return
        try {
          const c = new Chess(nullMoveFen)
          const m = c.move({ from: e.bestMove.slice(0, 2), to: e.bestMove.slice(2, 4), promotion: e.bestMove[4] })
          if (m.captured || m.san.includes('+')) setThreat({ from: m.from, to: m.to, color: 'rgba(239,68,68,0.75)' })
        } catch {
          /* null-move position may be illegal; skip */
        }
      })
  }, [fen]) // eslint-disable-line react-hooks/exhaustive-deps

  const onMove = (mv: { from: string; to: string; promotion?: string }) => {
    if (!userTurn || viewPly !== null) return false
    try {
      const m = game.move(mv)
      playMoveSound(m)
      afterMove()
      return true
    } catch {
      return false
    }
  }

  const undo = () => {
    token.current++
    setThinking(false)
    // Take back the engine's reply and your move.
    game.undo()
    if (game.turn() !== settings.color) game.undo()
    afterMove()
  }

  const askHint = async () => {
    const myToken = token.current
    const e = await getEngine().evaluate(game.fen(), { depth: 14 })
    if (myToken === token.current && e.bestMove) setHint({ from: e.bestMove.slice(0, 2), to: e.bestMove.slice(2, 4) })
  }

  const resign = () => finish(settings.color === 'w' ? '0-1' : '1-0', 'resignation')

  // Browsing earlier positions
  const shownFen = viewPly === null ? fen : viewFen(game, viewPly)
  const ply = viewPly ?? history.length

  const youWon = result && ((result.result === '1-0' && settings.color === 'w') || (result.result === '0-1' && settings.color === 'b'))
  const topColor = orientation === 'white' ? 'b' : 'w'
  const bottomColor = orientation === 'white' ? 'w' : 'b'
  const label = (c: 'w' | 'b') => (c === settings.color ? 'You' : `Stockfish · ${level.name} (${level.approxElo})`)
  // The move being shown and its rating.
  const shownMove = ply > 0 ? history[ply - 1] : null
  const shownRating = shownMove && coachOn ? coach.moves[ply - 1] : null
  // Your last rated move, for the coach card.
  let myLast = -1
  for (let i = history.length - 1; i >= 0; i--) if (history[i].color === settings.color && coach.moves[i]) { myLast = i; break }
  const focusIdx = pinned ?? (viewPly !== null && ply > 0 ? ply - 1 : myLast)
  const myRating = focusIdx >= 0 ? coach.moves[focusIdx] : null
  const isBad = !!myRating && ['inaccuracy', 'mistake', 'miss', 'blunder'].includes(myRating.cls)
  const coachArrows: BoardArrow[] = []
  if (coachOn && prefs.coachArrows && myRating && isBad) {
    // Before the move: the better move in green. Right after it: the punishing reply in red.
    if (viewPly !== null && viewPly === focusIdx && myRating.bestUci) coachArrows.push({ from: myRating.bestUci.slice(0, 2), to: myRating.bestUci.slice(2, 4), color: 'rgba(34,197,94,0.85)' })
    if (viewPly !== null && viewPly === focusIdx + 1 && myRating.replyUci) coachArrows.push({ from: myRating.replyUci.slice(0, 2), to: myRating.replyUci.slice(2, 4), color: 'rgba(239,68,68,0.8)' })
  }
  const shownPoint = coach.points[Math.min(ply, coach.points.length - 1)]
  const myChance = shownPoint === undefined ? 50 : settings.color === 'w' ? shownPoint : 100 - shownPoint
  const shownEval = coach.plyEvals[ply]

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,560px)_1fr]">
      <div className="space-y-2">
        <PlayerRow name={label(topColor)} fen={fen} color={topColor} active={!result && game.turn() === topColor} thinking={thinking && topColor !== settings.color} />
        <div className="flex gap-2">
          {coachOn && prefs.evalBar && <EvalBar evaluation={shownEval ?? undefined} orientation={orientation} />}
          <div className="min-w-0 flex-1">
            <Board
              fen={shownFen}
              orientation={orientation}
              movableColor={viewPly === null && userTurn ? settings.color : null}
              lastMove={shownMove ? { from: shownMove.from, to: shownMove.to } : null}
              arrows={[...(viewPly === null ? ([hint, prefs.threatArrows ? threat : null].filter(Boolean) as BoardArrow[]) : []), ...coachArrows]}
              badge={shownMove && shownRating ? { square: shownMove.to, cls: shownRating.cls } : null}
              onMove={onMove}
            />
          </div>
        </div>
        <PlayerRow name={label(bottomColor)} fen={fen} color={bottomColor} active={!result && game.turn() === bottomColor} thinking={thinking && bottomColor !== settings.color} />
      </div>

      <div className="space-y-4">
        <Celebrate when={!!youWon} />
        {result && (
          <div className={`card border-2 ${youWon ? 'border-emerald-500' : result.result === '1/2-1/2' ? 'border-slate-500' : 'border-red-500'}`}>
            <p className="text-xl font-bold">{youWon ? '🎉 You won!' : result.result === '1/2-1/2' ? '🤝 Draw' : 'You lost'}</p>
            <p className="mb-4 text-sm text-slate-400">
              {result.result} · by {result.reason}
              {savedId && ' · saved to your history'}
            </p>
            <div className="flex flex-wrap gap-2">
              <button className="btn-primary" onClick={() => onAnalyze(game.pgn(), savedId)}>
                🔍 Review game
              </button>
              <button className="btn-ghost" onClick={onNewGame}>
                New game
              </button>
            </div>
          </div>
        )}

        {coachOn ? (
          <div className="card space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">🤖 AI coach</h2>
              <button className="text-xs text-slate-400 hover:text-slate-50" onClick={() => setPrefs({ liveCoach: false })}>Turn off</button>
            </div>
            {myRating && focusIdx >= 0 ? (
              <div key={focusIdx} className="pop space-y-2 rounded-xl bg-slate-950/50 p-3">
                <div className="flex items-center gap-3">
                  <MoveBadge cls={myRating.cls} size={34} />
                  <div className="text-sm">
                    <p className="font-semibold">
                      {Math.floor(focusIdx / 2) + 1}
                      {history[focusIdx].color === 'w' ? '.' : '...'} {history[focusIdx].san} ·{' '}
                      <span className={CLASS_STYLE[myRating.cls].color}>{CLASS_STYLE[myRating.cls].label}</span>
                      {history[focusIdx].color !== settings.color && <span className="font-normal text-slate-500"> (Stockfish)</span>}
                    </p>
                    <p className="text-xs text-slate-400">
                      Chance to win {Math.round(myRating.winBefore)}% → <b className={myRating.winAfter + 2 < myRating.winBefore ? 'text-red-400' : 'text-emerald-400'}>{Math.round(myRating.winAfter)}%</b>
                    </p>
                  </div>
                </div>
                <ul className="space-y-1 text-sm text-slate-200">
                  {myRating.reasons.map((r, i) => (
                    <li key={i} className="flex gap-2">
                      <span aria-hidden="true">{i === 0 ? '💬' : '💡'}</span>
                      <span>{r}</span>
                    </li>
                  ))}
                </ul>
                {myRating.line.length > 0 && !history[focusIdx].san.includes('#') && (
                  <p className="text-xs text-slate-400">
                    Expected next: <span className="font-mono text-slate-300">{myRating.line.join(' ')}</span>
                  </p>
                )}
                {isBad && (
                  <div className="flex flex-wrap gap-2">
                    {myRating.bestSan && (
                      <button
                        className={`btn-ghost px-2 py-1 text-xs ${viewPly === focusIdx ? 'border-emerald-500' : ''}`}
                        onClick={() => {
                          setViewPlyRaw(focusIdx)
                          setPinned(focusIdx)
                        }}
                      >
                        🟢 Show better move
                      </button>
                    )}
                    {myRating.replyUci && (
                      <button
                        className={`btn-ghost px-2 py-1 text-xs ${viewPly === focusIdx + 1 ? 'border-red-400' : ''}`}
                        onClick={() => {
                          setViewPlyRaw(focusIdx + 1 >= history.length ? history.length : focusIdx + 1)
                          setPinned(focusIdx)
                        }}
                      >
                        🔴 Show what it allows
                      </button>
                    )}
                    {viewPly !== null && (
                      <button className="btn-ghost px-2 py-1 text-xs" onClick={() => setViewPly(null)}>Back to game</button>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <p className="text-sm text-slate-400">
                {coach.pending && history.length ? 'Thinking about your move…' : 'Make a move and I’ll review it: what it does, what it allows, and whether there was something better. Click any move in the list to review it.'}
              </p>
            )}
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-400">
              <label className="flex items-center gap-1.5">
                <input type="checkbox" className="accent-emerald-500" checked={prefs.coachArrows} onChange={(e) => setPrefs({ coachArrows: e.target.checked })} /> Better-move arrows
              </label>
              {settings.practice && (
                <label className="flex items-center gap-1.5">
                  <input type="checkbox" className="accent-emerald-500" checked={prefs.threatArrows} onChange={(e) => setPrefs({ threatArrows: e.target.checked })} /> Threat arrows
                </label>
              )}
              <label className="flex items-center gap-1.5">
                <input type="checkbox" className="accent-emerald-500" checked={prefs.evalBar} onChange={(e) => setPrefs({ evalBar: e.target.checked })} /> Eval bar
              </label>
            </div>
            <div>
              <div className="mb-1 flex justify-between text-xs font-semibold">
                <span>You {Math.round(myChance)}%</span>
                <span className="text-slate-400">chance to win</span>
                <span>{Math.round(100 - myChance)}% Stockfish</span>
              </div>
              <div className="flex h-3 overflow-hidden rounded-full bg-slate-800">
                <div className="h-full bg-gradient-to-r from-emerald-400 to-emerald-600 transition-all duration-500" style={{ width: `${myChance}%` }} />
              </div>
            </div>
            {coach.points.length > 1 && (
              <WinGraph
                points={coach.points}
                classes={coach.moves.map((m) => m?.cls)}
                sans={history.map((m) => m.san)}
                current={ply}
                onSelect={(p) => setViewPly(p >= history.length ? null : p)}
                names={settings.color === 'w' ? ['You', 'Stockfish'] : ['Stockfish', 'You']}
                height={90}
                header={false}
              />
            )}
          </div>
        ) : (
          <button className="btn-ghost w-full" onClick={() => setPrefs({ liveCoach: true })}>🧑‍🏫 Turn on the live coach (rates every move)</button>
        )}

        <div className="card space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Moves</h2>
            {settings.practice && <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-xs text-emerald-300">Practice mode</span>}
          </div>
          <MoveList sans={history.map((m) => m.san)} current={ply} onSelect={(p) => setViewPly(p === history.length ? null : p)} classes={coachOn ? coach.moves.map((m) => m?.cls) : undefined} />
          <div className="flex gap-1">
            <button className="btn-ghost flex-1" onClick={() => setViewPly(0)} disabled={ply === 0}>⏮</button>
            <button className="btn-ghost flex-1" onClick={() => setViewPly(Math.max(0, ply - 1))} disabled={ply === 0}>◀</button>
            <button className="btn-ghost flex-1" onClick={() => setViewPly(ply + 1 >= history.length ? null : ply + 1)} disabled={viewPly === null}>▶</button>
            <button className="btn-ghost flex-1" onClick={() => setViewPly(null)} disabled={viewPly === null}>⏭</button>
          </div>
          {threat && prefs.threatArrows && <p className="text-xs text-red-300">⚠ Red arrow: what your opponent threatens.</p>}
          {settings.practice && !coachOn && (
            <label className="flex items-center gap-1.5 text-xs text-slate-400">
              <input type="checkbox" className="accent-emerald-500" checked={prefs.threatArrows} onChange={(e) => setPrefs({ threatArrows: e.target.checked })} /> Show threat arrows
            </label>
          )}
        </div>

        <div className="card flex flex-wrap gap-2">
          {settings.practice && !result && (
            <>
              <button className="btn-ghost" onClick={askHint} disabled={!userTurn}>💡 Hint</button>
              <button className="btn-ghost" onClick={undo} disabled={history.length < 1 || thinking}>↶ Undo</button>
            </>
          )}
          <button className="btn-ghost" onClick={() => setOrientation(orientation === 'white' ? 'black' : 'white')}>⇅ Flip</button>
          {!result && (
            <button className="btn-ghost text-red-300" onClick={resign} disabled={history.length < 1}>⚑ Resign</button>
          )}
          {!result && <button className="btn-ghost" onClick={onNewGame}>New game</button>}
        </div>
      </div>
    </div>
  )
}

function viewFen(game: Chess, ply: number) {
  const c = new Chess()
  for (const san of game.history().slice(0, ply)) c.move(san)
  return c.fen()
}

function PlayerRow({ name, fen, color, active, thinking }: { name: string; fen: string; color: 'w' | 'b'; active: boolean; thinking: boolean }) {
  return (
    <div className="flex items-center justify-between rounded-lg px-1">
      <div className="flex items-center gap-2">
        <span className={`h-3 w-3 rounded-full ${color === 'w' ? 'bg-slate-100' : 'border border-slate-500 bg-slate-900'} ${active ? 'ring-2 ring-emerald-400' : ''}`} />
        <span className="text-sm font-medium">{name}</span>
        {thinking && <span className="animate-pulse text-xs text-slate-400">thinking…</span>}
      </div>
      <Captured fen={fen} color={color} />
    </div>
  )
}
