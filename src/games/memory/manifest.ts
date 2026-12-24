import type { GameManifest } from '../../platform/types'

const POINTS: Record<string, number> = { '4x4': 10, '4x6': 20, '6x6': 35 }
const NAMES: Record<string, string> = { '4x4': 'Easy', '4x6': 'Medium', '6x6': 'Hard' }

const memory: GameManifest = {
  key: 'memory',
  name: 'Memory',
  emoji: '🧠',
  tagline: 'Animals · Dinos · Space · Food',
  description: 'Flip two cards at a time and find all the matching pairs in as few moves as you can.',
  category: 'memory',
  tags: ['cards', 'solo'],
  status: 'live',
  added: '2026-12-10',
  kids: true,
  colors: ['#f472b6', '#b0247a'],
  path: '/memory',
  load: () => import('./Memory'),
  settings: () => import('./settings'),
  preview: () => import('./preview'),
  featured: 3,
  howToPlay: ['Flip two cards. If they match they stay up; if not, they flip back.', 'Remember where each card was and find every pair in as few moves as possible.'],
  leaderboard: {
    kind: 'score',
    rank: 'score_asc',
    scoreLabel: 'Moves',
    note: 'Fewest moves to find every pair, then fastest time.',
    modes: () => [
      { key: '4x4', label: 'Easy (8 pairs)' },
      { key: '4x6', label: 'Medium (12 pairs)' },
      { key: '6x6', label: 'Hard (18 pairs)' },
    ],
  },
  xpHelp: 'Easy 10 · Medium 20 · Hard 35',
  xp: (s) => Object.entries(s.modes).reduce((a, [m, v]) => a + v.plays * (POINTS[m] ?? 10), 0),
  summary: (s) => {
    const rows: [string, string][] = [['Games', String(s.plays)]]
    for (const [m, v] of Object.entries(s.modes)) if (v.best_low != null) rows.push([`Best ${NAMES[m] ?? m}`, `${v.best_low} moves`])
    return rows
  },
}
export default memory
