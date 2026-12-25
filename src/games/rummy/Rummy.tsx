import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import PlayingCard, { SUIT_ICON, rankLabel, type Card } from '../../platform/cards/PlayingCard'
import { celebrate, formatTime, playSound, submitScore, useAuth, useGameSettings } from '../../platform/sdk'
import { logActivity } from '../../lib/training'
import { AVATARS, NAMES, arrange, classify, computerTurn, deal, declare, discardCard, drawFrom, isJoker, wildRank, type MeldKind, type RummyState } from './engine'
import { RUMMY_DEFAULTS } from './prefs'
import './rummy.css'

const KIND_LABEL: Record<MeldKind, string> = { pure: 'Pure sequence', impure: 'Sequence', set: 'Set' }

/** Your groups (ids), kept in sync with the cards actually in your hand. */
function syncGroups(groups: string[][], hand: Card[]) {
  const ids = new Set(hand.map((c) => c.id))
  const out = groups.map((g) => g.filter((id) => ids.has(id))).filter((g) => g.length)
  const placed = new Set(out.flat())
  const fresh = hand.filter((c) => !placed.has(c.id)).map((c) => c.id)
  if (fresh.length) out.push(fresh)
  return out
}

function autoGroups(hand: Card[], wild: number) {
  const a = arrange(hand, wild)
  const g = a.melds.map((m) => m.cards.map((c) => c.id))
  if (a.loose.length) g.push(a.loose.slice().sort((x, y) => x.suit.localeCompare(y.suit) || x.rank - y.rank).map((c) => c.id))
  return g
}

