import type { GameManifest } from '../../platform/types'

const teenPatti: GameManifest = {
  key: 'teen-patti',
  name: 'Teen Patti',
  emoji: '🎴',
  tagline: 'Three cards, one pot, play chips only',
  description: 'The classic three-card game. Play blind or seen, raise, pack or call for a show against two to four computer players who sometimes bluff. Uses play chips only, never real money.',
  category: 'strategy',
  tags: ['cards', 'teen patti', 'flash', '3 patti', 'indian', 'bluff'],
  status: 'live',
  added: '2026-12-26',
  colors: ['#1e8a5a', '#7c2d12'],
  path: '/teen-patti',
  load: () => import('./TeenPatti'),
  settings: () => import('./settings'),
  preview: () => import('./preview'),
  featured: 8,
  idleMinutes: 4,
  resizable: { default: 860, min: 420, max: 1300 },
  howToPlay: [
    'Everyone puts in the boot and gets three cards face down.',
    'Play blind (cheaper) or see your cards. Seen players bet double.',
    'On your turn: bet (chaal), raise, pack, or with two players left, pay for a show.',
    'Best hand wins: Trail, Pure sequence, Sequence, Colour, Pair, High card.',
    'Play chips only. No real money is used or won.',
  ],
  leaderboard: {
    kind: 'score',
    rank: 'score_desc',
    scoreLabel: 'Chips',
    note: 'Most chips held at once.',
    modes: () => [2, 3, 4, 5].map((n) => ({ key: `p${n}`, label: `${n} players` })),
  },
  xpHelp: 'Each pot you win: 10 XP',
  xp: (s) => Object.values(s.modes).reduce((a, v) => a + v.plays * 10, 0),
  summary: (s) => [['Big pots', String(s.plays)]],
}
export default teenPatti
