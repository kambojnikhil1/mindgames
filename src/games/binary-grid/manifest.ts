import type { GameManifest } from '../../platform/types'

const day = () => Number(new Date().toISOString().slice(0, 10).replace(/-/g, ''))
const PTS: Record<string, number> = { 6: 10, 8: 25, 10: 45, 12: 70 }
const game: GameManifest = {
  key: 'binary-grid',
  name: 'Binary Grid',
  emoji: '🌗',
  tagline: 'Suns & moons in perfect balance',
  description: 'Fill the grid with suns and moons: never three alike in a line, and equal numbers in every row and column. Simple rules, deep logic, and hints that explain why.',
  category: 'logic',
  tags: ['takuzu', 'binairo', 'daily', 'zero one', 'puzzle'],
  status: 'live',
  added: '2026-12-25',
  kids: true,
  colors: ['#818cf8', '#1e1b4b'],
  path: '/binary-grid',
  load: () => import('./BinaryGrid'),
  settings: () => import('./settings'),
  preview: () => import('./preview'),
  resizable: { default: 520, min: 300, max: 900 },
  idleMinutes: 3,
  howToPlay: [
    'Fill every square with one of the two symbols.',
    'Never put three of the same symbol next to each other in a row or column.',
    'Every row and column has the same number of each symbol, and no two rows or columns are identical.',
  ],
  leaderboard: { kind: 'score', rank: 'time', note: 'Fastest solves. Each hint adds 15 seconds.', modes: () => [{ key: `daily-${day()}`, label: 'Today' }, ...[6, 8, 10, 12].map((n) => ({ key: String(n), label: `${n}×${n}` }))] },
  xpHelp: 'Easy 10 · Medium 25 · Hard 45 · Expert 70 · Daily 30',
  xp: (s) => Object.entries(s.modes).reduce((a, [m, v]) => a + v.plays * (PTS[m] ?? 30), 0),
  summary: (s) => [['Grids solved', String(s.plays)]],
}
export default game
