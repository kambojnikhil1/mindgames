// Cards, decks and shuffling: no React, safe to use in game engines.
export type Suit = 'S' | 'H' | 'D' | 'C'
export interface Card {
  /** 1 = Ace … 11 J, 12 Q, 13 K. 0 = printed Joker. */
  rank: number
  suit: Suit
  id: string
}

export const SUITS: Suit[] = ['S', 'H', 'D', 'C']
export const SUIT_ICON: Record<Suit, string> = { S: '♠', H: '♥', D: '♦', C: '♣' }
export const SUIT_NAME: Record<Suit, string> = { S: 'Spades', H: 'Hearts', D: 'Diamonds', C: 'Clubs' }
export const isRed = (s: Suit) => s === 'H' || s === 'D'
export const rankLabel = (r: number) => ({ 0: '★', 1: 'A', 11: 'J', 12: 'Q', 13: 'K' })[r] ?? String(r)

/** Shuffled-ready deck(s): `decks` standard decks plus `jokers` printed jokers per deck. Ids are unique. */
export function multiDeck(decks = 1, jokers = 0): Card[] {
  const out: Card[] = []
  for (let d = 0; d < decks; d++) {
    for (const suit of SUITS) for (let rank = 1; rank <= 13; rank++) out.push({ rank, suit, id: `${rank}${suit}${d}` })
    for (let j = 0; j < jokers; j++) out.push({ rank: 0, suit: j % 2 ? 'H' : 'S', id: `J${d}${j}` })
  }
  return out
}

export function newDeck(): Card[] {
  const out: Card[] = []
  for (const suit of SUITS) for (let rank = 1; rank <= 13; rank++) out.push({ rank, suit, id: `${rank}${suit}` })
  return out
}

export function shuffle<T>(a: T[], rnd = Math.random): T[] {
  const b = a.slice()
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[b[i], b[j]] = [b[j], b[i]]
  }
  return b
}

