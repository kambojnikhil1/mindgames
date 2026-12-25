// Ludo rules and computer players. Pure functions, no rendering.
//
// Token progress: -1 = in base, 0..50 = on the shared track (0 = own start square),
// 51..55 = own home column, 56 = finished (centre).

export const COLORS = [
  { key: 'red', name: 'Red', hex: '#ef4444', dark: '#991b1b' },
  { key: 'green', name: 'Green', hex: '#22c55e', dark: '#166534' },
  { key: 'yellow', name: 'Yellow', hex: '#facc15', dark: '#a16207' },
  { key: 'blue', name: 'Blue', hex: '#3b82f6', dark: '#1e40af' },
] as const

export const START = [0, 13, 26, 39]
export const SAFE = new Set([0, 8, 13, 21, 26, 34, 39, 47])
export const FINISH = 56

export type PlayerKind = 'human' | 'cpu' | 'off'
export interface LudoState {
  kinds: PlayerKind[] // per colour
  tokens: number[][] // [player][4] progress
  turn: number
  dice: number | null
  sixes: number
  /** Finishing order. */
  ranking: number[]
  message: string
}

/** The 52 shared track squares as [row, col] on the 15×15 board, starting at Red's start. */
export const TRACK: [number, number][] = (() => {
  const t: [number, number][] = []
  for (let c = 1; c <= 5; c++) t.push([6, c])
  for (let r = 5; r >= 0; r--) t.push([r, 6])
  t.push([0, 7], [0, 8])
  for (let r = 1; r <= 5; r++) t.push([r, 8])
  for (let c = 9; c <= 14; c++) t.push([6, c])
  t.push([7, 14], [8, 14])
  for (let c = 13; c >= 9; c--) t.push([8, c])
  for (let r = 9; r <= 14; r++) t.push([r, 8])
  t.push([14, 7], [14, 6])
  for (let r = 13; r >= 9; r--) t.push([r, 6])
  for (let c = 5; c >= 0; c--) t.push([8, c])
  t.push([7, 0], [6, 0])
  return t
})()

/** Home column squares (progress 51..55) per player, then the centre. */
export function homeCell(p: number, k: number): [number, number] {
  const i = k + 1 // 1..5
  return [[7, i], [i, 7], [7, 14 - i], [14 - i, 7]][p] as [number, number]
}
/** Where the 4 tokens wait in each base. */
export function baseCell(p: number, t: number): [number, number] {
  const [r0, c0] = [[1.5, 1.5], [1.5, 10.5], [10.5, 10.5], [10.5, 1.5]][p]
  return [r0 + (t >> 1) * 2, c0 + (t & 1) * 2]
}
export const CENTER: [number, number] = [7, 7]

export const absIndex = (p: number, progress: number) => (START[p] + progress) % 52

/** Board cell for a token. Finished tokens gather around the centre. */
export function cellOf(p: number, t: number, progress: number): [number, number] {
  if (progress < 0) return baseCell(p, t)
  if (progress <= 50) return TRACK[absIndex(p, progress)]
  if (progress < FINISH) return homeCell(p, progress - 51)
  const off = [[0, -0.8], [-0.8, 0], [0, 0.8], [0.8, 0]][p]
  return [CENTER[0] + off[0] + ((t % 2) - 0.5) * 0.45, CENTER[1] + off[1] + ((t >> 1) - 0.5) * 0.45]
}

/** Cells a token passes through when moving `steps` (for the hop animation). */
export function pathOf(p: number, t: number, from: number, steps: number): [number, number][] {
  if (from < 0) return [cellOf(p, t, 0)]
  const out: [number, number][] = []
  for (let k = 1; k <= steps; k++) out.push(cellOf(p, t, from + k))
  return out
}

export function newGame(kinds: PlayerKind[]): LudoState {
  const first = kinds.findIndex((k) => k !== 'off')
  return { kinds, tokens: kinds.map(() => [-1, -1, -1, -1]), turn: first, dice: null, sixes: 0, ranking: [], message: '' }
}

