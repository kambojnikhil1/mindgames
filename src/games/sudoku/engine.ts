// Sudoku generator and solver. Grids are 81-length arrays, 0 = empty.
// Generated puzzles always have exactly one solution.

export type Grid = number[]
export type Difficulty = 'easy' | 'medium' | 'hard' | 'expert'

export const DIFFICULTIES: { key: Difficulty; label: string; clues: number }[] = [
  { key: 'easy', label: 'Easy', clues: 40 },
  { key: 'medium', label: 'Medium', clues: 32 },
  { key: 'hard', label: 'Hard', clues: 27 },
  { key: 'expert', label: 'Expert', clues: 23 },
]

/** Small seeded PRNG (mulberry32) so the daily puzzle is the same for everyone. */
export function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const rowOf = (i: number) => Math.floor(i / 9)
export const colOf = (i: number) => i % 9
export const boxOf = (i: number) => Math.floor(rowOf(i) / 3) * 3 + Math.floor(colOf(i) / 3)

/** The 20 cells that share a row, column or box with cell i. */
export const PEERS: number[][] = Array.from({ length: 81 }, (_, i) =>
  Array.from({ length: 81 }, (_, j) => j).filter((j) => j !== i && (rowOf(j) === rowOf(i) || colOf(j) === colOf(i) || boxOf(j) === boxOf(i))),
)

const bitCount = (n: number) => {
  let c = 0
  while (n) {
    n &= n - 1
    c++
  }
  return c
}

/**
 * Count solutions up to `limit` with bitmask backtracking (most-constrained cell first).
 * If `out` is given, the first solution found is written into it.
 */
export function countSolutions(grid: Grid, limit = 2, out?: Grid, random?: () => number): number {
  const g = grid.slice()
  const rows = new Array(9).fill(0)
  const cols = new Array(9).fill(0)
  const boxes = new Array(9).fill(0)
  for (let i = 0; i < 81; i++) {
    const v = g[i]
    if (!v) continue
    const bit = 1 << v
    if (rows[rowOf(i)] & bit || cols[colOf(i)] & bit || boxes[boxOf(i)] & bit) return 0
    rows[rowOf(i)] |= bit
    cols[colOf(i)] |= bit
    boxes[boxOf(i)] |= bit
  }
  let count = 0
  const solve = (): boolean => {
    let best = -1
    let bestMask = 0
    let bestCount = 10
    for (let i = 0; i < 81; i++) {
      if (g[i]) continue
      const mask = ~(rows[rowOf(i)] | cols[colOf(i)] | boxes[boxOf(i)]) & 0x3fe
      const c = bitCount(mask)
      if (c < bestCount) {
        best = i
        bestMask = mask
        bestCount = c
        if (c <= 1) break
      }
    }
    if (best === -1) {
      count++
      if (out && count === 1) for (let i = 0; i < 81; i++) out[i] = g[i]
      return count >= limit
    }
    if (bestCount === 0) return false
    const digits: number[] = []
    for (let v = 1; v <= 9; v++) if (bestMask & (1 << v)) digits.push(v)
    if (random) digits.sort(() => random() - 0.5)
    const r = rowOf(best), c = colOf(best), b = boxOf(best)
    for (const v of digits) {
      const bit = 1 << v
      g[best] = v
      rows[r] |= bit
      cols[c] |= bit
      boxes[b] |= bit
      if (solve()) return true
      rows[r] &= ~bit
      cols[c] &= ~bit
      boxes[b] &= ~bit
    }
    g[best] = 0
    return false
  }
  solve()
  return count
}

export function solve(grid: Grid): Grid | null {
  const out = new Array(81).fill(0)
  return countSolutions(grid, 1, out) ? out : null
}

/** Make a puzzle with a unique solution and about the target number of clues. */
export function generate(difficulty: Difficulty, seed = Math.floor(Math.random() * 2 ** 31)): { puzzle: Grid; solution: Grid; seed: number } {
  const random = rng(seed)
  const solution = new Array(81).fill(0)
  countSolutions(new Array(81).fill(0), 1, solution, random)
  const target = DIFFICULTIES.find((d) => d.key === difficulty)!.clues
  const puzzle = solution.slice()
  // Remove cells in symmetric pairs while the solution stays unique.
  const order = Array.from({ length: 41 }, (_, i) => i).sort(() => random() - 0.5)
  let clues = 81
  for (const i of order) {
    if (clues <= target) break
    const j = 80 - i
    const a = puzzle[i], b = puzzle[j]
    puzzle[i] = 0
    puzzle[j] = 0
    if (countSolutions(puzzle, 2) !== 1) {
      puzzle[i] = a
      puzzle[j] = b
    } else clues -= i === j ? 1 : 2
  }
  // Then single cells, for the harder levels where symmetric pairs run out.
  for (const i of Array.from({ length: 81 }, (_, k) => k).sort(() => random() - 0.5)) {
    if (clues <= target) break
    if (!puzzle[i]) continue
    const a = puzzle[i]
    puzzle[i] = 0
    if (countSolutions(puzzle, 2) !== 1) puzzle[i] = a
    else clues--
  }
  return { puzzle, solution, seed }
}

/** Today's date as a number (UTC), used to seed the daily puzzle. */
export const dailySeed = (d = new Date()) => Number(d.toISOString().slice(0, 10).replace(/-/g, ''))
