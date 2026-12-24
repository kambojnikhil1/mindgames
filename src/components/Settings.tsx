import type { ReactNode } from 'react'
import { ACCENTS, BACKGROUNDS, BOARDS, MEMORY_PACKS, PIECE_SETS, PIECE_STYLES, PRESETS, SUDOKU_SYMBOLS, SURFACES, useTheme, type Prefs } from '../lib/theme'
import { celebrate } from '../lib/celebrate'
import { playSound } from '../chess/sound'

export const SETTINGS_TABS = [
  { key: 'general', label: '⚙️ General' },
  { key: 'chess', label: '♞ Chess' },
  { key: 'sudoku', label: '🔢 Sudoku' },
  { key: 'memory', label: '🧠 Memory' },
] as const
export type SettingsTab = (typeof SETTINGS_TABS)[number]['key']

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="text-sm font-semibold text-slate-200">{title}</h3>
      {hint && <p className="mb-2 text-xs text-slate-500">{hint}</p>}
      <div className={hint ? '' : 'mt-2'}>{children}</div>
    </section>
  )
}

const chip = (on: boolean) => `rounded-lg border px-2 py-2 text-xs transition hover:-translate-y-0.5 ${on ? 'border-emerald-500 bg-emerald-500/15 ring-2 ring-emerald-500/30' : 'border-slate-700 hover:border-slate-500'}`

