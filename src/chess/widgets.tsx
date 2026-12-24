import { Chess } from 'chess.js'
import type { EngineEval } from './engine'
import { evalToCp, formatEval, winChance, CLASS_STYLE, type AnalyzedMove } from './analysis'

/** Vertical bar: white share = White's win chance. */
export function EvalBar({ evaluation, orientation }: { evaluation?: EngineEval; orientation: 'white' | 'black' }) {
  const white = evaluation ? winChance(evalToCp(evaluation)) : 50
  return (
    <div
      className={`relative flex w-6 shrink-0 overflow-hidden rounded-md bg-slate-800 ${orientation === 'white' ? 'flex-col' : 'flex-col-reverse'}`}
      title={formatEval(evaluation)}
    >
      <div className="bg-slate-700 transition-all duration-500" style={{ height: `${100 - white}%` }} />
      <div className="bg-slate-100 transition-all duration-500" style={{ height: `${white}%` }} />
      <span
        className={`absolute left-0 right-0 text-center text-[10px] font-bold ${white >= 50 ? 'text-slate-900' : 'text-slate-100'} ${(white >= 50) === (orientation === 'white') ? 'bottom-1' : 'top-1'}`}
      >
        {formatEval(evaluation)}
      </span>
    </div>
  )
}

/** Area chart of the evaluation over the game; click to jump to a move. */
export function EvalGraph({ moves, current, onSelect }: { moves: AnalyzedMove[]; current: number; onSelect: (ply: number) => void }) {
  const w = 600
  const h = 120
  const points = [moves[0]?.evalBefore, ...moves.map((m) => m.evalAfter)].filter(Boolean).map((e) => winChance(evalToCp(e!)))
  if (points.length < 2) return null
  const x = (i: number) => (i / (points.length - 1)) * w
  const y = (v: number) => h - (v / 100) * h
  const line = points.map((v, i) => `${x(i)},${y(v)}`).join(' ')
  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      className="h-28 w-full cursor-pointer rounded-lg bg-slate-700"
      preserveAspectRatio="none"
      onClick={(e) => {
        const rect = (e.currentTarget as SVGSVGElement).getBoundingClientRect()
        const ratio = (e.clientX - rect.left) / rect.width
        onSelect(Math.round(ratio * (points.length - 1)))
      }}
    >
      <polygon points={`0,${h} ${line} ${w},${h}`} fill="#f1f5f9" />
      <line x1="0" y1={h / 2} x2={w} y2={h / 2} stroke="#64748b" strokeDasharray="4 4" strokeWidth="1" />
      {moves.map((m, i) =>
        m.classification === 'blunder' || m.classification === 'mistake' ? (
          <circle key={i} cx={x(i + 1)} cy={y(points[i + 1])} r="4" fill={m.classification === 'blunder' ? '#f87171' : '#fb923c'} />
        ) : null,
      )}
      <line x1={x(current)} y1="0" x2={x(current)} y2={h} stroke="#10b981" strokeWidth="2" />
    </svg>
  )
}

/** Move list in pairs. `annotations` (optional) adds classification symbols. */
export function MoveList({
  sans,
  current,
  onSelect,
  annotations,
}: {
  sans: string[]
  current: number
  onSelect?: (ply: number) => void
  annotations?: AnalyzedMove[]
}) {
  const rows = []
  for (let i = 0; i < sans.length; i += 2) rows.push(i)
  const cell = (ply: number) => {
    if (ply >= sans.length) return <span />
    const a = annotations?.[ply]
    const style = a ? CLASS_STYLE[a.classification] : null
    return (
      <button
        onClick={() => onSelect?.(ply + 1)}
        className={`rounded px-2 py-0.5 text-left font-mono text-sm hover:bg-slate-700 ${current === ply + 1 ? 'bg-emerald-600/40' : ''}`}
      >
        {sans[ply]}
        {style && a!.classification !== 'good' && <span className={`ml-1 text-xs ${style.color}`}>{style.symbol}</span>}
      </button>
    )
  }
  return (
    <div className="max-h-72 overflow-y-auto rounded-lg bg-slate-950/60 p-2">
      {rows.length === 0 && <p className="p-2 text-sm text-slate-500">No moves yet.</p>}
      <div className="grid grid-cols-[2.5rem_1fr_1fr] gap-y-0.5">
        {rows.map((i) => (
          <div key={i} className="contents">
            <span className="py-0.5 text-sm text-slate-500">{i / 2 + 1}.</span>
            {cell(i)}
            {cell(i + 1)}
          </div>
        ))}
      </div>
    </div>
  )
}

const VALUES: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9 }
const ICONS: Record<string, string> = { p: '♟', n: '♞', b: '♝', r: '♜', q: '♛' }
const START: Record<string, number> = { p: 8, n: 2, b: 2, r: 2, q: 1 }

/** Pieces captured by `color`, plus material advantage. */
export function Captured({ fen, color }: { fen: string; color: 'w' | 'b' }) {
  const board = new Chess(fen).board().flat()
  const count = (c: 'w' | 'b', t: string) => board.filter((p) => p && p.color === c && p.type === t).length
  const opp = color === 'w' ? 'b' : 'w'
  const taken: string[] = []
  let mine = 0
  let theirs = 0
  for (const t of ['q', 'r', 'b', 'n', 'p']) {
    const missing = Math.max(0, START[t] - count(opp, t))
    for (let i = 0; i < missing; i++) taken.push(t)
    mine += count(color, t) * VALUES[t]
    theirs += count(opp, t) * VALUES[t]
  }
  const diff = mine - theirs
  return (
    <div className="flex h-6 items-center gap-0.5 text-lg leading-none text-slate-400">
      {taken.map((t, i) => (
        <span key={i}>{ICONS[t]}</span>
      ))}
      {diff > 0 && <span className="ml-1 text-xs text-slate-300">+{diff}</span>}
    </div>
  )
}
