import { Section, Switch, chip, useGameSettings } from '../../platform/sdk'
import { INKS, PIC_DEFAULTS } from './prefs'

export default function PicSettings() {
  const [p, set] = useGameSettings('picture-logic', PIC_DEFAULTS)
  return (
    <div className="space-y-6">
      <Section title="Tile colour">
        <div className="grid grid-cols-3 gap-2">{Object.entries(INKS).map(([k, bg]) => <button key={k} className={chip(p.ink === k)} onClick={() => set({ ink: k })}><span className="mb-1 block h-9 rounded-lg" style={{ background: bg }} />{k[0].toUpperCase() + k.slice(1)}</button>)}</div>
      </Section>
      <Section title="Help">
        <Switch on={p.autoCross} onChange={(v) => set({ autoCross: v })} label="Auto ✕" hint="Finished rows and columns fill their gaps with ✕" />
        <Switch on={p.check} onChange={(v) => set({ check: v })} label="Show mistakes" hint="Wrong squares turn red" />
      </Section>
    </div>
  )
}
