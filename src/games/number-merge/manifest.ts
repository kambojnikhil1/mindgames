import type { GameManifest } from '../../platform/types'

const game: GameManifest = {
  key: 'number-merge',
  name: 'Number Merge',
  emoji: '🔢',
  tagline: 'Slide, join, double · 4 modes',
  description: 'Slide the tiles so equal numbers join and double. Classic, relaxed, tiny and a two-minute rush, with undo, hints and five tile styles.',
  category: 'math',
  tags: ['2048', 'arcade', 'swipe', 'high score', 'relax'],
  status: 'live',
  added: '2026-12-25',
  kids: true,
  colors: ['#fb923c', '#9a3412'],
  path: '/number-merge',
  load: () => import('./NumberMerge'),
  settings: () => import('./settings'),
  preview: () => import('./preview'),
  resizable: { default: 520, min: 280, max: 900 },
  howToPlay: [
    'Swipe or press an arrow key: every tile slides that way.',
    'Two equal tiles that meet join into one with double the value. You score that value.',
    'A new tile appears after each move. The game ends when the board is full and nothing can join.',
  ],
  leaderboard: { kind: 'score', rank: 'score_desc', scoreLabel: 'Score', modes: () => [{ key: '4', label: 'Classic 4×4' }, { key: '5', label: 'Relaxed 5×5' }, { key: '3', label: 'Tiny 3×3' }, { key: 'rush', label: '2-minute rush' }] },
  xpHelp: 'Each finished game 15',
  xp: (s) => s.plays * 15,
  summary: (s) => [['Games played', String(s.plays)]],
}
export default game
