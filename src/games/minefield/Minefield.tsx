import { useEffect, useRef, useState } from 'react'
import { BG, ResizeHandle, ResultCard, ShareButton, StartScreen, dayKey, dayNumber, formatTime, localBest, pill, playSound, randomSeed, useClock, useFinish, useGameSettings } from '../../platform/sdk'
import { deduce, flood, lay, near, type Field } from './engine'
import { MINE_DEFAULTS, NUM, NUM_DARK, SKINS } from './prefs'

const MODES = [
  { key: 'daily', w: 12, h: 12, m: 24, emoji: '📅', label: 'Daily field', sub: '12×12, same for everyone', bg: BG.violet },
  { key: 'easy', w: 9, h: 9, m: 10, emoji: '🐣', label: 'Easy', sub: '9×9 · 10 hidden', bg: BG.green },
  { key: 'medium', w: 16, h: 16, m: 40, emoji: '🎯', label: 'Medium', sub: '16×16 · 40 hidden', bg: BG.blue },
  { key: 'hard', w: 24, h: 16, m: 70, emoji: '🔥', label: 'Hard', sub: '24×16 · 70 hidden', bg: BG.orange },
  { key: 'expert', w: 30, h: 16, m: 99, emoji: '💀', label: 'Expert', sub: '30×16 · 99 hidden', bg: BG.red },
]
interface Round { mode: string; w: number; h: number; m: number; f: Field | null; state: 'play' | 'won' | 'lost'; hit: number; hints: number }

