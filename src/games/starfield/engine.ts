// One star per row, column and coloured region; stars never touch, not even diagonally.
import { rng, shuffled } from '../../platform/kit'

export interface Puzzle { n: number; region: number[]; stars: number[] } // stars[row] = column

/** All solutions (up to `limit`) for a region map. */
export function solve(n: number, region: number[], limit = 2): number[][] {
  const out: number[][] = []
  const cur: number[] = []
  const go = (r: number, cols: number, regs: number) => {
    if (r === n) { out.push(cur.slice()); return }
    for (let c = 0; c < n && out.length < limit; c++) {
      const g = region[r * n + c]
      if (cols & (1 << c) || regs & (1 << g) || (r && Math.abs(cur[r - 1] - c) <= 1)) continue
      cur[r] = c
      go(r + 1, cols | (1 << c), regs | (1 << g))
      cur.length = r
    }
  }
  go(0, 0, 0)
  return out
}
const around = (i: number, n: number) => {
  const r = Math.floor(i / n), c = i % n
  return [r > 0 ? i - n : -1, r < n - 1 ? i + n : -1, c > 0 ? i - 1 : -1, c < n - 1 ? i + 1 : -1].filter((x) => x >= 0)
}
function connectedWithout(region: number[], n: number, cell: number) {
  const g = region[cell]
  const cells = region.map((x, i) => (x === g && i !== cell ? i : -1)).filter((i) => i >= 0)
  if (!cells.length) return false
  const seen = new Set([cells[0]]), q = [cells[0]]
  while (q.length) for (const k of around(q.pop()!, n)) if (region[k] === g && k !== cell && !seen.has(k)) { seen.add(k); q.push(k) }
  return seen.size === cells.length
}

export function generate(n: number, seed: number): Puzzle {
  const rand = rng(seed)
  for (;;) {
    // Random legal star positions.
    const stars: number[] = []
    const place = (r: number): boolean => {
      if (r === n) return true
      for (const c of shuffled([...Array(n).keys()], rand)) {
        if (stars.includes(c) || (r && Math.abs(stars[r - 1] - c) <= 1)) continue
        stars.push(c)
        if (place(r + 1)) return true
        stars.pop()
      }
      return false
    }
    place(0)
    // Grow a region around each star, at different speeds so sizes vary.
    const region: number[] = Array(n * n).fill(-1)
    stars.forEach((c, r) => (region[r * n + c] = r))
    const speed = stars.map(() => 0.15 + rand())
    let empty = n * n - n
    while (empty) {
      const i = Math.floor(rand() * n * n)
      if (region[i] !== -1) continue
      const opts = around(i, n).filter((k) => region[k] !== -1)
      if (!opts.length) continue
      const g = region[opts[Math.floor(rand() * opts.length)]]
      if (rand() > speed[g]) continue
      region[i] = g
      empty--
    }
    // While another solution exists, hand one of its cells to a neighbouring region.
    for (let k = 0; k < 160; k++) {
      const alt = solve(n, region, 2).find((s) => s.some((c, r) => c !== stars[r]))
      if (!alt) return { n, region, stars }
      const cells = shuffled(alt.map((c, r) => [r, c]).filter(([r, c]) => stars[r] !== c).map(([r, c]) => r * n + c), rand)
      let moved = false
      for (const i of cells) {
        const to = shuffled(around(i, n).map((x) => region[x]).filter((g) => g !== region[i]), rand)[0]
        if (to === undefined || !connectedWithout(region, n, i)) continue
        region[i] = to
        moved = true
        break
      }
      if (!moved) break
    }
  }
}

export type Cell = 0 | 1 | 2 // empty, cross, star
/** Cells that break a rule. */
export function conflicts(p: Puzzle, cells: Cell[]) {
  const { n, region } = p
  const s = cells.map((v, i) => (v === 2 ? i : -1)).filter((i) => i >= 0)
  const bad = new Set<number>()
  for (let a = 0; a < s.length; a++)
    for (let b = a + 1; b < s.length; b++) {
      const [i, j] = [s[a], s[b]]
      const dr = Math.abs(Math.floor(i / n) - Math.floor(j / n)), dc = Math.abs((i % n) - (j % n))
      if (!dr || !dc || region[i] === region[j] || (dr <= 1 && dc <= 1)) { bad.add(i); bad.add(j) }
    }
  return bad
}
/** Cells a star at `i` rules out. */
export function ruledOut(p: Puzzle, i: number) {
  const { n, region } = p
  const r = Math.floor(i / n), c = i % n
  return region.map((_, k) => k).filter((k) => {
    if (k === i) return false
    const dr = Math.abs(Math.floor(k / n) - r), dc = Math.abs((k % n) - c)
    return !dr || !dc || region[k] === region[i] || (dr <= 1 && dc <= 1)
  })
}
