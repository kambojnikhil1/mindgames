import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { DIFFICULTIES, dailySeed, generate, gridSize, shape, type Difficulty, type Grid } from './engine'
import { SUDOKU_SYMBOLS, SURFACES, useTheme } from '../../lib/theme'
import { celebrate } from '../../lib/celebrate'
import { playSound } from '../../lib/sound'
import { formatTime, localBest, submitScore } from '../../lib/social'
import { logActivity } from '../../lib/training'
import { useAuth } from '../../lib/auth'
import { ResizeHandle } from '../../platform/stage'
import { FONTS, LookPanel, inkFor, useLookFont, useSudokuLook } from './look'

interface SavedGame {
  mode: string // difficulty or 'daily'
  difficulty: Difficulty
  seed: number
  puzzle: Grid
  solution: Grid
  values: Grid
  notes: number[] // bitmask per cell
  elapsed: number
  mistakes: number
  hints: number
  done: boolean
}

const SAVE_KEY = 'mindgames.sudoku.current'
/** Leaderboard mode: the daily puzzle gets its own board each day. */
const scoreMode = (g: Pick<SavedGame, 'mode' | 'seed'>) => (g.mode === 'daily' ? `daily-${g.seed}` : g.mode)
const HINT_PENALTY = 30_000

function newGame(mode: string): SavedGame {
  const difficulty: Difficulty = mode === 'daily' ? 'medium' : (mode as Difficulty)
  const { puzzle, solution, seed } = generate(difficulty, mode === 'daily' ? dailySeed() : undefined)
  return { mode, difficulty, seed, puzzle, solution, values: puzzle.slice(), notes: new Array(puzzle.length).fill(0), elapsed: 0, mistakes: 0, hints: 0, done: false }
}

function loadSaved(): SavedGame | null {
  try {
    return JSON.parse(localStorage.getItem(SAVE_KEY) ?? 'null')
  } catch {
    return null
  }
}

