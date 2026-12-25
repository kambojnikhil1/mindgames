import { useEffect, useMemo, useState } from 'react'
import { BG, ResizeHandle, ResultCard, ShareButton, StartScreen, dayKey, dayNumber, formatTime, localBest, playSound, randomSeed, useClock, useFinish, useGameSettings } from '../../platform/sdk'
import { errors, explain, generate, type Bit, type Puzzle } from './engine'
import { BINARY_DEFAULTS, LOOKS } from './prefs'

const MODES = [
  { key: 'daily', n: 8, emoji: '📅', label: 'Daily grid', sub: '8×8, same for everyone', bg: BG.violet },
  { key: '6', n: 6, emoji: '🐣', label: 'Easy 6×6', sub: 'A quick warm-up', bg: BG.green },
  { key: '8', n: 8, emoji: '🎯', label: 'Medium 8×8', sub: 'A few minutes', bg: BG.blue },
  { key: '10', n: 10, emoji: '🧠', label: 'Hard 10×10', sub: 'Look further ahead', bg: BG.orange },
  { key: '12', n: 12, emoji: '🌌', label: 'Expert 12×12', sub: 'A long think', bg: BG.slate },
]

export default function BinaryGrid() {
  const [prefs] = useGameSettings('binary-grid', BINARY_DEFAULTS)
  const [r, setR] = useState<{ mode: string; p: Puzzle; done: boolean; hints: number } | null>(null)
  const [g, setG] = useState<Bit[]>([])
  const [past, setPast] = useState<Bit[][]>([])
  const [note, setNote] = useState<{ i: number; why: string } | null>(null)
  const [best, setBest] = useState(false)
  const clock = useClock(!!r && !r.done)
  const finish = useFinish('binary-grid')
  const look = LOOKS[prefs.look]

  const start = (key: string) => {
    const m = MODES.find((x) => x.key === key)!
    const p = generate(m.n, key === 'daily' ? dayKey() : randomSeed())
    setR({ mode: key, p, done: false, hints: 0 })
    setG(p.given)
    setPast([])
    setNote(null)
    setBest(false)
    clock.reset()
  }
  const bad = useMemo(() => (r ? errors(g, r.p.n) : new Set<number>()), [r, g])
  useEffect(() => {
    if (!r || r.done || bad.size || g.includes(-1)) return
    setR({ ...r, done: true })
    finish(r.mode === 'daily' ? `daily-${dayKey()}` : r.mode, clock.get() + r.hints * 15_000).then(setBest)
  }, [r, g, bad, clock, finish])

  if (!r) {
    return <StartScreen emoji="🌗" title="Binary Grid" intro="Fill the grid with suns and moons. Never three alike in a line, and the same number of each in every row and column." onPick={start}
      options={MODES.map((m) => { const b = localBest('binary-grid', m.key === 'daily' ? `daily-${dayKey()}` : m.key); return { ...m, foot: b ? `Best ${formatTime(b.timeMs)}` : undefined } })} />
  }
  const { n, given } = r.p
  const put = (i: number, v: Bit) => { setPast((h) => [...h.slice(-200), g]); setG(g.map((x, k) => (k === i ? v : x))); setNote(null) }
  const tap = (i: number, back = false) => {
    if (given[i] !== -1 || r.done) return
    playSound('pop')
    put(i, (back ? { '-1': 1, 1: 0, 0: -1 } : { '-1': 0, 0: 1, 1: -1 })[String(g[i]) as '0'] as Bit)
  }
  const hint = () => {
    const h = explain(g, r.p)
    if (!h) return
    playSound('match')
    put(h.i, h.v)
    setNote({ i: h.i, why: h.why })
    setR({ ...r, hints: r.hints + 1 })
  }
  const num = (idx: number[], v: 0 | 1) => idx.filter((i) => g[i] === v).length
  const all = [...Array(n).keys()]
  const tally = (idx: number[]) => { const a = num(idx, 0), b = num(idx, 1), ok = a === n / 2 && b === n / 2; return <span className={`tabular-nums ${ok ? 'text-emerald-400' : a > n / 2 || b > n / 2 ? 'text-red-400' : 'text-slate-300'}`}>{ok ? '✓' : `${n / 2 - a}·${n / 2 - b}`}</span> }
  const filled = g.filter((v) => v !== -1).length
  return (
    <div className="stage-grid">
      <style>{`@keyframes bg-in{from{transform:rotateY(90deg) scale(.7)}} .bg-t{animation:bg-in .22s ease-out} @keyframes bg-n{50%{transform:scale(1.12)}} .bg-n{animation:bg-n .6s 3} @keyframes bg-w{50%{transform:translateY(-14%)}} .bg-w{animation:bg-w .7s ease both}`}</style>
      <div className="stage-board">
        <div className="select-none rounded-3xl border border-slate-800 bg-slate-900/80 p-[2.4%] shadow-2xl">
          <div className="grid" style={{ gridTemplateColumns: `repeat(${n}, 1fr)${prefs.counts ? ' 0.62fr' : ''}`, gap: 'calc(var(--board-w, 520px) * .008)' }} role="grid" aria-label="Binary grid">
            {all.flatMap((row) => [
              ...all.map((c) => {
                const i = row * n + c, v = g[i], fixed = given[i] !== -1
                return (
                  <button key={i} role="gridcell" aria-label={`Row ${row + 1} column ${c + 1} ${v === -1 ? 'empty' : look.s[v]}${fixed ? ' fixed' : ''}`} onClick={() => tap(i)} onContextMenu={(e) => { e.preventDefault(); tap(i, true) }}
                    className={`relative flex aspect-square items-center justify-center rounded-[18%] bg-slate-800/80 shadow-inner ${fixed ? 'cursor-default' : 'hover:bg-slate-700'} ${note?.i === i ? 'bg-n' : ''}`} style={{ containerType: 'inline-size', perspective: 300 }}>
                    {v !== -1 && (
                      <span key={v} className={`bg-t flex h-full w-full items-center justify-center rounded-[18%] font-extrabold leading-none ${r.done ? 'bg-w' : ''}`} style={{ background: look.bg[v], color: look.ink?.[v] ?? '#fff', fontSize: '56cqw', animationDelay: r.done ? `${(row + c) * 45}ms` : undefined, boxShadow: `inset 0 -4px 0 rgba(0,0,0,.2), inset 0 2px 2px rgba(255,255,255,.45), 0 4px 8px -4px rgba(0,0,0,.6)${prefs.errors && bad.has(i) ? ', 0 0 0 4px #ef4444' : ''}` }}>
                        {look.s[v]}
                      </span>
                    )}
                    {fixed && <span className="absolute bottom-[7%] right-[9%] h-[9%] w-[9%] rounded-full bg-black/50" title="Given" />}
                  </button>
                )
              }),
              ...(prefs.counts ? [<span key={`r${row}`} className="flex items-center justify-center text-[max(11px,calc(var(--board-w,520px)*.025))]">{tally(all.map((c) => row * n + c))}</span>] : []),
            ])}
            {prefs.counts && all.map((c) => <span key={`c${c}`} className="flex h-6 items-center justify-center text-[max(11px,calc(var(--board-w,520px)*.025))]">{tally(all.map((row) => row * n + c))}</span>)}
          </div>
        </div>
        <ResizeHandle />
      </div>
      <div className="space-y-4">
        {r.done ? (
          <ResultCard emoji="🌗" title="Perfect balance!" best={best} stats={[['Time', formatTime(clock.ms)], ['Hints', r.hints]]}>
            <button className="btn-primary" onClick={() => start(r.mode === 'daily' ? '8' : r.mode)}>Next grid</button>
            <ShareButton text={`MindGames Binary Grid ${r.mode === 'daily' ? `#${dayNumber()}` : `${n}×${n}`} 🌗 solved in ${formatTime(clock.ms)}\n${location.origin}${import.meta.env.BASE_URL}binary-grid`} />
          </ResultCard>
        ) : (
          <div className="card space-y-3">
            <div className="flex items-center justify-between"><p className="font-semibold">{MODES.find((m) => m.key === r.mode)!.label}</p><p className="text-2xl font-extrabold tabular-nums">{formatTime(clock.ms)}</p></div>
            <div className="h-2 overflow-hidden rounded-full bg-slate-800"><div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${(filled / (n * n)) * 100}%` }} /></div>
            {note && <p className="rounded-xl bg-amber-400/15 px-3 py-2 text-sm text-amber-200">💡 {note.why}</p>}
            <div className="flex flex-wrap gap-2">
              <button className="btn-ghost" disabled={!past.length} onClick={() => { setG(past.at(-1)!); setPast(past.slice(0, -1)) }}>↶ Undo</button>
              <button className="btn-ghost" onClick={hint}>💡 Hint (+15s)</button>
              <button className="btn-ghost" onClick={() => { setPast((h) => [...h, g]); setG(given) }}>🧹 Restart</button>
            </div>
          </div>
        )}
        <div className="card text-sm text-slate-400">
          <ul className="list-disc space-y-1 pl-4">
            <li>Tap: {look.s[0]} → {look.s[1]} → empty. Dotted squares are fixed.</li>
            <li>Never three {look.s[0]} or three {look.s[1]} next to each other in a line.</li>
            <li>Every row and column has {n / 2} of each, and no two rows (or columns) match.</li>
          </ul>
        </div>
        <button className="text-sm text-slate-500 hover:text-slate-300" onClick={() => setR(null)}>← All sizes</button>
      </div>
    </div>
  )
}