export default function Minefield() {
  const [prefs, set] = useGameSettings('minefield', MINE_DEFAULTS)
  const [r, setR] = useState<Round | null>(null)
  const [open, setOpen] = useState<Set<number>>(new Set())
  const [flags, setFlags] = useState<Set<number>>(new Set())
  const [glow, setGlow] = useState(-1)
  const [press, setPress] = useState<number[]>([])
  const [best, setBest] = useState(false)
  const clock = useClock(!!r?.f && r.state === 'play')
  const finish = useFinish('minefield')
  const hold = useRef<{ t: number; i: number; long: boolean } | null>(null)
  const skin = SKINS[prefs.skin]
  const nums = skin.ink === 'dark' ? NUM_DARK : NUM
  useEffect(() => () => { if (hold.current) clearTimeout(hold.current.t) }, [])

  const start = (key: string) => {
    let { w, h } = MODES.find((x) => x.key === key)!
    const { m } = MODES.find((x) => x.key === key)!
    if (w > h && window.innerWidth < 700) [w, h] = [h, w] // tall boards on phones
    const next: Round = { mode: key, w, h, m, f: null, state: 'play', hit: -1, hints: 0 }
    setFlags(new Set())
    setGlow(-1)
    setBest(false)
    clock.reset()
    if (key === 'daily') {
      // The daily field opens its centre for you, so everyone starts from the same place.
      const c = 6 * w + 6
      const f = lay(w, h, m, c, dayKey(), Infinity, 4000)
      const o = new Set<number>()
      flood(f, o, c)
      setOpen(o)
      setR({ ...next, f })
    } else { setOpen(new Set()); setR(next) }
  }

  const win = (x: Round, o: Set<number>) => {
    if (o.size < x.w * x.h - x.m) return
    setFlags(new Set(x.f!.mine.map((v, i) => (v ? i : -1)).filter((i) => i >= 0)))
    setR({ ...x, state: 'won' })
    finish(x.mode === 'daily' ? `daily-${dayKey()}` : x.mode, Math.max(500, clock.get() + x.hints * 10_000)).then(setBest)
  }
  const dig = (cells: number[]) => {
    if (!r || r.state !== 'play') return
    let x = r
    if (!x.f) x = { ...x, f: lay(x.w, x.h, x.m, cells[0], randomSeed()) }
    const o = new Set(open)
    for (const i of cells) {
      if (x.f!.mine[i]) {
        playSound('end')
        setR({ ...x, state: 'lost', hit: i })
        return
      }
      flood(x.f!, o, i)
    }
    playSound(o.size - open.size > 6 ? 'match' : 'pop')
    setOpen(o)
    setR(x)
    setGlow(-1)
    win(x, o)
  }
  const flag = (i: number) => {
    if (!r || r.state !== 'play' || open.has(i)) return
    const n = new Set(flags)
    if (!n.delete(i)) n.add(i)
    playSound('move')
    setFlags(n)
  }
  const tap = (i: number, alt: boolean) => {
    if (!r || r.state !== 'play') return
    if (open.has(i)) {
      // Tapping a number whose flags are complete opens the rest around it.
      const ns = near(i, r.w, r.h)
      if (r.f!.num[i] && ns.filter((k) => flags.has(k)).length === r.f!.num[i]) {
        const todo = ns.filter((k) => !flags.has(k) && !open.has(k))
        if (todo.length) dig(todo)
      }
      return
    }
    if (alt !== prefs.tapFlag) flag(i)
    else if (!flags.has(i)) dig([i])
  }
  const hint = () => {
    if (!r?.f || r.state !== 'play') return
    // Follow the logic only from what is open; fall back to any safe cell.
    const known = new Set<number>()
    for (;;) {
      const d = deduce(r.f, open, known)
      if (d.safe.length) return done(d.safe[0])
      const more = d.mines.filter((k) => !known.has(k))
      if (!more.length) break
      more.forEach((k) => known.add(k))
    }
    const any = r.f.mine.findIndex((v, i) => !v && !open.has(i))
    if (any >= 0) done(any)
    function done(i: number) { setGlow(i); setR({ ...r!, hints: r!.hints + 1 }); if (flags.has(i)) { const n = new Set(flags); n.delete(i); setFlags(n) } }
  }

  if (!r) {
    return <StartScreen emoji={skin.mine} title="Minefield" intro="Numbers tell you how many hidden dangers touch a square. Clear every safe square. Fields are built so you never have to guess." onPick={start}
      options={MODES.map((m) => { const b = localBest('minefield', m.key === 'daily' ? `daily-${dayKey()}` : m.key); return { ...m, foot: b ? `Best ${formatTime(b.timeMs)}` : undefined } })} />
  }
  const { w, h, f } = r
  const over = r.state !== 'play'
  const evt = (i: number) => ({
    onPointerDown: (e: React.PointerEvent) => {
      if (e.button === 2) return
      if (open.has(i)) setPress(near(i, w, h))
      if (e.pointerType === 'mouse') { hold.current = null; return }
      hold.current = { i, long: false, t: window.setTimeout(() => { if (hold.current) { hold.current.long = true; navigator.vibrate?.(20); flag(i) } }, 330) }
    },
    onPointerUp: () => { setPress([]); if (hold.current) clearTimeout(hold.current.t) },
    onPointerLeave: () => { setPress([]); if (hold.current) clearTimeout(hold.current.t) },
    onPointerCancel: () => { if (hold.current) clearTimeout(hold.current.t) },
    onClick: () => { if (hold.current?.long) { hold.current = null; return } tap(i, false) },
    onContextMenu: (e: React.MouseEvent) => { e.preventDefault(); if (!hold.current) tap(i, true) },
  })
  const face = r.state === 'won' ? '😎' : r.state === 'lost' ? '😵' : press.length ? '😮' : '🙂'
  return (
    <div className="stage-grid">
      <style>{`.mf-c{box-shadow:inset 1px 1px 0 rgba(255,255,255,.28),inset -1px -2px 0 rgba(0,0,0,.14);transition:filter .1s,transform .1s}.mf-c:hover{filter:brightness(1.12)} @keyframes mf-pop{from{transform:scale(0) translateY(-60%)}} .mf-f{animation:mf-pop .2s cubic-bezier(.3,1.6,.6,1)} @keyframes mf-boom{0%{transform:scale(0)}60%{transform:scale(1.5)}} .mf-b{animation:mf-boom .35s backwards} @keyframes mf-sh{20%,60%{transform:translate(-7px,3px)}40%,80%{transform:translate(7px,-3px)}} .mf-sh{animation:mf-sh .4s} @keyframes mf-gl{50%{box-shadow:inset 0 0 0 4px #fde047,0 0 14px #fde047}} .mf-gl{animation:mf-gl .8s infinite}`}</style>
      <div className="stage-board">
        <div className="mb-2 flex items-center justify-between rounded-2xl border border-slate-800 bg-slate-900/80 px-4 py-2 text-xl font-extrabold tabular-nums">
          <span title="Still to find">{skin.flag} {r.m - flags.size}</span>
          <button className="text-3xl transition hover:scale-110 active:scale-95" onClick={() => start(r.mode)} aria-label="New game">{face}</button>
          <span>⏱ {Math.floor(clock.ms / 1000)}</span>
        </div>
        <div className={`overflow-x-auto rounded-2xl shadow-2xl ${r.state === 'lost' && prefs.shake ? 'mf-sh' : ''}`} style={{ touchAction: 'manipulation' }}>
          <div className="grid select-none overflow-hidden rounded-2xl" style={{ gridTemplateColumns: `repeat(${w}, minmax(${w > 12 ? 20 : 26}px, 1fr))`, WebkitTouchCallout: 'none' }} role="grid" aria-label="Minefield">
            {Array.from({ length: w * h }, (_, i) => {
              const shade = (Math.floor(i / w) + (i % w)) % 2
              const isOpen = open.has(i), fl = flags.has(i), n = f?.num[i] ?? 0
              const show = over && f?.mine[i] && !fl
              const wrong = r.state === 'lost' && fl && !f?.mine[i]
              const dist = r.hit >= 0 ? Math.hypot(Math.floor(i / w) - Math.floor(r.hit / w), (i % w) - (r.hit % w)) : 0
              return (
                <button key={i} role="gridcell" {...evt(i)} aria-label={`Row ${Math.floor(i / w) + 1} column ${(i % w) + 1} ${isOpen ? n || 'clear' : fl ? 'flagged' : 'covered'}`}
                  className={`flex aspect-square items-center justify-center font-extrabold leading-none ${isOpen ? '' : 'mf-c'} ${glow === i ? 'mf-gl' : ''}`}
                  style={{ containerType: 'inline-size', background: i === r.hit ? '#ef4444' : isOpen ? skin.open[shade] : skin.cover[shade], filter: !isOpen && !fl && press.includes(i) ? 'brightness(.8)' : undefined }}>
                  <span style={{ fontSize: '62cqw', color: nums[n], fontFamily: 'var(--font-display)' }}>
                    {isOpen ? (n || '') : show ? <span className="mf-b inline-block" style={{ animationDelay: `${dist * 45}ms` }}>{skin.mine}</span> : fl ? <span className="mf-f inline-block">{wrong ? '❌' : skin.flag}</span> : ''}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
        <ResizeHandle />
      </div>
      <div className="space-y-4">
        {over ? (
          <ResultCard emoji={r.state === 'won' ? '🏆' : skin.mine} title={r.state === 'won' ? 'Field cleared!' : 'Oh no!'} best={best} stats={[['Time', formatTime(clock.ms)], ['Cleared', `${Math.round((open.size / (w * h - r.m)) * 100)}%`]]}>
            <button className="btn-primary" onClick={() => start(r.mode)}>{r.state === 'won' ? 'Play again' : 'Try again'}</button>
            {r.state === 'won' && <ShareButton text={`MindGames Minefield ${r.mode === 'daily' ? `#${dayNumber()}` : r.mode} ${skin.mine} cleared in ${formatTime(clock.ms)}\n${location.origin}${import.meta.env.BASE_URL}minefield`} />}
          </ResultCard>
        ) : (
          <div className="card space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <button className={`${pill(!prefs.tapFlag)} !rounded-xl py-3 text-base`} onClick={() => set({ tapFlag: false })}>⛏️ Dig</button>
              <button className={`${pill(prefs.tapFlag)} !rounded-xl py-3 text-base`} onClick={() => set({ tapFlag: true })}>{skin.flag} Mark</button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button className="btn-ghost" disabled={!f} onClick={hint}>💡 Safe square (+10s)</button>
              {f && <span className="text-xs text-slate-400">{f.fair ? '✓ No guessing needed' : '🎲 This one may need a guess'}</span>}
            </div>
          </div>
        )}
        <div className="card text-sm text-slate-400">
          <ul className="list-disc space-y-1 pl-4">
            <li>Tap to dig. Right-click or long-press to mark {skin.flag}.</li>
            <li>A <b>3</b> means three {skin.mine} touch that square.</li>
            <li>Tap a number with all its marks placed to open the rest around it.</li>
          </ul>
        </div>
        <button className="text-sm text-slate-500 hover:text-slate-300" onClick={() => setR(null)}>← All levels</button>
      </div>
    </div>
  )
}
