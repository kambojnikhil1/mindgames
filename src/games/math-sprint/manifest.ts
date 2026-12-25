import type { GameManifest } from '../../platform/types'

const game: GameManifest = {
  key: 'math-sprint',
  name: 'Math Sprint',
  emoji: '➗',
  tagline: '60 seconds of quick thinking',
  description: 'Race the clock with sums that get harder as you go. From starter to expert, plus times tables, calm mode, and practice that remembers the sums you miss.',
  category: 'math',
  tags: ['maths', 'arithmetic', 'times tables', 'speed', 'school'],
  status: 'live',
  added: '2026-12-25',
  kids: true,
  colors: ['#7c3aed', '#1e1b4b'],
  path: '/math-sprint',
  load: () => import('./MathSprint'),
  settings: () => import('./settings'),
  preview: () => import('./preview'),
  howToPlay: [
    'Pick a level. Type the answer; it is checked as soon as you have enough digits.',
    'Each right answer is worth 10 points. Five in a row raises your multiplier, up to ×5.',
    'A mistake costs 5 points and resets the multiplier. Sums you miss are saved for practice.',
  ],
  leaderboard: { kind: 'score', rank: 'score_desc', scoreLabel: 'Points', note: 'Best 60-second scores.', modes: () => [{ key: 'starter', label: 'Starter' }, { key: 'easy', label: 'Easy' }, { key: 'medium', label: 'Medium' }, { key: 'hard', label: 'Hard' }, { key: 'tables', label: 'Times tables' }] },
  xpHelp: 'Each round 12',
  xp: (s) => s.plays * 12,
  summary: (s) => [['Rounds', String(s.plays)]],
}
export default game
