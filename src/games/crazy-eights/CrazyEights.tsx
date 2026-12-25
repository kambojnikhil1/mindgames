import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import PlayingCard, { SUITS, SUIT_ICON, SUIT_NAME, isRed, type Card, type Suit } from '../../platform/cards/PlayingCard'
import { celebrate, formatTime, playSound, submitScore, useAuth, useGameSettings } from '../../platform/sdk'
import { logActivity } from '../../lib/training'
import { AVATARS, MAX_DRAWS, NAMES, canPlay, computerStep, deal, draw, pass, play, topCard, type C8State } from './engine'
import { C8_DEFAULTS } from './prefs'
import './c8.css'

// Where each seat sits around the table, for the deal/play fly-in direction.
const SEAT_FROM: Record<string, [number, number]> = { bottom: [0, 260], top: [0, -260], left: [-320, 0], right: [320, 0] }
const seatsFor = (n: number) => (n === 2 ? ['bottom', 'top'] : n === 3 ? ['bottom', 'left', 'right'] : ['bottom', 'left', 'top', 'right'])

export default function CrazyEights() {
  const { user } = useAuth()
  const [prefs, setPrefs] = useGameSettings('crazy-eights', C8_DEFAULTS)
  const [s, setS] = useState<C8State | null>(null)
  const [pending8, setPending8] = useState<Card | null>(null)
  const [startAt, setStartAt] = useState(0)
  const [endMs, setEndMs] = useState(0)
  const [lastBy, setLastBy] = useState(0)
  const box = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(84)

  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setW(Math.max(48, Math.min(120, Math.floor(e.contentRect.width / 8.2)))))
    ro.observe(el)
    return () => ro.disconnect()
  }, [s === null])

  const start = (players = prefs.players) => {
    setPrefs({ players })
    setS(deal(players))
    setStartAt(Date.now())
    setEndMs(0)
    setPending8(null)
  }

  // Computer turns, one step at a time so you can follow them.
  useEffect(() => {
    if (!s || s.winner !== null || s.turn === 0) return
    const id = window.setTimeout(() => {
      const before = s.pile.length
      const n = computerStep(s, prefs.level)
      if (n.pile.length > before) {
        setLastBy(s.turn)
        playSound('pop')
      }
      setS(n)
    }, prefs.speed)
    return () => clearTimeout(id)
  }, [s, prefs.level, prefs.speed])

  // Game over.
  useEffect(() => {
    if (!s || s.winner === null || endMs) return
    const ms = Date.now() - startAt
    setEndMs(ms)
    if (s.winner === 0) {
      celebrate(110)
      playSound('win')
      logActivity()
      submitScore(user?.id ?? null, 'crazy-eights', `vs${s.hands.length - 1}`, ms)
    } else playSound('miss')
  }, [s, endMs, startAt, user])

  if (!s) {
    return (
      <div className="mx-auto max-w-2xl space-y-6 text-center">
        <div>
          <h1 className="text-4xl font-extrabold">🎴 Crazy Eights</h1>
          <p className="text-slate-400">Get rid of all your cards first. Match the suit or the number of the top card. Eights are wild: play one any time and pick the new suit!</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          {[2, 3, 4].map((n) => (
            <button key={n} onClick={() => start(n)} className="group relative overflow-hidden rounded-3xl p-5 text-left text-white shadow-xl transition hover:-translate-y-1" style={{ background: ['linear-gradient(135deg,#f97316,#be123c)', 'linear-gradient(135deg,#a855f7,#4338ca)', 'linear-gradient(135deg,#06b6d4,#1d4ed8)'][n - 2] }}>
              <p className="text-3xl">{AVATARS.slice(1, n).join('')}</p>
              <p className="mt-2 text-xl font-extrabold">vs {n - 1} computer{n > 2 ? 's' : ''}</p>
              <p className="text-sm text-white/85">{n === 2 ? '7 cards each' : '5 cards each'}</p>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2 text-sm">
          <span className="text-slate-400">Computer:</span>
          {(['easy', 'smart'] as const).map((l) => (
            <button key={l} onClick={() => setPrefs({ level: l })} className={`rounded-full border px-3 py-1 ${prefs.level === l ? 'border-emerald-500 bg-emerald-500/20 text-emerald-300' : 'border-slate-700 text-slate-300'}`}>
              {l === 'easy' ? '🙂 Friendly' : '🧠 Smart'}
            </button>
          ))}
        </div>
      </div>
    )
  }

  const seats = seatsFor(s.hands.length)
  const myTurn = s.turn === 0 && s.winner === null
  const mine = s.hands[0]
  const canAny = mine.some((c) => canPlay(s, c))
  const top = topCard(s)
  const from = SEAT_FROM[seats[lastBy]] ?? SEAT_FROM.bottom

  const tryPlay = (c: Card) => {
    if (!myTurn || !canPlay(s, c)) {
      playSound('miss')
      return
    }
    if (c.rank === 8) {
      setPending8(c)
      return
    }
    setLastBy(0)
    playSound('pop')
    setS(play(s, c))
  }

  const Opp = ({ p }: { p: number }) => {
    const seat = seats[p]
    const n = s.hands[p].length
    const vertical = seat === 'left' || seat === 'right'
    const active = s.turn === p && s.winner === null
    return (
      <div className={`flex items-center gap-2 ${vertical ? 'flex-col' : 'flex-row'}`}>
        <div className={`flex flex-col items-center rounded-2xl px-2 py-1 text-white transition ${active ? 'bg-amber-400/30 ring-2 ring-amber-300' : 'bg-black/20'}`}>
          <span className={`text-3xl ${active ? 'c8-think' : ''}`}>{AVATARS[p]}</span>
          <span className="text-xs font-bold">{NAMES[p]}</span>
          <span className="text-[10px] text-white/80">{n} card{n === 1 ? '' : 's'}</span>
        </div>
        <div className="relative" style={{ ['--card-w' as string]: `${Math.round(w * 0.55)}px`, width: vertical ? w * 0.8 : Math.min(n, 10) * w * 0.18 + w * 0.6, height: vertical ? Math.min(n, 10) * w * 0.14 + w * 0.8 : w * 0.8 }}>
          {s.hands[p].slice(0, 10).map((c, k) => (
            <div key={c.id} className="absolute" style={vertical ? { top: k * w * 0.14, left: 0, transform: `rotate(${seat === 'left' ? 90 : -90}deg)` } : { left: k * w * 0.18, top: 0, transform: `rotate(${(k - n / 2) * 3}deg)` }}>
              <PlayingCard card={null} faceUp={false} back={prefs.back} className="pc-deal" />
            </div>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="stage-grid">
      <div className="stage-board">
        <div ref={box} className={`felt ${prefs.felt === 'green' ? '' : `felt-${prefs.felt}`} relative grid select-none grid-cols-[auto_1fr_auto] grid-rows-[auto_1fr_auto] gap-2 p-3 sm:p-5`} style={{ ['--card-w' as string]: `${w}px`, minHeight: w * 6.4 }}>
          <div className="col-start-2 row-start-1 flex justify-center">{seats.indexOf('top') > 0 && <Opp p={seats.indexOf('top')} />}</div>
          <div className="col-start-1 row-start-2 flex items-center">{seats.indexOf('left') > 0 && <Opp p={seats.indexOf('left')} />}</div>
          <div className="col-start-3 row-start-2 flex items-center">{seats.indexOf('right') > 0 && <Opp p={seats.indexOf('right')} />}</div>

          {/* Centre: draw pile and discard pile */}
          <div className="col-start-2 row-start-2 flex flex-col items-center justify-center gap-3">
            <div className="flex items-center gap-6" style={{ perspective: '900px' }}>
              <button
                className={`relative ${myTurn && !canAny && s.drawn < MAX_DRAWS ? 'c8-glow rounded-xl' : ''}`}
                onClick={() => myTurn && s.drawn < MAX_DRAWS && (playSound('pop'), setS(draw(s)))}
                disabled={!myTurn || s.drawn >= MAX_DRAWS}
                aria-label="Draw a card"
                title="Draw a card"
              >
                {[2, 1, 0].map((k) => (
                  <PlayingCard key={k} card={null} faceUp={false} back={prefs.back} className={k ? 'absolute' : 'relative'} style={k ? { left: k * 3, top: k * -3 } : undefined} />
                ))}
                <span className="absolute -bottom-2 -right-2 rounded-full bg-black/60 px-1.5 text-[10px] font-bold text-white">{s.stock.length}</span>
              </button>
              <div className="relative" style={{ width: w, height: w * 1.4 }}>
                {s.pile.slice(-4).map((c, k, arr) => (
                  <div key={c.id} className="absolute left-0 top-0" style={{ transform: `rotate(${((c.id.charCodeAt(0) * 37 + c.rank * 13) % 24) - 12}deg)` }}>
                    <PlayingCard card={c} className={k === arr.length - 1 ? 'pc-deal' : ''} style={{ ['--dx' as string]: `${from[0]}px`, ['--dy' as string]: `${from[1]}px` }} />
                  </div>
                ))}
              </div>
              <div className={`flex h-14 w-14 flex-col items-center justify-center rounded-full bg-white text-3xl shadow-xl ${top.rank === 8 ? 'c8-suit' : ''}`} style={{ color: isRed(s.suit) ? '#dc2626' : '#111827' }} title={`Suit to follow: ${SUIT_NAME[s.suit]}`}>
                {SUIT_ICON[s.suit]}
              </div>
            </div>
            <p className="rounded-full bg-black/30 px-4 py-1 text-center text-sm font-semibold text-white">{s.winner !== null ? (s.winner === 0 ? '🎉 You won!' : `${NAMES[s.winner]} won!`) : myTurn ? (canAny ? 'Your turn: tap a glowing card' : s.drawn < MAX_DRAWS ? 'No match: draw a card' : 'Still nothing: pass') : `${NAMES[s.turn]} is thinking…`}</p>
          </div>

          {/* Your hand: a fanned arc */}
          <div className="col-span-3 row-start-3 flex justify-center pt-2">
            <div className="relative flex justify-center" style={{ height: w * 1.65, width: '100%' }}>
              {mine.map((c, k) => {
                const n = mine.length
                const mid = (n - 1) / 2
                const spread = Math.min(w * 0.62, (box.current?.clientWidth ?? 600) / (n + 1.5))
                const ok = myTurn && canPlay(s, c)
                return (
                  <div key={c.id} className="absolute bottom-0 transition-all duration-300" style={{ left: `calc(50% + ${(k - mid) * spread - w / 2}px)`, transform: `rotate(${(k - mid) * 4}deg) translateY(${Math.abs(k - mid) * 3}px)`, transformOrigin: '50% 120%', zIndex: k }}>
                    <PlayingCard card={c} back={prefs.back} className="pc-deal" hint={ok && prefs.showPlayable} dim={myTurn && !ok && prefs.showPlayable} onClick={() => tryPlay(c)} style={{ ['--dy' as string]: '-200px', animationDelay: `${k * 40}ms` }} />
                  </div>
                )
              })}
            </div>
          </div>

          {pending8 && (
            <div className="absolute inset-0 z-30 flex items-center justify-center rounded-[18px] bg-black/55">
              <div className="page-in rounded-3xl bg-slate-900 p-6 text-center shadow-2xl">
                <p className="mb-3 text-lg font-bold">Crazy 8! Pick the new suit</p>
                <div className="grid grid-cols-2 gap-3">
                  {SUITS.map((st: Suit) => (
                    <button
                      key={st}
                      className="flex h-20 w-24 flex-col items-center justify-center rounded-2xl bg-white text-4xl shadow-lg transition hover:-translate-y-1 hover:scale-105"
                      style={{ color: isRed(st) ? '#dc2626' : '#111827' }}
                      onClick={() => {
                        setLastBy(0)
                        playSound('match')
                        setS(play(s, pending8, st))
                        setPending8(null)
                      }}
                    >
                      {SUIT_ICON[st]}
                      <span className="text-xs text-slate-600">{SUIT_NAME[st]}</span>
                    </button>
                  ))}
                </div>
                <button className="mt-3 text-sm text-slate-400 hover:text-slate-200" onClick={() => setPending8(null)}>Cancel</button>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="space-y-4">
        {s.winner !== null ? (
          <div className="card space-y-3 text-center">
            <p className="text-5xl">{s.winner === 0 ? '🏆' : AVATARS[s.winner]}</p>
            <h2 className="text-xl font-bold">{s.winner === 0 ? 'You won!' : `${NAMES[s.winner]} won this time`}</h2>
            {s.winner === 0 && <p className="text-slate-300">in {formatTime(endMs)}</p>}
            <div className="flex justify-center gap-2">
              <button className="btn-primary" onClick={() => start(s.hands.length)}>Play again</button>
              <button className="btn-ghost" onClick={() => setS(null)}>Change players</button>
            </div>
          </div>
        ) : (
          <div className="card space-y-2">
            <p className="text-sm text-slate-300">{s.log}</p>
            <div className="flex flex-wrap gap-2">
              <button className="btn-ghost" disabled={!myTurn || s.drawn >= MAX_DRAWS} onClick={() => setS(draw(s))}>🂠 Draw ({MAX_DRAWS - s.drawn} left)</button>
              <button className="btn-ghost" disabled={!myTurn || canAny || s.drawn < MAX_DRAWS} onClick={() => setS(pass(s))}>⏭ Pass</button>
            </div>
            <button className="text-sm text-slate-500 hover:text-slate-300" onClick={() => confirm('Start a new game?') && setS(null)}>← New game</button>
          </div>
        )}
        <div className="card text-sm text-slate-400">
          <p className="mb-1 font-semibold text-slate-200">Rules</p>
          <ul className="list-disc space-y-1 pl-4">
            <li>Play a card with the same <b>suit</b> or the same <b>number</b> as the top card.</li>
            <li><b>8s are wild</b>: play one any time and choose the next suit.</li>
            <li>Can’t play? Draw up to {MAX_DRAWS} cards, then pass.</li>
            <li>First to empty their hand wins.</li>
          </ul>
        </div>
        <p className="text-center text-sm"><Link to="/leaderboard?game=crazy-eights" className="text-emerald-400 hover:underline">🏆 Fastest wins</Link></p>
      </div>
    </div>
  )
}
