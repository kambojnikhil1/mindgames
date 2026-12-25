import { useEffect, useMemo, useState } from 'react'
import { BG, ResizeHandle, ResultCard, StartScreen, dayKey, dayNumber, formatTime, localBest, playSound, randomSeed, rng, useClock, useFinish, useGameSettings } from '../../platform/sdk'
import Face from './Face'
import { LAYOUTS, deal, isFree, matches, pairsLeft, reshuffle, type Tile } from './engine'
import { MJ_DEFAULTS, TABLES, TILES } from './prefs'

const COLORS = [BG.green, BG.gold, BG.pink, BG.blue, BG.orange, BG.slate]
interface Round { mode: string; layout: string; total: number; shuffles: number; hints: number; done: boolean }

export default function MahjongTiles() {
  const [prefs] = useGameSettings('mahjong-tiles', MJ_DEFAULTS)
  const [r, setR] = useState<Round | null>(null)
  const [tiles, setTiles] = useState<Tile[]>([])
  const [past, setPast] = useState<[Tile, Tile][]>([])
  const [sel, setSel] = useState<number | null>(null)
  const [tip, setTip] = useState<number[]>([])
  const [bad, setBad] = useState(-1)
  const [flying, setFlying] = useState<Tile[]>([])
  const [combo, setCombo] = useState({ n: 0, at: 0 })
  const [best, setBest] = useState(false)
  const clock = useClock(!!r && !r.done)
  const finish = useFinish('mahjong-tiles')

  const start = (mode: string) => {
    const day = dayNumber()
    const layout = mode === 'daily' ? LAYOUTS[1 + (day % (LAYOUTS.length - 1))] : LAYOUTS.find((l) => l.key === mode)!
    const t = deal(layout.spots, rng(mode === 'daily' ? dayKey() : randomSeed()))
    setR({ mode, layout: layout.key, total: t.length, shuffles: 0, hints: 0, done: false })
    setTiles(t)
    setPast([])
    setSel(null)
    setTip([])
    setFlying([])
    setBest(false)
    clock.reset()
  }
  const free = useMemo(() => new Set(tiles.filter((t) => isFree(t, tiles)).map((t) => t.id)), [tiles])
  const moves = useMemo(() => pairsLeft(tiles), [tiles])
  useEffect(() => {
    if (!flying.length) return
    const t = setTimeout(() => setFlying([]), 520)
    return () => clearTimeout(t)
  }, [flying])

  if (!r) {
    return (
      <StartScreen emoji="🀄" title="Mahjong Tiles" intro="Clear the board by matching pairs. A tile is free when nothing lies on top and its left or right side is open. Every deal can be won." onPick={start}
        options={[{ key: 'daily', emoji: '📅', label: `Daily board #${dayNumber()}`, sub: 'Same for everyone', bg: BG.violet }, ...LAYOUTS.map((l, i) => { const b = localBest('mahjong-tiles', l.key); return { key: l.key, emoji: l.emoji, label: l.label, sub: `${l.level} · ${l.spots.length} tiles`, bg: COLORS[i], foot: b ? `Best ${formatTime(b.timeMs)}` : undefined } })]} />
    )
  }

  const tap = (t: Tile) => {
    if (r.done) return
    setTip([])
    if (!free.has(t.id)) { playSound('miss'); setBad(t.id); setTimeout(() => setBad(-1), 350); return }
    if (sel === t.id) return setSel(null)
    const a = tiles.find((x) => x.id === sel)
    if (!a || !matches(a.face, t.face)) { playSound('move'); return setSel(t.id) }
    const next = tiles.filter((x) => x !== a && x !== t)
    playSound('match')
    const now = Date.now()
    setCombo((c) => ({ n: now - c.at < 4000 ? c.n + 1 : 1, at: now }))
    setFlying([a, t])
    setTiles(next)
    setPast([...past, [a, t]])
    setSel(null)
    if (!next.length) {
      setR({ ...r, done: true })
      finish(r.mode === 'daily' ? `daily-${dayKey()}` : r.mode, clock.get() + r.hints * 5000 + r.shuffles * 30_000).then(setBest)
    }
  }
  const shuffle = () => {
    const n = reshuffle(tiles, Math.random)
    if (!n.length) return
    setTiles(n)
    setPast([])
    setSel(null)
    setTip([])
    setR({ ...r, shuffles: r.shuffles + 1 })
    playSound('capture')
  }
  const layout = LAYOUTS.find((l) => l.key === r.layout)!
  // Board size in tile widths. A tile is 1 wide and 1.3 tall; each layer lifts up and to the left.
  const LIFT = 0.13
  const maxZ = Math.max(...layout.spots.map((s) => s.z)), W = Math.max(...layout.spots.map((s) => s.x)) / 2 + 1 + LIFT * (maxZ + 1), H = (Math.max(...layout.spots.map((s) => s.y)) / 2 + 1) * 1.3 + LIFT * (maxZ + 1)
  const look = TILES[prefs.tile]
  const place = (t: Tile) => ({ left: `${((t.x / 2 + (maxZ - t.z) * LIFT) / W) * 100}%`, top: `${(((t.y / 2) * 1.3 + (maxZ - t.z) * LIFT) / H) * 100}%`, width: `${100 / W}%`, height: `${130 / H}%`, zIndex: t.z * 1000 + (t.x + t.y) * 4 + 1 })
  // Tile thickness scales with the board (cqw = 1% of its width).
  const u = (k: number) => `${((k * 8.5) / W).toFixed(2)}cqw`
  const body = (state: string) => ({
    background: look.top, borderRadius: '9%/7%',
    boxShadow: `${state ? `0 0 0 3px ${state},` : ''} inset 0 1px 1px #fff, ${u(0.35)} ${u(0.35)} 0 ${look.side}, ${u(0.7)} ${u(0.7)} 0 ${look.side}, ${u(1.1)} ${u(1.1)} 0 ${look.back}, ${u(1.4)} ${u(1.4)} 0 ${look.back}, ${u(2)} ${u(2.4)} ${u(2.2)} rgba(0,0,0,.4)`,
  })
  return (
    <div className="stage-grid">
      <style>{`.mj{position:absolute;transition:filter .2s,transform .15s}.mj:hover{z-index:9000}.mj-free:hover>span{transform:translateY(-5%)} .mj>span{transition:transform .12s} @keyframes mj-in{from{opacity:0;transform:translateY(-60px)}} .mj-in{animation:mj-in .4s backwards} @keyframes mj-out{30%{transform:scale(1.25)}100%{transform:scale(.2) rotate(25deg);opacity:0}} .mj-out{animation:mj-out .5s forwards;pointer-events:none} @keyframes mj-bad{25%{transform:translateX(-5px)}75%{transform:translateX(5px)}} .mj-bad{animation:mj-bad .15s 2} @keyframes mj-tip{50%{transform:translateY(-10%) scale(1.06)}} .mj-tip>span{animation:mj-tip .7s infinite}`}</style>
      <div className="stage-board">
        <div className="overflow-x-auto rounded-3xl shadow-2xl" style={{ background: TABLES[prefs.table] }}>
          <div className="p-[2%] sm:p-[3%]">
            <div className="relative select-none" style={{ aspectRatio: `${W} / ${H}`, containerType: 'inline-size' }} key={r.mode + r.shuffles}>
              {tiles.map((t) => {
                const f = free.has(t.id)
                const ring = sel === t.id ? '#10b981' : tip.includes(t.id) ? '#facc15' : ''
                return (
                  <button key={t.id} onClick={() => tap(t)} aria-label={`Tile ${t.face + 1}${f ? '' : ', blocked'}`} className={`mj mj-in ${f ? 'mj-free cursor-pointer' : 'cursor-default'} ${bad === t.id ? 'mj-bad' : ''} ${tip.includes(t.id) ? 'mj-tip' : ''}`}
                    style={{ ...place(t), animationDelay: `${t.z * 90 + t.x * 9}ms`, filter: prefs.dimBlocked && !f ? 'brightness(.62)' : undefined }}>
                    <span className="block h-full w-full p-[7%]" style={{ ...body(ring), transform: sel === t.id ? 'translateY(-7%)' : undefined }}><Face f={t.face} set={prefs.faces} /></span>
                  </button>
                )
              })}
              {flying.map((t) => <span key={`f${t.id}`} className="mj mj-out" style={{ ...place(t), zIndex: 9999 }}><span className="block h-full w-full p-[7%]" style={body('#facc15')}><Face f={t.face} set={prefs.faces} /></span></span>)}
              {combo.n > 1 && flying.length > 0 && <span key={combo.at} className="pop pointer-events-none absolute inset-x-0 top-[38%] z-[9999] text-center text-4xl font-extrabold text-amber-300 drop-shadow-lg">Combo ×{combo.n}</span>}
              {!tiles.length && <p className="pop absolute inset-0 flex items-center justify-center text-7xl">🎉</p>}
            </div>
          </div>
        </div>
        <ResizeHandle />
      </div>
      <div className="space-y-4">
        {r.done ? (
          <ResultCard emoji="🀄" title="Board cleared!" best={best} stats={[['Time', formatTime(clock.ms)], ['Hints', r.hints], ['Shuffles', r.shuffles]]}>
            <button className="btn-primary" onClick={() => start(r.mode === 'daily' ? r.layout : r.mode)}>Play again</button>
            <button className="btn-ghost" onClick={() => setR(null)}>Boards</button>
          </ResultCard>
        ) : (
          <div className="card space-y-3">
            <div className="flex items-center justify-between"><p className="font-semibold">{layout.emoji} {layout.label}</p><p className="text-2xl font-extrabold tabular-nums">{formatTime(clock.ms)}</p></div>
            <div className="h-2 overflow-hidden rounded-full bg-slate-800"><div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${(1 - tiles.length / r.total) * 100}%` }} /></div>
            <p className="text-sm text-slate-400">{tiles.length} tiles left · {moves.length} open pair{moves.length === 1 ? '' : 's'}</p>
            {!moves.length && <p className="rounded-xl bg-amber-400/15 px-3 py-2 text-sm text-amber-200">No pairs are open. Shuffle, or undo a few moves.</p>}
            <div className="flex flex-wrap gap-2">
              <button className="btn-ghost" disabled={!past.length} onClick={() => { const p = past.at(-1)!; setTiles([...tiles, ...p]); setPast(past.slice(0, -1)); setSel(null) }}>↶ Undo</button>
              <button className="btn-ghost" disabled={!moves.length} onClick={() => { setTip(moves[Math.floor(Math.random() * moves.length)].map((t) => t.id)); setSel(null); setR({ ...r, hints: r.hints + 1 }) }}>💡 Hint (+5s)</button>
              <button className={moves.length ? 'btn-ghost' : 'btn-primary'} onClick={shuffle}>🔀 Shuffle (+30s)</button>
            </div>
          </div>
        )}
        <div className="card text-sm text-slate-400"><b className="text-slate-200">Tip:</b> open the tall stacks and long rows first. Any flower matches any flower, and any season any season.</div>
        <button className="text-sm text-slate-500 hover:text-slate-300" onClick={() => setR(null)}>← All boards</button>
      </div>
    </div>
  )
}
