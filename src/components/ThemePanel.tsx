import { useState } from 'react'
import { createPortal } from 'react-dom'
import {
  ACCENTS,
  BACKGROUNDS,
  BOARDS,
  MEMORY_PACKS,
  PIECE_SETS,
  PRESETS,
  SUDOKU_SYMBOLS,
  useTheme,
  type Prefs,
} from '../lib/theme'
import { celebrate } from '../lib/celebrate'

/** Header button + side panel to change the look of the site and the games. */
export default function ThemePanel() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button className="btn-ghost px-3 py-1.5" onClick={() => setOpen(true)} aria-label="Change theme" title="Themes & settings">
        <span className="wiggle inline-block">🎨</span>
        <span className="hidden 2xl:inline">Theme</span>
      </button>
      {open && createPortal(<Panel onClose={() => setOpen(false)} />, document.body)}
    </>
  )
}

function Panel({ onClose }: { onClose: () => void }) {
  const { prefs, setPrefs, choosePreset, mode } = useTheme()
  const [tab, setTab] = useState<'look' | 'games'>('look')

  const Toggle = ({ k, label, hint }: { k: keyof Prefs; label: string; hint?: string }) => (
    <label className="flex cursor-pointer items-center justify-between gap-3 py-1.5">
      <span>
        <span className="block text-sm">{label}</span>
        {hint && <span className="block text-xs text-slate-500">{hint}</span>}
      </span>
      <input type="checkbox" className="h-5 w-5 accent-emerald-500" checked={prefs[k] as boolean} onChange={(e) => setPrefs({ [k]: e.target.checked })} />
    </label>
  )

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40" onClick={onClose}>
      <aside
        className="page-in h-full w-full max-w-sm overflow-y-auto border-l border-slate-800 bg-slate-950 p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Theme settings"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-bold">🎨 Make it yours</h2>
          <button className="text-2xl text-slate-400 hover:text-slate-50" onClick={onClose} aria-label="Close">×</button>
        </div>
        <div className="mb-4 flex rounded-lg bg-slate-800 p-1 text-sm">
          {(
            [
              ['look', '✨ Look & feel'],
              ['games', '🎮 Game styles'],
            ] as const
          ).map(([k, l]) => (
            <button key={k} onClick={() => setTab(k)} className={`flex-1 rounded-md px-3 py-1.5 ${tab === k ? 'bg-emerald-500 font-semibold' : 'text-slate-300'}`} style={tab === k ? { color: 'var(--on-accent)' } : undefined}>
              {l}
            </button>
          ))}
        </div>

        {tab === 'look' ? (
          <div className="space-y-5">
            <section>
              <h3 className="mb-2 text-sm font-semibold text-slate-300">Mode</h3>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    ['light', '☀️ Light'],
                    ['dark', '🌙 Dark'],
                    ['auto', '🖥️ Auto'],
                  ] as const
                ).map(([m, l]) => (
                  <button key={m} onClick={() => setPrefs({ mode: m })} className={`rounded-lg border px-2 py-2 text-sm ${prefs.mode === m ? 'border-emerald-500 bg-emerald-500/15' : 'border-slate-700'}`}>
                    {l}
                  </button>
                ))}
              </div>
            </section>

            <section>
              <h3 className="mb-2 text-sm font-semibold text-slate-300">Themes</h3>
              <div className="grid grid-cols-2 gap-2">
                {PRESETS.map((pr) => {
                  const acc = ACCENTS[pr.accent].scale
                  return (
                    <button
                      key={pr.key}
                      onClick={() => {
                        choosePreset(pr.key)
                        celebrate(30)
                      }}
                      className={`flex items-center gap-2 rounded-xl border p-2 text-left text-sm transition hover:scale-[1.03] ${prefs.preset === pr.key ? 'border-emerald-500 ring-2 ring-emerald-500/40' : 'border-slate-700'}`}
                      style={{ background: `linear-gradient(135deg, ${pr.mode === 'dark' ? `oklch(22% ${pr.chroma} ${pr.hue})` : `oklch(97% ${pr.chroma * 0.6} ${pr.hue})`} 55%, ${acc[5]})` }}
                    >
                      <span className="text-2xl">{pr.emoji}</span>
                      <span className={pr.mode === 'dark' ? 'font-semibold text-white' : 'font-semibold text-slate-900'} style={{ color: pr.mode === 'dark' ? '#fff' : '#111827' }}>
                        {pr.label}
                      </span>
                    </button>
                  )
                })}
              </div>
            </section>

            <section>
              <h3 className="mb-2 text-sm font-semibold text-slate-300">Accent colour</h3>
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
            </section>

            <section>
              <h3 className="mb-2 text-sm font-semibold text-slate-300">Background</h3>
              <div className="grid grid-cols-3 gap-2">
                {BACKGROUNDS.map((b) => (
                  <button key={b.key} onClick={() => setPrefs({ background: b.key })} className={`rounded-lg border px-2 py-2 text-xs ${prefs.background === b.key ? 'border-emerald-500 bg-emerald-500/15' : 'border-slate-700'}`}>
                    {b.label}
                  </button>
                ))}
              </div>
            </section>

            <section className="divide-y divide-slate-800">
              <Toggle k="animations" label="Animations" hint="Moving backgrounds, confetti and effects" />
              <Toggle k="sounds" label="Sounds" hint="Move clicks, wins and game sounds" />
              <Toggle k="bigText" label="Bigger text" hint="Easier to read for young players" />
            </section>
            <p className="text-xs text-slate-500">Currently {mode}. Signed in? Your choices follow you to every device.</p>
          </div>
        ) : (
          <div className="space-y-5">
            <section>
              <h3 className="mb-2 text-sm font-semibold text-slate-300">♟ Chess board</h3>
              <div className="grid grid-cols-3 gap-2">
                {Object.entries(BOARDS).map(([k, b]) => (
                  <button key={k} onClick={() => setPrefs({ board: k })} className={`rounded-lg border p-1.5 text-xs ${prefs.board === k ? 'border-emerald-500 ring-2 ring-emerald-500/40' : 'border-slate-700'}`}>
                    <span className="mb-1 grid aspect-square grid-cols-4 overflow-hidden rounded">
                      {Array.from({ length: 16 }, (_, i) => (
                        <span key={i} style={{ background: (Math.floor(i / 4) + i) % 2 ? b.dark : b.light }} />
                      ))}
                    </span>
                    {b.label}
                  </button>
                ))}
              </div>
            </section>
            <section>
              <h3 className="mb-2 text-sm font-semibold text-slate-300">♞ Chess pieces</h3>
              <div className="grid grid-cols-2 gap-2">
                {Object.entries(PIECE_SETS).map(([k, s]) => (
                  <button key={k} onClick={() => setPrefs({ pieces: k })} className={`flex items-center gap-2 rounded-lg border px-2 py-2 text-xs ${prefs.pieces === k ? 'border-emerald-500 bg-emerald-500/15' : 'border-slate-700'}`}>
                    <span className="flex gap-0.5">
                      <span className="h-4 w-4 rounded-full border border-slate-500" style={{ background: s.white ?? '#ffffff' }} />
                      <span className="h-4 w-4 rounded-full border border-slate-500" style={{ background: s.black ?? '#000000' }} />
                    </span>
                    {s.label}
                  </button>
                ))}
              </div>
              <div className="mt-2">
                <Toggle k="coords" label="Show board coordinates" />
              </div>
            </section>
            <section>
              <h3 className="mb-2 text-sm font-semibold text-slate-300">🔢 Sudoku symbols</h3>
              <div className="grid grid-cols-2 gap-2">
                {Object.entries(SUDOKU_SYMBOLS).map(([k, s]) => (
                  <button key={k} onClick={() => setPrefs({ sudokuSymbols: k })} className={`rounded-lg border px-2 py-2 text-left text-xs ${prefs.sudokuSymbols === k ? 'border-emerald-500 bg-emerald-500/15' : 'border-slate-700'}`}>
                    <span className="block">{s.label}</span>
                    <span className="block truncate text-base">{s.symbols.slice(0, 5).join(' ')}</span>
                  </button>
                ))}
              </div>
            </section>
            <section>
              <h3 className="mb-2 text-sm font-semibold text-slate-300">🧠 Memory cards</h3>
              <div className="grid grid-cols-2 gap-2">
                {Object.entries(MEMORY_PACKS).map(([k, s]) => (
                  <button key={k} onClick={() => setPrefs({ memoryPack: k })} className={`rounded-lg border px-2 py-2 text-left text-xs ${prefs.memoryPack === k ? 'border-emerald-500 bg-emerald-500/15' : 'border-slate-700'}`}>
                    <span className="block">{s.label}</span>
                    <span className="block truncate text-base">{s.symbols.slice(0, 5).join(' ')}</span>
                  </button>
                ))}
              </div>
            </section>
          </div>
        )}
      </aside>
    </div>
  )
}
