// Sudoku generator and solver for 4×4 (2×2 boxes), 6×6 (2×3 boxes) and 9×9 (3×3 boxes).
// Grids are flat arrays of length n², 0 = empty. Generated puzzles always have exactly one solution.

export type Grid = number[]
export type Difficulty = 'tiny' | 'junior' | 'easy' | 'medium' | 'hard' | 'expert'

export const DIFFICULTIES: { key: Difficulty; label: string; clues: number; size: 4 | 6 | 9; kid?: boolean }[] = [
  { key: 'tiny', label: 'Tiny 4×4', clues: 7, size: 4, kid: true },
  { key: 'junior', label: 'Junior 6×6', clues: 16, size: 6, kid: true },
  { key: 'easy', label: 'Easy', clues: 40, size: 9 },
  { key: 'medium', label: 'Medium', clues: 32, size: 9 },
  { key: 'hard', label: 'Hard', clues: 27, size: 9 },
  { key: 'expert', label: 'Expert', clues: 23, size: 9 },
]

export const sizeOf = (d: Difficulty) => DIFFICULTIES.find((x) => x.key === d)?.size ?? 9

export interface Shape {
  n: number
  /** Box height and width. */
  br: number
  bc: number
  peers: number[][]
}

const shapes = new Map<number, Shape>()
export function shape(n: number): Shape {
  let s = shapes.get(n)
  if (s) return s
  const br = n === 4 ? 2 : n === 6 ? 2 : 3
  const bc = n === 4 ? 2 : 3
  const box = (i: number) => Math.floor(Math.floor(i / n) / br) * br + Math.floor((i % n) / bc)
  const peers = Array.from({ length: n * n }, (_, i) =>
    Array.from({ length: n * n }, (_, j) => j).filter(
      (j) => j !== i && (Math.floor(j / n) === Math.floor(i / n) || j % n === i % n || box(j) === box(i)),
    ),
  )
  s = { n, br, bc, peers }
  shapes.set(n, s)
  return s
}

/** Grid size from a flat grid. */
export const gridSize = (g: Grid) => Math.round(Math.sqrt(g.length))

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

/** Peers (same row, column or box) for 9×9; kept for existing callers. */
export const PEERS = shape(9).peers

const bitCount = (x: number) => {
  let c = 0
  while (x) {
    x &= x - 1
    c++
  }
  return c
}

/**
 * Count solutions up to `limit` with bitmask backtracking (most-constrained cell first).
 * If `out` is given, the first solution found is written into it.
 */
export function countSolutions(grid: Grid, limit = 2, out?: Grid, random?: () => number): number {
  const n = gridSize(grid)
  const { br, bc } = shape(n)
  const cells = n * n
  const full = ((1 << (n + 1)) - 1) & ~1
  const rowOf = (i: number) => Math.floor(i / n)
  const colOf = (i: number) => i % n
  const boxOf = (i: number) => Math.floor(rowOf(i) / br) * br + Math.floor(colOf(i) / bc)
  const g = grid.slice()
  const rows = new Array(n).fill(0)
  const cols = new Array(n).fill(0)
  const boxes = new Array(n).fill(0)
  for (let i = 0; i < cells; i++) {
    const v = g[i]
    if (!v) continue
    const bit = 1 << v
    if (rows[rowOf(i)] & bit || cols[colOf(i)] & bit || boxes[boxOf(i)] & bit) return 0
    rows[rowOf(i)] |= bit
    cols[colOf(i)] |= bit
    boxes[boxOf(i)] |= bit
  }
  let count = 0
  const solveRec = (): boolean => {
    let best = -1
    let bestMask = 0
    let bestCount = n + 1
    for (let i = 0; i < cells; i++) {
      if (g[i]) continue
      const mask = ~(rows[rowOf(i)] | cols[colOf(i)] | boxes[boxOf(i)]) & full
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
      if (out && count === 1) for (let i = 0; i < cells; i++) out[i] = g[i]
      return count >= limit
    }
    if (bestCount === 0) return false
    const digits: number[] = []
    for (let v = 1; v <= n; v++) if (bestMask & (1 << v)) digits.push(v)
    if (random) digits.sort(() => random() - 0.5)
    const r = rowOf(best), c = colOf(best), b = boxOf(best)
    for (const v of digits) {
      const bit = 1 << v
      g[best] = v
      rows[r] |= bit
      cols[c] |= bit
      boxes[b] |= bit
      if (solveRec()) return true
      rows[r] &= ~bit
      cols[c] &= ~bit
      boxes[b] &= ~bit
    }
    g[best] = 0
    return false
  }
  solveRec()
  return count
}

export function solve(grid: Grid): Grid | null {
  const out = new Array(grid.length).fill(0)
  return countSolutions(grid, 1, out) ? out : null
}

/** Make a puzzle with a unique solution and about the target number of clues. */
export function generate(difficulty: Difficulty, seed = Math.floor(Math.random() * 2 ** 31)): { puzzle: Grid; solution: Grid; seed: number } {
  const random = rng(seed)
  const level = DIFFICULTIES.find((d) => d.key === difficulty) ?? DIFFICULTIES[2]
  const n = level.size
  const cells = n * n
  const solution = new Array(cells).fill(0)
  countSolutions(new Array(cells).fill(0), 1, solution, random)
  const target = level.clues
  const puzzle = solution.slice()
  // Remove cells in symmetric pairs while the solution stays unique.
  const half = Math.ceil(cells / 2)
  let clues = cells
  for (const i of Array.from({ length: half }, (_, k) => k).sort(() => random() - 0.5)) {
    if (clues <= target) break
    const j = cells - 1 - i
    const a = puzzle[i], b = puzzle[j]
    puzzle[i] = 0
    puzzle[j] = 0
    if (countSolutions(puzzle, 2) !== 1) {
      puzzle[i] = a
      puzzle[j] = b
    } else clues -= i === j ? 1 : 2
  }
  // Then single cells, for the harder levels where symmetric pairs run out.
  for (const i of Array.from({ length: cells }, (_, k) => k).sort(() => random() - 0.5)) {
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
