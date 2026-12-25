// Fill the grid with 0 and 1: no three alike in a line, equal numbers of each per line, no two lines the same.
import { rng, shuffled } from '../../platform/kit'

export type Bit = -1 | 0 | 1
const LINES: Record<number, { rows: number[][]; cols: number[][] }> = {}
const lines = (n: number) => (LINES[n] ??= {
  rows: Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => r * n + c)),
  cols: Array.from({ length: n }, (_, c) => Array.from({ length: n }, (_, r) => r * n + c)),
})

/** Can `v` go at i, looking only at neighbours and counts? */
function fits(g: Bit[], n: number, i: number, v: 0 | 1) {
  const r = Math.floor(i / n), c = i % n
  const at = (y: number, x: number) => (y < 0 || x < 0 || y >= n || x >= n ? -9 : g[y * n + x])
  for (const [dy, dx] of [[0, 1], [1, 0]]) {
    const a = at(r - dy, c - dx), b = at(r - 2 * dy, c - 2 * dx), d = at(r + dy, c + dx), e = at(r + 2 * dy, c + 2 * dx)
    if ((a === v && b === v) || (d === v && e === v) || (a === v && d === v)) return false
  }
  let rc = 0, cc = 0
  for (let k = 0; k < n; k++) { if (g[r * n + k] === v) rc++; if (g[k * n + c] === v) cc++ }
  return rc < n / 2 && cc < n / 2
}
function uniqueLines(g: Bit[], n: number) {
  for (const set of [lines(n).rows, lines(n).cols]) {
    const seen = new Set<string>()
    for (const l of set) {
      const s = l.map((i) => g[i]).join('')
      if (s.includes('-')) continue
      if (seen.has(s)) return false
      seen.add(s)
    }
  }
  return true
}
/** Fill everything forced by simple rules. Returns false on a contradiction. */
function propagate(g: Bit[], n: number) {
  for (let ch = true; ch; ) {
    ch = false
    for (let i = 0; i < n * n; i++) {
      if (g[i] !== -1) continue
      const a = fits(g, n, i, 0), b = fits(g, n, i, 1)
      if (!a && !b) return false
      if (a !== b) { g[i] = a ? 0 : 1; ch = true }
    }
  }
  return uniqueLines(g, n)
}
/** `budget` caps the search; running out counts as "not proven unique". */
function count(g0: Bit[], n: number, limit: number, rand?: () => number, budget = { left: Infinity }): Bit[][] {
  if (budget.left-- <= 0) return Array(limit).fill(g0)
  const g = g0.slice()
  if (!propagate(g, n)) return []
  // Branch on the emptiest choice near filled cells: the first empty cell works well after propagation.
  const open = g.map((v, i) => (v === -1 ? i : -1)).filter((i) => i >= 0)
  if (!open.length) return [g]
  const i = rand ? open[Math.floor(rand() * open.length)] : open[0]
  const out: Bit[][] = []
  for (const v of rand && rand() < 0.5 ? [1, 0] : [0, 1]) {
    const h = g.slice()
    h[i] = v as Bit
    out.push(...count(h, n, limit - out.length, rand, budget))
    if (out.length >= limit) break
  }
  return out
}
export interface Puzzle { n: number; given: Bit[]; answer: Bit[] }
export function generate(n: number, seed: number): Puzzle {
  const rand = rng(seed)
  let answer: Bit[] | undefined
  // A bad early choice can take ages to undo, so give up and start over instead.
  while (!answer || answer.includes(-1)) answer = count(Array(n * n).fill(-1), n, 1, rand, { left: 150 })[0]
  const given = answer.slice()
  // Small grids stay solvable by direct deduction; bigger ones need a little look-ahead.
  const easy = n <= 6
  for (const i of shuffled(given.map((_, k) => k), rand)) {
    const keep = given[i]
    given[i] = -1
    const g = given.slice()
    const direct = propagate(g, n) && !g.includes(-1)
    if (!direct && (easy || count(given, n, 2, undefined, { left: 40 }).length !== 1)) given[i] = keep
  }
  return { n, given, answer }
}
/** Cells that break a rule right now. */
export function errors(g: Bit[], n: number) {
  const bad = new Set<number>()
  for (const set of [lines(n).rows, lines(n).cols]) {
    const full = new Map<string, number[]>()
    for (const l of set) {
      for (let k = 0; k + 2 < n; k++) if (g[l[k]] !== -1 && g[l[k]] === g[l[k + 1]] && g[l[k]] === g[l[k + 2]]) [0, 1, 2].forEach((d) => bad.add(l[k + d]))
      for (const v of [0, 1]) { const s = l.filter((i) => g[i] === v); if (s.length > n / 2) s.forEach((i) => bad.add(i)) }
      const s = l.map((i) => g[i]).join('')
      if (!s.includes('-')) { const o = full.get(s); if (o) [...o, ...l].forEach((i) => bad.add(i)); else full.set(s, l) }
    }
  }
  return bad
}
/** One cell that follows directly from what is on the board, with the reason. */
export function explain(g: Bit[], p: Puzzle): { i: number; v: Bit; why: string } | null {
  const wrong = g.findIndex((v, i) => v !== -1 && v !== p.answer[i])
  if (wrong >= 0) return { i: wrong, v: p.answer[wrong], why: 'This square was wrong.' }
  const n = p.n
  for (let i = 0; i < n * n; i++) {
    if (g[i] !== -1) continue
    const v = p.answer[i] as 0 | 1
    if (fits(g, n, i, (1 - v) as 0 | 1)) continue
    const r = Math.floor(i / n), c = i % n, o = 1 - v
    const row = lines(n).rows[r].filter((k) => g[k] === o).length, col = lines(n).cols[c].filter((k) => g[k] === o).length
    return { i, v, why: row === n / 2 ? 'Its row already has all of the other kind.' : col === n / 2 ? 'Its column already has all of the other kind.' : 'The other choice would make three alike in a line.' }
  }
  const i = g.indexOf(-1)
  return i < 0 ? null : { i, v: p.answer[i], why: 'The other choice breaks a line further on.' }
}
