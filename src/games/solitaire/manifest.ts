import type { GameManifest } from '../../platform/types'
import { formatTime } from '../../lib/social'

const solitaire: GameManifest = {
  key: 'solitaire',
  name: 'Solitaire',
  emoji: '🃏',
  tagline: 'Classic Klondike · Draw 1 or 3',
  description: 'The classic patience game. Build each suit from Ace to King, stacking cards down in alternating colours.',
  category: 'puzzle',
  tags: ['cards', 'klondike', 'patience', 'solo', 'classic'],
  status: 'live',
  added: '2026-12-25',
  colors: ['#22c55e', '#0f5132'],
  path: '/solitaire',
  load: () => import('./Solitaire'),
  settings: () => import('./settings'),
  preview: () => import('./preview'),
  featured: 5,
  idleMinutes: 4,
  resizable: { default: 760, min: 360, max: 1200 },
  howToPlay: [
    'Stack cards down the seven columns in alternating colours: a red 9 on a black 10.',
    'Move Aces to the four piles at the top and build each suit up to the King.',
    'Only a King (or a run starting with one) can go in an empty column.',
    'Tap the deck to turn cards over. Tap any card to send it to the best spot, or drag it.',
  ],
  leaderboard: {
    kind: 'score',
    rank: 'time',
    note: 'Fastest wins.',
    modes: () => [{ key: 'draw1', label: 'Draw 1' }, { key: 'draw3', label: 'Draw 3' }],
  },
  xpHelp: 'Win Draw 1: 25 · Win Draw 3: 40',
  xp: (s) => (s.modes.draw1?.plays ?? 0) * 25 + (s.modes.draw3?.plays ?? 0) * 40,
  summary: (s) => {
    const rows: [string, string][] = [['Games won', String(s.plays)]]
    for (const m of ['draw1', 'draw3']) if (s.modes[m]?.best_time) rows.push([`Best ${m.replace('draw', 'Draw ')}`, formatTime(s.modes[m].best_time!)])
    return rows
  },
}
export default solitaire
