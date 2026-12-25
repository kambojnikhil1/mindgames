import type { GameManifest } from '../../platform/types'

const game: GameManifest = {
  key: 'type-race',
  name: 'Type Race',
  emoji: '⌨️',
  tagline: 'Type fast, drive fast',
  description: 'Your typing drives the car. Race computer rivals at your own pace, or test your speed over 30 or 60 seconds. See your accuracy and the keys you miss most.',
  category: 'speed',
  tags: ['typing', 'keyboard', 'wpm', 'cars', 'school'],
  status: 'live',
  added: '2026-12-25',
  kids: true,
  colors: ['#38bdf8', '#1e3a8a'],
  path: '/type-race',
  load: () => import('./TypeRace'),
  settings: () => import('./settings'),
  preview: () => import('./preview'),
  howToPlay: [
    'Type the text exactly as shown. Each correct letter moves your car.',
    'Red letters are mistakes. Press Backspace and fix them to keep going.',
    'Speed is in words per minute (wpm), where a word is five letters.',
  ],
  leaderboard: { kind: 'score', rank: 'score_desc', scoreLabel: 'WPM', note: 'Fastest typing with at least 75% accuracy.', modes: () => [{ key: 'easy', label: 'Short race' }, { key: 'normal', label: 'Grand race' }, { key: 'hard', label: 'Pro race' }, { key: 'words60', label: '60 seconds' }, { key: 'words30', label: '30 seconds' }] },
  xpHelp: 'Each race 12',
  xp: (s) => s.plays * 12,
  summary: (s) => [['Races', String(s.plays)]],
}
export default game
