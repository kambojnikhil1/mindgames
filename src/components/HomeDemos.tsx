import { useEffect, useMemo, useState } from 'react'
import { Chess } from 'chess.js'
import Board from '../games/chess/core/Board'
import { generate } from '../games/sudoku/engine'
import { MEMORY_PACKS, SUDOKU_SYMBOLS, useTheme } from '../lib/theme'

const motionOk = () => document.documentElement.dataset.motion !== 'off' && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** Ticks every `ms` while motion is allowed. */
function useTicker(ms: number) {
  const [t, setT] = useState(0)
  useEffect(() => {
    if (!motionOk()) return
    const id = window.setInterval(() => setT((x) => x + 1), ms)
    return () => clearInterval(id)
  }, [ms])
  return t
}

// Paul Morphy's "Opera Game" (Paris, 1858): a famous short attacking game.
const OPERA = 'e4 e5 Nf3 d6 d4 Bg4 dxe5 Bxf3 Qxf3 dxe5 Bc4 Nf6 Qb3 Qe7 Nc3 c6 Bg5 b5 Nxb5 cxb5 Bxb5+ Nbd7 O-O-O Rd8 Rxd7 Rxd7 Rd1 Qe6 Bxd7+ Nxd7 Qb8+ Nxb8 Rd8#'.split(' ')

export function ChessDemo() {
  const t = useTicker(1100)
  const positions = useMemo(() => {
    const c = new Chess()
    const out = [{ fen: c.fen(), last: null as null | { from: string; to: string } }]
    for (const san of OPERA) {
      const m = c.move(san)
      out.push({ fen: c.fen(), last: { from: m.from, to: m.to } })
    }
    return out
  }, [])
  // Play through, hold the final mate for a few beats, then start again.
  const cycle = positions.length + 4
  const i = motionOk() ? Math.min(positions.length - 1, t % cycle) : 22
  const p = positions[i]
  return (
    <div className="pointer-events-none">
      <Board fen={p.fen} lastMove={p.last} />
      <p className="mt-2 text-center text-xs text-slate-400">
        {i === positions.length - 1 ? '♚ Checkmate! Morphy’s Opera Game, Paris 1858' : `Move ${Math.ceil(i / 2) || 1} · the Opera Game, 1858`}
      </p>
    </div>
  )
}

export function SudokuDemo() {
  const { prefs } = useTheme()
  const symbols = (SUDOKU_SYMBOLS[prefs.sudokuSymbols] ?? SUDOKU_SYMBOLS.numbers).symbols
  const t = useTicker(450)
  const { puzzle, solution, order } = useMemo(() => {
    const g = generate('junior', 20261224)
    const empties = g.puzzle.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0)
    return { ...g, order: empties }
  }, [])
  const step = motionOk() ? t % (order.length + 6) : order.length
  const filled = new Set(order.slice(0, step))
  const latest = order[step - 1]
  return (
    <div className="grid aspect-square grid-cols-6 overflow-hidden rounded-xl border-2 border-white/60 bg-white/90 text-slate-900 shadow-inner" style={{ color: '#1f2937' }} aria-hidden="true">
      {puzzle.map((v, i) => {
        const r = Math.floor(i / 6), c = i % 6
        const show = v || filled.has(i)
        return (
          <span
            key={i}
            className="flex items-center justify-center text-base font-bold sm:text-lg"
            style={{
              borderRight: c === 2 ? '2px solid #64748b' : c < 5 ? '1px solid #cbd5e1' : undefined,
              borderBottom: r % 2 === 1 && r < 5 ? '2px solid #64748b' : r < 5 ? '1px solid #cbd5e1' : undefined,
              background: i === latest ? '#fde68a' : undefined,
              color: v ? '#111827' : '#d97706',
            }}
          >
            {show ? <span key={`${i}-${step > 0}`} className={i === latest ? 'pop' : ''}>{symbols[solution[i] - 1]}</span> : ''}
          </span>
        )
      })}
    </div>
  )
}

export function MemoryDemo() {
  const { prefs } = useTheme()
  const pack = MEMORY_PACKS[prefs.memoryPack] ?? MEMORY_PACKS.animals
  const t = useTicker(900)
  // 3×4 board of 6 pairs, revealed one guess (two cards) at a time.
  const layout = useMemo(() => [0, 3, 1, 5, 2, 4, 3, 0, 5, 1, 4, 2], [])
  const script = useMemo(() => [[0, 7], [1, 6], [2, 9], [3, 8], [4, 11], [5, 10]], [])
  const phase = motionOk() ? t % (script.length * 2 + 3) : script.length * 2
  const matched = new Set<number>()
  script.slice(0, Math.floor(phase / 2)).forEach(([a, b]) => (matched.add(a), matched.add(b)))
  const open = phase % 2 === 1 && script[Math.floor(phase / 2)] ? script[Math.floor(phase / 2)] : []
  return (
    <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
      {layout.map((sym, i) => {
        const up = matched.has(i) || open.includes(i)
        return (
          <span key={i} className={`flip-card aspect-square ${up ? 'up' : ''}`}>
            <span className="flip-inner block">
              <span className="flip-face back text-sm" style={{ background: 'linear-gradient(135deg, rgba(255,255,255,0.35), rgba(255,255,255,0.1))', border: '1px solid rgba(255,255,255,0.4)' }}>
                {pack.back}
              </span>
              <span className="flip-face front text-xl" style={{ background: '#fff', color: '#111827' }}>{pack.symbols[sym]}</span>
            </span>
          </span>
        )
      })}
    </div>
  )
}
