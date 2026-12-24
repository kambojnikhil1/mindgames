import { useChessPrefs } from '../games/chess/prefs'
import { useEffect, useRef, useState } from 'react'
import { Chess, type Square } from 'chess.js'
import Board, { type BoardArrow } from './Board'
import { playMoveSound, sounds } from './sound'
import type { Puzzle } from './puzzles'

export type SolverStatus = 'loading' | 'playing' | 'wrong' | 'solved' | 'failed-solved' | 'revealed'

interface Props {
  puzzle: Puzzle
  /** Called once per puzzle: on the first mistake (false) or when solved cleanly (true). */
  onResult: (solved: boolean, timeMs: number) => void
  /** Called when the puzzle is finished (solved, or solution shown). */
  onFinished?: () => void
  allowHelp?: boolean
  onStatus?: (s: SolverStatus) => void
}

const uciOf = (m: { from: string; to: string; promotion?: string }) => m.from + m.to + (m.promotion ?? '')

export default function PuzzleSolver({ puzzle, onResult, onFinished, allowHelp = true, onStatus }: Props) {
  const [chessPrefs] = useChessPrefs()
  const game = useRef(new Chess(puzzle.fen))
  const [fen, setFen] = useState(puzzle.fen)
  const [step, setStep] = useState(0) // index into puzzle.moves of the next expected move
  const [status, setStatusRaw] = useState<SolverStatus>('loading')
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null)
  const [hint, setHint] = useState<BoardArrow | null>(null)
  const reported = useRef(false)
  const startedAt = useRef(0)
  const timers = useRef<number[]>([])

  const setStatus = (s: SolverStatus) => {
    setStatusRaw(s)
    onStatus?.(s)
  }

  // The side to move after the setup move is the solver's side.
  const userColor: 'w' | 'b' = new Chess(puzzle.fen).turn() === 'w' ? 'b' : 'w'

  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms))
  }

  const apply = (uci: string) => {
    const m = game.current.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
    playMoveSound(m)
    setFen(game.current.fen())
    setLastMove({ from: m.from, to: m.to })
    return m
  }

  const report = (solved: boolean) => {
    if (reported.current) return
    reported.current = true
    onResult(solved, performance.now() - startedAt.current)
  }

  // Play the opponent's setup move.
  useEffect(() => {
    later(() => {
      apply(puzzle.moves[0])
      setStep(1)
      setStatus('playing')
      startedAt.current = performance.now()
    }, 800)
    const t = timers.current
    return () => t.forEach(clearTimeout)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const finish = (clean: boolean) => {
    if (clean) {
      report(true)
      sounds.end()
    }
    setStatus(clean ? 'solved' : 'failed-solved')
    onFinished?.()
  }

  const onMove = (mv: { from: string; to: string; promotion?: string }) => {
    if (status !== 'playing' && status !== 'wrong') return false
    const expected = puzzle.moves[step]
    const test = new Chess(game.current.fen())
    let res
    try {
      res = test.move(mv)
    } catch {
      return false
    }
    const isLast = step === puzzle.moves.length - 1
    const correct = uciOf(res) === expected || (isLast && test.isCheckmate())
    setHint(null)
    if (!correct) {
      report(false)
      sounds.capture()
      setStatus('wrong')
      return false
    }
    apply(uciOf(res))
    const failedBefore = reported.current
    if (isLast) {
      finish(!failedBefore)
      return true
    }
    setStatus('playing')
    const next = step + 1
    later(() => {
      apply(puzzle.moves[next])
      setStep(next + 1)
    }, Math.max(600, chessPrefs.replyDelay))
    setStep(next)
    return true
  }

  const showHint = () => {
    const exp = puzzle.moves[step]
    if (!exp) return
    report(false) // using help counts as a miss
    setHint({ from: exp.slice(0, 2), to: exp.slice(0, 2) })
  }

  const reveal = () => {
    report(false)
    setStatus('revealed')
    setHint(null)
    let i = step
    const playNext = () => {
      if (i >= puzzle.moves.length) {
        onFinished?.()
        return
      }
      apply(puzzle.moves[i])
      i++
      later(playNext, 700)
    }
    playNext()
  }

  const done = status === 'solved' || status === 'failed-solved' || status === 'revealed'
  const turnText = userColor === 'w' ? 'White' : 'Black'
  const hintSquare = hint ? { [hint.from]: true } : {}

  return (
    <div className="space-y-3">
      <Board
        fen={fen}
        orientation={userColor === 'w' ? 'white' : 'black'}
        movableColor={!done && status !== 'loading' && game.current.turn() === userColor ? userColor : null}
        lastMove={lastMove}
        highlight={Object.keys(hintSquare) as Square[]}
        onMove={onMove}
      />
      <div
        className={`rounded-xl px-4 py-3 text-sm font-medium ${
          status === 'solved'
            ? 'bg-emerald-500/15 text-emerald-300'
            : status === 'wrong'
              ? 'bg-red-500/15 text-red-300'
              : done
                ? 'bg-slate-800 text-slate-300'
                : 'bg-slate-800 text-slate-200'
        }`}
      >
        {status === 'loading' && 'Get ready…'}
        {status === 'playing' && `${turnText} to move: find the best move.`}
        {status === 'wrong' && '✗ Not the best move. Try again.'}
        {status === 'solved' && '✓ Solved!'}
        {status === 'failed-solved' && 'Solved, after a miss.'}
        {status === 'revealed' && 'Solution shown.'}
      </div>
      {allowHelp && !done && status !== 'loading' && (
        <div className="flex gap-2">
          <button className="btn-ghost flex-1" onClick={showHint}>💡 Hint</button>
          <button className="btn-ghost flex-1" onClick={reveal}>👁 Show solution</button>
        </div>
      )}
    </div>
  )
}
