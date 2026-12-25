import { Section, Switch, chip, useGameSettings } from '../../platform/sdk'
import { LUDO_DEFAULTS } from './prefs'

export default function LudoSettings() {
  const [p, set] = useGameSettings('ludo', LUDO_DEFAULTS)
  return (
    <div className="space-y-6">
      <Section title="Computer players">
        <div className="grid grid-cols-2 gap-2">
          {(['easy', 'smart'] as const).map((l) => <button key={l} className={chip(p.level === l)} onClick={() => set({ level: l })}>{l === 'easy' ? '🙂 Friendly (random)' : '🧠 Smart'}</button>)}
        </div>
      </Section>
      <Section title="Animation speed">
        <div className="grid grid-cols-3 gap-2">
          {[[0.6, 'Relaxed'], [1, 'Normal'], [1.8, 'Fast']].map(([v, l]) => <button key={v} className={chip(p.speed === v)} onClick={() => set({ speed: v as number })}>{l}</button>)}
        </div>
      </Section>
      <Section title="Table">
        <div className="grid grid-cols-3 gap-2">
          {([['wood', '🪵 Wood', '#b07a45'], ['felt', '🟩 Felt', '#166534'], ['space', '🌌 Night', '#1e1b4b']] as const).map(([k, l, c]) => (
            <button key={k} className={chip(p.table === k)} onClick={() => set({ table: k })}>
              <span className="mb-1 block h-8 rounded-md" style={{ background: c }} />
              {l}
            </button>
          ))}
        </div>
      </Section>
      <Switch on={p.autoMove} onChange={(v) => set({ autoMove: v })} label="Move automatically when there is only one choice" />
    </div>
  )
}
