import { Section, Switch, chip, useGameSettings } from '../../platform/sdk'
import { WORD_DEFAULTS } from './prefs'
import './word.css'

const TILES = { glossy: 'Glossy', wood: 'Wooden', candy: 'Candy', flat: 'Flat' } as const
export default function WordSettings() {
  const [p, set] = useGameSettings('word-guess', WORD_DEFAULTS)
  return (
    <div className="space-y-6">
      <Section title="Letter tiles">
        <div className="grid grid-cols-2 gap-2">
          {(Object.keys(TILES) as (keyof typeof TILES)[]).map((k) => (
            <button key={k} className={chip(p.tile === k)} onClick={() => set({ tile: k })}>
              <span className={`wg wg-${k} ${p.contrast ? 'contrast' : ''} mx-auto mb-2 grid w-28 grid-cols-3 gap-1`} style={{ ['--tile' as string]: '34px' }}>
                {(['hit', 'near', 'miss'] as const).map((m, i) => <span key={m} className={`wg-tile show still ${m}`}>{'abc'[i]}</span>)}
              </span>
              {TILES[k]}
            </button>
          ))}
        </div>
      </Section>
      <Switch on={p.contrast} onChange={(v) => set({ contrast: v })} label="Colour-blind colours" hint="Orange and blue instead of green and yellow" />
      <Switch on={p.hard} onChange={(v) => set({ hard: v })} label="Hard mode" hint="Every clue must be used in your next guesses" />
    </div>
  )
}
