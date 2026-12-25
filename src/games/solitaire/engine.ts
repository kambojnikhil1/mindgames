// Klondike solitaire rules. Pure functions: every move returns a new state (or null if illegal).
import { isRed, newDeck, shuffle, type Card } from '../../platform/cards/PlayingCard'

export interface Slot { card: Card; up: boolean }
export interface SolState {
  stock: Card[]
  waste: Card[]
  /** One pile per suit slot (any Ace can start an empty one). */
  foundations: Card[][]
  tableau: Slot[][]
  draw: 1 | 3
  moves: number
  /** Times the waste was turned back over (for scoring only). */
  passes: number
}

export type Loc = { kind: 'waste' } | { kind: 'foundation'; i: number } | { kind: 'tableau'; i: number; index: number }

export function deal(draw: 1 | 3, rnd = Math.random): SolState {
  const deck = shuffle(newDeck(), rnd)
  const tableau: Slot[][] = []
  let k = 0
  for (let c = 0; c < 7; c++) {
    const col: Slot[] = []
    for (let r = 0; r <= c; r++) col.push({ card: deck[k++], up: r === c })
    tableau.push(col)
  }
  return { stock: deck.slice(k), waste: [], foundations: [[], [], [], []], tableau, draw, moves: 0, passes: 0 }
}

const top = <T,>(a: T[]) => a[a.length - 1]

export function fitsFoundation(card: Card, pile: Card[]) {
  const t = top(pile)
  return t ? t.suit === card.suit && card.rank === t.rank + 1 : card.rank === 1
}
export function fitsTableau(card: Card, col: Slot[]) {
  const t = top(col)
  if (!t) return card.rank === 13
  return t.up && isRed(t.card.suit) !== isRed(card.suit) && card.rank === t.card.rank - 1
}

/** The cards picked up from a location (a run when taken from the tableau). */
export function cardsAt(s: SolState, from: Loc): Card[] {
  if (from.kind === 'waste') return s.waste.length ? [top(s.waste)] : []
  if (from.kind === 'foundation') return s.foundations[from.i].length ? [top(s.foundations[from.i])] : []
  const col = s.tableau[from.i]
  if (!col[from.index]?.up) return []
  return col.slice(from.index).map((x) => x.card)
}

function clone(s: SolState): SolState {
  return { ...s, stock: s.stock.slice(), waste: s.waste.slice(), foundations: s.foundations.map((f) => f.slice()), tableau: s.tableau.map((c) => c.map((x) => ({ ...x }))) }
}

function removeFrom(s: SolState, from: Loc, n: number) {
  if (from.kind === 'waste') s.waste.pop()
  else if (from.kind === 'foundation') s.foundations[from.i].pop()
  else {
    const col = s.tableau[from.i]
    col.splice(col.length - n, n)
    const t = top(col)
    if (t && !t.up) t.up = true // flip the newly exposed card
  }
}

export function moveToFoundation(s: SolState, from: Loc, fi?: number): SolState | null {
  const cards = cardsAt(s, from)
  if (cards.length !== 1) return null
  const targets = fi !== undefined ? [fi] : [0, 1, 2, 3].sort((a, b) => s.foundations[b].length - s.foundations[a].length)
  for (const i of targets) {
    if (from.kind === 'foundation' && from.i === i) continue
    if (fitsFoundation(cards[0], s.foundations[i])) {
      const n = clone(s)
      removeFrom(n, from, 1)
      n.foundations[i].push(cards[0])
      n.moves++
      return n
    }
  }
  return null
}

export function moveToTableau(s: SolState, from: Loc, ti: number): SolState | null {
  if (from.kind === 'tableau' && from.i === ti) return null
  const cards = cardsAt(s, from)
  if (!cards.length || !fitsTableau(cards[0], s.tableau[ti])) return null
  const n = clone(s)
  removeFrom(n, from, cards.length)
  n.tableau[ti].push(...cards.map((card) => ({ card, up: true })))
  n.moves++
  return n
}

export function drawStock(s: SolState): SolState | null {
  const n = clone(s)
  if (!n.stock.length) {
    if (!n.waste.length) return null
    n.stock = n.waste.reverse()
    n.waste = []
    n.passes++
  } else {
    n.waste.push(...n.stock.splice(Math.max(0, n.stock.length - s.draw)).reverse())
  }
  n.moves++
  return n
}

/** The move a single click makes: foundation first, then the most useful tableau spot. */
export function smartMove(s: SolState, from: Loc): SolState | null {
  const cards = cardsAt(s, from)
  if (!cards.length) return null
  if (cards.length === 1 && from.kind !== 'foundation') {
    const f = moveToFoundation(s, from)
    if (f) return f
  }
  const order = [0, 1, 2, 3, 4, 5, 6].sort((a, b) => (s.tableau[a].length ? 0 : 1) - (s.tableau[b].length ? 0 : 1))
  for (const ti of order) {
    // Don't shuffle a king from one empty-bottom column to another.
    if (from.kind === 'tableau' && from.index === 0 && !s.tableau[ti].length) continue
    const t = moveToTableau(s, from, ti)
    if (t) return t
  }
  return null
}

export const isWon = (s: SolState) => s.foundations.every((f) => f.length === 13)
export const canAutoFinish = (s: SolState) => !s.stock.length && !s.waste.length && s.tableau.every((c) => c.every((x) => x.up))

/** One step of auto-finish: the lowest card that can go up. */
export function autoStep(s: SolState): SolState | null {
  let best: { st: SolState; rank: number } | null = null
  for (let i = 0; i < 7; i++) {
    const col = s.tableau[i]
    if (!col.length) continue
    const st = moveToFoundation(s, { kind: 'tableau', i, index: col.length - 1 })
    if (st && (!best || top(col).card.rank < best.rank)) best = { st, rank: top(col).card.rank }
  }
  return best?.st ?? null
}

/** A suggested move: where to look (for the 💡 Hint button). */
export function findHint(s: SolState): Loc | 'stock' | null {
  // Anything to a foundation.
  if (s.waste.length && moveToFoundation(s, { kind: 'waste' })) return { kind: 'waste' }
  for (let i = 0; i < 7; i++) {
    const col = s.tableau[i]
    if (col.length && moveToFoundation(s, { kind: 'tableau', i, index: col.length - 1 })) return { kind: 'tableau', i, index: col.length - 1 }
  }
  // Tableau runs that uncover a face-down card or empty a column for a king.
  for (let i = 0; i < 7; i++) {
    const col = s.tableau[i]
    const first = col.findIndex((x) => x.up)
    if (first < 0) continue
    if (first === 0 && col[0].card.rank === 13) continue
    for (let t = 0; t < 7; t++) if (t !== i && fitsTableau(col[first].card, s.tableau[t])) return { kind: 'tableau', i, index: first }
  }
  if (s.waste.length) for (let t = 0; t < 7; t++) if (fitsTableau(top(s.waste), s.tableau[t])) return { kind: 'waste' }
  if (s.stock.length || s.waste.length) return 'stock'
  return null
}
