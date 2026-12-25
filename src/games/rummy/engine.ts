// Indian Rummy (13 cards) rules: melds, the best arrangement of a hand, declaring,
// scoring and the computer player. Pure functions.
import { multiDeck, shuffle, type Card } from '../../platform/cards/deck.ts'

export type MeldKind = 'pure' | 'impure' | 'set'
export interface Meld { kind: MeldKind; cards: Card[] }
export interface Arrangement { melds: Meld[]; loose: Card[]; deadwood: number; valid: boolean; pure: number; sequences: number }

export const HAND = 13
export const MAX_POINTS = 80
export const cardPoints = (c: Card, wild: number) => (c.rank === 0 || c.rank === wild ? 0 : c.rank === 1 || c.rank >= 10 ? 10 : c.rank)
export const isJoker = (c: Card, wild: number) => c.rank === 0 || c.rank === wild

// ---- meld checks -------------------------------------------------------------

/** Natural run of one suit (Ace low or high), no jokers used. */
function naturalRun(cards: Card[]) {
  if (cards.some((c) => c.rank === 0)) return false
  const suit = cards[0].suit
  if (cards.some((c) => c.suit !== suit)) return false
  const r = cards.map((c) => c.rank).sort((a, b) => a - b)
  for (let i = 1; i < r.length; i++) if (r[i] === r[i - 1]) return false
  const low = r[r.length - 1] - r[0] === r.length - 1
  const hi = r.map((x) => (x === 1 ? 14 : x)).sort((a, b) => a - b)
  const high = hi[hi.length - 1] - hi[0] === hi.length - 1
  return low || high
}

/** Run of one suit where jokers may fill gaps or extend the ends. */
function runWithJokers(cards: Card[], wild: number) {
  const nat = cards.filter((c) => !isJoker(c, wild))
  const jokers = cards.length - nat.length
  if (!nat.length) return true
  const suit = nat[0].suit
  if (nat.some((c) => c.suit !== suit)) return false
  for (const aceHigh of [false, true]) {
    const r = nat.map((c) => (aceHigh && c.rank === 1 ? 14 : c.rank)).sort((a, b) => a - b)
    let dup = false
    for (let i = 1; i < r.length; i++) if (r[i] === r[i - 1]) dup = true
    if (dup) continue
    const gaps = r[r.length - 1] - r[0] + 1 - r.length
    if (gaps <= jokers && r[r.length - 1] - r[0] + 1 <= 14) return true
  }
  return false
}

function isSet(cards: Card[], wild: number) {
  if (cards.length > 4) return false
  const nat = cards.filter((c) => !isJoker(c, wild))
  if (!nat.length) return true
  if (nat.some((c) => c.rank !== nat[0].rank)) return false
  return new Set(nat.map((c) => c.suit)).size === nat.length
}

export function classify(cards: Card[], wild: number): MeldKind | null {
  if (cards.length < 3) return null
  if (naturalRun(cards)) return 'pure'
  if (runWithJokers(cards, wild)) return 'impure'
  if (isSet(cards, wild)) return 'set'
  return null
}

// ---- best arrangement ------------------------------------------------------

/**
 * Splits a hand into melds to leave the fewest points. Any meld of 3+ cards splits into
 * melds of 3–5, so only those sizes are tried. A hand is valid with ≥2 sequences, one pure.
 */
