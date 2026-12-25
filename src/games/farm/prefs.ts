import { DIFFICULTY, LEVELS, NO_UPGRADES, type Difficulty, type Upgrades } from './data'

export interface FarmPrefs { quality: 'auto' | 'high' | 'medium' | 'low'; difficulty: Difficulty; speed: number; effects: number; ambience: number; music: number }
export const FARM_DEFAULTS: FarmPrefs = { quality: 'auto', difficulty: 'normal', speed: 1, effects: 80, ambience: 60, music: 35 }

/** Progress, kept on the device and in the account. */
export interface FarmSave {
  /** Per level number: best stars and the points they were worth. */
  best: Record<number, { stars: number; points: number }>
  /** Points left to spend on upgrades. */
  points: number
  up: Upgrades
  rush: number
}
export const NEW_SAVE: FarmSave = { best: {}, points: 0, up: NO_UPGRADES, rush: 0 }

/** Fills in anything an older or damaged save does not have. */
export function readSave(s: Partial<FarmSave> | null | undefined): FarmSave {
  const up = { ...NO_UPGRADES }
  for (const k of Object.keys(up) as (keyof Upgrades)[]) up[k] = Math.max(0, Math.min(3, Math.floor(Number(s?.up?.[k]) || 0)))
  return { best: s?.best ?? {}, points: Math.max(0, Number(s?.points) || 0), up, rush: Number(s?.rush) || 0 }
}
export const totalPoints = (s: FarmSave) => Object.values(s.best).reduce((a, b) => a + b.points, 0)
export const totalStars = (s: FarmSave) => Object.values(s.best).reduce((a, b) => a + b.stars, 0)
export const isOpen = (s: FarmSave, i: number) => i === 0 || !!s.best[i - 1] || !!s.best[i]
/** The first level not won yet, or the last one. */
export const nextLevel = (s: FarmSave) => {
  const i = LEVELS.findIndex((_, k) => !s.best[k])
  return i < 0 ? LEVELS.length - 1 : i
}
export const difficultyOf = (d: string): Difficulty => (d in DIFFICULTY ? (d as Difficulty) : 'normal')
