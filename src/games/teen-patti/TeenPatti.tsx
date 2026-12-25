import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import PlayingCard from '../../platform/cards/PlayingCard'
import { celebrate, playSound, submitScore, useAuth, useGameSettings } from '../../platform/sdk'
import { logActivity } from '../../lib/training'
import { CATEGORY, MAX_STAKE, POT_LIMIT, alive, bet, canRaise, canShow, computerMove, cost, newHand, pack, rankHand, see, show, strength, type TPState } from './engine'
import { TP_DEFAULTS } from './prefs'
import './teenpatti.css'

const WALLET = 'mindgames.teenpatti.wallet'
const START = 10000
const BOOTS = [50, 100, 500]

/** Seat positions round an oval table (percent of table box), seat 0 is you at the bottom. */
function seatPos(i: number, n: number) {
  const a = Math.PI / 2 + (i / n) * Math.PI * 2
  return { x: 50 + Math.cos(a) * 40, y: 49 + Math.sin(a) * 37 }
}

const money = (n: number) => `₹${n.toLocaleString('en-IN')}`

export default function TeenPatti() {
  const { user } = useAuth()
  const [prefs, setPrefs] = useGameSettings('teen-patti', TP_DEFAULTS)
  const [wallet, setWallet] = useState<number[]>(() => JSON.parse(localStorage.getItem(WALLET) ?? 'null') ?? [])
  const [s, setS] = useState<TPState | null>(null)
  const [dealer, setDealer] = useState(0)
  const [dealt, setDealt] = useState(false)
  const [best, setBest] = useState(() => Number(localStorage.getItem(WALLET + '.best') ?? START))
  const box = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(64)

  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setW(Math.max(40, Math.min(92, Math.floor(e.contentRect.width / 11)))))
    ro.observe(el)
    return () => ro.disconnect()
  }, [s === null])

  const players = prefs.players
  const chipsFor = (n: number) => Array.from({ length: n }, (_, i) => (wallet[i] && wallet.length === n && wallet[i] >= prefs.boot ? wallet[i] : START))

  const deal = (n = players, boot = prefs.boot) => {
    const chips = chipsFor(n)
    if (chips[0] < boot) chips[0] = START
    const d = (dealer + 1) % n
    setDealer(d)
    setS(newHand(chips, boot, d))
    setDealt(false)
    window.setTimeout(() => setDealt(true), 900 + n * 120)
    playSound('pop')
  }

  // Remember chips.
  useEffect(() => {
    if (!s?.over) return
    const chips = s.seats.map((x) => x.chips)
    setWallet(chips)
    localStorage.setItem(WALLET, JSON.stringify(chips))
    if (s.winner === 0) {
      playSound('win')
      celebrate(s.shown ? 120 : 60)
      logActivity()
      if (chips[0] > best) {
        setBest(chips[0])
        localStorage.setItem(WALLET + '.best', String(chips[0]))
        submitScore(user?.id ?? null, 'teen-patti', `p${s.seats.length}`, 0, chips[0], true)
      }
    } else playSound('miss')
  }, [s?.over]) // eslint-disable-line react-hooks/exhaustive-deps

  // Computer turns.
  useEffect(() => {
    if (!s || s.over || !dealt || !s.seats[s.turn].cpu) return
    const id = window.setTimeout(() => {
      setS(computerMove(s, prefs.level))
      playSound('pop')
    }, prefs.speed)
    return () => clearTimeout(id)
  }, [s, dealt, prefs.level, prefs.speed])

  if (!s) {
    return (
      <div className="mx-auto max-w-3xl space-y-6 text-center">
        <div className="tp-hero relative overflow-hidden rounded-3xl p-6 text-white shadow-2xl">
          <div className="relative z-10">
            <h1 className="text-4xl font-extrabold">🎴 Teen Patti</h1>
            <p className="mt-1 text-white/85">Three cards, one pot, and a lot of nerve. Play blind or see your cards, raise, pack or ask for a show. Play chips only: no real money.</p>
          </div>
          <div className="tp-hero-cards" aria-hidden>
            {[{ rank: 1, suit: 'S' }, { rank: 1, suit: 'H' }, { rank: 1, suit: 'D' }].map((c, i) => (
              <div key={i} style={{ transform: `rotate(${(i - 1) * 16}deg) translateY(${Math.abs(i - 1) * 8}px)` }}>
                <PlayingCard card={{ ...c, id: String(i) } as never} style={{ ['--card-w' as string]: '70px' }} />
              </div>
            ))}
          </div>
        </div>
        <div className="card space-y-4 text-left">
          <div>
            <p className="mb-2 text-sm font-semibold">Players at the table</p>
            <div className="grid grid-cols-4 gap-2">
              {[2, 3, 4, 5].map((n) => <button key={n} className={`rounded-xl border px-3 py-2 ${players === n ? 'border-amber-400 bg-amber-400/15 text-amber-200' : 'border-slate-700'}`} onClick={() => setPrefs({ players: n })}>{n}</button>)}
            </div>
          </div>
          <div>
            <p className="mb-2 text-sm font-semibold">Boot (starting bet)</p>
            <div className="grid grid-cols-3 gap-2">
              {BOOTS.map((b) => <button key={b} className={`rounded-xl border px-3 py-2 ${prefs.boot === b ? 'border-amber-400 bg-amber-400/15 text-amber-200' : 'border-slate-700'}`} onClick={() => setPrefs({ boot: b })}>{money(b)}</button>)}
            </div>
          </div>
          <div className="flex items-center justify-between rounded-xl bg-slate-800/70 px-4 py-3 text-sm">
            <span>Your chips: <b className="text-amber-300">{money(chipsFor(players)[0])}</b></span>
            <span className="text-slate-400">Best: {money(best)}</span>
          </div>
          <button className="btn-primary w-full py-3 text-lg" onClick={() => deal()}>Sit down & deal</button>
          {wallet.length > 0 && <button className="w-full text-xs text-slate-500 hover:text-slate-300" onClick={() => { localStorage.removeItem(WALLET); setWallet([]) }}>Reset everyone’s chips to {money(START)}</button>}
        </div>
        <Ranks />
      </div>
    )
  }

  const me = s.seats[0]
  const myTurn = s.turn === 0 && !s.over && dealt
  const myCost = cost(s, 0)
  const lastBet = s.bets[s.bets.length - 1]

  return (
    <div className="stage-grid">
      <div className="stage-board">
        <div ref={box} className={`tp-table tp-${prefs.table}`} style={{ ['--card-w' as string]: `${w}px` }}>
          <div className="tp-rail" />
          <div className="tp-felt" />
          {/* Pot */}
          <div className="tp-pot">
            <div className="tp-chipstack">{Array.from({ length: Math.min(14, 2 + Math.floor(Math.log2(s.pot / s.boot + 1) * 2)) }, (_, k) => <i key={k} style={{ ['--k' as string]: k }} className={`tp-chip c${k % 4}`} />)}</div>
            <b>{money(s.pot)}</b>
            <span>Stake {money(s.stake)} · limit {money(s.boot * POT_LIMIT)}</span>
          </div>
          {lastBet && !s.over && (() => {
            const p = seatPos(lastBet.seat, s.seats.length)
            return <i key={lastBet.n} className="tp-chip tp-fly c1" style={{ ['--fx' as string]: `${p.x}%`, ['--fy' as string]: `${p.y}%` }} />
          })()}

          {s.seats.map((seat, i) => {
            const p = seatPos(i, s.seats.length)
            const active = s.turn === i && !s.over
            const reveal = i === 0 ? seat.seen || s.over : s.over && s.shown && !seat.packed
            const won = s.over && s.winner === i
            return (
              <div key={i} className={`tp-seat ${active ? 'is-active' : ''} ${seat.packed ? 'is-packed' : ''} ${won ? 'is-winner' : ''} ${i === 0 ? 'is-me' : ''}`} style={{ left: `${p.x}%`, top: `${p.y}%` }}>
                <div className="tp-cards">
                  {seat.cards.map((c, k) => (
                    <div key={c.id} className="tp-card" style={{ ['--k' as string]: k, ['--dx' as string]: `${50 - p.x}cqw`, ['--dy' as string]: `${50 - p.y}cqh`, animationDelay: `${(k * s.seats.length + i) * 0.09}s` }}>
                      <PlayingCard card={c} faceUp={reveal} back={prefs.back} style={i === 0 ? undefined : { ['--card-w' as string]: `${Math.round(w * 0.72)}px` }} />
                    </div>
                  ))}
                </div>
                <div className="tp-badge">
                  <span className={`tp-avatar ${active ? 'tp-think' : ''}`}>{seat.avatar}</span>
                  <div className="leading-tight">
                    <b>{seat.name}</b>
                    <span>{money(seat.chips)}</span>
                  </div>
                  {active && <svg className="tp-timer" viewBox="0 0 36 36"><circle cx="18" cy="18" r="16" /></svg>}
                </div>
                {seat.said && <span key={seat.said + seat.spent} className={`tp-said ${seat.packed ? 'packed' : seat.seen ? 'seen' : ''}`}>{seat.said}</span>}
                {reveal && (i !== 0 || s.over) && !seat.packed && <span className="tp-handname">{CATEGORY[rankHand(seat.cards)[0]]}</span>}
              </div>
            )
          })}

          {s.over && (
            <div className="tp-result page-in">
              <p className="text-4xl">{s.winner === 0 ? '🏆' : s.seats[s.winner!].avatar}</p>
              <p className="text-lg font-extrabold">{s.winner === 0 ? 'You win the pot!' : `${s.seats[s.winner!].name} wins`}</p>
              <p className="text-xs text-white/80">{s.log}</p>
              <div className="mt-3 flex justify-center gap-2">
                <button className="btn-primary" onClick={() => deal(s.seats.length, s.boot)}>Next hand</button>
                <button className="btn-ghost" onClick={() => setS(null)}>Leave</button>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="space-y-4">
        <div className="card space-y-3">
          <p className="text-center text-sm text-slate-300">{s.over ? 'Hand over' : !dealt ? 'Dealing…' : myTurn ? 'Your move' : `${s.seats[s.turn].name} is thinking…`}</p>
          {me.seen && !s.over && !me.packed && <StrengthBar value={strength(me.cards)} label={CATEGORY[rankHand(me.cards)[0]]} />}
          <div className="grid grid-cols-2 gap-2">
            {!me.seen && !me.packed && !s.over && <button className="btn-ghost col-span-2 border-sky-500/60 text-sky-300" disabled={!dealt} onClick={() => { setS(see(s, 0)); playSound('pop') }}>👀 See cards</button>}
            <button className="btn-primary" disabled={!myTurn || myCost > me.chips} onClick={() => setS(bet(s, false))}>{me.seen ? 'Chaal' : 'Blind'} {money(myCost)}</button>
            <button className="btn-ghost border-amber-500/60 text-amber-300" disabled={!myTurn || !canRaise(s) || myCost * 2 > me.chips} onClick={() => setS(bet(s, true))}>Raise {money(myCost * 2)}</button>
            <button className="btn-ghost border-rose-500/60 text-rose-300" disabled={!myTurn} onClick={() => setS(pack(s))}>Pack</button>
            <button className="btn-ghost border-emerald-500/60 text-emerald-300" disabled={!myTurn || !canShow(s) || myCost > me.chips} onClick={() => setS(show(s))}>Show {money(myCost)}</button>
          </div>
          <p className="text-xs text-slate-500">Blind players pay half. Seen players pay double the stake. Stakes stop rising at {money(s.boot * MAX_STAKE)}; at a pot of {money(s.boot * POT_LIMIT)} everyone shows. {alive(s).length > 2 && 'Show is possible when only two players are left.'}</p>
        </div>
        <Ranks />
      </div>
    </div>
  )
}

function StrengthBar({ value, label }: { value: number; label: string }) {
  return (
    <div>
      <div className="mb-1 flex justify-between text-xs"><span className="text-slate-400">Your hand</span><b>{label}</b></div>
      <div className="h-2 overflow-hidden rounded-full bg-slate-800">
        <div className="h-full rounded-full transition-all duration-700" style={{ width: `${value * 100}%`, background: 'linear-gradient(90deg,#f43f5e,#f59e0b,#22c55e)' }} />
      </div>
    </div>
  )
}

function Ranks() {
  const rows: [string, string][] = [['Trail', 'A A A · three of a kind'], ['Pure sequence', 'Q K A of one suit'], ['Sequence', '4 5 6 of any suits'], ['Colour', 'three of one suit'], ['Pair', 'two of a kind'], ['High card', 'nothing else']]
  return (
    <details className="card text-left text-sm text-slate-400">
      <summary className="cursor-pointer font-semibold text-slate-200">Hand ranks (best first)</summary>
      <ol className="mt-2 space-y-1">{rows.map(([a, b], i) => <li key={a}><b className="text-slate-200">{i + 1}. {a}</b> · {b}</li>)}</ol>
      <p className="mt-2">A-K-Q is the best run, then A-2-3. On a tie at a show, the player who asked loses.</p>
    </details>
  )
}
