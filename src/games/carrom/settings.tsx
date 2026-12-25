import { Section, Switch, chip, useGameSettings } from '../../platform/sdk'
import { CARROM_DEFAULTS } from './prefs'

export default function CarromSettings() {
  const [p, set] = useGameSettings('carrom', CARROM_DEFAULTS)
  return (
    <div className="space-y-6">
      <Section title="Computer">
        <div className="grid grid-cols-2 gap-2">
          {(['easy', 'smart'] as const).map((l) => <button key={l} className={chip(p.level === l)} onClick={() => set({ level: l })}>{l === 'easy' ? '🙂 Friendly' : '🧠 Sharp shooter'}</button>)}
        </div>
      </Section>
      <Section title="Board">
        <div className="grid grid-cols-3 gap-2">
          {([['maple', 'Maple', '#f6deb0'], ['teak', 'Teak', '#c98848'], ['candy', 'Candy', '#e9d5ff']] as const).map(([k, l, c]) => (
            <button key={k} className={chip(p.board === k)} onClick={() => set({ board: k })}>
              <span className="mb-1 block h-8 rounded-md border border-slate-600" style={{ background: c }} />
              {l}
            </button>
          ))}
        </div>
      </Section>
      <Switch on={p.flipView} onChange={(v) => set({ flipView: v })} label="Turn the view for player 2" hint="In 2-player games, the camera swaps sides each turn" />
    </div>
  )
}
