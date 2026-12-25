import type { GameManifest } from '../../platform/types'

interface ChessExtra {
  games: number
  wins: number
  draws: number
  puzzles_solved: number
  puzzles_failed: number
  lessons: number
  drills: number
  ratings: Record<string, number>
}

const extra = (s: { extra?: Record<string, unknown> }) =>
  (s.extra ?? { games: 0, wins: 0, draws: 0, puzzles_solved: 0, puzzles_failed: 0, lessons: 0, drills: 0, ratings: {} }) as unknown as ChessExtra

const chess: GameManifest = {
  key: 'chess',
  name: 'Chess',
  emoji: '♞',
  tagline: 'AI coach · Puzzles · Lessons · Online',
  description: 'Play the computer with a coach that explains every move, solve rated puzzles, learn from lessons and play real people.',
  category: 'strategy',
  tags: ['board', 'two-player', 'online', 'classic'],
  status: 'live',
  added: '2026-12-01',
  colors: ['#7b6cf0', '#3b2fa8'],
  path: '/chess',
  load: () => import('./ChessApp'),
  settings: () => import('./settings'),
  preview: () => import('./preview'),
  featured: 1,
  idleMinutes: 5,
  offlineFiles: ['/engine/stockfish-19-lite-single.js', '/engine/stockfish-19-lite-single.wasm', '/openings.json', '/puzzles/sample.json'],
  onlineOnly: 'Live games against other people',
  resizable: { default: 560, min: 300, max: 1100 },
  nav: [
    { to: '', label: 'Home' },
    { to: 'play', label: 'vs Computer' },
    { to: 'online', label: 'Play online' },
    { to: 'tournaments', label: 'Tournaments' },
    { to: 'puzzles', label: 'Puzzles' },
    { to: 'lessons', label: 'Lessons' },
    { to: 'openings', label: 'Openings' },
    { to: 'progress', label: 'Progress' },
    { to: 'history', label: 'My games' },
  ],
  howToPlay: [
    'Each side moves one piece per turn. White moves first.',
    'Win by checkmate: the enemy king is attacked and can’t escape.',
    'New to chess? Start with Lessons, then play the computer on Beginner with the coach turned on.',
  ],
  leaderboard: {
    kind: 'rating',
    boards: [
      { key: 'blitz', label: '⚡ Blitz' },
      { key: 'rapid', label: '🐇 Rapid' },
      { key: 'bullet', label: '🚅 Bullet' },
      { key: 'classical', label: '🐢 Classical' },
      { key: 'puzzle', label: '🧩 Puzzles' },
    ],
    note: (b) => `Established ${b} ratings: at least ${b === 'puzzle' ? '20 puzzles' : '5 rated games'} and a settled rating.`,
    playPath: (b) => (b === 'puzzle' ? '/chess/puzzles' : '/chess/online'),
  },
  xpHelp: 'win 30 · draw 15 · finish a game 10 · solve a puzzle 5 · finish a lesson 40 · drill an opening line 4',
  xp: (s) => {
    const c = extra(s)
    const losses = Math.max(0, c.games - c.wins - c.draws)
    return c.wins * 30 + c.draws * 15 + losses * 10 + c.puzzles_solved * 5 + c.puzzles_failed + c.lessons * 40 + c.drills * 4
  },
  summary: (s) => {
    const c = extra(s)
    const rows: [string, string][] = [
      ['Games', `${c.games} (${c.wins}W ${c.draws}D)`],
      ['Puzzles solved', String(c.puzzles_solved)],
      ['Lessons', String(c.lessons)],
    ]
    const best = Object.entries(c.ratings ?? {}).sort((a, b) => b[1] - a[1])[0]
    if (best) rows.push([`Best rating (${best[0]})`, String(best[1])])
    return rows
  },
}
export default chess