export default function Sudoku() {
  const { user } = useAuth()
  const { prefs, setPrefs } = useTheme()
  const [look] = useSudokuLook()
  useLookFont(look.font)
  const [showLook, setShowLook] = useState(false)
  const symbols = (SUDOKU_SYMBOLS[prefs.sudokuSymbols] ?? SUDOKU_SYMBOLS.numbers).symbols
  const [params, setParams] = useSearchParams()
  const [game, setGame] = useState<SavedGame | null>(() => {
    const s = loadSaved()
    return s && !s.done ? s : null
  })
  const [selected, setSelected] = useState<number | null>(null)
  const [notesMode, setNotesMode] = useState(false)
  const [showErrors, setShowErrors] = useState(true)
  const [paused, setPaused] = useState(false)
  const [history, setHistory] = useState<{ values: Grid; notes: number[] }[]>([])
  const [result, setResult] = useState<{ best: boolean; prevMs: number | null } | null>(null)
  const startRef = useRef<number>(0)
  const baseRef = useRef<number>(0)
  const [, setTick] = useState(0)

  const start = useCallback(
    (mode: string) => {
      const g = newGame(mode)
      setGame(g)
      setHistory([])
      setSelected(null)
      setResult(null)
      setPaused(false)
      setParams({})
    },
    [setParams],
  )

  // ?new=easy etc. from links (e.g. the home page).
  useEffect(() => {
    const m = params.get('new')
    if (m && (m === 'daily' || DIFFICULTIES.some((d) => d.key === m))) start(m)
  }, [params, start])

  // Timer: keep elapsed in the game; tick the display every second.
  const running = !!game && !game.done && !paused
  useEffect(() => {
    if (!running || !game) return
    startRef.current = Date.now()
    baseRef.current = game.elapsed
    const t = window.setInterval(() => setTick((x) => x + 1), 1000)
    return () => {
      clearInterval(t)
      const add = Date.now() - startRef.current
      setGame((g) => (g ? { ...g, elapsed: baseRef.current + add } : g))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running])
  const elapsed = game ? (running ? baseRef.current + (Date.now() - startRef.current) : game.elapsed) : 0

  // Persist progress.
  useEffect(() => {
    if (game) localStorage.setItem(SAVE_KEY, JSON.stringify(game))
  }, [game])

  // Pause when the tab is hidden.
  useEffect(() => {
    const onVis = () => document.hidden && setPaused(true)
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])

  const finish = useCallback(
    async (g: SavedGame, ms: number) => {
      logActivity()
      celebrate()
      playSound('win')
      const total = ms + g.hints * HINT_PENALTY
      const mode = scoreMode(g)
      const prev = localBest('sudoku', mode)
      const r = await submitScore(user?.id ?? null, 'sudoku', mode, total)
      setResult({ best: r.best, prevMs: prev?.timeMs ?? null })
    },
    [user],
  )

  const setCell = (i: number, v: number) => {
    if (!game || game.done || paused || game.puzzle[i]) return
    setHistory((h) => [...h.slice(-200), { values: game.values, notes: game.notes }])
    const values = game.values.slice()
    const notes = game.notes.slice()
    let mistakes = game.mistakes
    if (notesMode && v) {
      if (values[i]) return
      notes[i] ^= 1 << v
    } else {
      values[i] = values[i] === v ? 0 : v
      notes[i] = 0
      if (values[i] && values[i] !== game.solution[i]) mistakes++
      // Clear this digit from peers' notes.
      if (values[i]) for (const p of shape(gridSize(values)).peers[i]) notes[p] &= ~(1 << v)
    }
    const done = values.every((x, k) => x === game.solution[k])
    const next = { ...game, values, notes, mistakes, done }
    if (done) {
      const ms = baseRef.current + (Date.now() - startRef.current)
      next.elapsed = ms
      finish(next, ms)
    }
    setGame(next)
  }

  const hint = () => {
    if (!game || game.done) return
    const target = selected !== null && game.values[selected] !== game.solution[selected] ? selected : game.values.findIndex((v, k) => v !== game.solution[k])
    if (target < 0) return
    setSelected(target)
    setHistory((h) => [...h, { values: game.values, notes: game.notes }])
    const values = game.values.slice()
    values[target] = game.solution[target]
    const notes = game.notes.slice()
    notes[target] = 0
    const done = values.every((x, k) => x === game.solution[k])
    const next = { ...game, values, notes, hints: game.hints + 1, done }
    if (done) {
      const ms = baseRef.current + (Date.now() - startRef.current)
      next.elapsed = ms
      finish(next, ms)
    }
    setGame(next)
  }

  const undo = () => {
    if (!game || !history.length || game.done) return
    const last = history[history.length - 1]
    setHistory(history.slice(0, -1))
    setGame({ ...game, values: last.values, notes: last.notes })
  }

  // Keyboard: digits, arrows, backspace, N for notes, Ctrl+Z.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!game || (e.target as HTMLElement).tagName === 'INPUT') return
      if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
        e.preventDefault()
        undo()
        return
      }
      if (e.key === 'n' || e.key === 'N') setNotesMode((m) => !m)
      if (selected === null) return
      const n = gridSize(game.values)
      if (/^[1-9]$/.test(e.key) && Number(e.key) <= n) setCell(selected, Number(e.key))
      else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') setCell(selected, 0)
      else if (e.key.startsWith('Arrow')) {
        e.preventDefault()
        const r = Math.floor(selected / n), c = selected % n
        const [nr, nc] = e.key === 'ArrowUp' ? [r + n - 1, c] : e.key === 'ArrowDown' ? [r + 1, c] : e.key === 'ArrowLeft' ? [r, c + n - 1] : [r, c + 1]
        setSelected((nr % n) * n + (nc % n))
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const counts = useMemo(() => {
    const c = new Array(11).fill(0)
    game?.values.forEach((v, i) => v && v === game.solution[i] && c[v]++)
    return c
  }, [game])

  const SymbolPicker = () => (
    <div className="flex flex-wrap justify-center gap-2">
      {Object.entries(SUDOKU_SYMBOLS).map(([k, v]) => (
        <button
          key={k}
          onClick={() => setPrefs({ sudokuSymbols: k })}
          className={`rounded-full border px-3 py-1 text-sm transition ${prefs.sudokuSymbols === k ? 'border-emerald-500 bg-emerald-500/20 text-emerald-300' : 'border-slate-700 text-slate-300 hover:border-slate-500'}`}
        >
          {v.label}
        </button>
      ))}
    </div>
  )

  if (!game) {
    return (
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="text-center">
          <h1 className="text-4xl font-extrabold">🔢 Sudoku</h1>
          <p className="text-slate-400">Fill every row, column and box so each symbol appears once. Every puzzle has exactly one solution.</p>
        </div>
        <div className="card space-y-2 text-center">
          <p className="text-sm font-semibold text-slate-300">Play with…</p>
          <SymbolPicker />
          <p className="text-2xl tracking-widest">{symbols.join(' ')}</p>
        </div>
        <div>
          <h2 className="mb-2 text-lg font-bold">🧒 For young players</h2>
          <div className="grid grid-cols-2 gap-3">
            {DIFFICULTIES.filter((d) => d.kid).map((d, idx) => {
              const best = localBest('sudoku', d.key)
              return (
                <button
                  key={d.key}
                  className="group relative overflow-hidden rounded-2xl p-5 text-left text-white shadow-lg transition hover:-translate-y-1"
                  style={{ background: idx ? 'linear-gradient(135deg,#34d399,#0e9f6e)' : 'linear-gradient(135deg,#f472b6,#c026d3)', color: '#fff' }}
                  onClick={() => start(d.key)}
                >
                  <span className="absolute -right-2 -bottom-3 text-6xl opacity-30 transition group-hover:scale-110">{symbols[idx ? 5 : 2]}</span>
                  <p className="text-xl font-bold">{d.label}</p>
                  <p className="text-sm text-white/85">{d.size} symbols{best ? ` · best ${formatTime(best.timeMs)}` : ''}</p>
                </button>
              )
            })}
          </div>
        </div>
        <div>
          <h2 className="mb-2 text-lg font-bold">🧠 Classic 9×9</h2>
          <button className="card mb-3 w-full p-5 text-left" onClick={() => start('daily')}>
            <p className="text-lg font-semibold">📅 Daily Sudoku</p>
            <p className="text-sm text-slate-400">The same medium puzzle for everyone today. {localBest('sudoku', `daily-${dailySeed()}`) ? `Solved in ${formatTime(localBest('sudoku', `daily-${dailySeed()}`)!.timeMs)}` : ''}</p>
          </button>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {DIFFICULTIES.filter((d) => !d.kid).map((d) => {
              const best = localBest('sudoku', d.key)
              return (
                <button key={d.key} className="card p-4 text-left" onClick={() => start(d.key)}>
                  <p className="font-semibold">{d.label}</p>
                  <p className="text-xs text-slate-400">~{d.clues} clues{best ? ` · best ${formatTime(best.timeMs)}` : ''}</p>
                </button>
              )
            })}
          </div>
        </div>
        <p className="text-center text-sm">
          <Link to="/leaderboard?game=sudoku" className="text-emerald-400 hover:underline">🏆 Sudoku leaderboard</Link>
        </p>
      </div>
    )
  }

  const n = gridSize(game.values)
  const { br, bc } = shape(n)
  const rowOf = (i: number) => Math.floor(i / n)
  const colOf = (i: number) => i % n
  const boxOf = (i: number) => Math.floor(rowOf(i) / br) * br + Math.floor(colOf(i) / bc)
  const digits = Array.from({ length: n }, (_, k) => k + 1)
  const emoji = prefs.sudokuSymbols !== 'numbers'
  const show = (v: number) => symbols[v - 1]
  const surf = prefs.sudokuSurface !== 'plain' ? SURFACES[prefs.sudokuSurface] : null
  const thin = surf ? `color-mix(in oklab, ${surf.line} 40%, transparent)` : undefined
  const sel = selected !== null ? game.values[selected] : 0
  const modeLabel = game.mode === 'daily' ? 'Daily' : DIFFICULTIES.find((d) => d.key === game.mode)?.label

  return (
    <div className="stage-grid">
      <div className="stage-board">
        <div className="mb-2 flex items-center justify-between text-sm text-slate-400">
          <span>{modeLabel} · mistakes {game.mistakes} · hints {game.hints}</span>
          <span className="font-mono text-lg text-slate-100">{formatTime(elapsed)}</span>
        </div>
        <div className="relative">
          <div
            className={`grid aspect-square overflow-hidden rounded-xl shadow-xl ${surf ? 'border-[3px]' : 'border-2 border-slate-400 bg-slate-900'} ${paused ? 'blur-md' : ''}`}
            style={{
              // Equal rows AND columns: without explicit rows the first and last rows grew or shrank with their content.
              gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))`,
              gridTemplateRows: `repeat(${n}, minmax(0, 1fr))`,
              containerType: 'inline-size',
              fontFamily: FONTS[look.font]?.family,
              ...(surf ? { background: surf.board, borderColor: surf.line, backdropFilter: prefs.sudokuSurface === 'glass' ? 'blur(10px)' : undefined } : {}),
            }}
            role="grid"
            aria-label="Sudoku board"
          >
            {game.values.map((v, i) => {
              const given = !!game.puzzle[i]
              const wrong = showErrors && v && v !== game.solution[i]
              const isSel = selected === i
              const related = look.areaHighlight && selected !== null && (rowOf(i) === rowOf(selected) || colOf(i) === colOf(selected) || boxOf(i) === boxOf(selected))
              const same = look.sameHighlight && sel && v === sel
              const r = rowOf(i), c = colOf(i)
              const ink = v && !wrong && !emoji ? inkFor(look, v, given) : null
              // Inner lines only: the board's own border draws the outside edge.
              const right = c < n - 1 ? (c % bc === bc - 1 ? 'thick' : 'thin') : null
              const bottom = r < n - 1 ? (r % br === br - 1 ? 'thick' : 'thin') : null
              return (
                <button
                  key={i}
                  role="gridcell"
                  aria-label={`Row ${r + 1} column ${c + 1}${v ? `, ${show(v)}` : ', empty'}`}
                  onClick={() => setSelected(i)}
                  style={{
                    fontSize: `calc(${(100 / n) * (emoji ? 0.55 : 0.62) * look.size}cqw)`,
                    fontWeight: given ? (look.bold ? 700 : 500) : look.bold ? 600 : 400,
                    ...(surf
                      ? {
                          borderRightColor: right === 'thick' ? surf.line : thin,
                          borderBottomColor: bottom === 'thick' ? surf.line : thin,
                          background: isSel ? 'color-mix(in oklab, var(--a-500) 45%, transparent)' : same ? 'color-mix(in oklab, var(--a-500) 25%, transparent)' : related ? 'color-mix(in oklab, var(--a-500) 10%, transparent)' : surf.cell,
                          color: given ? surf.given : wrong ? '#dc2626' : prefs.sudokuSurface === 'glass' ? 'var(--a-300)' : 'var(--a-700)',
                        }
                      : {}),
                    ...(ink ? { color: ink } : {}),
                  }}
                  className={[
                    'relative flex min-h-0 min-w-0 items-center justify-center overflow-hidden leading-none transition-colors',
                    right === 'thick' ? 'border-r-2 border-r-slate-400' : right ? 'border-r border-r-slate-700' : '',
                    bottom === 'thick' ? 'border-b-2 border-b-slate-400' : bottom ? 'border-b border-b-slate-700' : '',
                    isSel ? 'bg-emerald-600/50' : same ? 'bg-emerald-500/25' : related ? 'bg-slate-800' : '',
                    given ? 'text-slate-100' : wrong ? 'text-red-400' : 'text-emerald-300',
                  ].join(' ')}
                >
                  {v ? (
                    <span key={v} className={`pop ${emoji && wrong ? 'rounded-full ring-2 ring-red-500' : ''} ${given && ink ? 'drop-shadow-[0_1px_0_rgba(0,0,0,0.25)]' : ''}`}>{show(v)}</span>
                  ) : game.notes[i] ? (
                    <span className={`grid h-full w-full p-0.5 leading-none text-slate-400 ${n === 4 ? 'grid-cols-2' : 'grid-cols-3'}`} style={{ fontSize: `calc(${(100 / n) * 0.24 * Math.min(look.size, 1.2)}cqw)`, fontWeight: 400 }}>
                      {digits.map((d) => (
                        <span key={d} className="flex items-center justify-center">{game.notes[i] & (1 << d) ? show(d) : ''}</span>
                      ))}
                    </span>
                  ) : null}
                </button>
              )
            })}
          </div>
          {paused && !game.done && (
            <button className="absolute inset-0 flex items-center justify-center" onClick={() => setPaused(false)}>
              <span className="btn-primary px-6 py-3 text-lg">▶ Resume</span>
            </button>
          )}
          <ResizeHandle />
        </div>
      </div>

      <div className="space-y-4">
        {game.done ? (
          <div className="card space-y-3 text-center">
            <p className="text-5xl">🎉</p>
            <h2 className="text-xl font-bold">Solved!</h2>
            <p className="text-slate-300">
              Time {formatTime(game.elapsed)}
              {game.hints ? ` + ${game.hints} hint${game.hints > 1 ? 's' : ''} (${formatTime(game.hints * HINT_PENALTY)})` : ''}
            </p>
            {result?.best && <p className="text-amber-300">🏅 New personal best{result.prevMs ? ` (was ${formatTime(result.prevMs)})` : ''}!</p>}
            {!user && <p className="text-xs text-slate-500"><Link to="/login?next=/sudoku" className="text-emerald-400">Sign in</Link> to appear on the leaderboard.</p>}
            <div className="flex justify-center gap-2">
              <button className="btn-primary" onClick={() => setGame(null)}>New puzzle</button>
              <Link to={`/leaderboard?game=sudoku&mode=${scoreMode(game)}`} className="btn-ghost">Leaderboard</Link>
            </div>
          </div>
        ) : (
          <>
            <div className={`grid gap-2 ${n === 4 ? 'grid-cols-5 md:grid-cols-2' : 'grid-cols-5 md:grid-cols-3'}`}>
              {digits.map((d) => (
                <button
                  key={d}
                  disabled={counts[d] >= n}
                  onClick={() => selected !== null && setCell(selected, d)}
                  className="rounded-xl bg-slate-800 py-3 text-3xl font-semibold transition hover:-translate-y-0.5 hover:bg-slate-700 disabled:opacity-30"
                  style={{ fontFamily: FONTS[look.font]?.family, color: emoji ? undefined : (inkFor(look, d, false) ?? undefined) }}
                  aria-label={`Enter ${show(d)}`}
                >
                  {show(d)}
                  <span className="block text-[10px] font-normal text-slate-500">{n - counts[d]} left</span>
                </button>
              ))}
              <button onClick={() => selected !== null && setCell(selected, 0)} className="rounded-lg bg-slate-800 py-3 text-sm hover:bg-slate-700" aria-label="Erase">⌫ Erase</button>
            </div>
            <div className="flex flex-wrap gap-2">
              <button className={`btn-ghost ${notesMode ? 'border-emerald-500 text-emerald-300' : ''}`} onClick={() => setNotesMode(!notesMode)} title="Toggle notes (N)">
                ✏️ Notes {notesMode ? 'on' : 'off'}
              </button>
              <button className="btn-ghost" onClick={undo} disabled={!history.length} title="Undo (Ctrl+Z)">↶ Undo</button>
              <button className="btn-ghost" onClick={hint} title="Fills a cell; adds 30 seconds">💡 Hint</button>
              <button className="btn-ghost" onClick={() => setPaused(!paused)}>{paused ? '▶ Resume' : '⏸ Pause'}</button>
            </div>
            <label className="flex items-center gap-2 text-sm text-slate-400">
              <input type="checkbox" className="accent-emerald-500" checked={showErrors} onChange={(e) => setShowErrors(e.target.checked)} /> Show mistakes in red
            </label>
            <SymbolPicker />
            <div className="card p-4">
              <button className="flex w-full items-center justify-between text-sm font-semibold" onClick={() => setShowLook(!showLook)} aria-expanded={showLook}>
                <span>🎨 Look: font, size and colours</span>
                <span className="text-slate-500">{showLook ? '▲' : '▼'}</span>
              </button>
              {showLook && <div className="mt-4"><LookPanel compact /></div>}
            </div>
            <p className="text-xs text-slate-500">Keyboard: 1–{n} to fill, arrows to move, Backspace to erase, N for notes. Hints add 30 seconds.</p>
            <button className="text-sm text-slate-500 hover:text-slate-300" onClick={() => confirm('Start a different puzzle? This one will be lost.') && setGame(null)}>
              ← New puzzle
            </button>
          </>
        )}
      </div>
    </div>
  )
}