export default function Rummy() {
  const { user } = useAuth()
  const [prefs, setPrefs] = useGameSettings('rummy', RUMMY_DEFAULTS)
  const [s, setS] = useState<RummyState | null>(null)
  const [groups, setGroups] = useState<string[][]>([])
  const [sel, setSel] = useState<string[]>([])
  const [lastDraw, setLastDraw] = useState<string | null>(null)
  const [startAt, setStartAt] = useState(0)
  const [result, setResult] = useState<{ ms: number } | null>(null)
  const [toast, setToast] = useState('')
  const box = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(76)

  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setW(Math.max(44, Math.min(104, Math.floor(e.contentRect.width / 10.5)))))
    ro.observe(el)
    return () => ro.disconnect()
  }, [s === null])

  const start = (players = prefs.players) => {
    const g = deal(players)
    setPrefs({ players })
    setS(g)
    setGroups(autoGroups(g.hands[0], wildRank(g)))
    setSel([])
    setLastDraw(null)
    setResult(null)
    setStartAt(Date.now())
  }

  const wild = s ? wildRank(s) : -1
  const hand = s?.hands[0] ?? []
  const byId = useMemo(() => new Map(hand.map((c) => [c.id, c])), [hand])
  const shownGroups = useMemo(() => syncGroups(groups, hand), [groups, hand])
  const myTurn = !!s && s.turn === 0 && s.winner === null

  // Computer turns.
  useEffect(() => {
    if (!s || s.winner !== null || s.turn === 0) return
    const id = window.setTimeout(() => {
      const r = computerTurn(s, prefs.level)
      setS(r.state)
      playSound(r.declared ? (r.ok ? 'miss' : 'match') : 'pop')
    }, prefs.speed)
    return () => clearTimeout(id)
  }, [s, prefs.level, prefs.speed])

  // Game over.
  useEffect(() => {
    if (!s || s.winner === null || result) return
    const ms = Date.now() - startAt
    setResult({ ms })
    if (s.winner === 0) {
      celebrate(140)
      playSound('win')
      logActivity()
      submitScore(user?.id ?? null, 'rummy', `p${s.hands.length}`, ms)
    }
  }, [s, result, startAt, user])

  const flash = (t: string) => {
    setToast(t)
    window.setTimeout(() => setToast(''), 2200)
  }

  const pick = (pile: 'stock' | 'discard') => {
    if (!s || !myTurn || s.step !== 'draw') return
    const top = pile === 'discard' ? s.discard[s.discard.length - 1] : s.stock[s.stock.length - 1]
    if (pile === 'discard' && top && isJoker(top, wild) && prefs.noJokerPickup) {
      flash('You can’t pick a joker from the open pile.')
      return
    }
    const n = drawFrom(s, pile)
    const card = n.hands[0].find((c) => !hand.some((h) => h.id === c.id))
    setLastDraw(card?.id ?? null)
    setGroups((g) => [...syncGroups(g, hand), ...(card ? [[card.id]] : [])])
    setS(n)
    playSound('pop')
  }

  const toggle = (id: string) => setSel((x) => (x.includes(id) ? x.filter((y) => y !== id) : [...x, id]))

  const doDiscard = () => {
    if (!s || !myTurn || s.step !== 'discard' || sel.length !== 1) return
    setS(discardCard(s, sel[0]))
    setSel([])
    setLastDraw(null)
    playSound('pop')
  }

  const doDeclare = () => {
    if (!s || !myTurn || s.step !== 'discard' || sel.length !== 1) return
    const rest = hand.filter((c) => c.id !== sel[0])
    if (!arrange(rest, wild).valid && !confirm('This hand is not complete yet. A wrong declaration costs 80 points and loses the game. Declare anyway?')) return
    const r = declare(s, sel[0])
    setS(r.state)
    setSel([])
  }

  const groupSelected = () => {
    if (sel.length < 1) return
    setGroups((g) => [...syncGroups(g, hand).map((x) => x.filter((id) => !sel.includes(id))), sel])
    setSel([])
  }
  const moveInto = (gi: number) => {
    if (!sel.length) return
    setGroups((g) => {
      const cur = syncGroups(g, hand).map((x) => x.filter((id) => !sel.includes(id)))
      const target = syncGroups(g, hand)[gi]
      const idx = cur.findIndex((x) => x.some((id) => target.includes(id)))
      if (idx >= 0) cur[idx] = [...cur[idx], ...sel]
      else cur.push(sel)
      return cur
    })
    setSel([])
  }

  if (!s) {
    return (
      <div className="mx-auto max-w-3xl space-y-6 text-center">
        <div>
          <h1 className="text-4xl font-extrabold">🀄 Rummy</h1>
          <p className="text-slate-400">Classic 13-card Indian Rummy. Arrange your cards into sequences and sets, then declare before anyone else. You need at least two sequences, and one must be pure.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          {[2, 3, 4].map((n) => (
            <button key={n} onClick={() => start(n)} className="rummy-pick group relative overflow-hidden rounded-3xl p-5 text-left text-white shadow-xl transition hover:-translate-y-1" style={{ background: ['linear-gradient(135deg,#0ea5e9,#1e3a8a)', 'linear-gradient(135deg,#f43f5e,#7e22ce)', 'linear-gradient(135deg,#f59e0b,#b91c1c)'][n - 2] }}>
              <p className="text-3xl">{AVATARS.slice(1, n).join(' ')}</p>
              <p className="mt-2 text-xl font-extrabold">{n} players</p>
              <p className="text-sm text-white/85">vs {n - 1} computer{n > 2 ? 's' : ''} · {n <= 2 ? '1 deck' : '2 decks'}</p>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2 text-sm">
          <span className="text-slate-400">Computer:</span>
          {(['easy', 'smart'] as const).map((l) => (
            <button key={l} onClick={() => setPrefs({ level: l })} className={`rounded-full border px-3 py-1 ${prefs.level === l ? 'border-emerald-500 bg-emerald-500/20 text-emerald-300' : 'border-slate-700 text-slate-300'}`}>
              {l === 'easy' ? '🙂 Relaxed' : '🧠 Expert'}
            </button>
          ))}
        </div>
        <Rules />
      </div>
    )
  }

  const top = s.discard[s.discard.length - 1]
  const canDraw = myTurn && s.step === 'draw'
  const canThrow = myTurn && s.step === 'discard' && sel.length === 1
  const opps = s.hands.map((_, p) => p).slice(1)

  return (
    <div className="stage-grid">
      <div className="stage-board">
        <div ref={box} className={`rummy-table felt ${prefs.felt === 'green' ? '' : `felt-${prefs.felt}`} relative select-none p-3 sm:p-5`} style={{ ['--card-w' as string]: `${w}px` }}>
          {/* Opponents */}
          <div className="flex justify-around gap-2">
            {opps.map((p) => {
              const active = s.turn === p && s.winner === null
              return (
                <div key={p} className="flex flex-col items-center">
                  <div className={`rummy-seat ${active ? 'is-active' : ''}`}>
                    <span className={`text-3xl ${active ? 'rummy-think' : ''}`}>{AVATARS[p]}</span>
                    <span className="text-xs font-bold">{NAMES[p]}</span>
                  </div>
                  <div className="relative mt-1" style={{ ['--card-w' as string]: `${Math.round(w * 0.42)}px`, width: w * 0.42 + 12 * w * 0.07, height: w * 0.62 }}>
                    {s.hands[p].map((c, k) => (
                      <div key={c.id} className="absolute top-0" style={{ left: k * w * 0.07, transform: `rotate(${(k - 6) * 2.5}deg)`, transformOrigin: '50% 120%' }}>
                        <PlayingCard card={s.winner !== null ? c : null} faceUp={s.winner !== null} back={prefs.back} wild={c.rank === wild} />
                      </div>
                    ))}
                  </div>
                </div>
              )
            })}
          </div>

          {/* Centre: deck with wild joker, open pile, finish slot */}
          <div className="my-4 flex items-center justify-center gap-6 sm:gap-10">
            <div className="relative" style={{ width: w * 1.6, height: w * 1.45 }}>
              <div className="absolute left-[46%] top-[12%]" style={{ transform: 'rotate(90deg)' }} title="Wild joker: every card of this rank is a joker">
                <PlayingCard card={s.wildCard} className="rummy-wild" />
              </div>
              <button onClick={() => pick('stock')} disabled={!canDraw} className={`absolute left-0 top-0 rounded-xl ${canDraw ? 'rummy-glow' : ''}`} aria-label="Pick from the deck">
                {[3, 2, 1, 0].map((k) => (
                  <PlayingCard key={k} card={null} faceUp={false} back={prefs.back} className={k ? 'absolute' : 'relative'} style={k ? { left: k * 2, top: -k * 2 } : undefined} />
                ))}
              </button>
              <span className="absolute -bottom-5 left-0 text-[11px] font-semibold text-white/75">Deck · wild {rankLabel(s.wildCard.rank)}</span>
            </div>
            <div className="relative" style={{ width: w, height: w * 1.4 }}>
              {top ? (
                <button onClick={() => pick('discard')} disabled={!canDraw} className={`rounded-xl ${canDraw ? 'rummy-glow' : ''}`} aria-label="Pick the open card">
                  <PlayingCard key={top.id} card={top} className="pc-deal" wild={top.rank === wild} style={{ ['--dy' as string]: s.turn === 0 ? '-140px' : '160px' }} />
                </button>
              ) : (
                <div className="pc-slot">∅</div>
              )}
              <span className="absolute -bottom-5 left-0 text-[11px] font-semibold text-white/75">Open pile</span>
            </div>
            <button onClick={doDeclare} disabled={!canThrow} className={`rummy-finish ${canThrow ? 'is-ready' : ''}`} style={{ width: w, height: w * 1.4 }} title="Put a card here to declare">
              <span className="text-2xl">🏁</span>
              <span className="text-[11px] font-bold">Finish</span>
            </button>
          </div>

          <p className="mb-2 mt-6 text-center">
            <span className="rounded-full bg-black/35 px-4 py-1 text-sm font-semibold text-white">
              {s.winner !== null ? s.log : myTurn ? (s.step === 'draw' ? 'Your turn: pick a card from the deck or open pile' : 'Select one card, then Discard or Finish (declare)') : `${NAMES[s.turn]} is playing…`}
            </span>
          </p>

          {/* Your hand, in groups */}
          <div className="flex flex-wrap items-end justify-center gap-x-3 gap-y-5 pt-4">
            {shownGroups.map((g, gi) => {
              const cards = g.map((id) => byId.get(id)!).filter(Boolean)
              const kind = classify(cards, wild)
              return (
                <div key={gi} className="flex flex-col items-center">
                  <div className="relative flex" style={{ paddingTop: 14 }} onClick={() => sel.length && !sel.some((id) => g.includes(id)) && moveInto(gi)}>
                    {cards.map((c, k) => (
                      <div key={c.id} style={{ marginLeft: k ? -w * 0.55 : 0, zIndex: k }}>
                        <PlayingCard
                          card={c}
                          back={prefs.back}
                          wild={c.rank === wild}
                          selected={sel.includes(c.id)}
                          className={c.id === lastDraw ? 'pc-deal rummy-new' : ''}
                          onClick={() => s.winner === null && toggle(c.id)}
                          style={{ ['--dy' as string]: '-180px' }}
                        />
                      </div>
                    ))}
                  </div>
                  <span className={`mt-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${kind === 'pure' ? 'bg-emerald-400 text-emerald-950' : kind ? 'bg-sky-300 text-sky-950' : 'bg-black/35 text-white/80'}`}>
                    {kind ? `${KIND_LABEL[kind]} ✓` : cards.length < 3 ? `${cards.length} card${cards.length > 1 ? 's' : ''}` : 'Not a meld'}
                  </span>
                </div>
              )
            })}
          </div>

          {toast && <div className="page-in absolute left-1/2 top-1/2 z-20 -translate-x-1/2 rounded-2xl bg-black/80 px-4 py-2 text-sm font-semibold text-white">{toast}</div>}

          {s.winner !== null && result && <ResultSheet s={s} ms={result.ms} w={w} onAgain={() => start(s.hands.length)} onMenu={() => setS(null)} />}
        </div>
      </div>

      <div className="space-y-4">
        <div className="card space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <button className="btn-primary" disabled={!canThrow} onClick={doDiscard}>🗑 Discard</button>
            <button className="btn-ghost border-amber-500/60 text-amber-300" disabled={!canThrow} onClick={doDeclare}>🏁 Declare</button>
            <button className="btn-ghost" disabled={sel.length < 1} onClick={groupSelected}>🔗 Group selected</button>
            <button className="btn-ghost" onClick={() => setGroups(autoGroups(hand, wild))}>✨ Auto-arrange</button>
          </div>
          <p className="text-xs text-slate-400">Tap cards to select them. With cards selected, tap another group to move them there.</p>
          <HandMeter hand={hand} wild={wild} />
        </div>
        <div className="card flex items-center gap-3 text-sm">
          <PlayingCard card={s.wildCard} style={{ ['--card-w' as string]: '44px' }} />
          <p className="text-slate-300">Wild joker: every <b>{rankLabel(s.wildCard.rank)}</b> {s.wildCard.rank === 0 ? '' : `(any suit, e.g. ${rankLabel(s.wildCard.rank)}${SUIT_ICON.H})`} works as a joker, like the printed 🃏.</p>
        </div>
        <button className="text-sm text-slate-500 hover:text-slate-300" onClick={() => confirm('Leave this game?') && setS(null)}>← Leave table</button>
        <Rules />
      </div>
    </div>
  )
}

function HandMeter({ hand, wild }: { hand: Card[]; wild: number }) {
  const cards = hand.length > 13 ? null : arrange(hand, wild)
  if (!cards) return <p className="text-xs text-slate-500">Discard one card to see your points.</p>
  return (
    <div className="flex items-center justify-between rounded-xl bg-slate-800/70 px-3 py-2 text-sm">
      <span>{cards.pure ? '✅' : '⬜'} Pure seq · {cards.sequences >= 2 ? '✅' : '⬜'} 2 sequences</span>
      <span className="font-bold">{cards.valid ? 'Ready to declare!' : `${cards.deadwood} pts`}</span>
    </div>
  )
}

function ResultSheet({ s, ms, w, onAgain, onMenu }: { s: RummyState; ms: number; w: number; onAgain: () => void; onMenu: () => void }) {
  const wild = wildRank(s)
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center rounded-[18px] bg-black/70 p-3 backdrop-blur-sm">
      <div className="page-in max-h-full w-full max-w-2xl overflow-y-auto rounded-3xl bg-slate-900 p-5 shadow-2xl" style={{ ['--card-w' as string]: `${Math.round(w * 0.5)}px` }}>
        <p className="text-center text-5xl">{s.winner === 0 ? '🏆' : AVATARS[s.winner!]}</p>
        <h2 className="text-center text-2xl font-extrabold">{s.winner === 0 ? 'You won!' : `${NAMES[s.winner!]} wins`}</h2>
        <p className="mb-4 text-center text-sm text-slate-400">{s.log} · {formatTime(ms)}</p>
        <div className="space-y-3">
          {s.hands.map((h, p) => {
            const a = arrange(h, wild)
            return (
              <div key={p} className="rounded-2xl bg-slate-800/70 p-3">
                <div className="mb-2 flex items-center justify-between text-sm font-semibold">
                  <span>{AVATARS[p]} {NAMES[p]}</span>
                  <span className={s.points?.[p] === 0 ? 'text-emerald-400' : 'text-amber-300'}>{s.points?.[p] ?? 0} pts</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {[...a.melds.map((m) => m.cards), a.loose].filter((g) => g.length).map((g, i) => (
                    <div key={i} className="flex">
                      {g.map((c, k) => <div key={c.id} style={{ marginLeft: k ? -w * 0.28 : 0 }}><PlayingCard card={c} wild={c.rank === wild} /></div>)}
                    </div>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
        <div className="mt-4 flex justify-center gap-2">
          <button className="btn-primary" onClick={onAgain}>Deal again</button>
          <button className="btn-ghost" onClick={onMenu}>Menu</button>
          <Link className="btn-ghost" to="/leaderboard?game=rummy">🏆</Link>
        </div>
      </div>
    </div>
  )
}

function Rules() {
  return (
    <details className="card text-left text-sm text-slate-400">
      <summary className="cursor-pointer font-semibold text-slate-200">How to play</summary>
      <ul className="mt-2 list-disc space-y-1 pl-4">
        <li>Each turn: pick one card (deck or open pile), then throw one away.</li>
        <li><b>Sequence</b>: 3+ cards of one suit in a row (A-2-3 or Q-K-A). <b>Pure</b> means no joker.</li>
        <li><b>Set</b>: 3 or 4 cards of the same rank in different suits.</li>
        <li>Jokers (🃏 and the wild rank) can stand in for any card, but not in a pure sequence.</li>
        <li>Declare with all 13 cards in melds: at least 2 sequences, one of them pure.</li>
        <li>Losers score the points of cards not in melds (A K Q J = 10), up to 80.</li>
      </ul>
    </details>
  )
}
