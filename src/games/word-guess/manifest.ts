import type { GameManifest } from '../../platform/types'

const day = () => Number(new Date().toISOString().slice(0, 10).replace(/-/g, ''))
const game: GameManifest = {
  key: 'word-guess',
  name: 'Word Guess',
  emoji: '🔤',
  tagline: 'Daily word · 4, 5 or 6 letters',
  description: 'Find the secret word in six tries. Coloured clues show which letters are right. Everyone gets the same daily word, so compare with friends!',
  category: 'word',
  tags: ['daily', 'letters', 'vocabulary', 'english', 'spelling'],
  status: 'live',
  added: '2026-12-25',
  kids: true,
  colors: ['#34d399', '#065f46'],
  path: '/word-guess',
  load: () => import('./WordGuess'),
  settings: () => import('./settings'),
  preview: () => import('./preview'),
  featured: 4,
  resizable: { default: 460, min: 300, max: 760 },
  howToPlay: [
    'Type a word and press Enter. You have six tries.',
    'Green: right letter in the right place. Yellow: the letter is in the word, but somewhere else. Grey: not in the word.',
    'Use the clues to find the word. There is one daily word, plus unlimited practice.',
  ],
  leaderboard: {
    kind: 'score', rank: 'score_asc', scoreLabel: 'Guesses', note: 'Fewest guesses, then fastest. A hint counts as one guess.',
    modes: () => [{ key: `daily-${day()}`, label: 'Today' }, { key: 'free-4', label: '4 letters' }, { key: 'free-5', label: '5 letters' }, { key: 'free-6', label: '6 letters' }],
  },
  xpHelp: 'Daily word 30 · Practice word 10',
  xp: (s) => Object.entries(s.modes).reduce((a, [m, v]) => a + v.plays * (m.startsWith('daily') ? 30 : 10), 0),
  summary: (s) => [['Words found', String(s.plays)]],
}
export default game
