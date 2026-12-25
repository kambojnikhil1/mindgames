// Sudoku appearance: font, number size, weight and colours. Shown in the ⚙️ Settings
// drawer and in the "🎨 Look" panel next to the board. Stored per game (useGameSettings).
import { useEffect } from 'react'
import { useGameSettings } from '../../platform/gameSettings'
import { Section, Switch, chip } from '../../platform/ui'

export interface SudokuLook {
  font: keyof typeof FONTS
  /** Number size multiplier. */
  size: number
  bold: boolean
  ink: keyof typeof INKS
  sameHighlight: boolean
  areaHighlight: boolean
}

export const LOOK_DEFAULTS: SudokuLook = { font: 'round', size: 1, bold: true, ink: 'theme', sameHighlight: true, areaHighlight: true }

export const FONTS = {
  round: { label: 'Round', family: '"Fredoka", "Baloo 2", system-ui, sans-serif', google: 'Fredoka:wght@400;600' },
  school: { label: 'School', family: '"Andika", "Comic Neue", system-ui, sans-serif', google: 'Andika:wght@400;700' },
  hand: { label: 'Handwritten', family: '"Patrick Hand", "Comic Neue", cursive', google: 'Patrick+Hand' },
  comic: { label: 'Comic', family: '"Comic Neue", "Comic Sans MS", cursive', google: 'Comic+Neue:wght@400;700' },
  classic: { label: 'Classic', family: 'Inter, system-ui, sans-serif', google: null },
  serif: { label: 'Book', family: '"Merriweather", Georgia, serif', google: 'Merriweather:wght@400;700' },
} as const

const RAINBOW = ['#ef4444', '#f97316', '#eab308', '#22c55e', '#06b6d4', '#3b82f6', '#8b5cf6', '#ec4899', '#a16207']
export const INKS = {
  theme: { label: 'Theme', swatch: ['var(--a-400)'], given: null as string | null, entered: null as string | null },
  rainbow: { label: 'Rainbow', swatch: RAINBOW.slice(0, 5), given: null, entered: null },
  blue: { label: 'Blue pen', swatch: ['#1d4ed8', '#60a5fa'], given: null, entered: '#3b82f6' },
  candy: { label: 'Candy', swatch: ['#db2777', '#f472b6'], given: null, entered: '#ec4899' },
  forest: { label: 'Forest', swatch: ['#15803d', '#4ade80'], given: null, entered: '#22c55e' },
} as const

/** Colour for a digit (null = keep the theme colours). */
export function inkFor(look: SudokuLook, digit: number, given: boolean): string | null {
  if (look.ink === 'rainbow') return RAINBOW[(digit - 1) % RAINBOW.length]
  return given ? INKS[look.ink].given : INKS[look.ink].entered
}

// eslint-disable-next-line react-refresh/only-export-components
export const useSudokuLook = () => useGameSettings('sudoku', LOOK_DEFAULTS)

/** Load the chosen Google font on demand (only fonts someone actually picks). */
export function useLookFont(...fonts: SudokuLook['font'][]) {
  const key = fonts.join(',')
  useEffect(() => {
    for (const font of key.split(',') as SudokuLook['font'][]) {
      const g = FONTS[font]?.google
      const id = `sudoku-font-${font}`
      if (!g || document.getElementById(id)) continue
      const link = document.createElement('link')
      link.id = id
      link.rel = 'stylesheet'
      link.href = `https://fonts.googleapis.com/css2?family=${g}&display=swap`
      document.head.appendChild(link)
    }
  }, [key])
}

const SIZES: [string, number][] = [['S', 0.8], ['M', 1], ['L', 1.2], ['XL', 1.4]]

export function LookPanel({ compact = false }: { compact?: boolean }) {
  const [look, setLook] = useSudokuLook()
  // Preload every font in the picker so the buttons show their real shapes.
  useLookFont(...(Object.keys(FONTS) as SudokuLook['font'][]))
  return (
    <div className={compact ? 'space-y-4' : 'space-y-6'}>
      <Section title="Number font" hint={compact ? undefined : 'Round and School are easiest for young readers.'}>
        <div className="grid grid-cols-3 gap-2">
          {(Object.entries(FONTS) as [SudokuLook['font'], (typeof FONTS)[keyof typeof FONTS]][]).map(([k, f]) => (
            <button key={k} onClick={() => setLook({ font: k })} className={chip(look.font === k)}>
              <span className="block text-2xl leading-tight" style={{ fontFamily: f.family, fontWeight: look.bold ? 700 : 400 }}>1 4 7</span>
              <span className="block">{f.label}</span>
            </button>
          ))}
        </div>
      </Section>
      <Section title="Number size">
        <div className="grid grid-cols-4 gap-2">
          {SIZES.map(([l, v]) => (
            <button key={l} onClick={() => setLook({ size: v })} className={`${chip(look.size === v)} font-bold`}>{l}</button>
          ))}
        </div>
        <input type="range" min={0.7} max={1.6} step={0.05} value={look.size} onChange={(e) => setLook({ size: Number(e.target.value) })} className="mt-2 w-full accent-emerald-500" aria-label="Number size" />
      </Section>
      <Section title="Number colours">
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {(Object.entries(INKS) as [SudokuLook['ink'], (typeof INKS)[keyof typeof INKS]][]).map(([k, s]) => (
            <button key={k} onClick={() => setLook({ ink: k })} className={chip(look.ink === k)}>
              <span className="mb-1 flex justify-center gap-0.5">
                {s.swatch.map((c, i) => <span key={i} className="h-3 w-3 rounded-full" style={{ background: c }} />)}
              </span>
              {s.label}
            </button>
          ))}
        </div>
      </Section>
      <div className="divide-y divide-slate-800">
        <Switch on={look.bold} onChange={(v) => setLook({ bold: v })} label="Bold numbers" />
        <Switch on={look.sameHighlight} onChange={(v) => setLook({ sameHighlight: v })} label="Highlight matching numbers" hint="Tap a 5 to see every 5" />
        <Switch on={look.areaHighlight} onChange={(v) => setLook({ areaHighlight: v })} label="Highlight row, column and box" />
      </div>
    </div>
  )
}
