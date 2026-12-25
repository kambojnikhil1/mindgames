// Crazy Eights rules and computer players. Pure functions.
import { SUITS, newDeck, shuffle, type Card, type Suit } from '../../platform/cards/PlayingCard'

export interface C8State {
  hands: Card[][] // 0 = you
  stock: Card[]
  pile: Card[]
  /** Suit to follow (an 8 sets it). */
  suit: Suit
  turn: number
  /** Cards drawn this turn (you may draw up to 3, then pass). */
  drawn: number
  winner: number | null
  log: string
}

export const NAMES = ['You', 'Robo', 'Luna', 'Max']
export const AVATARS = ['🙂', '🤖', '🦊', '🐼']

export function deal(players: number, rnd = Math.random): C8State {
  let deck = shuffle(newDeck(), rnd)
  const per = players === 2 ? 7 : 5
  const hands = Array.from({ length: players }, (_, p) => deck.slice(p * per, p * per + per))
  deck = deck.slice(players * per)
  // The starting card can't be an 8.
  let i = deck.findIndex((c) => c.rank !== 8)
  if (i < 0) i = 0
  const first = deck[i]
  deck.splice(i, 1)
  return { hands, stock: deck, pile: [first], suit: first.suit, turn: 0, drawn: 0, winner: null, log: 'Match the suit or the number. 8s are wild!' }
}

export const topCard = (s: C8State) => s.pile[s.pile.length - 1]
export const canPlay = (s: C8State, c: Card) => c.rank === 8 || c.suit === s.suit || c.rank === topCard(s).rank
export const playable = (s: C8State, p: number) => s.hands[p].filter((c) => canPlay(s, c))
export const MAX_DRAWS = 3

function next(s: C8State) {
  return (s.turn + 1) % s.hands.length
}

export function play(s: C8State, card: Card, suit?: Suit): C8State {
  const hands = s.hands.map((h, p) => (p === s.turn ? h.filter((c) => c.id !== card.id) : h))
  const newSuit = card.rank === 8 ? (suit ?? card.suit) : card.suit
  const won = hands[s.turn].length === 0
  return {
    ...s,
    hands,
    pile: [...s.pile, card],
    suit: newSuit,
    winner: won ? s.turn : null,
    turn: won ? s.turn : next(s),
    drawn: 0,
    log: card.rank === 8 ? `${NAMES[s.turn]} played an 8 and chose ${suitWord(newSuit)}!` : `${NAMES[s.turn]} played.`,
  }
}

export function draw(s: C8State): C8State {
  let stock = s.stock
  let pile = s.pile
  if (!stock.length) {
    if (pile.length <= 1) return { ...s, turn: next(s), drawn: 0, log: 'No cards left to draw: pass.' }
    stock = shuffle(pile.slice(0, -1))
    pile = pile.slice(-1)
  }
  const card = stock[stock.length - 1]
  return { ...s, stock: stock.slice(0, -1), pile, hands: s.hands.map((h, p) => (p === s.turn ? [...h, card] : h)), drawn: s.drawn + 1, log: `${NAMES[s.turn]} drew a card.` }
}

export const pass = (s: C8State): C8State => ({ ...s, turn: next(s), drawn: 0, log: `${NAMES[s.turn]} passed.` })

const suitWord = (s: Suit) => ({ S: '♠ Spades', H: '♥ Hearts', D: '♦ Diamonds', C: '♣ Clubs' })[s]

/** Most common suit in a hand (what an 8 should ask for). */
export function bestSuit(hand: Card[]): Suit {
  const n: Record<Suit, number> = { S: 0, H: 0, D: 0, C: 0 }
  for (const c of hand) if (c.rank !== 8) n[c.suit]++
  return SUITS.slice().sort((a, b) => n[b] - n[a])[0]
}

/** A computer turn step: play, or draw, or pass. */
export function computerStep(s: C8State, level: 'easy' | 'smart'): C8State {
  const hand = s.hands[s.turn]
  const options = playable(s, s.turn)
  if (options.length) {
    let pick: Card
    if (level === 'easy') pick = options[Math.floor(Math.random() * options.length)]
    else {
      // Keep 8s for emergencies; play high cards of the suit we hold most of.
      const plain = options.filter((c) => c.rank !== 8)
      const suit = bestSuit(hand)
      pick = (plain.length ? plain : options).slice().sort((a, b) => (b.suit === suit ? 1 : 0) - (a.suit === suit ? 1 : 0) || b.rank - a.rank)[0]
    }
    return play(s, pick, pick.rank === 8 ? bestSuit(hand.filter((c) => c.id !== pick.id)) : undefined)
  }
  if (s.drawn < MAX_DRAWS) return draw(s)
  return pass(s)
}
