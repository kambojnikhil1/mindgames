import { Section, Switch, chip, useGameSettings } from '../../platform/sdk'
import { ICONS, PALETTES, STAR_DEFAULTS, type StarPrefs } from './prefs'

export default function StarSettings() {
  const [p, set] = useGameSettings('starfield', STAR_DEFAULTS)
  return (
    <div className="space-y-6">
      <Section title="Colours">
        <div className="grid grid-cols-2 gap-2">
          {(Object.keys(PALETTES) as StarPrefs['palette'][]).map((k) => (
            <button key={k} className={chip(p.palette === k)} onClick={() => set({ palette: k })}>
              <span className="mb-1 grid grid-cols-5 overflow-hidden rounded-md">{PALETTES[k].map((c) => <span key={c} className="h-5" style={{ background: c }} />)}</span>
              {k[0].toUpperCase() + k.slice(1)}
            </button>
          ))}
        </div>
      </Section>
      <Section title="Star">
        <div className="grid grid-cols-4 gap-2">{ICONS.map((i) => <button key={i} className={`${chip(p.icon === i)} !text-2xl`} onClick={() => set({ icon: i })}>{i}</button>)}</div>
      </Section>
      <Section title="Help">
        <Switch on={p.auto} onChange={(v) => set({ auto: v })} label="Auto ✕" hint="Placing a star crosses out the cells it blocks" />
        <Switch on={p.errors} onChange={(v) => set({ errors: v })} label="Show clashes" hint="Red outline when stars break a rule" />
      </Section>
    </div>
  )
}
