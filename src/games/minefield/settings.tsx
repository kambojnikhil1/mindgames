import { Section, Switch, chip, useGameSettings } from '../../platform/sdk'
import { MINE_DEFAULTS, SKINS, type Skin } from './prefs'

export default function MineSettings() {
  const [p, set] = useGameSettings('minefield', MINE_DEFAULTS)
  return (
    <div className="space-y-6">
      <Section title="World">
        <div className="grid grid-cols-2 gap-2">
          {(Object.keys(SKINS) as Skin[]).map((k) => { const s = SKINS[k]; return <button key={k} className={chip(p.skin === k)} onClick={() => set({ skin: k })}><span className="mb-1 grid grid-cols-4 overflow-hidden rounded-md text-lg">{[s.mine, '', s.flag, ''].map((t, i) => <span key={i} className="flex aspect-square items-center justify-center" style={{ background: i < 2 ? s.open[i % 2] : s.cover[i % 2] }}>{t}</span>)}</span>{s.label}</button> })}
        </div>
      </Section>
      <Switch on={p.tapFlag} onChange={(v) => set({ tapFlag: v })} label="Tap marks instead of digging" hint="Swaps tap and long-press" />
      <Switch on={p.shake} onChange={(v) => set({ shake: v })} label="Shake when you hit one" />
    </div>
  )
}
