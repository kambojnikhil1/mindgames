#!/usr/bin/env node
// Scaffold a new game: npm run new-game -- <key> "<Name>" [emoji] [category]
// Creates src/games/<key>/ with a manifest, a playable starter and a settings panel.
// The registry picks it up automatically: no other file needs to change.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const [key, name, emoji = '🎲', category = 'puzzle'] = process.argv.slice(2)
const CATEGORIES = ['strategy', 'logic', 'memory', 'word', 'math', 'speed', 'puzzle', 'kids']
if (!key || !name || !/^[a-z][a-z0-9-]{1,29}$/.test(key) || !CATEGORIES.includes(category)) {
  console.error('Usage: npm run new-game -- <key> "<Name>" [emoji] [category]')
  console.error('  key: lowercase letters, digits and dashes, e.g. word-search')
  console.error(`  category: ${CATEGORIES.join(', ')}`)
  process.exit(1)
}
const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'games', key)
if (existsSync(dir)) {
  console.error(`src/games/${key} already exists.`)
  process.exit(1)
}
mkdirSync(dir, { recursive: true })
const today = new Date().toISOString().slice(0, 10)
const q = (s) => s.replace(/\\/g, '\\\\').replace(/'/g, "\\'")

writeFileSync(join(dir, 'manifest.ts'), `import type { GameManifest } from '../../platform/types'

const game: GameManifest = {
  key: '${key}',
  name: '${q(name)}',
  emoji: '${q(emoji)}',
  tagline: 'One line for the game card',
  description: 'Two sentences about what the player does and why it is fun.',
  category: '${category}',
  tags: [],
  status: 'beta', // 'live' when ready, 'soon' to show a card without the game
  added: '${today}',
  kids: false,
  colors: ['#38bdf8', '#1d4ed8'],
  path: '/${key}',
  load: () => import('./Game'),
  settings: () => import('./settings'),
  howToPlay: ['Explain the goal.', 'Explain a move.'],
  leaderboard: { kind: 'score', rank: 'score_desc', scoreLabel: 'Points', modes: () => [{ key: 'normal', label: 'Normal' }] },
  xpHelp: '10 XP per round, +1 per 10 points',
  xp: (s) => Object.values(s.modes).reduce((a, m) => a + m.plays * 10, 0) + Math.floor((s.modes.normal?.best_high ?? 0) / 10),
  summary: (s) => [
    ['Rounds', String(s.plays)],
    ['Best', String(s.modes.normal?.best_high ?? '–')],
  ],
}
export default game
`)

writeFileSync(join(dir, 'Game.tsx'), `import { useState } from 'react'
import { celebrate, playSound, submitScore, useAuth, useGameSettings } from '../../platform/sdk'
import { DEFAULTS } from './settings'

// Starter: replace with the real game. Keep game-specific options in useGameSettings,
// call submitScore when a round ends, and use useGameSave for progress that should
// survive a reload or follow the player to another device.
export default function Game() {
  const { user } = useAuth()
  const [settings] = useGameSettings('${key}', DEFAULTS)
  const [score, setScore] = useState(0)
  const [started] = useState(() => Date.now())

  const finish = async () => {
    const { best } = await submitScore(user?.id ?? null, '${key}', 'normal', Date.now() - started, score, true)
    if (best) celebrate()
    playSound('win')
  }

  return (
    <div className="mx-auto max-w-md text-center">
      <p className="mb-4 text-slate-400">Difficulty: {settings.difficulty}</p>
      <button className="btn-primary mb-4 text-2xl" onClick={() => setScore((s) => s + 1)}>${q(emoji)} +1</button>
      <p className="mb-4 text-4xl font-bold">{score}</p>
      <button className="btn-ghost" onClick={finish}>Finish round</button>
    </div>
  )
}
`)

writeFileSync(join(dir, 'settings.tsx'), `import { Section, chip, useGameSettings } from '../../platform/sdk'

// eslint-disable-next-line react-refresh/only-export-components
export const DEFAULTS = { difficulty: 'normal' as 'easy' | 'normal' | 'hard' }

/** Shown in the game's ⚙️ Settings drawer. Only this game's options belong here. */
export default function Settings() {
  const [s, set] = useGameSettings('${key}', DEFAULTS)
  return (
    <div className="space-y-6">
      <Section title="Difficulty">
        <div className="grid grid-cols-3 gap-2">
          {(['easy', 'normal', 'hard'] as const).map((d) => (
            <button key={d} className={chip(s.difficulty === d)} onClick={() => set({ difficulty: d })}>{d}</button>
          ))}
        </div>
      </Section>
    </div>
  )
}
`)
console.log(`Created src/games/${key}/ (manifest.ts, Game.tsx, settings.tsx).`)
console.log(`Run npm run dev and open /${key}. It is already in the catalog, dashboard and leaderboard.`)
