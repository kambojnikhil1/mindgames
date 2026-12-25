import type { GameManifest } from '../../platform/types'

const day = () => Number(new Date().toISOString().slice(0, 10).replace(/-/g, ''))
const PTS: Record<string, number> = { 5: 8, 6: 15, 7: 25, 8: 40, 9: 60 }
const game: GameManifest = {
  key: 'starfield',
  name: 'Starfield',
  emoji: '⭐',
  tagline: 'One star per row, column & colour',
  description: 'A pure logic puzzle: place one star in every row, column and coloured region without any two touching. Endless puzzles, each with exactly one solution.',
  category: 'logic',
  tags: ['daily', 'stars', 'colours', 'puzzle', 'new'],
  status: 'live',
  added: '2026-12-25',
  kids: true,
  colors: ['#a78bfa', '#312e81'],
  path: '/starfield',
  load: () => import('./Starfield'),
  settings: () => import('./settings'),
  preview: () => import('./preview'),
  featured: 5,
  resizable: { default: 520, min: 300, max: 900 },
  idleMinutes: 3,
  howToPlay: [
    'Put exactly one star in every row, every column and every coloured region.',
    'Two stars can never touch, not even at the corners.',
    'Tap for ✕, tap again for a star. Drag to mark many ✕. No guessing is ever needed.',
  ],
  leaderboard: {
    kind: 'score', rank: 'time', note: 'Fastest solves. Each hint adds 20 seconds.',
    modes: () => [{ key: `daily-${day()}`, label: 'Today' }, ...[5, 6, 7, 8, 9].map((n) => ({ key: String(n), label: `${n}×${n}` }))],
  },
  xpHelp: 'Tiny 8 · Easy 15 · Medium 25 · Hard 40 · Expert 60 · Daily 35',
  xp: (s) => Object.entries(s.modes).reduce((a, [m, v]) => a + v.plays * (PTS[m] ?? 35), 0),
  summary: (s) => [['Puzzles solved', String(s.plays)]],
}
export default game
