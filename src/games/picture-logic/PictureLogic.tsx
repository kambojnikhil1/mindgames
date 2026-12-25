import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { BG, ResizeHandle, ResultCard, StartScreen, dayKey, dayNumber, formatTime, pill, playSound, useClock, useFinish, useGameSave, useGameSettings } from '../../platform/sdk'
import { clueOf, colOf, dailyPicture, picture, rowOf, total, type Picture } from './engine'
import { INKS, PIC_DEFAULTS } from './prefs'

type Cell = 0 | 1 | 2 // empty, filled, crossed
interface Save { done: Record<string, number>; wip: Record<string, { cells: string; ms: number }> }
const SAVE0: Save = { done: {}, wip: {} }
const SIZES = [
  { n: 5, emoji: '🐣', label: 'Small 5×5', sub: 'Learn in a minute', bg: BG.green },
  { n: 10, emoji: '🎨', label: 'Medium 10×10', sub: 'Animals, food, travel', bg: BG.blue },
  { n: 15, emoji: '🖼️', label: 'Large 15×15', sub: 'Detailed pictures', bg: BG.violet },
]

export default function PictureLogic() {
  const [save, setSave] = useGameSave<Save>('picture-logic', SAVE0)
  const [size, setSize] = useState(0)
  const [play, setPlay] = useState<{ p: Picture; mode: string } | null>(null)
  const open = (n: number, i: number) => setPlay({ p: picture(n, i), mode: String(n) })

  if (play) {
    const { n } = play.p
    const next = () => {
      const todo = Array.from({ length: total(n) }, (_, i) => i).filter((i) => !save.done[`${n}-${i}`] && `${n}-${i}` !== play.p.id)
      open(n, todo.length ? todo[0] : Math.floor(Math.random() * total(n)))
    }
    return <Board key={play.mode + play.p.id} {...play} save={save} setSave={setSave} onNext={next} onMenu={() => { setSize(play.mode === 'daily' ? 0 : n); setPlay(null) }} />
  }
  if (size) {
    return (
      <div className="mx-auto max-w-4xl space-y-4">
        <div className="flex items-center justify-between"><h1 className="text-2xl font-bold">🖼️ {size}×{size} gallery</h1><button className="btn-ghost" onClick={() => setSize(0)}>← Sizes</button></div>
        <p className="text-slate-400">Solve a puzzle to reveal its picture. {Object.keys(save.done).filter((k) => k.startsWith(`${size}-`)).length} of {total(size)} found.</p>
        <div className="grid grid-cols-4 gap-3 sm:grid-cols-6 md:grid-cols-8">
          {Array.from({ length: total(size) }, (_, i) => {
            const id = `${size}-${i}`, done = save.done[id]
            const p = done ? picture(size, i) : null
            return (
              <button key={id} onClick={() => open(size, i)} className="group rounded-2xl border border-slate-800 bg-slate-900/70 p-2 transition hover:-translate-y-1 hover:border-emerald-500" aria-label={p ? p.name : `Puzzle ${i + 1}`}>
                <span className="flex aspect-square items-center justify-center overflow-hidden rounded-lg bg-slate-100">
                  {p ? <Pixels p={p} /> : <span className="text-2xl font-extrabold text-slate-400">{save.wip[id] ? '✏️' : i + 1}</span>}
                </span>
                <span className="mt-1 block truncate text-xs text-slate-400">{p ? p.name : '???'}</span>
              </button>
            )
          })}
        </div>
      </div>
    )
  }
  return (
    <StartScreen emoji="🖼️" title="Picture Logic" intro="Use the number clues to colour the right squares and reveal a hidden picture. No guessing needed." 
      onPick={(k) => (k === 'daily' ? setPlay({ p: dailyPicture(dayKey()), mode: 'daily' }) : setSize(Number(k)))}
      options={[{ key: 'daily', emoji: '📅', label: `Daily picture #${dayNumber()}`, sub: '10×10, same for everyone', bg: BG.orange }, ...SIZES.map((s) => ({ ...s, key: String(s.n), foot: `${Object.keys(save.done).filter((k) => k.startsWith(`${s.n}-`)).length} / ${total(s.n)} found` }))]} />
  )
}

