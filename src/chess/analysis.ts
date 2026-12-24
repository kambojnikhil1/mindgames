import { Chess } from 'chess.js'
import type { Engine, EngineEval } from './engine'

export type MoveClass = 'best' | 'good' | 'inaccuracy' | 'mistake' | 'blunder'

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

function classify(winDrop: number, isBest: boolean): MoveClass {
  if (isBest) return 'best'
  if (winDrop >= 20) return 'blunder'
  if (winDrop >= 10) return 'mistake'
  if (winDrop >= 5) return 'inaccuracy'
  return 'good'
}

function moveAccuracy(winDrop: number) {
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
  opts: { depth?: number; onProgress?: (done: number, total: number) => void } = {},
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

  const counts = {
    w: { best: 0, good: 0, inaccuracy: 0, mistake: 0, blunder: 0 },
    b: { best: 0, good: 0, inaccuracy: 0, mistake: 0, blunder: 0 },
  }
  const accSum = { w: 0, b: 0 }
  const accN = { w: 0, b: 0 }

  const moves: AnalyzedMove[] = history.map((m, i) => {
    const before = evals[i]
    const after = evals[i + 1]
    const sign = m.color === 'w' ? 1 : -1
    const wBefore = winChance(evalToCp(before) * sign)
    const wAfter = winChance(evalToCp(after) * sign)
    const winDrop = Math.max(0, wBefore - wAfter)
    const uci = m.from + m.to + (m.promotion ?? '')
    const isBest = before.bestMove === uci
    const classification = classify(winDrop, isBest)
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

export const CLASS_STYLE: Record<MoveClass, { label: string; symbol: string; color: string }> = {
  best: { label: 'Best', symbol: '★', color: 'text-emerald-400' },
  good: { label: 'Good', symbol: '✓', color: 'text-slate-300' },
  inaccuracy: { label: 'Inaccuracy', symbol: '?!', color: 'text-yellow-300' },
  mistake: { label: 'Mistake', symbol: '?', color: 'text-orange-400' },
  blunder: { label: 'Blunder', symbol: '??', color: 'text-red-400' },
}
