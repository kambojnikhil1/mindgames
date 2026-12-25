// Teen Patti (three-card) rules with play chips: hand ranking, blind and seen betting,
// show, and computer players that sometimes bluff. Pure functions.
import { newDeck, shuffle, type Card } from '../../platform/cards/deck.ts'

export const CATEGORY = ['High card', 'Pair', 'Colour', 'Sequence', 'Pure sequence', 'Trail'] as const

const val = (c: Card) => (c.rank === 1 ? 14 : c.rank)

/** [category 0..5, tiebreakers…]: compare element by element. */
export function rankHand(cards: Card[]): number[] {
  const v = cards.map(val).sort((a, b) => b - a)
  const flush = cards.every((c) => c.suit === cards[0].suit)
  const set = new Set(v)
  let seq = 0
  if (set.size === 3) {
    if (v[0] === 14 && v[1] === 3 && v[2] === 2) seq = 15 // A-2-3: second best run
    else if (v[0] === 14 && v[1] === 13 && v[2] === 12) seq = 16 // A-K-Q: best run
    else if (v[0] - v[2] === 2) seq = v[0]
  }
  if (set.size === 1) return [5, v[0]]
  if (seq && flush) return [4, seq]
  if (seq) return [3, seq]
  if (flush) return [2, ...v]
  if (set.size === 2) {
    const pair = v[0] === v[1] ? v[0] : v[1]
    const kick = v[0] === v[1] ? v[2] : v[0]
    return [1, pair, kick]
  }
  return [0, ...v]
}

export function compare(a: Card[], b: Card[]) {
  const x = rankHand(a)
  const y = rankHand(b)
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) - (y[i] ?? 0)
  return 0
}

/** 0..1, how strong a hand is (for the computer and the hint meter). */
export function strength(cards: Card[]) {
  const r = rankHand(cards)
  const base = [0.05, 0.45, 0.7, 0.8, 0.92, 0.97][r[0]]
  const top = (r[1] ?? 0) / 16
  return Math.min(1, base + top * 0.08 + (r[0] === 0 ? (r[1] - 7) * 0.035 : 0))
}

export interface Seat { name: string; avatar: string; cpu: boolean; chips: number; cards: Card[]; seen: boolean; packed: boolean; spent: number; said: string; style: number }
export interface TPState {
  seats: Seat[]
  pot: number
  /** Current blind stake; seen players pay double. */
  stake: number
  boot: number
  turn: number
  over: boolean
  winner: number | null
  shown: boolean
  log: string
  /** Bumped on every bet so the UI can animate chips. */
  bets: { seat: number; amount: number; n: number }[]
}

export const POT_LIMIT = 128 // × boot
export const MAX_STAKE = 32 // × boot (blind)
const NAMES = ['You', 'Raja', 'Priya', 'Vikram', 'Anaya']
const AVATARS = ['🙂', '🤴', '👸', '🧔🏽', '👩🏻‍🦰']

export function newHand(chips: number[], boot: number, dealer = 0): TPState {
  const deck = shuffle(newDeck())
  const seats: Seat[] = chips.map((c, i) => ({
    name: NAMES[i], avatar: AVATARS[i], cpu: i > 0, chips: c - boot, cards: deck.slice(i * 3, i * 3 + 3), seen: false, packed: false, spent: boot, said: 'Boot', style: Math.random(),
  }))
  return { seats, pot: boot * seats.length, stake: boot, boot, turn: (dealer + 1) % seats.length, over: false, winner: null, shown: false, log: `Boot ₹${boot} each. ${seats[(dealer + 1) % seats.length].name} starts.`, bets: [] }
}

export const alive = (s: TPState) => s.seats.map((x, i) => (x.packed ? -1 : i)).filter((i) => i >= 0)
export const cost = (s: TPState, p: number, raise = false) => s.stake * (s.seats[p].seen ? 2 : 1) * (raise ? 2 : 1)
export const canRaise = (s: TPState) => s.stake * 2 <= s.boot * MAX_STAKE
export const canShow = (s: TPState) => alive(s).length === 2

function nextAlive(s: TPState, from: number) {
  for (let k = 1; k <= s.seats.length; k++) {
    const i = (from + k) % s.seats.length
    if (!s.seats[i].packed) return i
  }
  return from
}

