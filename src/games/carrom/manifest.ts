import type { GameManifest } from '../../platform/types'

const carrom: GameManifest = {
  key: 'carrom',
  name: 'Carrom 3D',
  emoji: '🎯',
  tagline: 'Flick, pocket, win the queen',
  description: 'The much-loved tabletop game with real physics in 3D. Flick the striker, pocket your coins and cover the red queen. Play the computer, a friend, or practise solo.',
  category: 'speed',
  tags: ['board', 'physics', 'family', 'kids', 'carrom', 'two-player', '3d', 'aim'],
  status: 'live',
  added: '2026-12-25',
  kids: true,
  colors: ['#f59e0b', '#78350f'],
  path: '/carrom',
  load: () => import('./Carrom'),
  settings: () => import('./settings'),
  preview: () => import('./preview'),
  featured: 3,
  idleMinutes: 4,
  resizable: { default: 780, min: 360, max: 1300 },
  howToPlay: [
    'Slide the striker along your baseline to place it.',
    'Pull back from the striker (like a slingshot) and let go to shoot. The further you pull, the harder the shot.',
    'Pocket your own colour to shoot again. The red queen must be covered by pocketing one of yours right after.',
    'Pocketing the striker is a foul. First to pocket all 9 coins wins.',
  ],
  leaderboard: {
    kind: 'score',
    rank: 'score_asc',
    scoreLabel: 'Shots',
    note: 'Fewest shots.',
    modes: () => [{ key: 'practice', label: 'Practice: clear the board' }, { key: 'vs-easy', label: 'Win vs Friendly' }, { key: 'vs-smart', label: 'Win vs Sharp shooter' }],
  },
  xpHelp: 'Clear the board 20 · beat Friendly 25 · beat Sharp shooter 50',
  xp: (s) => (s.modes.practice?.plays ?? 0) * 20 + (s.modes['vs-easy']?.plays ?? 0) * 25 + (s.modes['vs-smart']?.plays ?? 0) * 50,
  summary: (s) => {
    const rows: [string, string][] = [['Games won', String(s.plays)]]
    if (s.modes.practice?.best_low != null) rows.push(['Best clear', `${s.modes.practice.best_low} shots`])
    return rows
  },
}
export default carrom