export function Toggle({ k, label, hint }: { k: keyof Prefs; label: string; hint?: string }) {
  const { prefs, setPrefs } = useTheme()
  const on = prefs[k] as boolean
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 py-2">
      <span>
        <span className="block text-sm">{label}</span>
        {hint && <span className="block text-xs text-slate-500">{hint}</span>}
      </span>
      <button
        role="switch"
        aria-checked={on}
        onClick={() => setPrefs({ [k]: !on })}
        className={`relative h-6 w-11 shrink-0 rounded-full transition ${on ? 'bg-emerald-500' : 'bg-slate-700'}`}
      >
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${on ? 'left-[22px]' : 'left-0.5'}`} />
      </button>
    </label>
  )
}

function BoardSwatch({ k }: { k: string }) {
  const b = BOARDS[k]
  const sq = (light: boolean) => {
    const bg = light ? b.light : b.dark
    return bg.endsWith(' fixed') ? bg.slice(0, -6) : bg
  }
  return (
    <span className="mb-1 block rounded p-[5%]" style={{ background: b.frame ?? 'transparent' }}>
      <span className="grid aspect-square grid-cols-4 overflow-hidden rounded-sm">
        {Array.from({ length: 16 }, (_, i) => (
          <span key={i} style={{ background: sq((Math.floor(i / 4) + i) % 2 === 0) }} />
        ))}
      </span>
    </span>
  )
}

export function GeneralSettings() {
  const { prefs, setPrefs, choosePreset, mode } = useTheme()
  return (
    <div className="space-y-6">
      <Section title="Mode">
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              ['light', '☀️ Light'],
              ['dark', '🌙 Dark'],
              ['auto', '🖥️ Auto'],
            ] as const
          ).map(([m, l]) => (
            <button key={m} onClick={() => setPrefs({ mode: m })} className={chip(prefs.mode === m)}>
              <span className="text-sm">{l}</span>
            </button>
          ))}
        </div>
      </Section>
      <Section title="Themes" hint="🌈 Rainbow Kids is extra colourful for children. 🎯 Focus is calm and distraction-free.">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {PRESETS.map((pr) => {
            const acc = ACCENTS[pr.accent].scale
            const bg =
              pr.key === 'rainbow'
                ? 'linear-gradient(120deg, #ff9a9e, #fecf6a, #8ef0a6, #8fd3fe, #c3a6ff)'
                : `linear-gradient(135deg, ${pr.mode === 'dark' ? `oklch(22% ${pr.chroma} ${pr.hue})` : `oklch(97% ${pr.chroma * 0.6} ${pr.hue})`} 55%, ${acc[5]})`
            return (
              <button
                key={pr.key}
                onClick={() => {
                  choosePreset(pr.key)
                  celebrate(30)
                }}
                className={`flex items-center gap-2 rounded-xl border p-2 text-left text-sm transition hover:scale-[1.03] ${prefs.preset === pr.key ? 'border-emerald-500 ring-2 ring-emerald-500/40' : 'border-slate-700'}`}
                style={{ background: bg }}
              >
                <span className="text-2xl">{pr.emoji}</span>
                <span className="font-semibold" style={{ color: pr.mode === 'dark' ? '#fff' : '#111827' }}>{pr.label}</span>
              </button>
            )
          })}
        </div>
      </Section>
      <Section title="Accent colour">
        <div className="flex flex-wrap gap-2">
          {Object.entries(ACCENTS).map(([k, a]) => (
            <button
              key={k}
              onClick={() => setPrefs({ accent: k })}
              title={a.label}
              aria-label={a.label}
              className={`h-9 w-9 rounded-full border-2 transition hover:scale-110 ${prefs.accent === k ? 'border-slate-50 ring-2 ring-offset-2 ring-offset-slate-950' : 'border-transparent'}`}
              style={{ background: a.scale[5] }}
            />
          ))}
        </div>
      </Section>
      <Section title="Background">
        <div className="grid grid-cols-3 gap-2">
          {BACKGROUNDS.map((b) => (
            <button key={b.key} onClick={() => setPrefs({ background: b.key })} className={chip(prefs.background === b.key)}>
              {b.label}
            </button>
          ))}
        </div>
      </Section>
      <Section title="Feel">
        <div className="divide-y divide-slate-800">
          <Toggle k="animations" label="Animations" hint="Moving backgrounds, confetti and effects" />
          <Toggle k="sounds" label="Sounds" hint="Moves, matches, wins" />
          <Toggle k="bigText" label="Bigger text" hint="Easier to read for young players" />
        </div>
        {prefs.sounds && (
          <button className="mt-1 text-xs text-emerald-400 hover:underline" onClick={() => playSound('win')}>🔊 Test sound</button>
        )}
      </Section>
      <p className="text-xs text-slate-500">Showing {mode} mode. Signed in? Your settings follow you to every device.</p>
    </div>
  )
}

export function ChessSettings() {
  const { prefs, setPrefs } = useTheme()
  const groups = ['Materials', 'Colours', 'Kids'] as const
  return (
    <div className="space-y-6">
      {groups.map((g) => (
        <Section key={g} title={g === 'Materials' ? '♟ Board: materials' : g === 'Colours' ? '♟ Board: colours' : '♟ Board: for kids'}>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {Object.entries(BOARDS)
              .filter(([, b]) => b.group === g)
              .map(([k, b]) => (
                <button key={k} onClick={() => setPrefs({ board: k })} className={chip(prefs.board === k)}>
                  <BoardSwatch k={k} />
                  {b.label}
                </button>
              ))}
          </div>
        </Section>
      ))}
      <Section title="♞ Piece style" hint="Flat 2D, shaded 3D, crystal glass, silver and gold metal, carved wood or neon.">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {Object.entries(PIECE_STYLES).map(([k, s]) => (
            <button key={k} onClick={() => setPrefs({ pieceStyle: k })} className={`${chip(prefs.pieceStyle === k)} text-left`}>
              <span className="block text-sm font-semibold">{s.label}</span>
              <span className="block text-[11px] text-slate-400">{s.hint}</span>
            </button>
          ))}
        </div>
      </Section>
      <Section title="🎨 Piece colours" hint={['metal', 'wood'].includes(prefs.pieceStyle) ? 'Metal and wood pieces use their own colours.' : undefined}>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {Object.entries(PIECE_SETS).map(([k, s]) => (
            <button key={k} onClick={() => setPrefs({ pieces: k })} className={`${chip(prefs.pieces === k)} flex items-center gap-2`}>
              <span className="flex gap-0.5">
                <span className="h-4 w-4 rounded-full border border-slate-500" style={{ background: s.white ?? '#ffffff' }} />
                <span className="h-4 w-4 rounded-full border border-slate-500" style={{ background: s.black ?? '#000000' }} />
              </span>
              {s.label}
            </button>
          ))}
        </div>
      </Section>
      <Section title="Board options">
        <div className="divide-y divide-slate-800">
          <Toggle k="boardTilt" label="3D tilted board" hint="Leans the board back like a real table" />
          <Toggle k="coords" label="Coordinates" hint="a–h and 1–8 on the edges" />
          <Toggle k="liveCoach" label="Live coach vs the computer" hint="Rates each move: ★ best, ?! inaccuracy, ?? blunder…" />
          <Toggle k="evalBar" label="Evaluation bar" hint="Shows who is winning next to the board" />
          <Toggle k="coachArrows" label="Coach arrows" hint="Green: the better move. Red: what your move allows" />
          <Toggle k="threatArrows" label="Threat arrows in practice" hint="Red arrow showing what your opponent threatens" />
        </div>
        <p className="mt-2 text-xs text-slate-500">The coach and evaluation bar never show in online games, to keep play fair.</p>
      </Section>
    </div>
  )
}

export function SudokuSettings() {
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
      <SurfacePicker k="sudokuSurface" title="Board material" />
    </div>
  )
}

export function MemorySettings() {
  const { prefs, setPrefs } = useTheme()
  return (
    <div className="space-y-6">
      <Section title="Card pack">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {Object.entries(MEMORY_PACKS).map(([k, s]) => (
            <button key={k} onClick={() => setPrefs({ memoryPack: k })} className={`${chip(prefs.memoryPack === k)} text-left`}>
              <span className="block">{s.label}</span>
              <span className="block truncate text-base">{s.symbols.slice(0, 5).join(' ')}</span>
            </button>
          ))}
        </div>
      </Section>
      <SurfacePicker k="memorySurface" title="Card backs" card />
    </div>
  )
}

function SurfacePicker({ k, title, card }: { k: 'sudokuSurface' | 'memorySurface'; title: string; card?: boolean }) {
  const { prefs, setPrefs } = useTheme()
  return (
    <Section title={title}>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {Object.entries(SURFACES).map(([key, s]) => (
          <button key={key} onClick={() => setPrefs({ [k]: key })} className={chip(prefs[k] === key)}>
            <span className="mb-1 block aspect-square rounded-md border border-slate-600" style={{ background: card ? s.back : s.board }}>
              {!card && (
                <span className="grid h-full grid-cols-3" style={{ color: s.given }}>
                  {[5, '', 3, '', 7, '', 1, '', 9].map((v, i) => (
                    <span key={i} className="flex items-center justify-center text-xs font-bold" style={{ borderRight: i % 3 < 2 ? `1px solid ${s.line}` : undefined, borderBottom: i < 6 ? `1px solid ${s.line}` : undefined }}>
                      {v}
                    </span>
                  ))}
                </span>
              )}
            </span>
            {s.label}
          </button>
        ))}
      </div>
    </Section>
  )
}

export function SettingsBody({ tab }: { tab: SettingsTab }) {
  if (tab === 'chess') return <ChessSettings />
  if (tab === 'sudoku') return <SudokuSettings />
  if (tab === 'memory') return <MemorySettings />
  return <GeneralSettings />
}