export function arrange(hand: Card[], wild: number): Arrangement {
  const n = hand.length
  const cands: { mask: number; kind: MeldKind }[][] = Array.from({ length: n }, () => [])
  const pick = (size: number, cur: number[], from: number) => {
    if (cur.length === size) {
      const kind = classify(cur.map((i) => hand[i]), wild)
      if (kind) cands[cur[0]].push({ mask: cur.reduce((m, i) => m | (1 << i), 0), kind })
      return
    }
    for (let i = from; i < n; i++) pick(size, [...cur, i], i + 1)
  }
  for (let s = 0; s < n; s++) for (const size of [3, 4, 5]) pick(size, [s], s + 1)

  const pts = hand.map((c) => cardPoints(c, wild))
  type R = { dw: number; pure: number; seq: number; melds: { mask: number; kind: MeldKind }[] }
  const memo = new Map<number, R>()
  const score = (r: R) => r.dw + (r.pure ? 0 : 200) + (r.seq >= 2 ? 0 : 60)
  const rec = (used: number): R => {
    let i = 0
    while (i < n && used & (1 << i)) i++
    if (i === n) return { dw: 0, pure: 0, seq: 0, melds: [] }
    const hit = memo.get(used)
    if (hit) return hit
    // Option 1: leave card i loose.
    const skip = rec(used | (1 << i))
    let best: R = { ...skip, dw: skip.dw + pts[i] }
    for (const m of cands[i]) {
      if (m.mask & used) continue
      const r = rec(used | m.mask)
      const cand: R = { dw: r.dw, pure: r.pure + (m.kind === 'pure' ? 1 : 0), seq: r.seq + (m.kind !== 'set' ? 1 : 0), melds: [m, ...r.melds] }
      if (score(cand) < score(best)) best = cand
    }
    memo.set(used, best)
    return best
  }
  const r = rec(0)
  const inMeld = r.melds.reduce((m, x) => m | x.mask, 0)
  const melds = r.melds.map((m) => ({ kind: m.kind, cards: hand.filter((_, i) => m.mask & (1 << i)) }))
  const loose = hand.filter((_, i) => !(inMeld & (1 << i)))
  const valid = r.pure >= 1 && r.seq >= 2 && loose.length === 0
  // Without a pure sequence, or without two sequences, every card counts.
  const full = Math.min(MAX_POINTS, pts.reduce((a, b) => a + b, 0))
  const deadwood = r.pure >= 1 && r.seq >= 2 ? Math.min(MAX_POINTS, r.dw) : full
  return { melds: sortMelds(melds, wild), loose, deadwood, valid, pure: r.pure, sequences: r.seq }
}

const KIND_ORDER: Record<MeldKind, number> = { pure: 0, impure: 1, set: 2 }
function sortMelds(m: Meld[], wild: number) {
  return m
    .map((x) => ({ ...x, cards: x.cards.slice().sort((a, b) => Number(isJoker(a, wild)) - Number(isJoker(b, wild)) || a.rank - b.rank) }))
    .sort((a, b) => KIND_ORDER[a.kind] - KIND_ORDER[b.kind])
}

// ---- game state ------------------------------------------------------------

export interface RummyState {
  hands: Card[][]
  stock: Card[]
  discard: Card[]
  /** The cut joker: every card of this rank is wild. */
  wildCard: Card
  turn: number
  /** 'draw' = must pick up, 'discard' = must throw one. */
  step: 'draw' | 'discard'
  winner: number | null
  /** Points each player ends with (lower is better). */
  points: number[] | null
  log: string
}

export const NAMES = ['You', 'Arjun', 'Meera', 'Kabir']
export const AVATARS = ['🙂', '🧔', '👩', '🧑‍🦱']

export function deal(players: number): RummyState {
  let deck = shuffle(multiDeck(players <= 2 ? 1 : 2, 2))
  const hands = Array.from({ length: players }, (_, p) => deck.slice(p * HAND, p * HAND + HAND))
  deck = deck.slice(players * HAND)
  let wi = deck.findIndex((c) => c.rank !== 0)
  if (wi < 0) wi = 0
  const wildCard = deck[wi]
  deck.splice(wi, 1)
  const first = deck.pop()!
  return { hands, stock: deck, discard: [first], wildCard, turn: 0, step: 'draw', winner: null, points: null, log: 'Pick a card from the deck or the open pile.' }
}

export const wildRank = (s: RummyState) => (s.wildCard.rank === 0 ? -1 : s.wildCard.rank)

