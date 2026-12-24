import { useState } from 'react'
import { Chess } from 'chess.js'
import type { EngineEval } from './engine'
import { evalToCp, formatEval, winChance, CLASS_STYLE, type AnalyzedMove, type MoveClass } from './analysis'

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
export function EvalGraph({ moves, current, onSelect, names }: { moves: AnalyzedMove[]; current: number; onSelect: (ply: number) => void; names?: [string, string] }) {
  const points = [moves[0]?.evalBefore, ...moves.map((m) => m.evalAfter)].filter(Boolean).map((e) => winChance(evalToCp(e!)))
  return <WinGraph points={points} classes={moves.map((m) => m.classification)} sans={moves.map((m) => m.san)} current={current} onSelect={onSelect} names={names} />
}

/**
 * "Who's winning" chart: White's win chance after every move (white area = White's share),
 * with rating dots on notable moves and a hover read-out.
 */
export function WinGraph({
  points,
  classes = [],
  sans = [],
  current,
  onSelect,
  names = ['White', 'Black'],
  height = 120,
  header = true,
}: {
  points: number[]
  classes?: (MoveClass | null | undefined)[]
  sans?: string[]
  current?: number
  onSelect?: (ply: number) => void
  names?: [string, string]
  height?: number
  header?: boolean
}) {
  const [hover, setHover] = useState<number | null>(null)
  if (points.length < 2) return null
  const w = 600
  const h = height
  const x = (i: number) => (i / (points.length - 1)) * w
  const y = (v: number) => h - (v / 100) * h
  const line = points.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')
  const pick = (clientX: number, el: Element) => {
    const rect = el.getBoundingClientRect()
    return Math.max(0, Math.min(points.length - 1, Math.round(((clientX - rect.left) / rect.width) * (points.length - 1))))
  }
  const shown = hover ?? current ?? points.length - 1
  const wv = points[shown]
  const notable = (c?: MoveClass | null) => c === 'blunder' || c === 'mistake' || c === 'miss' || c === 'brilliant' || c === 'great' || c === 'inaccuracy'
  return (
    <div className="relative">
      <div className={`mb-1 flex justify-between text-xs font-semibold ${header || hover !== null ? '' : 'invisible h-0'}`}>
        <span className="text-slate-200">⬜ {names[0]} {Math.round(wv)}%</span>
        <span className="text-slate-400">{hover !== null && hover > 0 && sans[hover - 1] ? `${Math.ceil(hover / 2)}${hover % 2 ? '.' : '...'} ${sans[hover - 1]}` : 'Chance to win'}</span>
        <span className="text-slate-200">{Math.round(100 - wv)}% {names[1]} ⬛</span>
      </div>
      <svg
        viewBox={`0 0 ${w} ${h}`}
        className={`w-full overflow-visible rounded-lg ${onSelect ? 'cursor-pointer' : ''}`}
        style={{ height: h, background: '#3a3f47' }}
        preserveAspectRatio="none"
        role="img"
        aria-label={`Win chance graph. ${names[0]} ${Math.round(wv)} percent.`}
        onMouseMove={(e) => setHover(pick(e.clientX, e.currentTarget))}
        onMouseLeave={() => setHover(null)}
        onClick={(e) => onSelect?.(pick(e.clientX, e.currentTarget))}
      >
        <defs>
          <linearGradient id="wg-white" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset="1" stopColor="#d7dce2" />
          </linearGradient>
        </defs>
        <polygon points={`0,${h} ${line} ${w},${h}`} fill="url(#wg-white)" style={{ transition: 'all 0.4s' }} />
        <line x1="0" y1={h / 2} x2={w} y2={h / 2} stroke="#8a929c" strokeDasharray="4 4" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        {current !== undefined && <line x1={x(current)} y1="0" x2={x(current)} y2={h} stroke="var(--a-500)" strokeWidth="2" vectorEffect="non-scaling-stroke" />}
        {hover !== null && <line x1={x(hover)} y1="0" x2={x(hover)} y2={h} stroke="#94a3b8" strokeWidth="1" vectorEffect="non-scaling-stroke" />}
      </svg>
      {/* Dots as HTML so they stay round when the chart stretches. */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0" style={{ height: h }}>
        {classes.map((c, i) =>
          notable(c) ? (
            <span
              key={i}
              className="absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-slate-900"
              style={{ left: `${(x(i + 1) / w) * 100}%`, top: `${(y(points[i + 1]) / h) * 100}%`, background: CLASS_STYLE[c!].bg }}
            />
          ) : null,
        )}
      </div>
    </div>
  )
}

/** Round coloured badge for a move rating (like ★ for best, ?? for a blunder). */
export function MoveBadge({ cls, size = 20 }: { cls: MoveClass; size?: number | string }) {
  const st = CLASS_STYLE[cls]
  return (
    <span
      title={st.label}
      aria-label={st.label}
      className="inline-flex shrink-0 items-center justify-center rounded-full font-extrabold leading-none text-white"
      style={{
        width: size,
        height: size,
        background: st.bg,
        boxShadow: '0 2px 4px rgba(0,0,0,0.35), inset 0 -2px 0 rgba(0,0,0,0.15)',
        fontSize: typeof size === 'number' ? size * 0.5 : 'clamp(8px, 1.6vw, 15px)',
        containerType: 'size',
      }}
    >
      <span style={typeof size === 'number' ? undefined : { fontSize: '55cqh' }}>{st.symbol}</span>
    </span>
  )
}

/** Move list in pairs. `annotations` (optional) adds classification symbols. */
export function MoveList({
  sans,
  current,
  onSelect,
  annotations,
  classes,
}: {
  sans: string[]
  current: number
  onSelect?: (ply: number) => void
  annotations?: AnalyzedMove[]
  /** Ratings per move, as an alternative to `annotations` (live coach). */
  classes?: (MoveClass | null | undefined)[]
}) {
  const rows = []
  for (let i = 0; i < sans.length; i += 2) rows.push(i)
  const cell = (ply: number) => {
    if (ply >= sans.length) return <span />
    const cls = annotations?.[ply]?.classification ?? classes?.[ply] ?? null
    const style = cls ? CLASS_STYLE[cls] : null
    return (
      <button
        onClick={() => onSelect?.(ply + 1)}
        className={`rounded px-2 py-0.5 text-left font-mono text-sm hover:bg-slate-700 ${current === ply + 1 ? 'bg-emerald-600/40' : ''}`}
      >
        {sans[ply]}
        {style && !['good', 'excellent'].includes(cls!) && <span className={`ml-1 text-xs font-bold ${style.color}`}>{style.symbol}</span>}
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
