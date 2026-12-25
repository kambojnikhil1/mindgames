export interface Tile { id: number; v: number; r: number; c: number; born?: boolean; merged?: boolean; gone?: boolean }
export type Dir = 'left' | 'right' | 'up' | 'down'
let nextId = 1
export const alive = (t: Tile[]) => t.filter((x) => !x.gone)

export function spawn(tiles: Tile[], n: number): Tile[] {
  const used = new Set(alive(tiles).map((t) => t.r * n + t.c))
  const free = Array.from({ length: n * n }, (_, i) => i).filter((i) => !used.has(i))
  if (!free.length) return tiles
  const i = free[Math.floor(Math.random() * free.length)]
  return [...tiles, { id: nextId++, v: Math.random() < 0.9 ? 2 : 4, r: Math.floor(i / n), c: i % n, born: true }]
}
export const newBoard = (n: number) => spawn(spawn([], n), n)
/** Saved tiles get fresh ids so they never clash with new ones. */
export const revive = (t: { v: number; r: number; c: number }[]): Tile[] => t.map((x) => ({ v: x.v, r: x.r, c: x.c, id: nextId++ }))

/** Slides everything one way. Merged-away tiles stay for one step (gone) so they can animate. */
export function slide(all: Tile[], n: number, dir: Dir) {
  const tiles = alive(all).map((t) => ({ id: t.id, v: t.v, r: t.r, c: t.c }) as Tile)
  const horiz = dir === 'left' || dir === 'right', rev = dir === 'right' || dir === 'down'
  let gained = 0, moved = false, biggest = 0
  for (let line = 0; line < n; line++) {
    const row = tiles.filter((t) => (horiz ? t.r : t.c) === line).sort((a, b) => (horiz ? a.c - b.c : a.r - b.r) * (rev ? -1 : 1))
    let pos = 0
    let last: Tile | null = null
    for (const t of row) {
      const put = (p: number) => {
        const q = rev ? n - 1 - p : p
        if ((horiz ? t.c : t.r) !== q) moved = true
        if (horiz) t.c = q
        else t.r = q
      }
      if (last && !last.merged && last.v === t.v) {
        put(pos - 1)
        moved = true
        t.gone = true
        last.v *= 2
        last.merged = true
        gained += last.v
        biggest = Math.max(biggest, last.v)
      } else { put(pos++); last = t }
    }
  }
  return { tiles, gained, moved, biggest }
}
export function stuck(all: Tile[], n: number) {
  const t = alive(all)
  if (t.length < n * n) return false
  const g = new Map(t.map((x) => [x.r * n + x.c, x.v]))
  return !t.some((x) => (x.c < n - 1 && g.get(x.r * n + x.c + 1) === x.v) || (x.r < n - 1 && g.get((x.r + 1) * n + x.c) === x.v))
}

/** Suggests a move with a short look-ahead over random spawns. */
export function suggest(all: Tile[], n: number): Dir | null {
  const DIRS: Dir[] = ['left', 'down', 'right', 'up']
  const evalB = (t: Tile[]) => {
    const g: number[] = Array(n * n).fill(0)
    for (const x of t) g[x.r * n + x.c] = Math.log2(x.v)
    let s = (n * n - t.length) * 2.7
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      const v = g[r * n + c]
      if (c < n - 1) s -= Math.abs(v - g[r * n + c + 1]) * 0.35
      if (r < n - 1) s -= Math.abs(v - g[(r + 1) * n + c]) * 0.35
      s += v * (r === n - 1 ? 0.6 + (n - c) * 0.12 : 0) // keep big tiles along the bottom left
    }
    return s
  }
  const look = (t: Tile[], d: number): number => {
    if (!d) return evalB(t)
    let best = -1e4
    for (const dir of DIRS) {
      const m = slide(t, n, dir)
      if (!m.moved) continue
      let sum = 0
      for (let k = 0; k < 3; k++) sum += look(alive(spawn(alive(m.tiles), n)), d - 1)
      best = Math.max(best, sum / 3)
    }
    return best
  }
  let pick: Dir | null = null, top = -Infinity
  for (const dir of DIRS) {
    const m = slide(all, n, dir)
    if (!m.moved) continue
    let sum = 0
    for (let k = 0; k < 5; k++) sum += look(alive(spawn(alive(m.tiles), n)), 2)
    if (sum > top) { top = sum; pick = dir }
  }
  return pick
}
