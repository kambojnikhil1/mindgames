import type { GameManifest } from '../../platform/types'

const ludo: GameManifest = {
  key: 'ludo',
  name: 'Ludo 3D',
  emoji: '🎲',
  tagline: '3D board · vs computers or friends',
  description: 'The family favourite in full 3D. Roll the die, race your four tokens home and send rivals back to base. Play the computer or pass and play with up to four people.',
  category: 'strategy',
  tags: ['board', 'dice', 'family', 'kids', 'ludo', 'parcheesi', 'pachisi', 'two-player', '3d'],
  status: 'live',
  added: '2026-12-25',
  kids: true,
  colors: ['#f97316', '#9a3412'],
  path: '/ludo',
  load: () => import('./Ludo'),
  settings: () => import('./settings'),
  preview: () => import('./preview'),
  featured: 2,
  idleMinutes: 4,
  resizable: { default: 780, min: 360, max: 1300 },
  howToPlay: [
    'Roll a 6 to move a token out of your base.',
    'Move clockwise by the number you roll. Landing on a rival sends it back to base (not on ★ squares).',
    'A 6, a capture or getting a token home earns another roll.',
    'Go up your coloured lane to the centre with an exact roll. First to get all four tokens home wins.',
  ],
  leaderboard: {
    kind: 'score',
    rank: 'time',
    note: 'Fastest wins against the computer.',
    modes: () => [{ key: 'vs1', label: 'vs 1 computer' }, { key: 'vs2', label: 'vs 2' }, { key: 'vs3', label: 'vs 3' }],
  },
  xpHelp: 'Each win vs the computer: 20 × opponents',
  xp: (s) => Object.entries(s.modes).reduce((a, [m, v]) => a + v.plays * 20 * (Number(m.slice(2)) || 1), 0),
  summary: (s) => [['Wins vs computer', String(s.plays)]],
}
export default ludo
