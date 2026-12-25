import type { Rules, Seat } from '../../platform/duel'

export interface RState { b: (Seat | -1)[]; turn: Seat; last: number; flipped: number[]; passed: boolean }
const DIRS = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]]

export function flips(b: RState['b'], i: number, who: Seat): number[] {
  if (b[i] !== -1) return []
  const r = i >> 3, c = i & 7, out: number[] = []
  for (const [dr, dc] of DIRS) {
    const run: number[] = []
    let y = r + dr, x = c + dc
    while (y >= 0 && y < 8 && x >= 0 && x < 8 && b[y * 8 + x] === 1 - who) { run.push(y * 8 + x); y += dr; x += dc }
    if (run.length && y >= 0 && y < 8 && x >= 0 && x < 8 && b[y * 8 + x] === who) out.push(...run)
  }
  return out
}
const canMove = (b: RState['b'], who: Seat) => { for (let i = 0; i < 64; i++) if (b[i] === -1 && flips(b, i, who).length) return true; return false }
export const count = (b: RState['b']): [number, number] => { const n: [number, number] = [0, 0]; for (const v of b) if (v !== -1) n[v]++; return n }

// Corners are precious; the squares beside them give corners away.
const W = [100, -25, 10, 5, 5, 10, -25, 100, -25, -45, 1, 1, 1, 1, -45, -25, 10, 1, 3, 2, 2, 3, 1, 10, 5, 1, 2, 1, 1, 2, 1, 5]
const weight = (i: number) => W[i < 32 ? i : (7 - (i >> 3)) * 8 + (i & 7)]

export const reversi: Rules<RState> = {
  initial: () => {
    const b: RState['b'] = Array(64).fill(-1)
    b[27] = b[36] = 1
    b[28] = b[35] = 0
    return { b, turn: 0, last: -1, flipped: [], passed: false }
  },
  turn: (s) => s.turn,
  moves: (s) => { const out: string[] = []; for (let i = 0; i < 64; i++) if (s.b[i] === -1 && flips(s.b, i, s.turn).length) out.push(String(i)); return out },
  play: (s, m) => {
    const i = Number(m), f = flips(s.b, i, s.turn), b = s.b.slice()
    b[i] = s.turn
    for (const k of f) b[k] = s.turn
    const other = (1 - s.turn) as Seat
    const passed = !canMove(b, other)
    return { b, turn: passed ? s.turn : other, last: i, flipped: f, passed }
  },
  result: (s) => {
    if (canMove(s.b, s.turn) || canMove(s.b, (1 - s.turn) as Seat)) return null
    const [x, y] = count(s.b)
    return x === y ? 'draw' : x > y ? 0 : 1
  },
  score: (s, me) => {
    let pos = 0, discs = 0, empty = 0
    for (let i = 0; i < 64; i++) {
      const v = s.b[i]
      if (v === -1) empty++
      else { const k = v === me ? 1 : -1; pos += k * weight(i); discs += k }
    }
    const mob = (reversi.moves(s).length) * (s.turn === me ? 1 : -1)
    return empty < 12 ? discs * 12 + pos : pos + mob * 6 - discs
  },
  order: (_, ms) => ms.slice().sort((a, b) => weight(Number(b)) - weight(Number(a))),
}
