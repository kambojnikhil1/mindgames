// Live coach: rates every move of a game while it is being played, using a second
// Stockfish so the opponent engine is never interrupted.
import { useEffect, useMemo, useState } from 'react'
import { Chess, type Move } from 'chess.js'
import { Engine, type EngineEval } from './engine'
import { classifyMove, evalToCp, winChance, type MoveClass } from './analysis'
import { loadBook } from './openings'

let coach: Engine | null = null
const getCoachEngine = () => (coach ??= new Engine())

const DEPTH = 11
const epd = (fen: string) => fen.split(' ').slice(0, 4).join(' ')

function terminal(fen: string): EngineEval | null {
  const c = new Chess(fen)
  if (c.isCheckmate()) return { mate: 0, cp: c.turn() === 'w' ? -10000 : 10000, bestMove: null, pv: [], depth: 0 }
  if (c.isDraw() || c.isStalemate()) return { cp: 0, bestMove: null, pv: [], depth: 0 }
  return null
}

export interface CoachMove {
  cls: MoveClass
  /** Engine's preferred move before this one, in SAN (null if this was it). */
  bestSan: string | null
  bestUci: string | null
  /** The opponent's best answer to this move (used to show what it allows). */
  replyUci: string | null
  /** Expected continuation after this move, in SAN. */
  line: string[]
  winBefore: number
  winAfter: number
  /** Plain-language reasons, for the coach card. */
  reasons: string[]
}

const NAME: Record<string, string> = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' }
const VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }

function playUci(fen: string, uci: string | null) {
  if (!uci) return null
  try {
    return new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
  } catch {
    return null
  }
}

function pvToSan(fen: string, pv: string[], max = 4) {
  const c = new Chess(fen)
  const out: string[] = []
  for (const u of pv.slice(0, max)) {
    try {
      out.push(c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }).san)
    } catch {
      break
    }
  }
  return out
}

/** Mate in n for the side `color` (positive) or against it (negative), else null. */
function mateFor(e: EngineEval, color: 'w' | 'b') {
  if (e.mate === undefined || e.mate === 0) return null
  return color === 'w' ? e.mate : -e.mate
}

/** Explanation for a move from a finished-game review. */
export function explainAnalyzed(a: { fenBefore: string; san: string; classification: MoveClass; evalBefore: EngineEval; evalAfter: EngineEval; ply: number }) {
  try {
    const m = new Chess(a.fenBefore).move(a.san)
    return explain(m, a.classification, a.evalBefore, a.evalAfter, a.ply - 1)
  } catch {
    return []
  }
}

/** Explain a move like a coach would: what it does, what it allows, what was better. */
export function explain(m: Move, cls: MoveClass, before: EngineEval, after: EngineEval, ply: number): string[] {
  const reasons: string[] = []
  const bad = cls === 'inaccuracy' || cls === 'mistake' || cls === 'blunder' || cls === 'miss'
  const reply = playUci(m.after, after.bestMove)
  const best = before.bestMove && before.bestMove !== m.from + m.to + (m.promotion ?? '') ? playUci(m.before, before.bestMove) : null
  const mateAgainst = mateFor(after, m.color)
  const mateHad = mateFor(before, m.color)

  if (m.san.includes('#')) return ['Checkmate! The king has no escape. 🎉']
  if (bad) {
    if (mateAgainst !== null && mateAgainst < 0) reasons.push(`This allows checkmate in ${-mateAgainst}${reply ? `, starting with ${reply.san}` : ''}.`)
    else if (reply?.captured && VALUE[reply.captured] >= 1) {
      const lost = NAME[reply.captured]
      reasons.push(reply.to === m.to ? `Your ${NAME[m.piece]} on ${m.to} can be taken: ${reply.san} wins it.` : `This leaves your ${lost} on ${reply.to} unprotected: ${reply.san} wins it.`)
      if (cls === 'blunder' && VALUE[reply.captured] <= 1) {
        const follow = pvToSan(m.after, after.pv ?? [], 4)
        if (follow.length > 1) reasons.push(`And that’s only the start. Watch the follow-up: ${follow.join(' ')}.`)
      }
    } else if (reply?.san.includes('+')) reasons.push(`It allows a strong check: ${reply.san}.`)
    else if (reply) reasons.push(`Your opponent gets a strong answer: ${reply.san}.`)
    if (mateHad !== null && mateHad > 0 && best) reasons.push(`You had checkmate in ${mateHad} starting with ${best.san}!`)
    else if (best?.captured) reasons.push(`${best.san} would have won a ${NAME[best.captured]}.`)
    else if (best?.san.includes('+')) reasons.push(`${best.san} was a strong check.`)
    else if (best) reasons.push(`${best.san} was better: it keeps more control.`)
    if (cls === 'miss') reasons.push('Your opponent had just made a mistake, so look for a way to punish it.')
    return reasons
  }
  // Good moves: say what they achieve.
  if (cls === 'brilliant') reasons.push(`You offered your ${NAME[m.piece]}, but taking it doesn’t work for your opponent.`)
  if (cls === 'great') reasons.push('You found the move that punishes your opponent’s mistake.')
  if (cls === 'book') reasons.push('This is a well-known opening move played by masters.')
  if (m.flags.includes('k') || m.flags.includes('q')) reasons.push('Castling tucks your king away safely and brings a rook into play.')
  if (m.captured) reasons.push(`You captured a ${NAME[m.captured]}${VALUE[m.captured] > VALUE[m.piece] ? ', winning material' : ''}.`)
  if (m.promotion) reasons.push(`Your pawn became a ${NAME[m.promotion]}!`)
  if (m.san.includes('+')) reasons.push('Check! Your opponent has to deal with it.')
  if ((m.piece === 'n' || m.piece === 'b') && ply < 20 && (m.from[1] === '1' || m.from[1] === '8')) reasons.push(`Developing your ${NAME[m.piece]} toward the action.`)
  if (m.piece === 'p' && ['e4', 'd4', 'e5', 'd5', 'c4', 'c5'].includes(m.to) && ply < 16) reasons.push('Claims space in the centre.')
  if (!reasons.length && (cls === 'best' || cls === 'excellent')) reasons.push(best ? `Strong. ${best.san} was the engine’s first choice by a hair.` : 'Exactly what a grandmaster engine would play.')
  if (!reasons.length) reasons.push(best ? `Fine. ${best.san} was slightly more accurate.` : 'A solid move.')
  return reasons
}

