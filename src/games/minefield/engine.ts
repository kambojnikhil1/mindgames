import { rng } from '../../platform/kit'

export interface Field { w: number; h: number; mines: number; mine: boolean[]; num: number[]; fair: boolean }
export const near = (i: number, w: number, h: number) => {
  const r = Math.floor(i / w), c = i % w, out: number[] = []
  for (let y = Math.max(0, r - 1); y <= Math.min(h - 1, r + 1); y++) for (let x = Math.max(0, c - 1); x <= Math.min(w - 1, c + 1); x++) if (y !== r || x !== c) out.push(y * w + x)
  return out
}
/** Opens a cell and, for empty ones, the area around it. */
export function flood(f: Field, open: Set<number>, i: number) {
  const q = [i]
  while (q.length) {
    const k = q.pop()!
    if (open.has(k) || f.mine[k]) continue
    open.add(k)
    if (f.num[k] === 0) q.push(...near(k, f.w, f.h))
  }
}
type Sets = { cells: number[]; n: number }[]
/** One round of deduction: cells proven safe or mined from what is visible. */
export function deduce(f: Field, open: Set<number>, known: Set<number>): { safe: number[]; mines: number[] } {
  const safe = new Set<number>(), mines = new Set<number>()
  const sets: Sets = []
  const keys = new Set<string>()
  for (const i of open) {
    if (!f.num[i]) continue
    const cells: number[] = []
    let n = f.num[i]
    for (const k of near(i, f.w, f.h)) if (known.has(k)) n--; else if (!open.has(k)) cells.push(k)
    if (!cells.length) continue
    if (n === 0) cells.forEach((k) => safe.add(k))
    else if (n === cells.length) cells.forEach((k) => mines.add(k))
    else { const key = cells.join(); if (!keys.has(key)) { keys.add(key); sets.push({ cells, n }) } }
  }
  if (safe.size || mines.size) return { safe: [...safe], mines: [...mines] }
  // Compare overlapping clues.
  const by = new Map<number, number[]>()
  sets.forEach((s, k) => s.cells.forEach((c) => by.set(c, [...(by.get(c) ?? []), k])))
  sets.forEach((a, ai) => {
    const others = new Set(a.cells.flatMap((c) => by.get(c)!))
    for (const bi of others) {
      if (bi === ai) continue
      const b = sets[bi]
      const onlyA = a.cells.filter((c) => !b.cells.includes(c)), onlyB = b.cells.filter((c) => !a.cells.includes(c))
      if (a.n - b.n === onlyA.length) { onlyA.forEach((c) => mines.add(c)); onlyB.forEach((c) => safe.add(c)) }
    }
  })
  if (safe.size || mines.size) return { safe: [...safe], mines: [...mines] }
  // Near the end, the total number of mines can decide it.
  const rest = f.mine.map((_, i) => i).filter((i) => !open.has(i) && !known.has(i))
  const left = f.mines - known.size
  if (left === 0) return { safe: rest, mines: [] }
  if (left === rest.length) return { safe: [], mines: rest }
  return { safe: [], mines: [] }
}
function solvable(f: Field, start: number) {
  const open = new Set<number>(), known = new Set<number>()
  flood(f, open, start)
  while (open.size < f.w * f.h - f.mines) {
    const d = deduce(f, open, known)
    if (!d.safe.length && !d.mines.length) return false
    d.mines.forEach((k) => known.add(k))
    d.safe.forEach((k) => flood(f, open, k))
  }
  return true
}
/** Lays mines away from the first tap, retrying until the field can be cleared by logic (or `ms` runs out). */
export function lay(w: number, h: number, mines: number, start: number, seed: number, ms = 1500, maxTries = Infinity): Field {
  const rand = rng(seed)
  const keep = new Set([start, ...near(start, w, h)])
  const spots = Array.from({ length: w * h }, (_, i) => i).filter((i) => !keep.has(i))
  const end = performance.now() + ms
  for (let t = 1; ; t++) {
    const mine: boolean[] = Array(w * h).fill(false)
    for (let k = 0; k < mines; k++) { const j = k + Math.floor(rand() * (spots.length - k)); [spots[k], spots[j]] = [spots[j], spots[k]]; mine[spots[k]] = true }
    const f: Field = { w, h, mines, mine, num: mine.map((_, i) => near(i, w, h).filter((k) => mine[k]).length), fair: true }
    if (solvable(f, start)) return f
    if (t >= maxTries || performance.now() > end) return { ...f, fair: false }
  }
}
