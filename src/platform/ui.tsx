// Shared building blocks for settings panels (portal and games).
import type { ReactNode } from 'react'
import { SURFACES, useTheme, type Prefs } from '../lib/theme'

export function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="text-sm font-semibold text-slate-200">{title}</h3>
      {hint && <p className="mb-2 text-xs text-slate-500">{hint}</p>}
      <div className={hint ? '' : 'mt-2'}>{children}</div>
    </section>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export const chip = (on: boolean) => `rounded-lg border px-2 py-2 text-xs transition hover:-translate-y-0.5 ${on ? 'border-emerald-500 bg-emerald-500/15 ring-2 ring-emerald-500/30' : 'border-slate-700 hover:border-slate-500'}`

/** A plain on/off switch. */
export function Switch({ on, onChange, label, hint }: { on: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 py-2">
      <span>
        <span className="block text-sm">{label}</span>
        {hint && <span className="block text-xs text-slate-500">{hint}</span>}
      </span>
      <button
        role="switch"
        aria-checked={on}
        aria-label={label}
        onClick={() => onChange(!on)}
        className={`relative h-6 w-11 shrink-0 rounded-full transition ${on ? 'bg-emerald-500' : 'bg-slate-700'}`}
      >
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${on ? 'left-[22px]' : 'left-0.5'}`} />
      </button>
    </label>
  )
}

/** A switch bound to a portal preference. */
export function Toggle({ k, label, hint }: { k: keyof Prefs; label: string; hint?: string }) {
  const { prefs, setPrefs } = useTheme()
  return <Switch on={prefs[k] as boolean} onChange={(v) => setPrefs({ [k]: v })} label={label} hint={hint} />
}

/** Material picker (plain, wood, glass, metal, water, paper, rainbow) for boards or card backs. */
export function SurfacePicker({ value, onChange, title, card }: { value: string; onChange: (key: string) => void; title: string; card?: boolean }) {
  return (
    <Section title={title}>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {Object.entries(SURFACES).map(([key, s]) => (
          <button key={key} onClick={() => onChange(key)} className={chip(value === key)}>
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
