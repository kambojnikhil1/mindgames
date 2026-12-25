import { Section, chip, useGameSettings } from '../../platform/sdk'
import TileView from './TileView'
import { MERGE_DEFAULTS, SKIN_LABEL, type MergePrefs } from './prefs'

export default function MergeSettings() {
  const [p, set] = useGameSettings('number-merge', MERGE_DEFAULTS)
  return (
    <Section title="Tiles">
      <div className="grid gap-2">
        {(Object.keys(SKIN_LABEL) as MergePrefs['skin'][]).map((k) => (
          <button key={k} className={chip(p.skin === k)} onClick={() => set({ skin: k })}>
            <span className="mb-1 grid grid-cols-5 gap-1.5">{[2, 16, 128, 512, 2048].map((v) => <span key={v} className="aspect-square"><TileView v={v} skin={k} /></span>)}</span>
            {SKIN_LABEL[k]}
          </button>
        ))}
      </div>
    </Section>
  )
}