function Pixels({ p }: { p: Picture }) {
  return (
    <svg viewBox={`0 0 ${p.n} ${p.n}`} className="h-full w-full" shapeRendering="crispEdges" aria-hidden>
      {p.colors.map((c, i) => c && <rect key={i} x={i % p.n} y={Math.floor(i / p.n)} width="1.02" height="1.02" fill={c} />)}
    </svg>
  )
}

function Board({ p, mode, save, setSave, onNext, onMenu }: { p: Picture; mode: string; save: Save; setSave: (f: (s: Save) => Save) => void; onNext: () => void; onMenu: () => void }) {
  const [prefs, set] = useGameSettings('picture-logic', PIC_DEFAULTS)
  const { n } = p
  const key = mode === 'daily' ? `daily-${dayKey()}` : p.id
  const [wip] = useState(() => save.wip[key])
  const [cells, setCells] = useState<Cell[]>(() => (wip ? ([...wip.cells].map(Number) as Cell[]) : Array(n * n).fill(0)))
  const [past, setPast] = useState<Cell[][]>([])
  const [tool, setTool] = useState<1 | 2>(1)
  const [done, setDone] = useState(false)
  const [best, setBest] = useState(false)
  const [penalty, setPenalty] = useState(0)
  const [hover, setHover] = useState(-1)
  const clock = useClock(!done)
  const { reset } = clock
  const finish = useFinish('picture-logic')
  const drag = useRef<{ v: Cell; from: Cell; axis: 0 | 1 | null; start: number } | null>(null)
  useEffect(() => { if (wip) reset(wip.ms) }, [wip, reset])

  const same = (a: number[], b: number[]) => a.length === b.length && a.every((v, i) => v === b[i])
  const filled = (l: Cell[]) => clueOf(l.map((v) => (v === 1 ? 1 : 0)))
  const rowOk = useMemo(() => p.rows.map((c, r) => same(filled(rowOf(cells, n, r)), c)), [cells, p, n])
  const colOk = useMemo(() => p.cols.map((c, k) => same(filled(colOf(cells, n, k)), c)), [cells, p, n])

  // Save progress a moment after the last change.
  useEffect(() => {
    if (done || !cells.some(Boolean)) return
    const t = setTimeout(() => setSave((s) => ({ ...s, wip: { ...s.wip, [key]: { cells: cells.join(''), ms: clock.get() } } })), 800)
    return () => clearTimeout(t)
  }, [cells, done, key, setSave, clock])

  useEffect(() => {
    if (done || !rowOk.every(Boolean) || !colOk.every(Boolean)) return
    setDone(true)
    const ms = clock.get() + penalty
    setSave((s) => { const w = { ...s.wip }; delete w[key]; return { wip: w, done: { ...s.done, [p.id]: Math.min(ms, s.done[p.id] ?? Infinity) } } })
    finish(mode === 'daily' ? key : mode, ms).then(setBest)
  }, [rowOk, colOk, done, clock, penalty, finish, key, mode, p.id, setSave])

  const paint = useCallback((i: number, v: Cell, from: Cell) => {
    setCells((old) => {
      if (old[i] !== from && old[i] !== v) return old // only touch cells like the first one
      let next = old.slice()
      next[i] = v
      if (prefs.autoCross && v === 1) {
        const r = Math.floor(i / n), c = i % n
        if (same(filled(rowOf(next, n, r)), p.rows[r])) next = next.map((x, k) => (Math.floor(k / n) === r && x === 0 ? 2 : x))
        if (same(filled(colOf(next, n, c)), p.cols[c])) next = next.map((x, k) => (k % n === c && x === 0 ? 2 : x))
      }
      return next
    })
  }, [n, p, prefs.autoCross])

  const cellAt = (e: React.PointerEvent) => Number(document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-i]')?.dataset.i ?? -1)
  const down = (e: React.PointerEvent) => {
    const i = cellAt(e)
    if (i < 0 || done) return
    const t = e.button === 2 ? 2 : tool
    const v: Cell = cells[i] === t ? 0 : t
    setPast((h) => [...h.slice(-60), cells])
    drag.current = { v, from: cells[i], axis: null, start: i }
    playSound('pop')
    paint(i, v, cells[i])
  }
  const move = (e: React.PointerEvent) => {
    let i = cellAt(e)
    setHover(i)
    const d = drag.current
    if (!d || !e.buttons || i < 0 || i === d.start) return
    // Lock the stroke to one row or column.
    if (d.axis === null) d.axis = Math.floor(i / n) === Math.floor(d.start / n) ? 0 : 1
    i = d.axis === 0 ? Math.floor(d.start / n) * n + (i % n) : Math.floor(i / n) * n + (d.start % n)
    paint(i, d.v, d.from)
  }
  const hint = () => {
    const wrong = cells.map((_, i) => i).filter((i) => (cells[i] === 1) !== (p.cells[i] === 1) && (cells[i] !== 0 || p.cells[i] === 1))
    if (!wrong.length) return
    const i = wrong[Math.floor(Math.random() * wrong.length)]
    setPast((h) => [...h, cells])
    setPenalty((x) => x + 15_000)
    playSound('match')
    paint(i, p.cells[i] ? 1 : 2, cells[i])
  }
  const errors = prefs.check ? cells.map((v, i) => (v === 1 && !p.cells[i]) || (v === 2 && !!p.cells[i])) : null

  const deepC = Math.max(...p.cols.map((c) => c.length)), deepR = Math.max(...p.rows.map((c) => c.length))
  const unit = n + deepR * 0.62 // board width in cells, including the clue strip
  const hr = hover >= 0 ? Math.floor(hover / n) : -1, hc = hover >= 0 ? hover % n : -1
  const fs = `calc(var(--board-w, 560px) / ${unit} * 0.5)`
  return (
    <div className="stage-grid">
      <style>{`@keyframes pl-in{from{transform:scale(.4);border-radius:50%}} .pl-f{animation:pl-in .16s ease-out} @keyframes pl-show{from{opacity:0;transform:scale(.2) rotate(-90deg)}} .pl-show{animation:pl-show .5s backwards}`}</style>
      <div className="stage-board">
        <div className="touch-none select-none rounded-3xl border border-slate-800 bg-slate-900/80 p-[2%] shadow-2xl" onContextMenu={(e) => e.preventDefault()}>
          <div className="grid" style={{ gridTemplateColumns: `${deepR * 0.62}fr ${n}fr`, fontSize: fs, lineHeight: 1 }}>
            <div className="flex items-end justify-center pb-1 text-slate-500" style={{ fontSize: '0.8em' }}>{n}×{n}</div>
            <div className="grid" style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }}>
              {p.cols.map((c, k) => (
                <div key={k} className={`flex flex-col items-center justify-end gap-[.18em] rounded-t-md pb-1 font-bold tabular-nums ${colOk[k] ? 'text-emerald-400/50' : 'text-slate-200'} ${hc === k ? 'bg-emerald-500/20' : k % 2 ? '' : 'bg-slate-800/40'}`} style={{ minHeight: `${deepC * 1.2}em` }}>
                  {(c.length ? c : [0]).map((v, i) => <span key={i}>{v}</span>)}
                </div>
              ))}
            </div>
            <div className="grid" style={{ gridTemplateRows: `repeat(${n}, 1fr)` }}>
              {p.rows.map((c, k) => (
                <div key={k} className={`flex items-center justify-end gap-[.42em] rounded-l-md pr-[.35em] font-bold tabular-nums ${rowOk[k] ? 'text-emerald-400/50' : 'text-slate-200'} ${hr === k ? 'bg-emerald-500/20' : k % 2 ? '' : 'bg-slate-800/40'}`}>
                  {(c.length ? c : [0]).map((v, i) => <span key={i}>{v}</span>)}
                </div>
              ))}
            </div>
            <div className="grid overflow-hidden rounded-md bg-slate-100" style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }} role="grid" aria-label="Picture grid" onPointerDown={down} onPointerMove={move} onPointerUp={() => (drag.current = null)} onPointerLeave={() => { drag.current = null; setHover(-1) }}>
              {cells.map((v, i) => {
                const r = Math.floor(i / n), c = i % n
                const line = '1px solid #cbd5e1', bold = '2px solid #475569'
                if (done) return <span key={i} className="pl-show aspect-square" style={{ background: p.colors[i] ?? '#f1f5f9', animationDelay: `${(r + c) * 35}ms` }} />
                return (
                  <span key={i} data-i={i} role="gridcell" aria-label={`Row ${r + 1} column ${c + 1} ${['empty', 'filled', 'crossed'][v]}`} className="flex aspect-square items-center justify-center" style={{ borderRight: c === n - 1 ? 0 : (c + 1) % 5 ? line : bold, borderBottom: r === n - 1 ? 0 : (r + 1) % 5 ? line : bold, background: errors?.[i] ? '#fecaca' : r === hr || c === hc ? '#ecfdf5' : '#f8fafc' }}>
                    {v === 1 && <span className="pl-f pointer-events-none h-[90%] w-[90%] rounded-[16%]" style={{ background: INKS[prefs.ink], boxShadow: 'inset 0 -2px 0 rgba(0,0,0,.25), inset 0 2px 1px rgba(255,255,255,.4)' }} />}
                    {v === 2 && <span className="pointer-events-none font-bold text-slate-400">✕</span>}
                  </span>
                )
              })}
            </div>
          </div>
        </div>
        <ResizeHandle />
      </div>
      <div className="space-y-4">
        {done ? (
          <ResultCard emoji="🎉" title={`It’s a ${p.name.toLowerCase()}!`} best={best} stats={[['Time', formatTime(clock.ms + penalty)]]}>
            <button className="btn-primary" onClick={onNext}>Next picture</button>
            <button className="btn-ghost" onClick={onMenu}>Gallery</button>
          </ResultCard>
        ) : (
          <div className="card space-y-3">
            <div className="flex items-center justify-between"><p className="font-semibold">{mode === 'daily' ? '📅 Daily picture' : `Puzzle ${Number(p.id.split('-')[1]) + 1}`}</p><p className="text-2xl font-extrabold tabular-nums">{formatTime(clock.ms + penalty)}</p></div>
            <div className="grid grid-cols-2 gap-2">
              <button className={`${pill(tool === 1)} !rounded-xl py-3 text-base`} onClick={() => setTool(1)}>⬛ Fill</button>
              <button className={`${pill(tool === 2)} !rounded-xl py-3 text-base`} onClick={() => setTool(2)}>✕ Cross</button>
            </div>
            <div className="flex flex-wrap gap-2">
              <button className="btn-ghost" disabled={!past.length} onClick={() => { setCells(past.at(-1)!); setPast(past.slice(0, -1)) }}>↶ Undo</button>
              <button className="btn-ghost" onClick={hint}>💡 Hint (+15s)</button>
              <button className="btn-ghost" onClick={() => { setPast((h) => [...h, cells]); setCells(Array(n * n).fill(0)) }}>🧹 Clear</button>
              <button className={pill(prefs.check)} onClick={() => set({ check: !prefs.check })}>Show mistakes</button>
            </div>
          </div>
        )}
        <div className="card text-sm text-slate-400">
          <p className="mb-1 font-semibold text-slate-200">Reading the clues</p>
          <p>“3 1” means three filled squares in a row, a gap, then one. Drag to fill many squares. Right-click marks ✕.</p>
        </div>
        <button className="text-sm text-slate-500 hover:text-slate-300" onClick={onMenu}>← Back to puzzles</button>
      </div>
    </div>
  )
}
