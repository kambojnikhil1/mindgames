import { useChessPrefs } from '../../games/chess/prefs'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Chess } from 'chess.js'
import Board from '../../chess/Board'
import { LESSONS, lessonByKey, type LessonStep } from '../../chess/lessons'
import { getEngine } from '../../chess/engine'
import { playMoveSound, sounds } from '../../chess/sound'
import { checkAchievements, completeLesson } from '../../lib/training'
import { useAuth } from '../../lib/auth'
import { celebrate } from '../../lib/celebrate'

type Status = { tone: 'neutral' | 'good' | 'bad'; text: string }

export default function LessonPlayer() {
  const params = useParams()
  const key = params['*'] ?? ''
  const lesson = lessonByKey(key)
  const { user } = useAuth()
  const navigate = useNavigate()
  const [stepIdx, setStepIdx] = useState(0)
  const [mistakes, setMistakes] = useState(0)
  const [finished, setFinished] = useState(false)

  if (!lesson) {
    return (
      <div className="card mx-auto max-w-md text-center">
        <p className="mb-3">Lesson not found.</p>
        <Link to="/chess/lessons" className="btn-primary">All lessons</Link>
      </div>
    )
  }

  const step = lesson.steps[stepIdx]
  const nextLesson = LESSONS[LESSONS.findIndex((l) => l.key === lesson.key) + 1]

  const advance = async () => {
    if (stepIdx + 1 < lesson.steps.length) {
      setStepIdx(stepIdx + 1)
      return
    }
    setFinished(true)
    celebrate()
    sounds.win()
    const score = Math.max(0, 100 - mistakes * 10)
    await completeLesson(user?.id ?? null, lesson.key, score)
    checkAchievements(user?.id ?? null)
  }

  if (finished) {
    const score = Math.max(0, 100 - mistakes * 10)
    return (
      <div className="card mx-auto max-w-md space-y-4 text-center">
        <div className="text-6xl">{lesson.icon}</div>
        <h1 className="text-2xl font-bold">Lesson complete!</h1>
        <p className="text-slate-400">
          {lesson.title} · score {score}%{mistakes ? ` (${mistakes} mistake${mistakes > 1 ? 's' : ''})` : ', perfect!'}
        </p>
        <div className="flex justify-center gap-2">
          {nextLesson ? (
            <button className="btn-primary" onClick={() => navigate(`/chess/lessons/${nextLesson.key}`)}>
              Next: {nextLesson.title} →
            </button>
          ) : (
            <Link to="/chess/puzzles" className="btn-primary">Practice with puzzles →</Link>
          )}
          <Link to="/chess/lessons" className="btn-ghost">All lessons</Link>
        </div>
      </div>
    )
  }

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <Link to="/chess/lessons" className="text-sm text-slate-400 hover:text-slate-50">← Lessons</Link>
          <h1 className="text-xl font-bold">{lesson.icon} {lesson.title}</h1>
        </div>
        <div className="flex gap-1">
          {lesson.steps.map((_, i) => (
            <span key={i} className={`h-2 w-6 rounded ${i < stepIdx ? 'bg-emerald-500' : i === stepIdx ? 'bg-emerald-300' : 'bg-slate-700'}`} />
          ))}
        </div>
      </div>
      <StepView key={`${lesson.key}-${stepIdx}`} step={step} onDone={advance} onMistake={() => setMistakes((m) => m + 1)} />
    </div>
  )
}

function materialOf(c: Chess, color: 'w' | 'b') {
  const v: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }
  return c.board().flat().reduce((a, p) => a + (p && p.color === color ? v[p.type] : 0), 0)
}

