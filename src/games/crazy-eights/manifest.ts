import type { GameManifest } from '../../platform/types'

const crazyEights: GameManifest = {
  key: 'crazy-eights',
  name: 'Crazy Eights',
  emoji: '🎴',
  tagline: 'Match suits · Wild 8s · vs computers',
  description: 'Race to empty your hand by matching the suit or number of the top card. Eights are wild! Play against one to three friendly computer players.',
  category: 'kids',
  tags: ['cards', 'family', 'uno', 'matching'],
  status: 'live',
  added: '2026-12-25',
  kids: true,
  colors: ['#a855f7', '#4c1d95'],
  path: '/crazy-eights',
  load: () => import('./CrazyEights'),
  settings: () => import('./settings'),
  preview: () => import('./preview'),
  featured: 6,
  resizable: { default: 760, min: 380, max: 1200 },
  howToPlay: [
    'Play a card that matches the top card’s suit (♠ ♥ ♦ ♣) or number.',
    'Eights are wild: play one any time, then pick the suit the next player must follow.',
    'No card to play? Draw up to 3. Still nothing? Pass.',
    'The first player with no cards left wins.',
  ],
  leaderboard: {
    kind: 'score',
    rank: 'time',
    note: 'Fastest wins.',
    modes: () => [{ key: 'vs1', label: 'vs 1' }, { key: 'vs2', label: 'vs 2' }, { key: 'vs3', label: 'vs 3' }],
  },
  xpHelp: 'Each win: 15 × number of opponents',
  xp: (s) => (s.modes.vs1?.plays ?? 0) * 15 + (s.modes.vs2?.plays ?? 0) * 30 + (s.modes.vs3?.plays ?? 0) * 45,
  summary: (s) => [['Wins', String(s.plays)]],
}
export default crazyEights
