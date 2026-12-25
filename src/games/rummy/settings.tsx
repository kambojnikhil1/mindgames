import PlayingCard, { CARD_BACKS } from '../../platform/cards/PlayingCard'
import { Section, Switch, chip, useGameSettings } from '../../platform/sdk'
import { RUMMY_DEFAULTS } from './prefs'

const FELTS = { green: '#15803d', blue: '#1d4ed8', red: '#b91c1c', purple: '#7e22ce' } as const

export default function RummySettings() {
  const [p, set] = useGameSettings('rummy', RUMMY_DEFAULTS)
  return (
    <div className="space-y-6">
      <Section title="Computer players">
        <div className="grid grid-cols-2 gap-2">
          {(['easy', 'smart'] as const).map((l) => <button key={l} className={chip(p.level === l)} onClick={() => set({ level: l })}>{l === 'easy' ? '🙂 Relaxed' : '🧠 Expert'}</button>)}
        </div>
        <p className="mb-1 mt-3 text-sm">How fast they play</p>
        <div className="grid grid-cols-3 gap-2">
          {[[600, 'Quick'], [1100, 'Normal'], [1800, 'Slow']].map(([v, l]) => <button key={v} className={chip(p.speed === v)} onClick={() => set({ speed: v as number })}>{l}</button>)}
        </div>
      </Section>
      <Switch on={p.noJokerPickup} onChange={(v) => set({ noJokerPickup: v })} label="No picking jokers from the open pile" hint="A common house rule" />
      <Section title="Card backs">
        <div className="grid grid-cols-3 gap-3" style={{ ['--card-w' as string]: '64px' }}>
          {Object.entries(CARD_BACKS).map(([k, b]) => (
            <button key={k} className={`${chip(p.back === k)} flex flex-col items-center`} onClick={() => set({ back: k })}>
              <PlayingCard card={null} faceUp={false} back={k} />
              <span className="mt-1">{b.label}</span>
            </button>
          ))}
        </div>
      </Section>
      <Section title="Table colour">
        <div className="grid grid-cols-4 gap-2">
          {(Object.keys(FELTS) as (keyof typeof FELTS)[]).map((k) => (
            <button key={k} className={chip(p.felt === k)} onClick={() => set({ felt: k })}>
              <span className="mb-1 block h-8 rounded-md" style={{ background: FELTS[k] }} />
              {k[0].toUpperCase() + k.slice(1)}
            </button>
          ))}
        </div>
      </Section>
    </div>
  )
}
