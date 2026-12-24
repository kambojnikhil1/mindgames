import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useSearchParams } from 'react-router-dom'
import { Chess } from 'chess.js'
import Board from '../../chess/Board'
import { getEngine, type EngineEval } from '../../chess/engine'
import { analyzeGame, CLASS_STYLE, MOVE_CLASSES, formatEval, type GameAnalysis } from '../../chess/analysis'
import { loadBook } from '../../chess/openings'
import { explainAnalyzed } from '../../chess/coach'
import { EvalBar, EvalGraph, MoveBadge, MoveList } from '../../chess/widgets'
import { getGame, saveAccuracy } from '../../chess/games'

const DEPTH = 12

export default function Analysis() {
  const location = useLocation()
  const [params] = useSearchParams()
  const gameId = params.get('id')
  const [pgn, setPgn] = useState<string | null>((location.state as { pgn?: string } | null)?.pgn ?? null)
  const [userColor, setUserColor] = useState<'w' | 'b'>('w')
  const [pasted, setPasted] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!gameId) return
    getGame(gameId).then((g) => {
      if (!g) return setError('Game not found.')
      setUserColor(g.user_color)
      if (!pgn) setPgn(g.pgn)
    })
  }, [gameId]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!pgn) {
    return (
      <div className="mx-auto max-w-xl">
        <h1 className="mb-1 text-2xl font-bold">Analysis board</h1>
        <p className="mb-6 text-slate-400">Paste a game in PGN format to get a full engine review: accuracy, mistakes and better moves.</p>
        <div className="card space-y-3">
          {gameId && !error && <p className="text-sm text-slate-400">Loading game…</p>}
          <textarea className="input h-48 font-mono" placeholder={'1. e4 e5 2. Nf3 Nc6 3. Bb5 ...'} value={pasted} onChange={(e) => setPasted(e.target.value)} />
          {error && <p className="text-sm text-red-400">{error}</p>}
          <button
            className="btn-primary w-full"
            onClick={() => {
              try {
                const c = new Chess()
                c.loadPgn(pasted.trim())
                if (c.history().length === 0) throw new Error('empty')
                setError(null)
                setPgn(pasted.trim())
              } catch {
                setError('That doesn’t look like a valid PGN.')
              }
            }}
          >
            Analyze
          </button>
        </div>
      </div>
    )
  }

  return <AnalysisView key={pgn} pgn={pgn} gameId={gameId} defaultOrientation={userColor === 'w' ? 'white' : 'black'} />
}

