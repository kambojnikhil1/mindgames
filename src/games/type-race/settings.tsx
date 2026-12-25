import { Section, Switch, chip, useGameSettings } from '../../platform/sdk'
import Car from './Car'
import { CARS, PACE, TYPE_DEFAULTS } from './prefs'

export default function TypeSettings() {
  const [p, set] = useGameSettings('type-race', TYPE_DEFAULTS)
  return (
    <div className="space-y-6">
      <Section title="Your car"><div className="grid grid-cols-4 gap-2">{CARS.map((c) => <button key={c} aria-label={`Car ${c}`} className={chip(p.car === c)} onClick={() => set({ car: c })}><Car color={c} /></button>)}</div></Section>
      <Section title="Computer rivals 🤖">
        <div className="mb-2 grid grid-cols-4 gap-2">{[1, 2, 3, 4].map((n) => <button key={n} className={chip(p.rivals === n)} onClick={() => set({ rivals: n })}>{n}</button>)}</div>
        <div className="grid grid-cols-2 gap-2">{(Object.keys(PACE) as (keyof typeof PACE)[]).map((k) => <button key={k} className={chip(p.pace === k)} onClick={() => set({ pace: k })}>{PACE[k].label}</button>)}</div>
      </Section>
      <Switch on={p.big} onChange={(v) => set({ big: v })} label="Bigger text" />
      <Switch on={p.clicks} onChange={(v) => set({ clicks: v })} label="Key click sound" />
    </div>
  )
}