function finish(s: TPState, winner: number, log: string, shown: boolean): TPState {
  const seats = s.seats.map((x, i) => (i === winner ? { ...x, chips: x.chips + s.pot } : x))
  return { ...s, seats, over: true, winner, shown, log }
}

function pay(s: TPState, p: number, amount: number, said: string): TPState {
  const amt = Math.min(amount, s.seats[p].chips)
  const seats = s.seats.map((x, i) => (i === p ? { ...x, chips: x.chips - amt, spent: x.spent + amt, said } : x))
  return { ...s, seats, pot: s.pot + amt, bets: [...s.bets, { seat: p, amount: amt, n: s.bets.length }] }
}

/** Everyone left shows: the best hand takes the pot. */
function showdown(s: TPState, why: string): TPState {
  const left = alive(s)
  const best = left.reduce((a, b) => (compare(s.seats[b].cards, s.seats[a].cards) > 0 ? b : a))
  return finish(s, best, `${why} ${s.seats[best].name} wins ₹${s.pot} with ${CATEGORY[rankHand(s.seats[best].cards)[0]]}!`, true)
}

export function see(s: TPState, p: number): TPState {
  return { ...s, seats: s.seats.map((x, i) => (i === p ? { ...x, seen: true, said: 'Seen' } : x)) }
}

export function bet(s: TPState, raise: boolean): TPState {
  const p = s.turn
  const amount = cost(s, p, raise)
  const seen = s.seats[p].seen
  let n = pay(s, p, amount, `${seen ? 'Chaal' : 'Blind'} ₹${amount}${raise ? ' ↑' : ''}`)
  if (raise) n = { ...n, stake: n.stake * 2 }
  n = { ...n, log: `${s.seats[p].name} ${raise ? 'raised' : seen ? 'played chaal' : 'played blind'}: ₹${amount}.` }
  if (n.pot >= n.boot * POT_LIMIT) return showdown(n, 'Pot limit reached: cards are shown.')
  return { ...n, turn: nextAlive(n, p) }
}

export function pack(s: TPState): TPState {
  const p = s.turn
  const n = { ...s, seats: s.seats.map((x, i) => (i === p ? { ...x, packed: true, said: 'Packed' } : x)), log: `${s.seats[p].name} packed.` }
  const left = alive(n)
  if (left.length === 1) return finish(n, left[0], `Everyone else packed. ${n.seats[left[0]].name} wins ₹${n.pot}!`, false)
  return { ...n, turn: nextAlive(n, p) }
}

/** With two players left, pay for a show. On a tie the player who asked loses. */
export function show(s: TPState): TPState {
  const p = s.turn
  const n = pay(s, p, cost(s, p), 'Show!')
  const other = alive(n).find((i) => i !== p)!
  const c = compare(n.seats[p].cards, n.seats[other].cards)
  const win = c > 0 ? p : other
  return finish(n, win, `Show! ${n.seats[win].name} wins ₹${n.pot} with ${CATEGORY[rankHand(n.seats[win].cards)[0]]}.`, true)
}

/** One computer decision. */
export function computerMove(s: TPState, level: 'easy' | 'smart'): TPState {
  const p = s.turn
  const me = s.seats[p]
  const round = Math.floor(s.bets.filter((b) => b.seat === p).length)
  // Play blind for a round or two, depending on character.
  if (!me.seen && round >= 1 + Math.floor(me.style * 3)) return see(s, p)
  if (!me.seen) return bet(s, me.style > 0.8 && canRaise(s) && Math.random() < 0.3)
  const st = strength(me.cards)
  const pressure = s.stake / s.boot / MAX_STAKE // 0..1
  const bluff = level === 'smart' ? me.style * 0.18 : 0.08
  const want = st + bluff - pressure * 0.5 + (Math.random() - 0.5) * (level === 'smart' ? 0.12 : 0.3)
  if (cost(s, p) > me.chips) return pack(s)
  if (canShow(s) && (want > 0.62 || (pressure > 0.4 && want > 0.4))) return show(s)
  if (want < 0.3) return pack(s)
  return bet(s, want > 0.78 && canRaise(s))
}
