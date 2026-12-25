import { Section, Switch, chip, useGameSettings } from '../../platform/sdk'
import { BINARY_DEFAULTS, LOOKS, type Look } from './prefs'

export default function BinarySettings() {
  const [p, set] = useGameSettings('binary-grid', BINARY_DEFAULTS)
  return (
    <div className="space-y-6">
      <Section title="Tiles">
        <div className="grid grid-cols-2 gap-2">
          {(Object.keys(LOOKS) as Look[]).map((k) => <button key={k} className={chip(p.look === k)} onClick={() => set({ look: k })}><span className="mb-1 flex justify-center gap-2">{[0, 1].map((v) => <span key={v} className="flex h-10 w-10 items-center justify-center rounded-lg text-xl font-extrabold" style={{ background: LOOKS[k].bg[v], color: LOOKS[k].ink?.[v] ?? '#fff' }}>{LOOKS[k].s[v]}</span>)}</span>{LOOKS[k].label}</button>)}
        </div>
      </Section>
      <Section title="Help">
        <Switch on={p.errors} onChange={(v) => set({ errors: v })} label="Show rule breaks" hint="Red outline when a rule is broken" />
        <Switch on={p.counts} onChange={(v) => set({ counts: v })} label="Show what is left" hint="How many of each a row or column still needs" />
      </Section>
    </div>
  )
}
