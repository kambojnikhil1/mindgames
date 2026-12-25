import { SUDOKU_SYMBOLS, useTheme } from '../../lib/theme'
import { Section, SurfacePicker, chip } from '../../platform/ui'
import { LookPanel } from './look'

export default function SudokuSettings() {
  const { prefs, setPrefs } = useTheme()
  return (
    <div className="space-y-6">
      <Section title="Symbols">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {Object.entries(SUDOKU_SYMBOLS).map(([k, s]) => (
            <button key={k} onClick={() => setPrefs({ sudokuSymbols: k })} className={`${chip(prefs.sudokuSymbols === k)} text-left`}>
              <span className="block">{s.label}</span>
              <span className="block truncate text-base">{s.symbols.slice(0, 5).join(' ')}</span>
            </button>
          ))}
        </div>
      </Section>
      <LookPanel />
      <SurfacePicker value={prefs.sudokuSurface} onChange={(v) => setPrefs({ sudokuSurface: v })} title="Board material" />
    </div>
  )
}
