import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Chess } from 'chess.js'
import Board from '../../chess/Board'
import { EvalBar } from '../../chess/widgets'
import { formatEval } from '../../chess/analysis'
import { getEngine, type EngineEval } from '../../chess/engine'
import { playMoveSound, sounds } from '../../chess/sound'
import {
  STARTERS,
  addLines,
  bookMoves,
  deleteLine,
  epd,
  formatSans,
  isDue,
  listRepertoire,
  loadBook,
  nameFor,
  recordReview,
  sansOf,
  type RepLine,
} from '../../chess/openings'
import { checkAchievements } from '../../lib/training'
import { useAuth } from '../../lib/auth'

type Book = Awaited<ReturnType<typeof loadBook>>
type Tab = 'explore' | 'repertoire' | 'drill'

export default function Openings() {
  const [params, setParams] = useSearchParams()
  const tab = (params.get('tab') as Tab) || 'explore'
  const { user, loading } = useAuth()
  const userId = user?.id ?? null
  const [book, setBook] = useState<Book | null>(null)
  const [bookError, setBookError] = useState('')
  const [lines, setLines] = useState<RepLine[]>([])
  const [loaded, setLoaded] = useState(false)
  const [drillIds, setDrillIds] = useState<string[] | null>(null)

  useEffect(() => {
    loadBook().then(setBook, (e) => setBookError(String(e.message ?? e)))
  }, [])

  const refresh = useCallback(
    () =>
      listRepertoire(userId)
        .then(setLines)
        .catch(console.error)
        .finally(() => setLoaded(true)),
    [userId],
  )
  useEffect(() => {
    if (!loading) refresh()
  }, [loading, refresh])

  const due = lines.filter((l) => isDue(l))
  const go = (t: Tab) => setParams(t === 'explore' ? {} : { tab: t })
  const startDrill = (ids: string[]) => {
    setDrillIds(ids)
    go('drill')
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">📖 Opening trainer</h1>
          <p className="text-slate-400">Explore the opening book, build your repertoire, and drill it with spaced repetition.</p>
        </div>
        <div className="flex rounded-lg bg-slate-800 p-1 text-sm">
          {(
            [
              ['explore', 'Explorer'],
              ['repertoire', `My repertoire (${lines.length})`],
              ['drill', `Drill${due.length ? ` · ${due.length} due` : ''}`],
            ] as [Tab, string][]
          ).map(([t, label]) => (
            <button
              key={t}
              onClick={() => (t === 'drill' ? startDrill(due.map((l) => l.id)) : go(t))}
              className={`rounded-md px-3 py-1.5 ${tab === t ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:text-slate-50'}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      {!user && !loading && (
        <p className="text-xs text-slate-500">
          Your repertoire is saved in this browser. <Link to="/login?next=/chess/openings" className="text-emerald-400">Sign in</Link> to keep it in your account.
        </p>
      )}
      {bookError && <p className="text-red-400">{bookError}</p>}

      {tab === 'explore' && <Explorer book={book} userId={userId} onSaved={refresh} />}
      {tab === 'repertoire' && <Repertoire book={book} lines={lines} userId={userId} onChange={refresh} onDrill={startDrill} />}
      {tab === 'drill' && (
        <Drill
          key={`${(drillIds ?? []).join(',')}:${loaded}`}
          lines={lines.filter((l) => (drillIds ?? due.map((d) => d.id)).includes(l.id))}
          hasLines={lines.length > 0}
          userId={userId}
          onReviewed={refresh}
          onBrowse={() => go('repertoire')}
        />
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Explorer
// ---------------------------------------------------------------------------

function Explorer({ book, userId, onSaved }: { book: Book | null; userId: string | null; onSaved: () => void }) {
  const [sans, setSans] = useState<string[]>([])
  const [cursor, setCursor] = useState(0)
  const [orientation, setOrientation] = useState<'white' | 'black'>('white')
  const [engineOn, setEngineOn] = useState(false)
  const [evaluation, setEvaluation] = useState<EngineEval | undefined>()
  const [saveMsg, setSaveMsg] = useState('')

  const shown = useMemo(() => sans.slice(0, cursor), [sans, cursor])
  const { fen, last } = useMemo(() => {
    const c = new Chess()
    let lastMove: { from: string; to: string } | null = null
    for (const s of shown) {
      const m = c.move(s)
      lastMove = { from: m.from, to: m.to }
    }
    return { fen: c.fen(), last: lastMove }
  }, [shown])

  const opening = book ? nameFor(book, shown) : null
  const moves = book ? bookMoves(book, fen) : []
  const inBook = useMemo(() => {
    if (!book) return true
    const c = new Chess()
    for (const s of shown) {
      if (!book.next[epd(c.fen())]?.some(([san]) => san === s)) return false
      c.move(s)
    }
    return true
  }, [book, shown])

  useEffect(() => {
    if (!engineOn) return
    let live = true
    getEngine()
      .evaluate(fen, { depth: 16 })
      .then((e) => live && setEvaluation(e))
    return () => {
      live = false
    }
  }, [fen, engineOn])

  const play = (san: string) => {
    const next = [...shown, san]
    // Keep the rest of the line if the user replays the next move.
    if (sans[cursor] === san) setCursor(cursor + 1)
    else {
      setSans(next)
      setCursor(next.length)
    }
    setSaveMsg('')
  }

  const onMove = (mv: { from: string; to: string; promotion?: string }) => {
    const c = new Chess(fen)
    try {
      const m = c.move(mv)
      playMoveSound(m)
      play(m.san)
      return true
    } catch {
      return false
    }
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === 'INPUT') return
      if (e.key === 'ArrowLeft') setCursor((c) => Math.max(0, c - 1))
      if (e.key === 'ArrowRight') setCursor((c) => Math.min(sans.length, c + 1))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [sans.length])

  const save = async (color: 'w' | 'b') => {
    if (!shown.length) return
    const name = opening?.name ?? formatSans(shown.slice(0, 6))
    try {
      const n = await addLines(userId, [{ color, name, pgn: shown.join(' ') }])
      setSaveMsg(n ? `✓ Saved to your ${color === 'w' ? 'White' : 'Black'} repertoire` : 'Already in your repertoire')
      onSaved()
      checkAchievements(userId)
    } catch (e) {
      setSaveMsg(`Could not save: ${(e as Error).message}`)
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,560px)_1fr]">
      <div className="flex gap-2">
        {engineOn && <EvalBar evaluation={evaluation} orientation={orientation} />}
        <div className="min-w-0 flex-1">
          <Board fen={fen} orientation={orientation} movableColor="both" lastMove={last} onMove={onMove} />
          <div className="mt-2 flex flex-wrap gap-2">
            <button className="btn-ghost" onClick={() => setCursor(0)} title="Start">⏮</button>
            <button className="btn-ghost" onClick={() => setCursor(Math.max(0, cursor - 1))} title="Back (←)">◀</button>
            <button className="btn-ghost" onClick={() => setCursor(Math.min(sans.length, cursor + 1))} title="Forward (→)">▶</button>
            <button className="btn-ghost" onClick={() => setOrientation(orientation === 'white' ? 'black' : 'white')}>⇅ Flip</button>
            <button
              className="btn-ghost"
              onClick={() => {
                setSans([])
                setCursor(0)
                setSaveMsg('')
              }}
            >
              ↺ Reset
            </button>
          </div>
        </div>
      </div>
      <div className="space-y-4">
        <div className="card">
          <p className="text-xs uppercase tracking-wide text-slate-500">{opening?.eco ?? 'Opening'}</p>
          <h2 className="text-lg font-semibold">{shown.length === 0 ? 'Starting position' : opening?.name ?? 'Unnamed line'}</h2>
          {!inBook && <p className="mt-1 text-xs text-amber-400">You have left the opening book.</p>}
          <p className="mt-2 min-h-6 font-mono text-sm text-slate-300">
            {sans.length === 0 ? (
              <span className="text-slate-500">Play a move on the board or pick one below.</span>
            ) : (
              sans.map((s, i) => (
                <button key={i} onClick={() => setCursor(i + 1)} className={`mr-1 rounded px-0.5 ${i + 1 === cursor ? 'bg-emerald-600 text-white' : i >= cursor ? 'text-slate-500' : 'hover:bg-slate-700'}`}>
                  {i % 2 === 0 ? `${i / 2 + 1}.` : ''}
                  {s}
                </button>
              ))
            )}
          </p>
          {engineOn && (
            <p className="mt-2 text-sm text-slate-400">
              Stockfish: <span className="font-mono text-slate-200">{formatEval(evaluation)}</span>
              {evaluation?.pv.length ? <span className="ml-2 font-mono text-xs">{pvToSan(fen, evaluation.pv.slice(0, 6))}</span> : null}
            </p>
          )}
          <label className="mt-3 flex items-center gap-2 text-sm text-slate-400">
            <input type="checkbox" checked={engineOn} onChange={(e) => setEngineOn(e.target.checked)} /> Show engine evaluation
          </label>
        </div>

        <div className="card">
          <h3 className="mb-2 font-semibold">Book moves</h3>
          {!book ? (
            <p className="text-sm text-slate-500">Loading the opening book…</p>
          ) : moves.length === 0 ? (
            <p className="text-sm text-slate-500">No book moves from here.</p>
          ) : (
            <div className="max-h-72 space-y-1 overflow-y-auto pr-1">
              {moves.map((m) => (
                <button key={m.san} onClick={() => { sounds.move(); play(m.san) }} className="flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left hover:bg-slate-800">
                  <span className="w-14 font-mono font-semibold text-emerald-300">{m.san}</span>
                  <span className="min-w-0 flex-1 truncate text-sm text-slate-400">{m.name ?? ''}</span>
                  <span className="text-xs text-slate-500" title="Named lines continuing with this move">{m.lines}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="card space-y-2">
          <h3 className="font-semibold">Add to my repertoire</h3>
          <p className="text-sm text-slate-400">Saves the moves up to the current position as a line to drill.</p>
          <div className="flex flex-wrap gap-2">
            <button className="btn-primary" disabled={!shown.length} onClick={() => save('w')}>♔ As White</button>
            <button className="btn-primary" disabled={!shown.length} onClick={() => save('b')}>♚ As Black</button>
          </div>
          {saveMsg && <p className="text-sm text-emerald-300">{saveMsg}</p>}
        </div>
      </div>
    </div>
  )
}

function pvToSan(fen: string, pv: string[]) {
  const c = new Chess(fen)
  const out: string[] = []
  for (const u of pv) {
    try {
      out.push(c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }).san)
    } catch {
      break
    }
  }
  return out.join(' ')
}

// ---------------------------------------------------------------------------
// Repertoire list
// ---------------------------------------------------------------------------

function dueLabel(l: RepLine) {
  if (l.reviews === 0) return 'New'
  const ms = new Date(l.next_review_at).getTime() - Date.now()
  if (ms <= 0) return 'Due now'
  const days = Math.ceil(ms / 86_400_000)
  return ms < 3_600_000 ? 'Due soon' : days <= 1 ? 'Due tomorrow' : `In ${days} days`
}

function Repertoire({
  book,
  lines,
  userId,
  onChange,
  onDrill,
}: {
  book: Book | null
  lines: RepLine[]
  userId: string | null
  onChange: () => void
  onDrill: (ids: string[]) => void
}) {
  const [msg, setMsg] = useState('')
  const addStarter = async (s: (typeof STARTERS)[number]) => {
    try {
      const n = await addLines(userId, s.lines.map((l) => ({ ...l, color: s.color })))
      setMsg(n ? `✓ Added ${n} line${n > 1 ? 's' : ''} from the ${s.name}` : `The ${s.name} lines are already in your repertoire`)
      onChange()
      checkAchievements(userId)
    } catch (e) {
      setMsg(`Could not add: ${(e as Error).message}`)
    }
  }

  return (
    <div className="space-y-6">
      {(['w', 'b'] as const).map((color) => {
        const mine = lines.filter((l) => l.color === color)
        const due = mine.filter((l) => isDue(l))
        return (
          <section key={color} className="card">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold">{color === 'w' ? '♔ As White' : '♚ As Black'}</h2>
              <div className="flex gap-2">
                {mine.length > 0 && <button className="btn-ghost text-sm" onClick={() => onDrill(mine.map((l) => l.id))}>Drill all ({mine.length})</button>}
                {due.length > 0 && <button className="btn-primary text-sm" onClick={() => onDrill(due.map((l) => l.id))}>Drill due ({due.length})</button>}
              </div>
            </div>
            {mine.length === 0 ? (
              <p className="text-sm text-slate-500">No lines yet. Add a starter set below or save lines from the Explorer.</p>
            ) : (
              <ul className="divide-y divide-slate-800">
                {mine.map((l) => {
                  const sans = sansOf(l)
                  return (
                    <li key={l.id} className="flex flex-wrap items-center gap-3 py-2">
                      <div className="min-w-0 flex-1">
                        <p className="font-medium">{l.name}</p>
                        <p className="truncate font-mono text-xs text-slate-400">{formatSans(sans)}</p>
                        {book && <p className="text-xs text-slate-500">{nameFor(book, sans)?.eco}</p>}
                      </div>
                      <span className={`rounded px-2 py-0.5 text-xs ${isDue(l) ? 'bg-amber-500/20 text-amber-300' : 'bg-slate-800 text-slate-400'}`}>{dueLabel(l)}</span>
                      <button className="btn-ghost text-sm" onClick={() => onDrill([l.id])}>Drill</button>
                      <button
                        className="text-sm text-slate-500 hover:text-red-400"
                        title="Delete line"
                        onClick={async () => {
                          if (!confirm(`Delete “${l.name}”?`)) return
                          await deleteLine(userId, l.id)
                          onChange()
                        }}
                      >
                        ✕
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        )
      })}

      <section>
        <h2 className="mb-1 text-lg font-semibold">Starter repertoires</h2>
        <p className="mb-3 text-sm text-slate-400">Not sure what to play? Add a proven set of lines and start drilling.</p>
        {msg && <p className="mb-3 text-sm text-emerald-300">{msg}</p>}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {STARTERS.map((s) => (
            <div key={s.name} className="card flex flex-col gap-2 p-4">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold">{s.name}</h3>
                <span className="text-xs text-slate-400">{s.color === 'w' ? 'White' : 'Black'} · {s.lines.length} lines</span>
              </div>
              <p className="flex-1 text-sm text-slate-400">{s.description}</p>
              <button className="btn-ghost text-sm" onClick={() => addStarter(s)}>+ Add to repertoire</button>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Drill
// ---------------------------------------------------------------------------

function Drill({
  lines,
  hasLines,
  userId,
  onReviewed,
  onBrowse,
}: {
  lines: RepLine[]
  hasLines: boolean
  userId: string | null
  onReviewed: () => void
  onBrowse: () => void
}) {
  // Fix the queue when the drill starts so reviewed lines don't vanish mid-session.
  const [queue] = useState(() => [...lines].sort(() => Math.random() - 0.5))
  const [qi, setQi] = useState(0)
  const [results, setResults] = useState<{ name: string; mistakes: number }[]>([])

  if (!queue.length) {
    return (
      <div className="card mx-auto max-w-md space-y-3 text-center">
        <div className="text-5xl">✅</div>
        <h2 className="text-xl font-semibold">{hasLines ? 'Nothing due right now' : 'Your repertoire is empty'}</h2>
        <p className="text-slate-400">{hasLines ? 'Come back later, or drill any line from your repertoire.' : 'Add a starter repertoire or save lines from the Explorer first.'}</p>
        <button className="btn-primary" onClick={onBrowse}>Open my repertoire</button>
      </div>
    )
  }

  if (qi >= queue.length) {
    const perfect = results.filter((r) => r.mistakes === 0).length
    return (
      <div className="card mx-auto max-w-md space-y-3 text-center">
        <div className="text-5xl">🎉</div>
        <h2 className="text-xl font-semibold">Drill complete</h2>
        <p className="text-slate-400">{perfect} of {results.length} lines perfect.</p>
        <ul className="text-left text-sm">
          {results.map((r, i) => (
            <li key={i} className="flex justify-between border-b border-slate-800 py-1">
              <span>{r.name}</span>
              <span className={r.mistakes ? 'text-amber-300' : 'text-emerald-300'}>{r.mistakes ? `${r.mistakes} mistake${r.mistakes > 1 ? 's' : ''}` : 'Perfect'}</span>
            </li>
          ))}
        </ul>
        <button className="btn-primary" onClick={onBrowse}>Back to repertoire</button>
      </div>
    )
  }

  return (
    <DrillLine
      key={queue[qi].id}
      line={queue[qi]}
      index={qi}
      total={queue.length}
      onFinish={async (mistakes) => {
        setResults((r) => [...r, { name: queue[qi].name, mistakes }])
        try {
          await recordReview(userId, queue[qi], mistakes)
        } catch (e) {
          console.error(e)
        }
        onReviewed()
        checkAchievements(userId)
        setQi(qi + 1)
      }}
    />
  )
}

function DrillLine({ line, index, total, onFinish }: { line: RepLine; index: number; total: number; onFinish: (mistakes: number) => void }) {
  const sans = useMemo(() => sansOf(line), [line])
  const game = useRef(new Chess())
  const [ply, setPly] = useState(0)
  const [fen, setFen] = useState(game.current.fen())
  const [last, setLast] = useState<{ from: string; to: string } | null>(null)
  const [mistakes, setMistakes] = useState(0)
  const [wrongNow, setWrongNow] = useState(false)
  const [status, setStatus] = useState('')
  const [done, setDone] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  const userTurn = (p: number) => (p % 2 === 0) === (line.color === 'w')

  const apply = useCallback((san: string) => {
    const m = game.current.move(san)
    playMoveSound(m)
    setFen(game.current.fen())
    setLast({ from: m.from, to: m.to })
  }, [])

  // Auto-play the opponent's moves.
  useEffect(() => {
    if (done) return
    if (ply >= sans.length) {
      setDone(true)
      setStatus(mistakes === 0 ? '✓ Perfect! Line complete.' : `Line complete with ${mistakes} mistake${mistakes > 1 ? 's' : ''}.`)
      return
    }
    if (!userTurn(ply)) {
      timer.current = window.setTimeout(() => {
        apply(sans[ply])
        setPly(ply + 1)
      }, ply === 0 ? 400 : 550)
    }
    return () => clearTimeout(timer.current)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ply, done])

  const expected = sans[ply]
  const expectedMove = useMemo(() => {
    if (!expected) return null
    try {
      return new Chess(fen).move(expected)
    } catch {
      return null
    }
  }, [fen, expected])

  const onMove = (mv: { from: string; to: string; promotion?: string }) => {
    if (done || !userTurn(ply)) return false
    const test = new Chess(fen)
    let m
    try {
      m = test.move(mv)
    } catch {
      return false
    }
    if (m.san !== expected) {
      if (!wrongNow) setMistakes((x) => x + 1)
      setWrongNow(true)
      sounds.capture()
      setStatus(`${m.san} isn’t your repertoire move. Play the move shown by the arrow.`)
      return false
    }
    apply(expected)
    setWrongNow(false)
    setStatus('')
    setPly(ply + 1)
    return true
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,520px)_1fr]">
      <Board
        fen={fen}
        orientation={line.color === 'w' ? 'white' : 'black'}
        movableColor={!done && userTurn(ply) ? line.color : null}
        lastMove={last}
        arrows={wrongNow && expectedMove ? [{ from: expectedMove.from, to: expectedMove.to, color: 'rgba(16,185,129,0.85)' }] : []}
        onMove={onMove}
      />
      <div className="space-y-4">
        <div className="card space-y-2">
          <p className="text-xs uppercase tracking-wide text-slate-500">Line {index + 1} of {total} · you play {line.color === 'w' ? 'White' : 'Black'}</p>
          <h2 className="text-lg font-semibold">{line.name}</h2>
          <p className="font-mono text-sm text-slate-300">{formatSans(sans.slice(0, ply)) || <span className="text-slate-500">…</span>}</p>
          <p className="text-sm text-slate-400">
            {done ? '' : userTurn(ply) ? 'Your move: play your repertoire move.' : 'Opponent is moving…'}
          </p>
          {status && <p className={`rounded-lg px-3 py-2 text-sm ${done && mistakes === 0 ? 'bg-emerald-500/15 text-emerald-300' : wrongNow ? 'bg-red-500/15 text-red-300' : 'bg-slate-800 text-slate-200'}`}>{status}</p>}
          <div className="h-1.5 rounded bg-slate-800">
            <div className="h-full rounded bg-emerald-500 transition-all" style={{ width: `${(ply / sans.length) * 100}%` }} />
          </div>
        </div>
        <div className="flex gap-2">
          {done ? (
            <button className="btn-primary px-6 py-3" autoFocus onClick={() => onFinish(mistakes)}>
              {index + 1 < total ? 'Next line →' : 'Finish'}
            </button>
          ) : (
            userTurn(ply) &&
            !wrongNow && (
              <button
                className="btn-ghost"
                onClick={() => {
                  setMistakes((x) => x + 1)
                  setWrongNow(true)
                  setStatus('Here is your move. This counts as a mistake.')
                }}
              >
                I don’t remember
              </button>
            )
          )}
        </div>
      </div>
    </div>
  )
}
