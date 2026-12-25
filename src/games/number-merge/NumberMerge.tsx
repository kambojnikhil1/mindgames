import { useCallback, useEffect, useRef, useState } from 'react'
import { BG, ResizeHandle, ResultCard, ShareButton, StartScreen, StatRow, celebrate, localBest, playSound, useClock, useFinish, useGameSave, useGameSettings } from '../../platform/sdk'
import TileView from './TileView'
import { alive, newBoard, revive, slide, spawn, stuck, suggest, type Dir, type Tile } from './engine'
import { MERGE_DEFAULTS } from './prefs'

interface Saved { v: number; r: number; c: number }
interface Save { games: Record<string, { tiles: Saved[]; score: number; ms: number }>; biggest: number }
const SAVE0: Save = { games: {}, biggest: 0 }
interface Round { mode: string; n: number; tiles: Tile[]; score: number; goalSeen: boolean; over: boolean; undos: number }
const MODES = [
  { key: '4', n: 4, emoji: '🎯', label: 'Classic 4×4', sub: 'Reach 2048 and beyond', bg: BG.orange },
  { key: '5', n: 5, emoji: '🌿', label: 'Relaxed 5×5', sub: 'More room, bigger numbers', bg: BG.green },
  { key: '3', n: 3, emoji: '🔥', label: 'Tiny 3×3', sub: 'Very tricky', bg: BG.red },
  { key: 'rush', n: 4, emoji: '⏱️', label: '2-minute rush', sub: 'Score as much as you can', bg: BG.violet },
]
const RUSH_MS = 120_000
const KEYS: Record<string, Dir> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', a: 'left', d: 'right', w: 'up', s: 'down' }

