import type { GameManifest } from '../../platform/types'

const day = () => Number(new Date().toISOString().slice(0, 10).replace(/-/g, ''))
const game: GameManifest = {
  key: 'picture-logic',
  name: 'Picture Logic',
  emoji: '🖼️',
  tagline: '134 hidden pictures · nonograms',
  description: 'Follow the number clues, colour the squares and watch a hidden picture appear in full colour. 134 pictures to collect, plus a daily one.',
  category: 'logic',
  tags: ['nonogram', 'griddler', 'pixel art', 'daily', 'relax'],
  status: 'live',
  added: '2026-12-25',
  kids: true,
  colors: ['#f472b6', '#831843'],
  path: '/picture-logic',
  load: () => import('./PictureLogic'),
  settings: () => import('./settings'),
  preview: () => import('./preview'),
  resizable: { default: 560, min: 300, max: 960 },
  idleMinutes: 3,
  howToPlay: [
    'The numbers beside each row and above each column say how many squares in a row are filled.',
    '“3 1” means a block of three, at least one gap, then a block of one.',
    'Start with the biggest numbers. Mark squares you know are empty with ✕.',
  ],
  leaderboard: { kind: 'score', rank: 'time', note: 'Fastest solves. Each hint adds 15 seconds.', modes: () => [{ key: `daily-${day()}`, label: 'Today' }, { key: '5', label: '5×5' }, { key: '10', label: '10×10' }, { key: '15', label: '15×15' }] },
  xpHelp: '5×5 8 · 10×10 25 · 15×15 60 · Daily 35',
  xp: (s) => Object.entries(s.modes).reduce((a, [m, v]) => a + v.plays * ({ 5: 8, 10: 25, 15: 60 }[m] ?? 35), 0),
  summary: (s) => [['Pictures solved', String(s.plays)]],
}
export default game
