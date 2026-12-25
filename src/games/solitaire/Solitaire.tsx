import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react'
import { Link } from 'react-router-dom'
import PlayingCard, { CardSlot, SUIT_ICON, type Card } from '../../platform/cards/PlayingCard'
import { celebrate, formatTime, localBest, playSound, submitScore, useAuth, useGameSettings } from '../../platform/sdk'
import { logActivity } from '../../lib/training'
import { autoStep, canAutoFinish, cardsAt, deal, drawStock, findHint, isWon, moveToFoundation, moveToTableau, smartMove, type Loc, type SolState } from './engine'
import { SOL_DEFAULTS } from './prefs'

const SAVE_KEY = 'mindgames.solitaire.current'
interface Saved { state: SolState; elapsed: number }

function load(): Saved | null {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY) ?? 'null') as Saved | null
    return s && !isWon(s.state) ? s : null
  } catch {
    return null
  }
}

interface Drag { from: Loc; cards: Card[]; x: number; y: number; ox: number; oy: number; sx: number; sy: number; moved: boolean }

export default function Solitaire() {
  const { user } = useAuth()
  const [prefs, setPrefs] = useGameSettings('solitaire', SOL_DEFAULTS)
  const [saved] = useState(load)
  const [state, setState] = useState<SolState | null>(saved?.state ?? null)
  const [history, setHistory] = useState<SolState[]>([])
  const [elapsed, setElapsed] = useState(saved?.elapsed ?? 0)
  const [hint, setHint] = useState<Loc | 'stock' | null>(null)
  const [drag, setDrag] = useState<Drag | null>(null)
  const [won, setWon] = useState<{ ms: number; best: boolean } | null>(null)
  const [autoing, setAutoing] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(88)

  // Card width follows the table width (and the board size the player picked).
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setW(Math.max(40, Math.min(130, Math.floor((e.contentRect.width - 8) / 7.75)))))
    ro.observe(el)
    return () => ro.disconnect()
  }, [state === null])

  // Timer runs once the first move is made.
  const running = !!state && state.moves > 0 && !won
  useEffect(() => {
    if (!running) return
    const id = window.setInterval(() => setElapsed((e) => e + 1000), 1000)
    return () => clearInterval(id)
  }, [running])

  useEffect(() => {
    if (state && !won) localStorage.setItem(SAVE_KEY, JSON.stringify({ state, elapsed }))
  }, [state, elapsed, won])

  const start = (draw: 1 | 3) => {
    setPrefs({ draw })
    setState(deal(draw))
    setHistory([])
    setElapsed(0)
    setWon(null)
    setHint(null)
  }

  const finish = useCallback(
    async (s: SolState, ms: number) => {
      localStorage.removeItem(SAVE_KEY)
      logActivity()
      celebrate(120)
      playSound('win')
      const r = await submitScore(user?.id ?? null, 'solitaire', `draw${s.draw}`, ms, s.moves)
      setWon({ ms, best: r.best })
    },
    [user],
  )

  const commit = useCallback(
    (next: SolState | null, sound: 'pop' | 'match' | 'miss' = 'pop') => {
      if (!next || !state) {
        if (sound === 'miss') playSound('miss')
        return false
      }
      setHistory((h) => [...h.slice(-300), state])
      setState(next)
      setHint(null)
      playSound(next.foundations.flat().length > state.foundations.flat().length ? 'match' : sound)
      if (isWon(next)) finish(next, elapsed)
      return true
    },
    [state, elapsed, finish],
  )

  // Auto-finish: once everything is face up, send cards home one by one.
  useEffect(() => {
    if (!autoing || !state) return
    const next = autoStep(state)
    if (!next) {
      setAutoing(false)
      return
    }
    const id = window.setTimeout(() => commit(next), 110)
    return () => clearTimeout(id)
  }, [autoing, state, commit])

  const undo = () => {
    if (!history.length || won) return
    setState(history[history.length - 1])
    setHistory(history.slice(0, -1))
  }

  // Dragging (mouse and touch). A press without movement counts as a click (smart move).
  const onDown = (from: Loc) => (e: RPointerEvent<HTMLDivElement>) => {
    if (!state || won || autoing) return
    const cards = cardsAt(state, from)
    if (!cards.length) return
    const r = e.currentTarget.getBoundingClientRect()
    setDrag({ from, cards, x: e.clientX, y: e.clientY, ox: e.clientX - r.left, oy: e.clientY - r.top, sx: e.clientX, sy: e.clientY, moved: false })
  }
  useEffect(() => {
    if (!drag) return
    const move = (e: PointerEvent) => setDrag((d) => (d ? { ...d, x: e.clientX, y: e.clientY, moved: d.moved || Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 6 } : d))
    const up = (e: PointerEvent) => {
      const d = drag
      setDrag(null)
      if (!state) return
      if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) <= 6) {
        commit(smartMove(state, d.from), 'miss')
        return
      }
      const target = document.elementsFromPoint(e.clientX, e.clientY).map((el) => (el as HTMLElement).closest?.('[data-drop]') as HTMLElement | null).find(Boolean)
      const id = target?.dataset.drop
      if (!id) return
      const i = Number(id.slice(1))
      commit(id[0] === 'f' ? moveToFoundation(state, d.from, i) : moveToTableau(state, d.from, i), 'miss')
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up, { once: true })
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
    }
  }, [drag !== null]) // eslint-disable-line react-hooks/exhaustive-deps

  // Keyboard: space = draw, Ctrl+Z = undo, H = hint.
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (!state || (e.target as HTMLElement).tagName === 'INPUT') return
      if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
        e.preventDefault()
        undo()
      } else if (e.key === ' ') {
        e.preventDefault()
        commit(drawStock(state))
      } else if (e.key === 'h' || e.key === 'H') setHint(findHint(state))
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  })

  if (!state) {
    return (
      <div className="mx-auto max-w-2xl space-y-6 text-center">
        <div>
          <h1 className="text-4xl font-extrabold">🃏 Solitaire</h1>
          <p className="text-slate-400">Classic Klondike. Build each suit from Ace to King. Drag cards, or just tap one and it jumps to the best spot.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {([1, 3] as const).map((d) => {
            const best = localBest('solitaire', `draw${d}`)
            return (
              <button key={d} onClick={() => start(d)} className="group relative overflow-hidden rounded-3xl p-6 text-left text-white shadow-xl transition hover:-translate-y-1" style={{ background: d === 1 ? 'linear-gradient(135deg,#22c55e,#0f5132)' : 'linear-gradient(135deg,#6366f1,#312e81)' }}>
                <span className="absolute -bottom-4 -right-2 text-7xl opacity-30 transition group-hover:rotate-12 group-hover:scale-110">{d === 1 ? '🂡' : '🂮'}</span>
                <p className="text-2xl font-extrabold">Draw {d}</p>
                <p className="text-sm text-white/85">{d === 1 ? 'Relaxed: turn one card at a time' : 'Classic challenge: three at a time'}</p>
                {best && <p className="mt-2 text-xs text-white/80">Best {formatTime(best.timeMs)} · {best.score} moves</p>}
              </button>
            )
          })}
        </div>
        <p className="text-sm"><Link to="/leaderboard?game=solitaire" className="text-emerald-400 hover:underline">🏆 Solitaire leaderboard</Link></p>
      </div>
    )
  }

  const draggingIds = new Set(drag?.moved ? drag.cards.map((c) => c.id) : [])
  const isHint = (l: Loc) => hint && hint !== 'stock' && hint.kind === l.kind && (l.kind === 'waste' || (hint as { i: number }).i === (l as { i: number }).i) && (l.kind !== 'tableau' || (hint as { index: number }).index === l.index)
  const gap = Math.round(w * 0.12)
  const downOff = Math.round(w * 0.16)
  const upOff = Math.round(w * 0.32)
  const wasteShown = state.waste.slice(-state.draw)

  return (
    <div className="stage-grid">
      <div className="stage-board">
        <div ref={box} className={`felt ${prefs.felt === 'green' ? '' : `felt-${prefs.felt}`} relative select-none p-3 sm:p-4`} style={{ ['--card-w' as string]: `${w}px`, minHeight: w * 5.2 }}>
          {/* Top row: stock, waste, foundations */}
          <div className="mb-4 flex items-start" style={{ gap }}>
            <div onClick={() => commit(drawStock(state))} className={hint === 'stock' ? 'rounded-lg ring-4 ring-amber-300' : ''} title="Draw (space)">
              {state.stock.length ? (
                <div className="relative">
                  {state.stock.length > 1 && <PlayingCard card={null} faceUp={false} back={prefs.back} className="absolute left-[3px] top-[3px]" />}
                  <PlayingCard card={null} faceUp={false} back={prefs.back} onClick={() => undefined} />
                  <span className="absolute -bottom-2 -right-2 rounded-full bg-black/60 px-1.5 text-[10px] font-bold text-white">{state.stock.length}</span>
                </div>
              ) : (
                <CardSlot label={state.waste.length ? '↻' : ''} onClick={() => undefined} />
              )}
            </div>
            <div className="relative" style={{ width: w + (state.draw === 3 ? w * 0.5 : 0), height: w * 1.4 }}>
              {!wasteShown.length && <CardSlot />}
              {wasteShown.map((c, k) => {
                const isTop = k === wasteShown.length - 1
                return (
                  <PlayingCard
                    key={c.id}
                    card={c}
                    back={prefs.back}
                    className={`absolute top-0 ${isTop ? '' : 'pointer-events-none'} ${draggingIds.has(c.id) ? 'opacity-0' : ''} pc-deal`}
                    style={{ left: k * w * 0.25, ['--dx' as string]: `${-w}px`, ['--dy' as string]: '0px', ['--dr' as string]: '0deg' }}
                    hint={isTop && !!isHint({ kind: 'waste' })}
                    onPointerDown={isTop ? onDown({ kind: 'waste' }) : undefined}
                  />
                )
              })}
            </div>
            <div className="ml-auto flex" style={{ gap }}>
              {state.foundations.map((f, i) => (
                <div key={i} data-drop={`f${i}`}>
                  {f.length ? (
                    <PlayingCard card={f[f.length - 1]} back={prefs.back} className={draggingIds.has(f[f.length - 1].id) ? 'opacity-40' : ''} onPointerDown={onDown({ kind: 'foundation', i })} />
                  ) : (
                    <CardSlot label={['♠', '♥', '♦', '♣'][i]} />
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Tableau */}
          <div className="grid grid-cols-7" style={{ gap }}>
            {state.tableau.map((col, i) => {
              let y = 0
              const tops = col.map((s) => {
                const t = y
                y += s.up ? upOff : downOff
                return t
              })
              return (
                <div key={i} data-drop={`t${i}`} className="relative" style={{ height: Math.max(w * 1.4, (tops[tops.length - 1] ?? 0) + w * 1.45) }}>
                  {!col.length && <CardSlot label="K" />}
                  {col.map((s, k) => (
                    <PlayingCard
                      key={s.card.id}
                      card={s.card}
                      faceUp={s.up}
                      back={prefs.back}
                      className={`absolute left-0 ${draggingIds.has(s.card.id) ? 'opacity-0' : ''}`}
                      style={{ top: tops[k], zIndex: k }}
                      hint={!!isHint({ kind: 'tableau', i, index: k })}
                      onPointerDown={s.up ? onDown({ kind: 'tableau', i, index: k }) : undefined}
                      onDoubleClick={() => s.up && k === col.length - 1 && commit(moveToFoundation(state, { kind: 'tableau', i, index: k }))}
                    />
                  ))}
                </div>
              )
            })}
          </div>

          {won && <WinCascade w={w} />}
        </div>
      </div>

      <div className="space-y-4">
        <div className="card grid grid-cols-3 text-center">
          <div><p className="text-xs text-slate-400">Time</p><p className="font-mono text-xl font-bold">{formatTime(won?.ms ?? elapsed)}</p></div>
          <div><p className="text-xs text-slate-400">Moves</p><p className="text-xl font-bold">{state.moves}</p></div>
          <div><p className="text-xs text-slate-400">Home</p><p className="text-xl font-bold">{state.foundations.flat().length}/52</p></div>
        </div>
        {won ? (
          <div className="card space-y-3 text-center">
            <p className="text-5xl">🏆</p>
            <h2 className="text-xl font-bold">You won!</h2>
            <p className="text-slate-300">{formatTime(won.ms)} · {state.moves} moves</p>
            {won.best && <p className="text-amber-300">🏅 New personal best!</p>}
            <div className="flex justify-center gap-2">
              <button className="btn-primary" onClick={() => start(state.draw)}>Deal again</button>
              <Link className="btn-ghost" to={`/leaderboard?game=solitaire&mode=draw${state.draw}`}>Leaderboard</Link>
            </div>
          </div>
        ) : (
          <>
            {canAutoFinish(state) && (
              <button className="btn-primary w-full py-3 text-base" disabled={autoing} onClick={() => setAutoing(true)}>✨ Finish automatically</button>
            )}
            <div className="grid grid-cols-2 gap-2">
              <button className="btn-ghost" onClick={undo} disabled={!history.length}>↶ Undo</button>
              <button className="btn-ghost" onClick={() => setHint(findHint(state))}>💡 Hint</button>
              <button className="btn-ghost" onClick={() => confirm('Deal a new game? This one will be lost.') && start(state.draw)}>🔀 New deal</button>
              <button className="btn-ghost" onClick={() => confirm('Switch draw mode? This game will be lost.') && start(state.draw === 1 ? 3 : 1)}>Draw {state.draw === 1 ? 3 : 1}</button>
            </div>
            {hint === null && history.length > 0 && findHint(state) === null && <p className="text-sm text-amber-300">No moves left. Undo or deal again.</p>}
          </>
        )}
        <div className="card text-sm text-slate-400">
          <p className="mb-1 font-semibold text-slate-200">How it works</p>
          <p>Stack cards down in alternating colours (red on black). Move Aces up to the four piles and build each suit to the King. Only a King can fill an empty column.</p>
          <p className="mt-2 text-xs text-slate-500">Tap a card to auto-move · drag to choose · Space draws · H hint · Ctrl+Z undo</p>
        </div>
      </div>

      {drag?.moved && (
        <div className="pointer-events-none fixed z-50" style={{ left: drag.x - drag.ox, top: drag.y - drag.oy, ['--card-w' as string]: `${w}px`, transform: 'rotate(3deg)' }}>
          {drag.cards.map((c, k) => (
            <PlayingCard key={c.id} card={c} back={prefs.back} className="absolute left-0" style={{ top: k * upOff, filter: 'drop-shadow(0 18px 20px rgba(0,0,0,0.45))' }} />
          ))}
        </div>
      )}
    </div>
  )
}

/** The classic celebration: cards bounce off the table. */
function WinCascade({ w }: { w: number }) {
  const ranks = [13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1]
  const suits = ['S', 'H', 'D', 'C'] as const
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[18px]">
      <style>{`@keyframes sol-bounce{0%{transform:translate(0,0) rotate(0)}25%{transform:translate(calc(var(--dx)*.25),var(--h)) rotate(calc(var(--r)*.25))}50%{transform:translate(calc(var(--dx)*.5),calc(var(--h)*.35)) rotate(calc(var(--r)*.5))}75%{transform:translate(calc(var(--dx)*.75),var(--h)) rotate(calc(var(--r)*.75))}100%{transform:translate(var(--dx),calc(var(--h)*.6)) rotate(var(--r));opacity:0}}`}</style>
      {suits.flatMap((s, si) =>
        ranks.slice(0, 7).map((r, ri) => (
          <div
            key={`${s}${r}`}
            className="absolute top-2"
            style={{
              right: `${8 + si * (w * 1.12)}px`,
              animation: `sol-bounce 2.6s ease-in ${ri * 0.35 + si * 0.09}s both`,
              ['--dx' as string]: `${-(300 + ((si * 7 + ri * 13) % 5) * 90)}px`,
              ['--h' as string]: `${w * 3.4}px`,
              ['--r' as string]: `${((si + ri) % 2 ? -1 : 1) * 200}deg`,
            }}
          >
            <PlayingCard card={{ rank: r, suit: s, id: `w${s}${r}` }} />
          </div>
        )),
      )}
      <p className="absolute inset-x-0 top-1/3 text-center text-4xl font-extrabold text-white drop-shadow-lg" style={{ fontFamily: 'var(--font-display)' }}>
        {SUIT_ICON.H} You won! {SUIT_ICON.S}
      </p>
    </div>
  )
}
