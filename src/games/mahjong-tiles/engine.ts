import { shuffled } from '../../platform/kit'

/** A place in the layout, in half-tile units; z is the layer. */
export interface Spot { x: number; y: number; z: number }
export interface Tile extends Spot { id: number; face: number }

const rect = (x: number, y: number, w: number, h: number, z = 0): Spot[] => Array.from({ length: w * h }, (_, i) => ({ x: x + (i % w) * 2, y: y + Math.floor(i / w) * 2, z }))
const rows = (z: number, y0: number, spec: [number, number][]): Spot[] => spec.flatMap(([x, n], i) => rect(x, y0 + i * 2, n, 1, z))

export interface Layout { key: string; label: string; emoji: string; level: string; spots: Spot[] }
export const LAYOUTS: Layout[] = [
  { key: 'garden', label: 'Garden', emoji: '🌱', level: 'Easy', spots: [...rect(0, 0, 6, 4), ...rect(2, 1, 4, 3, 1), ...rect(4, 2, 2, 2, 2)] }, // 40
  { key: 'pyramid', label: 'Pyramid', emoji: '🔺', level: 'Easy', spots: [...rect(0, 0, 8, 5), ...rect(2, 2, 6, 3, 1), ...rect(4, 3, 4, 2, 2), ...rect(6, 3, 2, 1, 3), ...rect(6, 5, 2, 1, 3)].slice(0, 70) },
  { key: 'butterfly', label: 'Butterfly', emoji: '🦋', level: 'Medium', spots: [
    ...rows(0, 0, [[0, 4], [0, 5], [2, 5], [4, 4], [2, 5], [0, 5], [0, 4]]), ...rows(0, 0, [[18, 4], [16, 5], [14, 5], [14, 4], [14, 5], [16, 5], [18, 4]]), ...rect(12, 2, 1, 5),
    ...rows(1, 1, [[2, 3], [3, 3], [4, 3], [4, 3], [3, 3], [2, 3]]), ...rows(1, 1, [[18, 3], [17, 3], [16, 3], [16, 3], [17, 3], [18, 3]]), ...rect(4, 4, 2, 2, 2), ...rect(18, 4, 2, 2, 2), { x: 12, y: 5, z: 1 }] },
  { key: 'bridge', label: 'Bridge', emoji: '🌉', level: 'Medium', spots: [...rect(0, 0, 4, 7), ...rect(16, 0, 4, 7), ...rect(8, 4, 4, 3), ...rect(1, 1, 3, 6, 1), ...rect(17, 1, 3, 6, 1), ...rect(7, 5, 5, 2, 1), ...rect(2, 2, 2, 4, 2), ...rect(18, 2, 2, 4, 2)] }, // 28+28+12+18+18+10+8+8=130
  { key: 'turtle', label: 'Turtle', emoji: '🐢', level: 'Classic 144', spots: [
    ...rows(0, 0, [[2, 12], [6, 8], [4, 10], [2, 12], [2, 12], [4, 10], [6, 8], [2, 12]]), { x: 0, y: 7, z: 0 }, { x: 26, y: 7, z: 0 }, { x: 28, y: 7, z: 0 },
    ...rect(8, 2, 6, 6, 1), ...rect(10, 4, 4, 4, 2), ...rect(12, 6, 2, 2, 3), { x: 13, y: 7, z: 4 }] },
  { key: 'fortress', label: 'Fortress', emoji: '🏯', level: 'Hard', spots: [...rect(0, 0, 12, 8), ...rect(0, 0, 2, 2, 1), ...rect(20, 0, 2, 2, 1), ...rect(0, 12, 2, 2, 1), ...rect(20, 12, 2, 2, 1), ...rect(6, 4, 6, 4, 1), ...rect(8, 5, 4, 3, 2), ...rect(10, 6, 2, 2, 3)] }, // 96+16+24+12+4=152
]
// Tiles come in pairs, so every layout needs an even number of places.
for (const l of LAYOUTS) if (l.spots.length % 2) l.spots.pop()

const over = (a: Spot, b: Spot) => Math.abs(a.x - b.x) < 2 && Math.abs(a.y - b.y) < 2
/** Free: nothing on top, and the left or right side is open. */
export function isFree<T extends Spot>(t: T, all: T[]) {
  let left = false, right = false
  for (const o of all) {
    if (o === t) continue
    if (o.z > t.z && over(o, t)) return false
    if (o.z === t.z && Math.abs(o.y - t.y) < 2) { if (o.x === t.x - 2) left = true; if (o.x === t.x + 2) right = true }
  }
  return !(left && right)
}

// 42 faces: 0-8 dots, 9-17 bamboo, 18-26 characters, 27-30 winds, 31-33 dragons, 34-37 flowers, 38-41 seasons.
/** Flowers match any flower and seasons any season; everything else needs the same face. */
export const matches = (a: number, b: number) => a === b || (a > 33 && b > 33 && (a > 37) === (b > 37))

function facePairs(n: number, rand: () => number): [number, number][] {
  const all: [number, number][] = []
  for (let f = 0; f < 34; f++) all.push([f, f], [f, f])
  all.push([34, 35], [36, 37], [38, 39], [40, 41])
  const mixed = shuffled(all, rand)
  // Small layouts use whole sets of four, so there is more to choose from.
  if (n <= 40) { const pick = shuffled([...Array(34).keys()], rand).slice(0, Math.ceil(n / 2)); return pick.flatMap((f) => [[f, f], [f, f]] as [number, number][]).slice(0, n) }
  while (mixed.length < n) mixed.push(...shuffled(all, rand))
  return shuffled(mixed.slice(0, n), rand)
}
/** Gives faces to the spots by playing the game backwards, so there is always a way to win. */
export function deal(spots: Spot[], rand: () => number, pairs = facePairs(spots.length / 2, rand)): Tile[] {
  for (let t = 0; t < 400; t++) {
    let left = spots.map((s, i) => ({ ...s, id: i, face: -1 }))
    const out: Tile[] = []
    for (const [a, b] of pairs) {
      const free = shuffled(left.filter((x) => isFree(x, left)), rand)
      if (free.length < 2) break
      out.push({ ...free[0], face: a }, { ...free[1], face: b })
      left = left.filter((x) => x !== free[0] && x !== free[1])
    }
    if (!left.length) return out
  }
  return []
}
/** New faces for the tiles that are left, again with a guaranteed way out. */
export function reshuffle(tiles: Tile[], rand: () => number): Tile[] {
  const faces = tiles.map((t) => t.face).sort((a, b) => a - b), pairs: [number, number][] = []
  while (faces.length) { const a = faces.shift()!; const k = faces.findIndex((f) => matches(a, f)); pairs.push([a, faces.splice(Math.max(0, k), 1)[0]]) }
  const out = deal(tiles.map(({ x, y, z }) => ({ x, y, z })), rand, shuffled(pairs, rand))
  return out.map((t) => ({ ...t, id: tiles[t.id].id }))
}
export function pairsLeft(tiles: Tile[]): [Tile, Tile][] {
  const free = tiles.filter((t) => isFree(t, tiles)), out: [Tile, Tile][] = []
  for (let i = 0; i < free.length; i++) for (let j = i + 1; j < free.length; j++) if (matches(free[i].face, free[j].face)) out.push([free[i], free[j]])
  return out
}