export const active = (s: LudoState) => s.kinds.map((k, p) => (k !== 'off' && !s.ranking.includes(p) ? p : -1)).filter((p) => p >= 0)

export function legalMoves(s: LudoState, roll: number): number[] {
  const p = s.turn
  return s.tokens[p]
    .map((pr, t) => {
      if (pr === FINISH) return -1
      if (pr < 0) return roll === 6 ? t : -1
      return pr + roll <= FINISH ? t : -1
    })
    .filter((t) => t >= 0)
}

export interface MoveResult {
  state: LudoState
  captured: { p: number; t: number }[]
  finished: boolean
  extraTurn: boolean
}

export function applyMove(s: LudoState, t: number, roll: number): MoveResult {
  const p = s.turn
  const tokens = s.tokens.map((a) => a.slice())
  const from = tokens[p][t]
  const to = from < 0 ? 0 : from + roll
  tokens[p][t] = to
  const captured: { p: number; t: number }[] = []
  if (to <= 50) {
    const sq = absIndex(p, to)
    if (!SAFE.has(sq)) {
      for (let q = 0; q < tokens.length; q++) {
        if (q === p) continue
        tokens[q].forEach((pr, u) => {
          if (pr >= 0 && pr <= 50 && absIndex(q, pr) === sq) {
            tokens[q][u] = -1
            captured.push({ p: q, t: u })
          }
        })
      }
    }
  }
  const finished = to === FINISH
  const ranking = s.ranking.slice()
  if (tokens[p].every((x) => x === FINISH) && !ranking.includes(p)) ranking.push(p)
  const extraTurn = (roll === 6 || captured.length > 0 || finished) && !ranking.includes(p)
  const state: LudoState = { ...s, tokens, ranking, dice: null }
  return { state: extraTurn ? state : nextTurn(state), captured, finished, extraTurn }
}

export function nextTurn(s: LudoState): LudoState {
  const n = s.kinds.length
  let p = s.turn
  for (let k = 0; k < n; k++) {
    p = (p + 1) % n
    if (s.kinds[p] !== 'off' && !s.ranking.includes(p)) break
  }
  return { ...s, turn: p, dice: null, sixes: 0 }
}

export const gameOver = (s: LudoState) => active(s).length <= 1

/** Is a track square threatened by an opponent token behind it (within 6)? */
function danger(s: LudoState, p: number, progress: number) {
  if (progress < 0 || progress > 50) return false
  const sq = absIndex(p, progress)
  if (SAFE.has(sq)) return false
  for (let q = 0; q < s.tokens.length; q++) {
    if (q === p || s.kinds[q] === 'off') continue
    for (const pr of s.tokens[q]) {
      if (pr < 0 || pr > 50) continue
      const d = (sq - absIndex(q, pr) + 52) % 52
      if (d >= 1 && d <= 6) return true
    }
  }
  return false
}

/** Computer choice. 'easy' plays a random legal move; 'smart' weighs captures, safety and progress. */
export function chooseMove(s: LudoState, roll: number, level: 'easy' | 'smart'): number {
  const moves = legalMoves(s, roll)
  if (level === 'easy') return moves[Math.floor(Math.random() * moves.length)]
  const p = s.turn
  let best = moves[0]
  let bestScore = -Infinity
  for (const t of moves) {
    const from = s.tokens[p][t]
    const r = applyMove(s, t, roll)
    const to = r.state.tokens[p][t]
    let score = to - Math.max(0, from) // progress
    if (r.captured.length) score += 60
    if (r.finished) score += 45
    if (from < 0) score += 35
    if (to > 50 && from <= 50) score += 25 // reached the home column: safe forever
    if (to <= 50 && SAFE.has(absIndex(p, to))) score += 15
    if (danger(s, p, from)) score += 20 // escaping
    if (danger(r.state, p, to)) score -= 30
    score += Math.random() * 3
    if (score > bestScore) {
      bestScore = score
      best = t
    }
  }
  return best
}
