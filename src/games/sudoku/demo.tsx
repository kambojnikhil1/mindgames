import { useMemo } from 'react'
import { generate } from './engine'
import { SUDOKU_SYMBOLS, useTheme } from '../../lib/theme'
import { motionOk, useTicker } from '../../platform/motion'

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