export function drawFrom(s: RummyState, pile: 'stock' | 'discard'): RummyState {
  let stock = s.stock
  let discard = s.discard
  if (pile === 'stock' && !stock.length) {
    stock = shuffle(discard.slice(0, -1))
    discard = discard.slice(-1)
  }
  const card = pile === 'stock' ? stock[stock.length - 1] : discard[discard.length - 1]
  if (!card) return s
  return {
    ...s,
    stock: pile === 'stock' ? stock.slice(0, -1) : stock,
    discard: pile === 'discard' ? discard.slice(0, -1) : discard,
    hands: s.hands.map((h, p) => (p === s.turn ? [...h, card] : h)),
    step: 'discard',
    log: `${NAMES[s.turn]} picked from the ${pile === 'stock' ? 'deck' : 'open pile'}.`,
  }
}

export function discardCard(s: RummyState, id: string): RummyState {
  const card = s.hands[s.turn].find((c) => c.id === id)
  if (!card) return s
  return {
    ...s,
    hands: s.hands.map((h, p) => (p === s.turn ? h.filter((c) => c.id !== id) : h)),
    discard: [...s.discard, card],
    turn: (s.turn + 1) % s.hands.length,
    step: 'draw',
    log: `${NAMES[s.turn]} threw away a card.`,
  }
}

/** Declare by putting `id` on the finish slot. Wrong declarations cost the full 80. */
export function declare(s: RummyState, id: string): { state: RummyState; ok: boolean } {
  const p = s.turn
  const rest = s.hands[p].filter((c) => c.id !== id)
  const w = wildRank(s)
  const ok = arrange(rest, w).valid
  const hands = s.hands.map((h, q) => (q === p ? rest : h))
  const points = hands.map((h, q) => (q === p ? (ok ? 0 : MAX_POINTS) : ok ? arrange(h, w).deadwood : 0))
  const winner = ok ? p : (p + 1) % s.hands.length
  return { ok, state: { ...s, hands, winner, points, log: ok ? `${NAMES[p]} declared! 🎉` : `${NAMES[p]} declared wrongly: 80 points.` } }
}

// ---- computer ----------------------------------------------------------------

/** How good a 13-card hand is (lower is better): deadwood with a nudge toward pure sequences. */
function handValue(hand: Card[], wild: number) {
  const a = arrange(hand, wild)
  const raw = a.loose.reduce((t, c) => t + cardPoints(c, wild), 0)
  return raw + (a.pure ? 0 : 25) + (a.sequences >= 2 ? 0 : 10) + a.loose.length * 0.5
}

export function bestDiscard(hand: Card[], wild: number): { id: string; value: number } {
  let best = { id: hand[0].id, value: Infinity }
  for (const c of hand) {
    if (isJoker(c, wild)) continue
    const v = handValue(hand.filter((x) => x.id !== c.id), wild) - cardPoints(c, wild) * 0.05
    if (v < best.value) best = { id: c.id, value: v }
  }
  return best
}

export function computerTurn(s: RummyState, level: 'easy' | 'smart'): { state: RummyState; declared: boolean; ok: boolean } {
  const w = wildRank(s)
  const hand = s.hands[s.turn]
  const top = s.discard[s.discard.length - 1]
  // Take the open card only if it really helps.
  const now = handValue(hand, w)
  const withTop = top ? bestDiscard([...hand, top], w) : { value: Infinity, id: '' }
  // Jokers can't be taken from the open pile (house rule).
  const takeOpen = top && !isJoker(top, w) && withTop.value < now - (level === 'smart' ? 1 : 4) && withTop.id !== top.id
  let st = drawFrom(s, takeOpen ? 'discard' : 'stock')
  const h = st.hands[st.turn]
  const d = level === 'easy' && Math.random() < 0.25 ? { id: h.filter((c) => !isJoker(c, w)).sort((a, b) => cardPoints(b, w) - cardPoints(a, w))[0].id } : bestDiscard(h, w)
  if (arrange(h.filter((c) => c.id !== d.id), w).valid) {
    const r = declare(st, d.id)
    return { state: r.state, declared: true, ok: r.ok }
  }
  st = discardCard(st, d.id)
  return { state: st, declared: false, ok: false }
}
