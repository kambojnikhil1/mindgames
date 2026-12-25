// The contract every game fulfils. A game is a folder in src/games/<key>/ with a
// manifest.ts that default-exports a GameManifest; the registry finds it automatically.
import type { ComponentType } from 'react'

export type GameCategory = 'strategy' | 'logic' | 'memory' | 'word' | 'math' | 'speed' | 'puzzle' | 'kids'

export const CATEGORIES: Record<GameCategory, { label: string; emoji: string }> = {
  strategy: { label: 'Strategy', emoji: '♟️' },
  logic: { label: 'Logic', emoji: '🧩' },
  memory: { label: 'Memory', emoji: '🧠' },
  word: { label: 'Words', emoji: '🔤' },
  math: { label: 'Numbers', emoji: '➗' },
  speed: { label: 'Speed', emoji: '⚡' },
  puzzle: { label: 'Puzzles', emoji: '🧷' },
  kids: { label: 'For kids', emoji: '🧸' },
}

export interface GameMode {
  key: string
  label: string
}

/** Leaderboards a game offers. */
export type LeaderboardDef =
  /** Best result per player from finished rounds (game_scores). */
  | { kind: 'score'; modes: () => GameMode[]; rank: 'time' | 'score_asc' | 'score_desc'; scoreLabel?: string; note?: string }
  /** Ratings (the `ratings` table), e.g. chess blitz. */
  | { kind: 'rating'; boards: GameMode[]; note?: (board: string) => string; playPath?: (board: string) => string }

/** What the platform knows about a player's history in one game. */
export interface GameStats {
  plays: number
  modes: Record<string, { plays: number; best_time: number | null; best_low: number | null; best_high: number | null }>
  /** Extra data a game's own backend returns (e.g. chess games, puzzles, ratings). */
  extra?: Record<string, unknown>
}

export interface GameManifest {
  /** Unique, URL-safe id: lowercase letters, digits and dashes. Also used in the database. */
  key: string
  name: string
  emoji: string
  /** One line for cards. */
  tagline: string
  description: string
  category: GameCategory
  tags?: string[]
  /** 'soon' shows a card but no game. */
  status: 'live' | 'beta' | 'soon'
  /** ISO date the game was added (drives the "New" badge). */
  added: string
  /** Suitable for young children. */
  kids?: boolean
  /** Card gradient. */
  colors: [string, string]
  /** URL path, e.g. '/sudoku'. The game owns everything below it. */
  path: string
  /** The game itself. May contain nested <Routes> for sub-pages. Loaded on demand. */
  load?: () => Promise<{ default: ComponentType }>
  /**
   * Animated thumbnail that fills the top of the game's card everywhere (home, catalog).
   * Render a full-bleed scene: it is placed in an absolutely positioned box.
   */
  preview?: () => Promise<{ default: ComponentType }>
  /**
   * The play area can be resized by the player (− / + / slider / Fit in the game bar and a
   * drag handle). Default width in px. Pages read it as the CSS variable --board-w; use the
   * `stage-grid` and `stage-board` classes, and drop a <ResizeHandle /> in the board's box.
   */
  /**
   * Extra files a game needs offline, beyond its own code: files in public/ (e.g. '/engine/x.wasm')
   * or font URLs. Keep it a plain list of string literals: the build reads it from this file.
   */
  offlineFiles?: string[]
  /** Parts that still need the internet when played offline (shown on the download button). */
  onlineOnly?: string
  resizable?: { default: number; min?: number; max?: number }
  /** Show on the home page; lower numbers first. */
  featured?: number
  /** Panel shown in the game's ⚙ settings drawer (its own themes and options). */
  settings?: () => Promise<{ default: ComponentType }>
  /** Sub-pages shown in the game bar (paths relative to `path`, '' = game home). */
  nav?: { to: string; label: string }[]
  howToPlay?: string[]
  /** Minutes without input before play-time stops counting (default 2; thinking games want more). */
  idleMinutes?: number
  /** One line explaining how XP is earned. */
  xpHelp?: string
  leaderboard?: LeaderboardDef
  /** XP earned from the player's history; drives levels on the dashboard. */
  xp?: (s: GameStats) => number
  /** A few lines for the dashboard card. */
  summary?: (s: GameStats) => [string, string][]
}
