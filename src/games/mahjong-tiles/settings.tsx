import { Section, Switch, chip, useGameSettings } from '../../platform/sdk'
import Face from './Face'
import { FACES, MJ_DEFAULTS, TABLES, TILES, type FaceSet, type MjPrefs } from './prefs'

export default function MjSettings() {
  const [p, set] = useGameSettings('mahjong-tiles', MJ_DEFAULTS)
  return (
    <div className="space-y-6">
      <Section title="Pictures">
        <div className="grid grid-cols-2 gap-2">
          {(Object.keys(FACES) as FaceSet[]).map((k) => <button key={k} className={chip(p.faces === k)} onClick={() => set({ faces: k })}><span className="mb-1 flex justify-center gap-1">{[4, 13, 20].map((f) => <span key={f} className="h-12 w-9 rounded-md p-1" style={{ background: TILES[p.tile].top }}><Face f={f} set={k} /></span>)}</span>{FACES[k]}</button>)}
        </div>
      </Section>
      <Section title="Tiles">
        <div className="grid grid-cols-4 gap-2">{(Object.keys(TILES) as MjPrefs['tile'][]).map((k) => <button key={k} className={chip(p.tile === k)} onClick={() => set({ tile: k })}><span className="mx-auto mb-2 block h-11 w-8 rounded-md" style={{ background: TILES[k].top, boxShadow: `3px 3px 0 ${TILES[k].side}, 5px 5px 0 ${TILES[k].back}` }} />{TILES[k].label}</button>)}</div>
      </Section>
      <Section title="Table">
        <div className="grid grid-cols-4 gap-2">{(Object.keys(TABLES) as MjPrefs['table'][]).map((k) => <button key={k} className={chip(p.table === k)} onClick={() => set({ table: k })}><span className="mb-1 block h-9 rounded-md" style={{ background: TABLES[k] }} />{k[0].toUpperCase() + k.slice(1)}</button>)}</div>
      </Section>
      <Switch on={p.dimBlocked} onChange={(v) => set({ dimBlocked: v })} label="Darken blocked tiles" hint="Makes the free tiles easy to spot" />
    </div>
  )
}
