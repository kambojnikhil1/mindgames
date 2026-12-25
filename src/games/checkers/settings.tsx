import { Section, Switch, chip, useGameSettings } from '../../platform/sdk'
import Piece from './Piece'
import { BOARDS, CHECKERS_DEFAULTS, PIECES, type CheckersPrefs } from './prefs'

export default function CheckersSettings() {
  const [p, set] = useGameSettings('checkers', CHECKERS_DEFAULTS)
  return (
    <div className="space-y-6">
      <Section title="Board">
        <div className="grid grid-cols-3 gap-2">
          {(Object.keys(BOARDS) as CheckersPrefs['board'][]).map((k) => (
            <button key={k} className={chip(p.board === k)} onClick={() => set({ board: k })}>
              <span className="mb-1 grid grid-cols-4 overflow-hidden rounded-md">{Array.from({ length: 8 }, (_, i) => <span key={i} className="aspect-square" style={{ background: (i + (i > 3 ? 1 : 0)) % 2 ? BOARDS[k].dark : BOARDS[k].light }} />)}</span>{BOARDS[k].label}
            </button>
          ))}
        </div>
      </Section>
      <Section title="Pieces">
        <div className="grid grid-cols-2 gap-2">
          {(Object.keys(PIECES) as CheckersPrefs['pieces'][]).map((k) => <button key={k} className={chip(p.pieces === k)} onClick={() => set({ pieces: k })}><span className="flex justify-center"><span className="h-12 w-12"><Piece p={1} set={k} /></span><span className="h-12 w-12"><Piece p={4} set={k} /></span></span>{PIECES[k].label}</button>)}
        </div>
      </Section>
      <Section title="Computer speed">
        <div className="grid grid-cols-3 gap-2">{([[500, 'Quick'], [900, 'Normal'], [1700, 'Slow']] as const).map(([v, l]) => <button key={v} className={chip(p.speed === v)} onClick={() => set({ speed: v })}>{l}</button>)}</div>
      </Section>
      <Switch on={p.showMoves} onChange={(v) => set({ showMoves: v })} label="Show possible moves" />
    </div>
  )
}
