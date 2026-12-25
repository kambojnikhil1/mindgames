import { Section, Switch, chip, useGameSettings } from '../../platform/sdk'
import { BOARDS, DISCS, REVERSI_DEFAULTS, type ReversiPrefs } from './prefs'

export default function ReversiSettings() {
  const [p, set] = useGameSettings('reversi', REVERSI_DEFAULTS)
  return (
    <div className="space-y-6">
      <Section title="Board">
        <div className="grid grid-cols-3 gap-2">
          {(Object.keys(BOARDS) as ReversiPrefs['board'][]).map((k) => <button key={k} className={chip(p.board === k)} onClick={() => set({ board: k })}><span className="mb-1 block h-10 rounded-md" style={{ background: BOARDS[k].cell }} />{BOARDS[k].label}</button>)}
        </div>
      </Section>
      <Section title="Discs">
        <div className="grid grid-cols-2 gap-2">
          {(Object.keys(DISCS) as ReversiPrefs['discs'][]).map((k) => (
            <button key={k} className={chip(p.discs === k)} onClick={() => set({ discs: k })}>
              <span className="mb-1 flex justify-center gap-2"><span className="h-8 w-8 rounded-full" style={{ background: DISCS[k].a }} /><span className="h-8 w-8 rounded-full" style={{ background: DISCS[k].b }} /></span>{DISCS[k].label}
            </button>
          ))}
        </div>
      </Section>
      <Section title="Computer speed">
        <div className="grid grid-cols-3 gap-2">{([[400, 'Quick'], [800, 'Normal'], [1600, 'Slow']] as const).map(([v, l]) => <button key={v} className={chip(p.speed === v)} onClick={() => set({ speed: v })}>{l}</button>)}</div>
      </Section>
      <Switch on={p.showMoves} onChange={(v) => set({ showMoves: v })} label="Show possible moves" />
    </div>
  )
}
