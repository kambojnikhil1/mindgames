import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { BG, ResizeHandle, ResultCard, ShareButton, StartScreen, dayKey, dayNumber, formatTime, localBest, pill, playSound, randomSeed, useClock, useFinish, useGameSettings } from '../../platform/sdk'
import { conflicts, generate, ruledOut, type Cell, type Puzzle } from './engine'
import { PALETTES, STAR_DEFAULTS } from './prefs'

const MODES = [
  { key: 'daily', n: 7, emoji: '📅', label: 'Daily puzzle', sub: '7×7, same for everyone', bg: BG.violet },
  { key: '5', n: 5, emoji: '🐣', label: 'Tiny 5×5', sub: 'Learn the rules', bg: BG.green },
  { key: '6', n: 6, emoji: '🙂', label: 'Easy 6×6', sub: 'About a minute', bg: BG.blue },
  { key: '7', n: 7, emoji: '🎯', label: 'Medium 7×7', sub: 'A few minutes', bg: BG.orange },
  { key: '8', n: 8, emoji: '🧠', label: 'Hard 8×8', sub: 'Plan ahead', bg: BG.pink },
  { key: '9', n: 9, emoji: '🌌', label: 'Expert 9×9', sub: 'Pure logic', bg: BG.slate },
]
interface Round { mode: string; p: Puzzle; done: boolean; hints: number }

