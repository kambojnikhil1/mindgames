import { Chess } from 'chess.js'
import type { Engine, EngineEval } from './engine'

export type MoveClass = 'brilliant' | 'great' | 'best' | 'excellent' | 'good' | 'book' | 'inaccuracy' | 'mistake' | 'miss' | 'blunder'

export const MOVE_CLASSES: MoveClass[] = ['brilliant', 'great', 'best', 'excellent', 'good', 'book', 'inaccuracy', 'mistake', 'miss', 'blunder']
const emptyCounts = () => Object.fromEntries(MOVE_CLASSES.map((k) => [k, 0])) as Record<MoveClass, number>

export interface AnalyzedMove {
  ply: number
  san: string
  uci: string
  color: 'w' | 'b'
  fenBefore: string
  fenAfter: string
  evalBefore: EngineEval
  evalAfter: EngineEval
  /** Engine's best move in the position before this move, in SAN. */
  bestSan: string | null
  bestUci: string | null
  /** Drop in win chance (0-100) for the player who moved. */
  winDrop: number
  classification: MoveClass
}

export interface GameAnalysis {
  moves: AnalyzedMove[]
  accuracy: { w: number; b: number }
  counts: Record<'w' | 'b', Record<MoveClass, number>>
}

/** Centipawns from White's POV, with mate scores mapped to large values. */
export function evalToCp(e: EngineEval): number {
  if (e.mate !== undefined) {
    if (e.mate === 0) return e.cp ?? 0
    return e.mate > 0 ? 10000 - e.mate * 10 : -10000 - e.mate * 10
  }
  return e.cp ?? 0
}

/** Win chance (0-100) for White, using the same curve as Lichess. */
export function winChance(cp: number): number {
  const c = Math.max(-1000, Math.min(1000, cp))
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * c)) - 1)
}

export function formatEval(e: EngineEval | undefined): string {
  if (!e) return '…'
  if (e.mate !== undefined) return e.mate === 0 ? '#' : `${e.mate > 0 ? '' : '-'}M${Math.abs(e.mate)}`
  const v = (e.cp ?? 0) / 100
  return `${v > 0 ? '+' : ''}${v.toFixed(1)}`
}

const PIECE_VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }

/**
 * A sacrifice: after the move the opponent can take the piece that just moved,
 * winning more material than we captured with it (pawns don't count).
 */
function isSacrifice(fenAfter: string, to: string, piece: string, captured?: string) {
  if (piece === 'p' || piece === 'k') return false
  const gain = PIECE_VALUE[captured ?? ''] ?? 0
  if (PIECE_VALUE[piece] - gain < 2) return false
  try {
    return new Chess(fenAfter).moves({ verbose: true }).some((m) => m.to === to && m.captured)
  } catch {
    return false
  }
}

export interface ClassifyInput {
  fenBefore: string
  fenAfter: string
  uci: string
  color: 'w' | 'b'
  piece: string
  captured?: string
  evalBefore: EngineEval
  evalAfter: EngineEval
  /** How the opponent's previous move was rated (to spot punished or missed mistakes). */
  prevClass?: MoveClass
  inBook?: boolean
}

/** Rate one move. Shared by the full game review and the live coach. */
export function classifyMove(i: ClassifyInput): { classification: MoveClass; winDrop: number; winAfter: number } {
  const sign = i.color === 'w' ? 1 : -1
  const wBefore = winChance(evalToCp(i.evalBefore) * sign)
  const wAfter = winChance(evalToCp(i.evalAfter) * sign)
  const winDrop = Math.max(0, wBefore - wAfter)
  const isBest = i.evalBefore.bestMove === i.uci
  const opponentErred = i.prevClass === 'mistake' || i.prevClass === 'blunder' || i.prevClass === 'miss'
  let c: MoveClass
  if (i.inBook && winDrop < 5) c = 'book'
  else if (winDrop < 2 && wAfter >= 45 && wBefore < 97 && isSacrifice(i.fenAfter, i.uci.slice(2, 4), i.piece, i.captured)) c = 'brilliant'
  else if (isBest && opponentErred && wAfter > wBefore - 1 && wAfter >= 60) c = 'great'
  else if (isBest) c = 'best'
  else if (winDrop < 2) c = 'excellent'
  else if (winDrop < 5) c = 'good'
  else if (opponentErred && wBefore >= 65 && winDrop >= 10) c = 'miss'
  else if (winDrop >= 20) c = 'blunder'
  else if (winDrop >= 10) c = 'mistake'
  else c = 'inaccuracy'
  return { classification: c, winDrop, winAfter: wAfter }
}

export function moveAccuracy(winDrop: number) {
  const a = 103.1668 * Math.exp(-0.04354 * winDrop) - 3.1669
  return Math.max(0, Math.min(100, a))
}

