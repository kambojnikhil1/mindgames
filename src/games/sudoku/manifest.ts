import type { GameManifest } from '../../platform/types'
import { formatTime } from '../../lib/social'
// Keep manifests light: they load with the portal. (Same formula as engine.dailySeed.)
const dailySeed = () => Number(new Date().toISOString().slice(0, 10).replace(/-/g, ''))

const POINTS: Record<string, number> = { tiny: 5, junior: 10, easy: 20, medium: 30, hard: 45, expert: 60 }

const sudoku: GameManifest = {
  key: 'sudoku',
  name: 'Sudoku',
  emoji: '🔢',
  tagline: 'Tiny 4×4 to Expert · Daily',
  description: 'Fill the grid so every row, column and box has each symbol once. Numbers, animals, fruits or colours.',
  category: 'logic',
  tags: ['numbers', 'daily', 'solo'],
  status: 'live',
  added: '2026-12-10',
  kids: true,
  colors: ['#f5b23c', '#d9600a'],
  path: '/sudoku',
  load: () => import('./Sudoku'),
  settings: () => import('./settings'),
  preview: () => import('./preview'),
  featured: 4,
  // The number fonts from the 🎨 Look panel (see look.tsx).
  offlineFiles: ['https://fonts.googleapis.com/css2?family=Fredoka:wght@400;600&display=swap', 'https://fonts.googleapis.com/css2?family=Andika:wght@400;700&display=swap', 'https://fonts.googleapis.com/css2?family=Patrick+Hand&display=swap', 'https://fonts.googleapis.com/css2?family=Comic+Neue:wght@400;700&display=swap', 'https://fonts.googleapis.com/css2?family=Merriweather:wght@400;700&display=swap'],
  resizable: { default: 520, min: 280, max: 1000 },
  howToPlay: [
    'Every row, column and box must contain each symbol exactly once.',
    'Click a cell, then a symbol. Use notes (N) for candidates.',
    'Start with Tiny 4×4 or Junior 6×6 if you are new.',
  ],
  leaderboard: {
    kind: 'score',
    rank: 'time',
    note: 'Fastest solves (hints add 30 seconds each). Each player’s best time.',
    modes: () => [
      { key: `daily-${dailySeed()}`, label: 'Today’s daily' },
      { key: 'easy', label: 'Easy' },
      { key: 'medium', label: 'Medium' },
      { key: 'hard', label: 'Hard' },
      { key: 'expert', label: 'Expert' },
    ],
  },
  xpHelp: 'Tiny 5 · Junior 10 · Easy 20 · Medium 30 · Hard 45 · Expert 60 · Daily 35',
  xp: (s) => Object.entries(s.modes).reduce((a, [m, v]) => a + v.plays * (m.startsWith('daily') ? 35 : (POINTS[m] ?? 20)), 0),
  summary: (s) => {
    const rows: [string, string][] = [['Puzzles solved', String(s.plays)]]
    for (const m of Object.keys(POINTS)) {
      const t = s.modes[m]?.best_time
      if (t) rows.push([`Best ${m}`, formatTime(t)])
    }
    return rows
  },
}
export default sudoku