function StepView({ step, onDone, onMistake }: { step: LessonStep; onDone: () => void; onMistake: () => void }) {
  const [chessPrefs] = useChessPrefs()
  const startFen = step.kind === 'info' ? step.fen ?? null : step.fen
  const game = useRef(new Chess(startFen ?? undefined))
  const [fen, setFen] = useState(startFen)
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null)
  const [idx, setIdx] = useState(0) // for 'moves': next expected move index
  const [status, setStatus] = useState<Status>({ tone: 'neutral', text: '' })
  const [done, setDone] = useState(step.kind === 'info')
  const [hintShown, setHintShown] = useState(false)
  const [thinking, setThinking] = useState(false)
  const [userMoves, setUserMoves] = useState(0)
  const timers = useRef<number[]>([])
  const userColor: 'w' | 'b' = startFen ? (new Chess(startFen).turn() as 'w' | 'b') : 'w'
  const startMaterial = useRef<{ mine: number; theirs: number } | null>(null)

  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  const sync = (m?: { from: string; to: string }) => {
    setFen(game.current.fen())
    if (m) setLastMove({ from: m.from, to: m.to })
  }

  const reset = () => {
    game.current = new Chess(startFen ?? undefined)
    setFen(startFen)
    setLastMove(null)
    setIdx(0)
    setUserMoves(0)
    setDone(false)
    startMaterial.current = null
  }

  const miss = (text: string) => {
    onMistake()
    sounds.capture()
    setStatus({ tone: 'bad', text })
  }

  const onMove = (mv: { from: string; to: string; promotion?: string }): boolean => {
    if (done || thinking || step.kind === 'info') return false
    const test = new Chess(game.current.fen())
    let m
    try {
      m = test.move(mv)
    } catch {
      return false
    }
    const uci = m.from + m.to + (m.promotion ?? '')

    if (step.kind === 'moves') {
      const expected = step.moves[idx]
      const last = idx === step.moves.length - 1
      if (uci !== expected && !(last && test.isCheckmate())) {
        miss(`Not quite. ${step.hint ?? 'Try again.'}`)
        return false
      }
      game.current.move(mv)
      playMoveSound(m)
      sync(m)
      if (last) {
        setDone(true)
        setStatus({ tone: 'good', text: '✓ Correct!' })
        return true
      }
      setStatus({ tone: 'good', text: '✓ Good move!' })
      const reply = step.moves[idx + 1]
      setIdx(idx + 1)
      timers.current.push(
        window.setTimeout(() => {
          const r = game.current.move({ from: reply.slice(0, 2), to: reply.slice(2, 4), promotion: reply[4] })
          playMoveSound(r)
          sync(r)
          setIdx(idx + 2)
          if (idx + 2 >= step.moves.length) {
            setDone(true)
            setStatus({ tone: 'good', text: '✓ Correct!' })
          }
        }, Math.max(600, chessPrefs.replyDelay)),
      )
      return true
    }

    if (step.kind === 'mate') {
      if (test.isCheckmate()) {
        game.current.move(mv)
        playMoveSound(m)
        sync(m)
        setDone(true)
        setStatus({ tone: 'good', text: '✓ Checkmate!' })
        return true
      }
      miss(test.isStalemate() ? 'That’s stalemate: a draw! The king must be in check to be mated.' : `That’s not checkmate. ${step.hint ?? ''}`)
      return false
    }

    // goal: play against the engine
    startMaterial.current ??= { mine: materialOf(game.current, userColor), theirs: materialOf(game.current, userColor === 'w' ? 'b' : 'w') }
    game.current.move(mv)
    playMoveSound(m)
    sync(m)
    const moves = userMoves + 1
    setUserMoves(moves)
    const g = game.current
    const opp = userColor === 'w' ? 'b' : 'w'
    const succeed = (text: string) => {
      setDone(true)
      sounds.end()
      setStatus({ tone: 'good', text })
    }
    const failGoal = (text: string) => {
      setDone(true)
      miss(`${text} Press “Try again”.`)
    }
    if (step.goal === 'mate' && g.isCheckmate()) {
      succeed('✓ Checkmate! Well done.')
      return true
    }
    if (step.goal === 'promote' && m.promotion) {
      succeed('✓ Promoted! That’s the winning technique.')
      return true
    }
    if (g.isDraw() || g.isStalemate()) {
      if (step.goal === 'hold') succeed('✓ It’s a draw. You held!')
      else failGoal('The game ended in a draw.')
      return true
    }
    if (step.goal === 'hold' && moves >= step.maxMoves) {
      succeed(`✓ You held for ${step.maxMoves} moves!`)
      return true
    }
    if (step.goal !== 'hold' && moves >= step.maxMoves) {
      failGoal(`Out of moves (${step.maxMoves}).`)
      return true
    }

    setThinking(true)
    getEngine()
      .evaluate(g.fen(), { depth: 12 })
      .then((e) => {
        setThinking(false)
        if (!e.bestMove) return
        const r = g.move({ from: e.bestMove.slice(0, 2), to: e.bestMove.slice(2, 4), promotion: e.bestMove[4] })
        playMoveSound(r)
        sync(r)
        if (g.isCheckmate()) return failGoal('You were checkmated.')
        if (g.isDraw() || g.isStalemate()) {
          if (step.goal === 'hold') return succeed('✓ It’s a draw. You held!')
          return failGoal('The game ended in a draw.')
        }
        if (materialOf(g, userColor) < startMaterial.current!.mine) return failGoal('You lost material.')
        if (materialOf(g, opp) > startMaterial.current!.theirs) return failGoal('Your opponent promoted.')
        setStatus({ tone: 'neutral', text: step.goal === 'hold' ? `Moves held: ${moves}/${step.maxMoves}` : `Moves used: ${moves}/${step.maxMoves}` })
      })
    return true
  }

  const hintSquares = hintShown && step.kind === 'moves' ? [step.moves[idx]?.slice(0, 2)].filter(Boolean) : []

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,520px)_1fr]">
      <div>
        {fen ? (
          <Board
            fen={fen}
            orientation={userColor === 'w' ? 'white' : 'black'}
            movableColor={!done && !thinking && step.kind !== 'info' && fen?.split(' ')[1] === userColor ? userColor : null}
            lastMove={lastMove}
            arrows={step.kind === 'info' ? (step.arrows ?? []).map(([from, to]) => ({ from, to })) : []}
            highlight={hintSquares}
            onMove={onMove}
          />
        ) : (
          <div className="flex aspect-square w-full items-center justify-center rounded-[10px] bg-gradient-to-br from-emerald-900/40 to-slate-900 text-8xl">♞</div>
        )}
      </div>
      <div className="space-y-4">
        <div className="card space-y-3">
          <p className="text-xs uppercase tracking-wide text-slate-500">
            {step.kind === 'info' ? 'Learn' : step.kind === 'goal' ? 'Play it out vs Stockfish' : step.kind === 'mate' ? 'Find the checkmate' : 'Your turn'}
          </p>
          <p className="leading-relaxed text-slate-200">{step.text}</p>
          {status.text && (
            <p className={`rounded-lg px-3 py-2 text-sm ${status.tone === 'good' ? 'bg-emerald-500/15 text-emerald-300' : status.tone === 'bad' ? 'bg-red-500/15 text-red-300' : 'bg-slate-800 text-slate-300'}`}>
              {status.text}
            </p>
          )}
          {thinking && <p className="animate-pulse text-xs text-slate-400">Stockfish is thinking…</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          {done ? (
            <button className="btn-primary px-6 py-3 text-base" onClick={onDone} autoFocus>
              Continue →
            </button>
          ) : (
            step.kind !== 'info' &&
            'hint' in step &&
            step.hint && (
              <button className="btn-ghost" onClick={() => (step.kind === 'moves' ? setHintShown(true) : setStatus({ tone: 'neutral', text: `💡 ${step.hint}` }))}>
                💡 Hint
              </button>
            )
          )}
          {step.kind === 'goal' && (status.tone === 'bad' || userMoves > 0) && status.tone !== 'good' && (
            <button
              className="btn-ghost"
              onClick={() => {
                reset()
                setStatus({ tone: 'neutral', text: '' })
              }}
            >
              ↺ Try again
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
