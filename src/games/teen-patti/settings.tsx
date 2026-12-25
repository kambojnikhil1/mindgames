import PlayingCard, { CARD_BACKS } from '../../platform/cards/PlayingCard'
import { Section, chip, useGameSettings } from '../../platform/sdk'
import { TP_DEFAULTS } from './prefs'

const TABLES = { royal: ['Royal green', '#1e8a5a'], ruby: ['Ruby', '#be123c'], night: ['Midnight', '#3730a3'], gold: ['Gold', '#b45309'] } as const

export default function TeenPattiSettings() {
  const [p, set] = useGameSettings('teen-patti', TP_DEFAULTS)
  return (
    <div className="space-y-6">
      <Section title="Computer players">
        <div className="grid grid-cols-2 gap-2">
          {(['easy', 'smart'] as const).map((l) => <button key={l} className={chip(p.level === l)} onClick={() => set({ level: l })}>{l === 'easy' ? '🙂 Cautious' : '😎 Bluffers'}</button>)}
        </div>
        <p className="mb-1 mt-3 text-sm">How fast they play</p>
        <div className="grid grid-cols-3 gap-2">
          {[[550, 'Quick'], [1000, 'Normal'], [1600, 'Slow']].map(([v, l]) => <button key={v} className={chip(p.speed === v)} onClick={() => set({ speed: v as number })}>{l}</button>)}
        </div>
      </Section>
      <Section title="Table">
        <div className="grid grid-cols-2 gap-2">
          {(Object.keys(TABLES) as (keyof typeof TABLES)[]).map((k) => (
            <button key={k} className={chip(p.table === k)} onClick={() => set({ table: k })}>
              <span className="mb-1 block h-8 rounded-full" style={{ background: `radial-gradient(${TABLES[k][1]}, #000)` }} />
              {TABLES[k][0]}
            </button>
          ))}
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
    </div>
  )
}
