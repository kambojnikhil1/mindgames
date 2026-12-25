import type { GameManifest } from '../../platform/types'

const game: GameManifest = {
  key: 'reversi',
  name: 'Reversi',
  emoji: '⚫',
  tagline: 'Flip discs · vs computer or friends',
  description: 'A minute to learn, years to master. Trap your opponent’s discs to flip them to your colour. Play four computer levels, a friend beside you, or a friend online.',
  category: 'strategy',
  tags: ['board', 'two-player', 'online', 'classic', 'discs'],
  status: 'live',
  added: '2026-12-25',
  kids: true,
  colors: ['#22c55e', '#14532d'],
  path: '/reversi',
  load: () => import('./Reversi'),
  settings: () => import('./settings'),
  preview: () => import('./preview'),
  resizable: { default: 560, min: 300, max: 1000 },
  onlineOnly: 'Games against a friend online',
  idleMinutes: 4,
  howToPlay: [
    'Black starts. Place a disc so that one or more enemy discs are trapped in a line between it and another of yours.',
    'All trapped discs flip to your colour. If you can’t flip anything, your turn is skipped.',
    'When nobody can move, the most discs wins. Corners can never be flipped!',
  ],
  leaderboard: { kind: 'score', rank: 'score_desc', scoreLabel: 'Won by', note: 'Biggest winning margin against each computer level (no hints).', modes: () => ['Beginner', 'Casual', 'Strong', 'Expert'].map((l, i) => ({ key: `level-${i + 1}`, label: l })) },
  xpHelp: 'Beating the computer: Beginner 15 · Casual 30 · Strong 50 · Expert 80',
  xp: (s) => [15, 30, 50, 80].reduce((a, v, i) => a + v * (s.modes[`level-${i + 1}`]?.plays ?? 0), 0),
  summary: (s) => [['Wins vs computer', String(s.plays)]],
}
export default game
