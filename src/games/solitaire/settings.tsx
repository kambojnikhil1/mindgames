import PlayingCard, { CARD_BACKS } from '../../platform/cards/PlayingCard'
import { Section, chip, useGameSettings } from '../../platform/sdk'
import { SOL_DEFAULTS } from './prefs'

const FELTS = { green: '#15803d', blue: '#1d4ed8', red: '#b91c1c', purple: '#7e22ce' } as const

export default function SolitaireSettings() {
  const [p, set] = useGameSettings('solitaire', SOL_DEFAULTS)
  return (
    <div className="space-y-6">
      <Section title="Draw" hint="Draw 1 is relaxed; Draw 3 is the classic challenge. Applies to your next deal.">
        <div className="grid grid-cols-2 gap-2">
          {([1, 3] as const).map((d) => <button key={d} className={chip(p.draw === d)} onClick={() => set({ draw: d })}>Draw {d}</button>)}
        </div>
      </Section>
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