function uciToSan(fen: string, uci: string | null): string | null {
  if (!uci) return null
  try {
    const c = new Chess(fen)
    const m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
    return m.san
  } catch {
    return null
  }
}

/** Evaluate a terminal position without the engine. */
function terminalEval(c: Chess): EngineEval | null {
  if (c.isCheckmate()) return { mate: 0, cp: c.turn() === 'w' ? -10000 : 10000, bestMove: null, pv: [], depth: 0 }
  if (c.isDraw() || c.isStalemate()) return { cp: 0, bestMove: null, pv: [], depth: 0 }
  return null
}

export async function analyzeGame(
  pgn: string,
  engine: Engine,
  opts: { depth?: number; onProgress?: (done: number, total: number) => void; book?: { next: Record<string, [string, number][]> } | null } = {},
): Promise<GameAnalysis> {
  const depth = opts.depth ?? 12
  const src = new Chess()
  src.loadPgn(pgn)
  const history = src.history({ verbose: true })
  const replay = new Chess(history[0]?.before)

  const fens = [replay.fen()]
  const evals: EngineEval[] = []
  for (const m of history) {
    replay.move(m.san)
    fens.push(replay.fen())
  }
  for (let i = 0; i < fens.length; i++) {
    const c = new Chess(fens[i])
    evals.push(terminalEval(c) ?? (await engine.evaluate(fens[i], { depth })))
    opts.onProgress?.(i + 1, fens.length)
  }

  const counts = { w: emptyCounts(), b: emptyCounts() }
  let prevClass: MoveClass | undefined
  let stillBook = !!opts.book
  const accSum = { w: 0, b: 0 }
  const accN = { w: 0, b: 0 }

  const moves: AnalyzedMove[] = history.map((m, i) => {
    const before = evals[i]
    const after = evals[i + 1]
    const uci = m.from + m.to + (m.promotion ?? '')
    stillBook = stillBook && !!opts.book?.next[epdOf(fens[i])]?.some(([san]) => san === m.san)
    const { classification, winDrop } = classifyMove({
      fenBefore: fens[i],
      fenAfter: fens[i + 1],
      uci,
      color: m.color,
      piece: m.piece,
      captured: m.captured,
      evalBefore: before,
      evalAfter: after,
      prevClass,
      inBook: stillBook,
    })
    prevClass = classification
    counts[m.color][classification]++
    accSum[m.color] += moveAccuracy(winDrop)
    accN[m.color]++
    return {
      ply: i + 1,
      san: m.san,
      uci,
      color: m.color,
      fenBefore: fens[i],
      fenAfter: fens[i + 1],
      evalBefore: before,
      evalAfter: after,
      bestUci: before.bestMove,
      bestSan: uciToSan(fens[i], before.bestMove),
      winDrop,
      classification,
    }
  })

  return {
    moves,
    accuracy: {
      w: accN.w ? Math.round((accSum.w / accN.w) * 10) / 10 : 0,
      b: accN.b ? Math.round((accSum.b / accN.b) * 10) / 10 : 0,
    },
    counts,
  }
}

const epdOf = (fen: string) => fen.split(' ').slice(0, 4).join(' ')

/** Badge look for each rating: `bg` is the badge colour, `color` a text class. */
export const CLASS_STYLE: Record<MoveClass, { label: string; symbol: string; color: string; bg: string; praise: string }> = {
  brilliant: { label: 'Brilliant', symbol: '!!', color: 'text-cyan-300', bg: '#1bada6', praise: 'A brilliant sacrifice!' },
  great: { label: 'Great', symbol: '!', color: 'text-sky-400', bg: '#5c8bb0', praise: 'Great move, you punished the mistake.' },
  best: { label: 'Best', symbol: '★', color: 'text-emerald-400', bg: '#81b64c', praise: 'The best move!' },
  excellent: { label: 'Excellent', symbol: '👍', color: 'text-emerald-300', bg: '#5fa83a', praise: 'Excellent, almost as good as the best.' },
  good: { label: 'Good', symbol: '✓', color: 'text-lime-300', bg: '#95b776', praise: 'A good, solid move.' },
  book: { label: 'Book', symbol: '📖', color: 'text-amber-300', bg: '#a88865', praise: 'A known opening move.' },
  inaccuracy: { label: 'Inaccuracy', symbol: '?!', color: 'text-yellow-300', bg: '#f7c631', praise: 'Not quite the best.' },
  mistake: { label: 'Mistake', symbol: '?', color: 'text-orange-400', bg: '#ffa459', praise: 'A mistake: there was something better.' },
  miss: { label: 'Missed win', symbol: '✗', color: 'text-rose-400', bg: '#ff7769', praise: 'Your opponent slipped, and this missed the chance.' },
  blunder: { label: 'Blunder', symbol: '??', color: 'text-red-400', bg: '#fa412d', praise: 'A blunder: this gives a lot away.' },
}
