import type { GameManifest } from '../../platform/types'

const day = () => Number(new Date().toISOString().slice(0, 10).replace(/-/g, ''))
const PTS: Record<string, number> = { easy: 10, medium: 30, hard: 60, expert: 100 }
const game: GameManifest = {
  key: 'minefield',
  name: 'Minefield',
  emoji: '🐝',
  tagline: 'Dig safely · no guessing needed',
  description: 'Use the numbers to work out where the bees are hiding. Fields are built to be cleared by logic, not luck. Five worlds, five levels and a daily challenge.',
  category: 'logic',
  tags: ['minesweeper', 'mines', 'daily', 'classic', 'deduction'],
  status: 'live',
  added: '2026-12-25',
  kids: true,
  colors: ['#84cc16', '#166534'],
  path: '/minefield',
  load: () => import('./Minefield'),
  settings: () => import('./settings'),
  preview: () => import('./preview'),
  resizable: { default: 600, min: 300, max: 1300 },
  howToPlay: [
    'Tap a square to dig. The first one is always safe.',
    'A number says how many hidden dangers touch that square, including corners.',
    'Mark dangers with a long-press or right-click. Open every safe square to win.',
  ],
  leaderboard: { kind: 'score', rank: 'time', note: 'Fastest clears. Each hint adds 10 seconds.', modes: () => [{ key: `daily-${day()}`, label: 'Today' }, { key: 'easy', label: 'Easy' }, { key: 'medium', label: 'Medium' }, { key: 'hard', label: 'Hard' }, { key: 'expert', label: 'Expert' }] },
  xpHelp: 'Easy 10 · Medium 30 · Hard 60 · Expert 100 · Daily 30',
  xp: (s) => Object.entries(s.modes).reduce((a, [m, v]) => a + v.plays * (PTS[m] ?? 30), 0),
  summary: (s) => [['Fields cleared', String(s.plays)]],
}
export default game
