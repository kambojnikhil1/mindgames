import type { GameManifest } from '../../platform/types'

const rummy: GameManifest = {
  key: 'rummy',
  name: 'Rummy',
  emoji: '🀄',
  tagline: '13-card Indian Rummy · vs computers',
  description: 'Arrange your 13 cards into sequences and sets and declare first. Jokers and a wild joker every deal. Play against one to three computer players.',
  category: 'strategy',
  tags: ['cards', 'rummy', 'indian', 'melds', 'jokers', 'classic'],
  status: 'live',
  added: '2026-12-26',
  colors: ['#38bdf8', '#1e3a8a'],
  path: '/rummy',
  load: () => import('./Rummy'),
  settings: () => import('./settings'),
  preview: () => import('./preview'),
  featured: 7,
  idleMinutes: 4,
  resizable: { default: 860, min: 420, max: 1300 },
  howToPlay: [
    'Each turn pick a card from the deck or the open pile, then discard one.',
    'Make sequences (3+ cards of one suit in a row) and sets (3–4 cards of one rank).',
    'Jokers fill in for any card. Every card of the wild rank shown under the deck is a joker too.',
    'Declare when all 13 cards are in melds, with at least two sequences and one pure (no joker).',
  ],
  leaderboard: {
    kind: 'score',
    rank: 'time',
    note: 'Fastest wins.',
    modes: () => [{ key: 'p2', label: '2 players' }, { key: 'p3', label: '3 players' }, { key: 'p4', label: '4 players' }],
  },
  xpHelp: 'Each win: 20 × opponents',
  xp: (s) => Object.entries(s.modes).reduce((a, [m, v]) => a + v.plays * 20 * Math.max(1, Number(m.slice(1)) - 1), 0),
  summary: (s) => [['Wins', String(s.plays)]],
}
export default rummy
