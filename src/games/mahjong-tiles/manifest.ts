import type { GameManifest } from '../../platform/types'

const day = () => Number(new Date().toISOString().slice(0, 10).replace(/-/g, ''))
const PTS: Record<string, number> = { garden: 12, pyramid: 20, butterfly: 35, bridge: 40, turtle: 50, fortress: 60 }
const game: GameManifest = {
  key: 'mahjong-tiles',
  name: 'Mahjong Tiles',
  emoji: '🀄',
  tagline: 'Match pairs · 6 boards, all winnable',
  description: 'The calm classic: match free pairs to clear stacked boards. Six layouts, four picture sets, a daily board, and every deal is guaranteed to be winnable.',
  category: 'puzzle',
  tags: ['solitaire', 'matching', 'relax', 'daily', 'classic'],
  status: 'live',
  added: '2026-12-25',
  kids: true,
  colors: ['#34d399', '#064e3b'],
  path: '/mahjong-tiles',
  load: () => import('./MahjongTiles'),
  settings: () => import('./settings'),
  preview: () => import('./preview'),
  resizable: { default: 820, min: 320, max: 1300 },
  idleMinutes: 3,
  howToPlay: [
    'Tap two free tiles with the same picture to remove them.',
    'A tile is free when no tile lies on it and its left or right side is open.',
    'Flowers match any flower, seasons match any season. Clear every tile to win.',
  ],
  leaderboard: { kind: 'score', rank: 'time', note: 'Fastest clears. A hint adds 5 seconds, a shuffle 30.', modes: () => [{ key: `daily-${day()}`, label: 'Today' }, { key: 'garden', label: 'Garden' }, { key: 'pyramid', label: 'Pyramid' }, { key: 'butterfly', label: 'Butterfly' }, { key: 'bridge', label: 'Bridge' }, { key: 'turtle', label: 'Turtle' }, { key: 'fortress', label: 'Fortress' }] },
  xpHelp: 'Garden 12 · Pyramid 20 · Butterfly 35 · Bridge 40 · Turtle 50 · Fortress 60 · Daily 40',
  xp: (s) => Object.entries(s.modes).reduce((a, [m, v]) => a + v.plays * (PTS[m] ?? 40), 0),
  summary: (s) => [['Boards cleared', String(s.plays)]],
}
export default game