export default function Starfield() {
  const [prefs, set] = useGameSettings('starfield', STAR_DEFAULTS)
  const [r, setR] = useState<Round | null>(null)
  const [cells, setCells] = useState<Cell[]>([])
  const [past, setPast] = useState<Cell[][]>([])
  const [best, setBest] = useState(false)
  const [flash, setFlash] = useState(-1)
  const clock = useClock(!!r && !r.done)
  const finish = useFinish('starfield')
  const drag = useRef<{ start: number; value: Cell; moved: boolean } | null>(null)

  const start = (key: string) => {
    const m = MODES.find((x) => x.key === key)!
    const p = generate(m.n, key === 'daily' ? dayKey() : randomSeed())
    setR({ mode: key, p, done: false, hints: 0 })
    setCells(Array(m.n * m.n).fill(0))
    setPast([])
    setBest(false)
    setFlash(-1)
    clock.reset()
  }

  const bad = useMemo(() => (r ? conflicts(r.p, cells) : new Set<number>()), [r, cells])
  const commit = useCallback((next: Cell[]) => {
    setPast((h) => [...h.slice(-80), cells])
    setCells(next)
  }, [cells])

  useEffect(() => {
    if (!r || r.done || bad.size || cells.filter((c) => c === 2).length !== r.p.n) return
    setR({ ...r, done: true })
    const ms = clock.get() + r.hints * 20_000
    finish(r.mode === 'daily' ? `daily-${dayKey()}` : r.mode, ms).then(setBest)
  }, [r, cells, bad, clock, finish])

  if (!r) {
    return (
      <StartScreen emoji="⭐" title="Starfield" intro="Place one star in every row, every column and every colour. Stars never touch, not even at the corners." onPick={start}
        options={MODES.map((m) => {
          const b = localBest('starfield', m.key === 'daily' ? `daily-${dayKey()}` : m.key)
          return { ...m, foot: b ? `Best ${formatTime(b.timeMs)}` : undefined }
        })} />
    )
  }
  const { n, region } = r.p
  const colors = PALETTES[prefs.palette]
  const dark = prefs.palette === 'space'

  const cycle = (i: number) => {
    const next = cells.slice()
    if (cells[i] === 0) next[i] = 1
    else if (cells[i] === 1) {
      next[i] = 2
      if (prefs.auto) for (const k of ruledOut(r.p, i)) if (next[k] === 0) next[k] = 1
      playSound('match')
    } else next[i] = 0
    if (next[i] !== 2) playSound('pop')
    commit(next)
  }
  const cellAt = (e: React.PointerEvent) => {
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-i]')
    return el ? Number(el.dataset.i) : -1
  }
  const down = (e: React.PointerEvent) => {
    const i = cellAt(e)
    if (i < 0 || r.done) return
    drag.current = { start: i, value: cells[i] === 1 ? 0 : 1, moved: false }
  }
  const move = (e: React.PointerEvent) => {
    const d = drag.current
    if (!d || !e.buttons) return
    const i = cellAt(e)
    if (i < 0 || (i === d.start && !d.moved)) return
    if (!d.moved) {
      d.moved = true
      setPast((h) => [...h.slice(-80), cells])
    }
    // Dragging paints (or clears) crosses; stars are left alone.
    setCells((c) => c.map((v, k) => ((k === i || k === d.start) && v !== 2 ? d.value : v)))
  }
  const up = () => {
    const d = drag.current
    drag.current = null
    if (d && !d.moved) cycle(d.start)
  }
  const hint = () => {
    // First fix a wrong star; otherwise reveal one.
    const wrong = cells.findIndex((v, i) => v === 2 && r.p.stars[Math.floor(i / n)] !== i % n)
    const next = cells.slice()
    let at = wrong
    if (wrong >= 0) next[wrong] = 1
    else {
      const row = r.p.stars.findIndex((c, k) => cells[k * n + c] !== 2)
      if (row < 0) return
      at = row * n + r.p.stars[row]
      next[at] = 2
      if (prefs.auto) for (const k of ruledOut(r.p, at)) if (next[k] === 0) next[k] = 1
    }
    setFlash(at)
    setR({ ...r, hints: r.hints + 1 })
    commit(next)
  }
  const placed = cells.filter((c) => c === 2).length
  const label = MODES.find((m) => m.key === r.mode)!.label

  return (
    <div className="stage-grid">
      <div className="stage-board">
        <style>{`@keyframes sf-in{0%{transform:scale(0) rotate(-120deg)}70%{transform:scale(1.25) rotate(10deg)}} .sf-star{animation:sf-in .4s ease} .sf-win .sf-star{animation:tile-bob 1.4s ease-in-out infinite} @keyframes sf-flash{50%{box-shadow:inset 0 0 0 5px #fff}} .sf-flash{animation:sf-flash .6s 3}`}</style>
        <div className={`relative grid touch-none select-none overflow-hidden rounded-2xl shadow-2xl ${r.done ? 'sf-win' : ''}`} style={{ gridTemplateColumns: `repeat(${n}, 1fr)`, border: '4px solid #0f172a', background: '#0f172a' }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerLeave={() => (drag.current = null)} role="grid" aria-label="Star puzzle">
          {cells.map((v, i) => {
            const row = Math.floor(i / n), c = i % n
            const thick = (k: number) => (region[k] !== region[i] ? '3px solid #0f172a' : `1px solid ${dark ? 'rgba(255,255,255,.14)' : 'rgba(15,23,42,.22)'}`)
            return (
              <button key={i} data-i={i} role="gridcell" aria-label={`Row ${row + 1}, column ${c + 1}, ${['empty', 'marked', 'star'][v]}`}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!r.done) cycle(i) } }}
                className={`flex aspect-square items-center justify-center transition-[filter] hover:brightness-110 ${flash === i ? 'sf-flash' : ''}`}
                style={{
                  background: `linear-gradient(145deg, rgba(255,255,255,${dark ? 0.12 : 0.4}), rgba(255,255,255,0) 55%), ${colors[region[i]]}`,
                  borderRight: c < n - 1 ? thick(i + 1) : undefined, borderBottom: row < n - 1 ? thick(i + n) : undefined,
                  boxShadow: prefs.errors && bad.has(i) ? 'inset 0 0 0 4px #dc2626' : undefined,
                  fontSize: `calc(var(--board-w, 520px) / ${n} * 0.5)`, containerType: 'inline-size',
                }}>
                {v === 2 ? <span className="sf-star pointer-events-none leading-none" style={{ fontSize: '58cqw', filter: 'drop-shadow(0 3px 3px rgba(0,0,0,.4))' }}>{prefs.icon}</span>
                  : v === 1 ? <span className="pointer-events-none leading-none" style={{ fontSize: '30cqw', color: dark ? 'rgba(255,255,255,.55)' : 'rgba(15,23,42,.5)' }}>✕</span> : null}
              </button>
            )
          })}
        </div>
        <ResizeHandle />
      </div>
      <div className="space-y-4">
        {r.done ? (
          <ResultCard emoji="🌟" title="Solved!" best={best} stats={[['Time', formatTime(clock.ms)], ['Hints', r.hints]]}>
            <button className="btn-primary" onClick={() => start(r.mode === 'daily' ? '7' : r.mode)}>Next puzzle</button>
            <ShareButton text={`MindGames Starfield ${r.mode === 'daily' ? `#${dayNumber()}` : label} ⭐ solved in ${formatTime(clock.ms)}\n${location.origin}${import.meta.env.BASE_URL}starfield`} />
          </ResultCard>
        ) : (
          <div className="card space-y-3">
            <div className="flex items-center justify-between"><p className="font-semibold">{label}</p><p className="text-2xl font-extrabold tabular-nums">{formatTime(clock.ms)}</p></div>
            <div className="h-2 overflow-hidden rounded-full bg-slate-800"><div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${(placed / n) * 100}%` }} /></div>
            <p className="text-sm text-slate-400">{placed} of {n} stars placed{prefs.errors && bad.size > 0 && <span className="text-red-400"> · some stars clash</span>}</p>
            <div className="flex flex-wrap gap-2">
              <button className="btn-ghost" disabled={!past.length} onClick={() => { setCells(past.at(-1)!); setPast(past.slice(0, -1)) }}>↶ Undo</button>
              <button className="btn-ghost" onClick={() => commit(Array(n * n).fill(0))}>🧹 Clear</button>
              <button className="btn-ghost" onClick={hint}>💡 Hint (+20s)</button>
              <button className={pill(prefs.auto)} onClick={() => set({ auto: !prefs.auto })}>Auto ✕</button>
            </div>
          </div>
        )}
        <div className="card text-sm text-slate-400">
          <p className="mb-1 font-semibold text-slate-200">How it works</p>
          <ul className="list-disc space-y-1 pl-4">
            <li>Tap once for ✕ (no star here), twice for a star, three times to clear.</li>
            <li>Drag across cells to mark many ✕ at once.</li>
            <li>One star per row, column and colour. Stars never touch.</li>
          </ul>
        </div>
        <button className="text-sm text-slate-500 hover:text-slate-300" onClick={() => setR(null)}>← All sizes</button>
      </div>
    </div>
  )
}
