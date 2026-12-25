import type { GameManifest } from '../../platform/types'

const game: GameManifest = {
  key: 'checkers',
  name: 'Checkers',
  emoji: '🔴',
  tagline: 'Draughts · 3 rule sets, bots & friends',
  description: 'Jump, capture and get crowned. Classic, international 10×10 or flying kings, against four computer levels, a friend beside you, or a friend online.',
  category: 'strategy',
  tags: ['draughts', 'board', 'two-player', 'online', 'classic'],
  status: 'live',
  added: '2026-12-25',
  kids: true,
  colors: ['#f87171', '#7f1d1d'],
  path: '/checkers',
  load: () => import('./Checkers'),
  settings: () => import('./settings'),
  preview: () => import('./preview'),
  resizable: { default: 580, min: 300, max: 1000 },
  onlineOnly: 'Games against a friend online',
  idleMinutes: 4,
  howToPlay: [
    'Pieces move diagonally forward, one square, on the dark squares.',
    'Jump over an enemy piece to capture it, and keep jumping if you can. Captures are compulsory.',
    'Reach the far row to become a king, which also moves backwards. Take or block every enemy piece to win.',
  ],
  leaderboard: { kind: 'score', rank: 'time', note: 'Fastest wins against each computer level (no hints).', modes: () => ['Beginner', 'Casual', 'Strong', 'Expert'].map((l, i) => ({ key: `level-${i + 1}`, label: l })) },
  xpHelp: 'Beating the computer: Beginner 15 · Casual 30 · Strong 50 · Expert 80',
  xp: (s) => [15, 30, 50, 80].reduce((a, v, i) => a + v * (s.modes[`level-${i + 1}`]?.plays ?? 0), 0),
  summary: (s) => [['Wins vs computer', String(s.plays)]],
}
export default game