export default function NumberMerge() {
  const [prefs] = useGameSettings('number-merge', MERGE_DEFAULTS)
  const [save, setSave] = useGameSave<Save>('number-merge', SAVE0)
  const [g, setG] = useState<Round | null>(null)
  const [past, setPast] = useState<{ tiles: Tile[]; score: number }[]>([])
  const [gain, setGain] = useState({ n: 0, k: 0 })
  const [best, setBest] = useState(false)
  const [tip, setTip] = useState<Dir | null>(null)
  const clock = useClock(!!g && !g.over)
  const finish = useFinish('number-merge')
  const ref = useRef<Round | null>(null)
  useEffect(() => { ref.current = g }, [g])

  const start = (key: string, fresh = false) => {
    const m = MODES.find((x) => x.key === key)!
    const s = fresh || key === 'rush' ? undefined : save.games[key]
    setG({ mode: key, n: m.n, tiles: s ? revive(s.tiles) : newBoard(m.n), score: s?.score ?? 0, goalSeen: !!s?.tiles.some((t) => t.v >= 2048), over: false, undos: 3 })
    setPast([])
    setBest(false)
    setTip(null)
    clock.reset(s?.ms ?? 0)
  }

  const end = useCallback((r: Round) => {
    setG({ ...r, over: true })
    setSave((s) => { const games = { ...s.games }; delete games[r.mode]; return { ...s, games } })
    if (r.score > 0) finish(r.mode, r.mode === 'rush' ? RUSH_MS : Math.max(1000, clock.get()), r.score, true).then(setBest)
  }, [clock, finish, setSave])

  const go = useCallback((dir: Dir) => {
    const r = ref.current
    if (!r || r.over) return
    const m = slide(r.tiles, r.n, dir)
    if (!m.moved) return
    setPast((p) => [...p.slice(-9), { tiles: alive(r.tiles), score: r.score }])
    setTip(null)
    const tiles = spawn(m.tiles, r.n)
    const next: Round = { ...r, tiles, score: r.score + m.gained }
    if (m.gained) { setGain((x) => ({ n: m.gained, k: x.k + 1 })); playSound(m.biggest >= 128 ? 'match' : 'pop') } else playSound('move')
    if (m.biggest >= 2048 && !r.goalSeen) { next.goalSeen = true; celebrate(140); playSound('win') }
    ref.current = next
    if (stuck(tiles, r.n)) return end(next)
    setG(next)
    const top = Math.max(...alive(tiles).map((t) => t.v))
    setSave((s) => ({ biggest: Math.max(s.biggest, top), games: r.mode === 'rush' ? s.games : { ...s.games, [r.mode]: { tiles: alive(tiles).map(({ v, r, c }) => ({ v, r, c })), score: next.score, ms: clock.get() } } }))
  }, [clock, end, setSave])

  useEffect(() => {
    if (!g || g.over) return
    const on = (e: KeyboardEvent) => {
      const d = KEYS[e.key]
      if (!d || e.ctrlKey || e.metaKey || /INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement).tagName)) return
      e.preventDefault()
      go(d)
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [g, go])
  useEffect(() => { if (g?.mode === 'rush' && !g.over && clock.ms >= RUSH_MS) end(g) }, [g, clock.ms, end])

  const touch = useRef<{ x: number; y: number } | null>(null)
  if (!g) {
    return (
      <StartScreen emoji="🔢" title="Number Merge" intro="Slide the tiles. Equal numbers join and double. How high can you go?" onPick={(k) => start(k)}
        options={MODES.map((m) => {
          const b = localBest('number-merge', m.key)
          return { ...m, foot: save.games[m.key] ? `▶ Continue: ${save.games[m.key].score.toLocaleString()}` : b?.score ? `Best ${b.score.toLocaleString()}` : undefined }
        })}>
        {save.biggest > 0 && <div className="card mx-auto w-fit"><p className="mb-2 text-center text-sm text-slate-400">Your biggest tile</p><div className="mx-auto h-24 w-24"><TileView v={save.biggest} skin={prefs.skin} /></div></div>}
      </StartScreen>
    )
  }
  const top = Math.max(...alive(g.tiles).map((t) => t.v))
  const left = Math.max(0, Math.ceil((RUSH_MS - clock.ms) / 1000))
  const prevBest = localBest('number-merge', g.mode)?.score ?? 0
  const pct = 100 / g.n
  return (
    <div className="stage-grid">
      <style>{`@keyframes nm-in{from{transform:scale(0)}} @keyframes nm-pop{40%{transform:scale(1.18)}} @keyframes nm-gain{from{opacity:1;transform:translateY(0)}to{opacity:0;transform:translateY(-40px)}} .nm-t{transition:left .13s ease-out,top .13s ease-out}`}</style>
      <div className="stage-board">
        <div className="relative touch-none select-none rounded-3xl bg-slate-900 p-[1.5%] shadow-2xl ring-1 ring-slate-700" role="application" aria-label={`Number grid. Score ${g.score}. Use arrow keys.`}
          onPointerDown={(e) => (touch.current = { x: e.clientX, y: e.clientY })}
          onPointerMove={(e) => {
            const t = touch.current
            if (!t || !e.buttons) return
            const dx = e.clientX - t.x, dy = e.clientY - t.y
            if (Math.max(Math.abs(dx), Math.abs(dy)) < 28) return
            touch.current = null
            go(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up')
          }}
          onPointerUp={() => (touch.current = null)}>
          <div className="relative aspect-square">
            {Array.from({ length: g.n * g.n }, (_, i) => <span key={i} className="absolute p-[1.1%]" style={{ width: `${pct}%`, height: `${pct}%`, left: `${(i % g.n) * pct}%`, top: `${Math.floor(i / g.n) * pct}%` }}><span className="block h-full w-full rounded-[14%] bg-slate-800/80 shadow-inner" /></span>)}
            {g.tiles.slice().sort((a, b) => a.id - b.id).map((t) => (
              <span key={t.id} className="nm-t absolute p-[1.1%]" style={{ width: `${pct}%`, height: `${pct}%`, left: `${t.c * pct}%`, top: `${t.r * pct}%`, zIndex: t.gone ? 0 : t.merged ? 2 : 1 }}>
                <span key={t.v} className="block h-full w-full" style={{ animation: t.born ? 'nm-in .18s .09s backwards' : t.merged ? 'nm-pop .22s .1s' : undefined }}><TileView v={t.v} skin={prefs.skin} /></span>
              </span>
            ))}
            {tip && <span className="pop pointer-events-none absolute inset-0 z-10 flex items-center justify-center text-8xl drop-shadow-2xl">{{ left: '⬅️', right: '➡️', up: '⬆️', down: '⬇️' }[tip]}</span>}
          </div>
        </div>
        <ResizeHandle />
      </div>
      <div className="space-y-4">
        <div className="relative">
          <StatRow items={[['Score', g.score.toLocaleString()], ['Best', Math.max(prevBest, g.score).toLocaleString()], g.mode === 'rush' ? ['Time left', `${left}s`] : ['Top tile', top]]} />
          {gain.n > 0 && <span key={gain.k} className="pointer-events-none absolute left-8 top-0 font-extrabold text-emerald-300" style={{ animation: 'nm-gain .8s forwards' }}>+{gain.n}</span>}
        </div>
        {g.over ? (
          <ResultCard emoji={top >= 2048 ? '🏆' : '🧮'} title={g.mode === 'rush' ? 'Time’s up!' : 'No more moves'} best={best} stats={[['Score', g.score.toLocaleString()], ['Top tile', top]]}>
            <button className="btn-primary" onClick={() => start(g.mode, true)}>Play again</button>
            <ShareButton text={`MindGames Number Merge: ${g.score.toLocaleString()} points, top tile ${top} 🔢\n${location.origin}${import.meta.env.BASE_URL}number-merge`} />
          </ResultCard>
        ) : (
          <div className="card space-y-3">
            {g.goalSeen && <p className="font-semibold text-amber-300">🏆 You reached 2048! Keep going.</p>}
            <div className="flex flex-wrap gap-2">
              <button className="btn-ghost" disabled={!past.length || !g.undos || g.mode === 'rush'} onClick={() => { const p = past.at(-1)!; setG({ ...g, tiles: p.tiles.map((t) => ({ ...t, born: false, merged: false })), score: p.score, undos: g.undos - 1 }); setPast(past.slice(0, -1)) }}>↶ Undo ({g.undos})</button>
              <button className="btn-ghost" onClick={() => setTip(suggest(g.tiles, g.n))}>💡 Hint</button>
              <button className="btn-ghost" onClick={() => confirm('Start again?') && start(g.mode, true)}>🔄 New</button>
              {g.mode !== 'rush' && g.score > 0 && <button className="btn-ghost" onClick={() => end(g)}>🏁 Finish &amp; save score</button>}
            </div>
            <p className="text-xs text-slate-500">Swipe, or use the arrow keys. Your game is saved when you leave.</p>
          </div>
        )}
        <div className="card text-sm text-slate-400"><b className="text-slate-200">Tip:</b> keep your biggest tile in one corner and build a chain beside it.</div>
        <button className="text-sm text-slate-500 hover:text-slate-300" onClick={() => setG(null)}>← All modes</button>
      </div>
    </div>
  )
}