export function useLiveCoach(history: Move[], enabled: boolean) {
  const [evals, setEvals] = useState<Record<string, EngineEval>>({})
  const [book, setBook] = useState<{ next: Record<string, [string, number][]> } | null>(null)
  const startFen = history[0]?.before ?? new Chess().fen()
  const fens = useMemo(() => [startFen, ...history.map((m) => m.after)], [startFen, history])

  useEffect(() => {
    if (enabled) loadBook().then(setBook, () => setBook(null))
  }, [enabled])

  // Evaluate positions we haven't seen yet, one at a time.
  useEffect(() => {
    if (!enabled) return
    let cancelled = false
    ;(async () => {
      for (const fen of fens) {
        if (cancelled) return
        if (evals[fen]) continue
        const e = terminal(fen) ?? (await getCoachEngine().evaluate(fen, { depth: DEPTH }))
        if (cancelled) return
        setEvals((cur) => ({ ...cur, [fen]: e }))
        return // the state change re-runs this effect for the next position
      }
    })()
    return () => {
      cancelled = true
    }
  }, [fens, evals, enabled])

  return useMemo(() => {
    const moves: (CoachMove | null)[] = []
    const points: number[] = []
    let prev: MoveClass | undefined
    let inBook = !!book
    for (let i = 0; i <= history.length; i++) {
      const e = evals[fens[i]]
      if (!e) break
      points.push(winChance(evalToCp(e)))
    }
    for (let i = 0; i < history.length; i++) {
      const m = history[i]
      const before = evals[fens[i]]
      const after = evals[fens[i + 1]]
      inBook = inBook && !!book?.next[epd(fens[i])]?.some(([san]) => san === m.san)
      if (!before || !after) {
        moves.push(null)
        continue
      }
      const uci = m.from + m.to + (m.promotion ?? '')
      const r = classifyMove({ fenBefore: fens[i], fenAfter: fens[i + 1], uci, color: m.color, piece: m.piece, captured: m.captured, evalBefore: before, evalAfter: after, prevClass: prev, inBook })
      prev = r.classification
      let bestSan: string | null = null
      if (before.bestMove && before.bestMove !== uci) {
        try {
          bestSan = new Chess(fens[i]).move({ from: before.bestMove.slice(0, 2), to: before.bestMove.slice(2, 4), promotion: before.bestMove[4] }).san
        } catch {
          bestSan = null
        }
      }
      const sign = m.color === 'w' ? 1 : -1
      moves.push({
        cls: r.classification,
        bestSan,
        bestUci: before.bestMove && before.bestMove !== uci ? before.bestMove : null,
        replyUci: after.bestMove,
        line: pvToSan(fens[i + 1], after.pv ?? []),
        winBefore: winChance(evalToCp(before) * sign),
        winAfter: r.winAfter,
        reasons: explain(m, r.classification, before, after, i),
      })
    }
    const plyEvals = fens.map((f) => evals[f])
    return { moves, points, plyEvals, latest: plyEvals[plyEvals.length - 1], pending: points.length < fens.length }
  }, [evals, fens, history, book])
}