function AnalysisView({ pgn, gameId, defaultOrientation }: { pgn: string; gameId: string | null; defaultOrientation: 'white' | 'black' }) {
  const [analysis, setAnalysis] = useState<GameAnalysis | null>(null)
  const [progress, setProgress] = useState(0)
  const [ply, setPly] = useState(0)
  const [orientation, setOrientation] = useState(defaultOrientation)
  const [prevDefault, setPrevDefault] = useState(defaultOrientation)
  if (prevDefault !== defaultOrientation) {
    setPrevDefault(defaultOrientation)
    setOrientation(defaultOrientation)
  }
  const [showBest, setShowBest] = useState(true)
  const started = useRef(false)

  const { sans, fens, headers } = useMemo(() => {
    const c = new Chess()
    c.loadPgn(pgn)
    const h = c.history({ verbose: true })
    return { sans: h.map((m) => m.san), fens: [h[0]?.before ?? c.fen(), ...h.map((m) => m.after)], headers: c.getHeaders() }
  }, [pgn])

  useEffect(() => {
    if (started.current) return
    started.current = true
    loadBook()
      .catch(() => null)
      .then((book) => analyzeGame(pgn, getEngine(), { depth: DEPTH, book, onProgress: (d, t) => setProgress(d / t) }))
      .then((a) => {
        setAnalysis(a)
        if (gameId) saveAccuracy(gameId, a.accuracy.w, a.accuracy.b)
      })
  }, [pgn, gameId])

  // Keyboard navigation
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') setPly((p) => Math.max(0, p - 1))
      if (e.key === 'ArrowRight') setPly((p) => Math.min(sans.length, p + 1))
      if (e.key === 'Home') setPly(0)
      if (e.key === 'End') setPly(sans.length)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [sans.length])

  const move = analysis && ply > 0 ? analysis.moves[ply - 1] : null
  const currentEval: EngineEval | undefined = analysis ? (ply === 0 ? analysis.moves[0]?.evalBefore : analysis.moves[ply - 1].evalAfter) : undefined
  const nextBest = analysis && ply < analysis.moves.length ? analysis.moves[ply] : null
  const arrows = []
  if (showBest && nextBest?.bestUci) arrows.push({ from: nextBest.bestUci.slice(0, 2), to: nextBest.bestUci.slice(2, 4) })

  const keyMoments = analysis?.moves.filter((m) => ['blunder', 'mistake', 'miss', 'brilliant', 'great'].includes(m.classification)) ?? []

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,600px)_1fr]">
      <div className="space-y-3">
        <div className="flex items-center justify-between text-sm text-slate-400">
          <span>
            {headers.White ?? 'White'} vs {headers.Black ?? 'Black'} {headers.Result ? `· ${headers.Result}` : ''}
          </span>
          <button className="btn-ghost px-2 py-1 text-xs" onClick={() => setOrientation(orientation === 'white' ? 'black' : 'white')}>⇅ Flip</button>
        </div>
        <div className="flex gap-2">
          <EvalBar evaluation={currentEval} orientation={orientation} />
          <div className="flex-1">
            <Board
              fen={fens[ply]}
              orientation={orientation}
              arrows={arrows}
              lastMove={move ? { from: move.uci.slice(0, 2), to: move.uci.slice(2, 4) } : null}
              badge={move ? { square: move.uci.slice(2, 4), cls: move.classification } : null}
            />
          </div>
        </div>
        <div className="flex gap-1">
          <button className="btn-ghost flex-1" onClick={() => setPly(0)}>⏮</button>
          <button className="btn-ghost flex-1" onClick={() => setPly(Math.max(0, ply - 1))}>◀</button>
          <button className="btn-ghost flex-1" onClick={() => setPly(Math.min(sans.length, ply + 1))}>▶</button>
          <button className="btn-ghost flex-1" onClick={() => setPly(sans.length)}>⏭</button>
        </div>
        {analysis && <EvalGraph moves={analysis.moves} current={ply} onSelect={setPly} names={[headers.White ?? 'White', headers.Black ?? 'Black']} />}
      </div>

      <div className="space-y-4">
        {!analysis ? (
          <div className="card">
            <p className="mb-2 font-semibold">Stockfish is reviewing your game…</p>
            <div className="h-2 overflow-hidden rounded bg-slate-800">
              <div className="h-full bg-emerald-500 transition-all" style={{ width: `${Math.round(progress * 100)}%` }} />
            </div>
            <p className="mt-2 text-xs text-slate-400">{Math.round(progress * 100)}% · depth {DEPTH}</p>
          </div>
        ) : (
          <div className="card">
            <div className="mb-3 grid grid-cols-2 gap-3">
              {(['w', 'b'] as const).map((c) => (
                <div key={c} className="rounded-lg bg-slate-950/60 p-3 text-center">
                  <div className="text-xs text-slate-400">{c === 'w' ? headers.White ?? 'White' : headers.Black ?? 'Black'}</div>
                  <div className="text-2xl font-bold">{analysis.accuracy[c]}%</div>
                  <div className="text-xs text-slate-500">accuracy</div>
                </div>
              ))}
            </div>
            <table className="w-full text-sm">
              <tbody>
                {MOVE_CLASSES.map((k) => (
                  <tr key={k}>
                    <td className="py-0.5 text-center">{analysis.counts.w[k]}</td>
                    <td className="py-0.5">
                      <span className="flex items-center justify-center gap-2">
                        <MoveBadge cls={k} size={18} />
                        <span className={CLASS_STYLE[k].color}>{CLASS_STYLE[k].label}</span>
                      </span>
                    </td>
                    <td className="py-0.5 text-center">{analysis.counts.b[k]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {move && (
          <div className="card">
            <p className="text-sm">
              <span className="font-mono font-semibold">
                {Math.ceil(move.ply / 2)}
                {move.color === 'w' ? '.' : '...'} {move.san}
              </span>{' '}
              <MoveBadge cls={move.classification} size={18} />{' '}
              <span className={CLASS_STYLE[move.classification].color}>{CLASS_STYLE[move.classification].praise}</span>
              <span className="text-slate-400"> · eval {formatEval(move.evalAfter)}</span>
            </p>
            {!['best', 'brilliant', 'great', 'book'].includes(move.classification) && move.bestSan && move.bestUci !== move.uci && (
              <p className="mt-1 text-sm text-slate-300">
                Best was <span className="font-mono font-semibold text-emerald-400">{move.bestSan}</span> ({formatEval(move.evalBefore)})
                <button className="ml-2 text-xs text-emerald-400 underline" onClick={() => setPly(move.ply - 1)}>
                  see position
                </button>
              </p>
            )}
            <ul className="mt-2 space-y-1 text-sm text-slate-200">
              {explainAnalyzed(move).map((r, i) => (
                <li key={i} className="flex gap-2">
                  <span aria-hidden="true">{i === 0 ? '💬' : '💡'}</span>
                  <span>{r}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="card space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Moves</h2>
            <label className="flex items-center gap-2 text-xs text-slate-400">
              <input type="checkbox" checked={showBest} onChange={(e) => setShowBest(e.target.checked)} className="accent-emerald-500" />
              Show best move arrow
            </label>
          </div>
          <MoveList sans={sans} current={ply} onSelect={setPly} annotations={analysis?.moves} />
        </div>

        {keyMoments.length > 0 && (
          <div className="card">
            <h2 className="mb-2 font-semibold">Key moments</h2>
            <div className="flex flex-wrap gap-2">
              {keyMoments.map((m) => (
                <button key={m.ply} onClick={() => setPly(m.ply)} className={`btn-ghost px-2 py-1 font-mono text-xs ${CLASS_STYLE[m.classification].color}`}>
                  <MoveBadge cls={m.classification} size={16} />
                  {Math.ceil(m.ply / 2)}
                  {m.color === 'w' ? '.' : '...'} {m.san}
                </button>
              ))}
            </div>
          </div>
        )}
        <p className="text-xs text-slate-500">Tip: use ← → keys to step through moves. Green arrow = engine’s best move in the shown position.</p>
      </div>
    </div>
  )
}
