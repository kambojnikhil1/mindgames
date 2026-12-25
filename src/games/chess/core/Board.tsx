import { useChessPrefs } from '../prefs'
import { useId, useMemo, useState, type CSSProperties } from 'react'
import { Chess, type Square } from 'chess.js'
import { Chessboard, defaultPieces } from 'react-chessboard'
import { BOARDS, PIECE_SETS, useTheme } from '../../../lib/theme'
import type { MoveClass } from './analysis'
import { MoveBadge } from './widgets'
import { ResizeHandle } from '../../../platform/stage'

// ---- piece rendering -------------------------------------------------------

const hex = (h: string) => {
  const v = h.replace('#', '')
  const n = parseInt(v.length === 3 ? v.split('').map((c) => c + c).join('') : v, 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
/** Mix a hex colour toward white (t > 0) or black (t < 0). */
const shade = (h: string, t: number) => {
  const target = t > 0 ? 255 : 0
  const out = hex(h).map((c) => Math.round(c + (target - c) * Math.abs(t)))
  return `rgb(${out.join(',')})`
}

type Stops = [string, number, number?][] // colour, offset 0..1, opacity

function pieceStops(style: string, side: 'w' | 'b', base: string): Stops {
  switch (style) {
    case '3d':
      return side === 'w'
        ? [[shade(base, 0.6), 0], [base, 0.45], [shade(base, -0.28), 1]]
        : [[shade(base === '#000000' ? '#3a3a3a' : base, 0.35), 0], [base === '#000000' ? '#1a1a1a' : base, 0.5], [shade(base, -0.55), 1]]
    case 'glass':
      return [[shade(base, 0.7), 0, 0.85], [base === '#000000' ? '#20304a' : base, 0.5, 0.6], [shade(base === '#000000' ? '#20304a' : base, -0.3), 1, 0.75]]
    case 'metal':
      return side === 'w'
        ? [['#ffffff', 0], ['#c3cad2', 0.35], ['#7f8891', 0.55], ['#e3e7eb', 0.8], ['#9aa3ac', 1]]
        : [['#fff3b0', 0], ['#e0a91e', 0.35], ['#8a6200', 0.55], ['#f5cf4a', 0.8], ['#a87a0a', 1]]
    case 'wood':
      return side === 'w' ? [['#fbe7bf', 0], ['#e0b577', 0.55], ['#b98443', 1]] : [['#8f5c34', 0], ['#5c361a', 0.55], ['#2d190a', 1]]
    default:
      return []
  }
}

const PIECE_SHADOW: Record<string, string> = {
  flat: 'none',
  shadow: 'drop-shadow(0 2px 2px rgba(0,0,0,0.35))',
  '3d': 'drop-shadow(0 5px 3px rgba(0,0,0,0.45)) drop-shadow(0 1px 0 rgba(255,255,255,0.15))',
  glass: 'drop-shadow(0 4px 6px rgba(0,0,0,0.3))',
  metal: 'drop-shadow(0 5px 3px rgba(0,0,0,0.5))',
  wood: 'drop-shadow(0 4px 3px rgba(0,0,0,0.45))',
}

export interface BoardArrow {
  from: string
  to: string
  color?: string
}

interface BoardProps {
  fen: string
  orientation?: 'white' | 'black'
  /** Which side the user may move; null = board is read-only. */
  movableColor?: 'w' | 'b' | 'both' | null
  lastMove?: { from: string; to: string } | null
  arrows?: BoardArrow[]
  /** Extra squares to highlight in blue (e.g. puzzle hints). */
  highlight?: string[]
  /** Return true if the move was accepted. */
  onMove?: (move: { from: string; to: string; promotion?: string }) => boolean
  /** Move-rating badge shown on a square (e.g. the last move's destination). */
  badge?: { square: string; cls: MoveClass } | null
  /** Show the drag-to-resize grip (only inside a resizable game page). */
  resizable?: boolean
}

const PROMO_PIECES = ['q', 'r', 'b', 'n'] as const
const PROMO_ICON: Record<string, string> = { q: '♛', r: '♜', b: '♝', n: '♞' }

export default function Board({ fen, orientation = 'white', movableColor = null, lastMove, arrows = [], highlight = [], onMove, badge, resizable = true }: BoardProps) {
  const [selected, setSelected] = useState<Square | null>(null)
  const [pendingPromo, setPendingPromo] = useState<{ from: Square; to: Square } | null>(null)
  const [prevFen, setPrevFen] = useState(fen)
  if (prevFen !== fen) {
    // Position changed (a move was played or the game was reset): drop any selection.
    setPrevFen(fen)
    setSelected(null)
    setPendingPromo(null)
  }

  const { prefs } = useTheme()
  const [chessPrefs] = useChessPrefs()
  const look = BOARDS[prefs.board] ?? BOARDS.classic
  const pieceSet = PIECE_SETS[prefs.pieces] ?? PIECE_SETS.classic
  const style = prefs.pieceStyle ?? 'shadow'
  const gid = useId().replace(/:/g, '')
  const white = pieceSet.white ?? '#ffffff'
  const black = pieceSet.black ?? '#000000'
  const stops = useMemo(() => ({ w: pieceStops(style, 'w', white), b: pieceStops(style, 'b', black) }), [style, white, black])

  const pieces = useMemo(() => {
    const custom = style !== 'shadow' || pieceSet.white || pieceSet.black
    if (!custom) return undefined
    const out: typeof defaultPieces = {}
    for (const [key, render] of Object.entries(defaultPieces)) {
      const side = key[0] as 'w' | 'b'
      const color = side === 'w' ? white : black
      const fill = stops[side].length ? `url(#${gid}-${side})` : style === 'neon' ? (side === 'w' ? shade(white, 0.2) : '#14081f') : color
      const filter =
        style === 'neon' ? `drop-shadow(0 0 3px ${side === 'w' ? '#f0abfc' : '#67e8f9'}) drop-shadow(0 0 8px ${side === 'w' ? '#c026d3' : '#0891b2'})` : PIECE_SHADOW[style] ?? PIECE_SHADOW.shadow
      out[key] = (props) => render({ ...props, fill, svgStyle: { ...props?.svgStyle, filter, ...(style === 'neon' && side === 'b' ? { stroke: '#67e8f9' } : {}) } })
    }
    return out
  }, [style, pieceSet, white, black, stops, gid])

  const chess = useMemo(() => new Chess(fen), [fen])
  const turn = chess.turn()
  const canMove = movableColor !== null && (movableColor === 'both' || movableColor === turn)

  const legalTargets = useMemo(() => {
    if (!selected) return []
    return chess.moves({ square: selected, verbose: true })
  }, [chess, selected])

  const isPromotion = (from: Square, to: Square) => {
    const p = chess.get(from)
    return p?.type === 'p' && (to[1] === '8' || to[1] === '1')
  }

  const tryMove = (from: Square, to: Square): boolean => {
    if (!canMove || !onMove) return false
    const legal = chess.moves({ square: from, verbose: true }).some((m) => m.to === to)
    if (!legal) return false
    if (isPromotion(from, to)) {
      setPendingPromo({ from, to })
      return false
    }
    setSelected(null)
    return onMove({ from, to })
  }

  const onSquareClick = (square: Square) => {
    if (!canMove) return
    if (selected && selected !== square && tryMove(selected, square)) return
    if (selected && legalTargets.some((m) => m.to === square)) return // promotion pending
    const piece = chess.get(square)
    setSelected(piece && piece.color === turn ? square : null)
  }

  const squareStyles: Record<string, CSSProperties> = {}
  if (lastMove) {
    squareStyles[lastMove.from] = { boxShadow: 'inset 0 0 0 999px rgba(250, 204, 21, 0.35)' }
    squareStyles[lastMove.to] = { boxShadow: 'inset 0 0 0 999px rgba(250, 204, 21, 0.45)' }
  }
  if (chess.inCheck()) {
    const king = chess
      .board()
      .flat()
      .find((p) => p && p.type === 'k' && p.color === turn)
    if (king) squareStyles[king.square] = { background: 'radial-gradient(circle, rgba(239,68,68,0.9) 0%, rgba(239,68,68,0.3) 60%, transparent 75%)' }
  }
  for (const sq of highlight) squareStyles[sq] = { boxShadow: 'inset 0 0 0 999px rgba(59, 130, 246, 0.55)' }
  if (selected) {
    squareStyles[selected] = { ...squareStyles[selected], boxShadow: 'inset 0 0 0 999px color-mix(in oklab, var(--a-400) 55%, transparent)' }
    for (const m of chessPrefs.showLegal ? legalTargets : []) {
      squareStyles[m.to] = {
        ...squareStyles[m.to],
        // Drawn on the overlay div, so the square's own material shows through around the dot.
        backgroundImage: m.captured
          ? 'radial-gradient(circle, transparent 58%, color-mix(in oklab, var(--a-500) 80%, transparent) 60%, color-mix(in oklab, var(--a-500) 80%, transparent) 70%, transparent 72%)'
          : 'radial-gradient(circle, color-mix(in oklab, var(--a-500) 80%, transparent) 20%, transparent 22%)',
      }
    }
  }

  const squareBase = (bg: string): CSSProperties => ({
    background: bg.endsWith(' fixed') ? bg.slice(0, -6) : bg,
    ...(bg.endsWith(' fixed') ? { backgroundAttachment: 'fixed' } : {}),
    ...(look.animate ? { backgroundSize: '200% 200%', animation: look.animate } : {}),
  })
  const [inkDark, inkLight] = look.ink ?? [look.dark, look.light]
  const framed = !!look.frame

  return (
    <div className="relative w-full select-none" style={prefs.boardTilt ? { perspective: '1100px' } : undefined}>
      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
        <defs>
          {(['w', 'b'] as const).map((side) => (
            <linearGradient key={side} id={`${gid}-${side}`} x1="0" y1="0" x2="0.35" y2="1">
              {stops[side].map(([c, off, op], i) => (
                <stop key={i} offset={off} stopColor={c} stopOpacity={op ?? 1} />
              ))}
            </linearGradient>
          ))}
        </defs>
      </svg>
      <div
        style={{
          ...(framed ? { background: look.frame, padding: '2.2%', borderRadius: 16, boxShadow: '0 18px 40px -12px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,255,255,0.2)' } : {}),
          ...(prefs.boardTilt ? { transform: 'rotateX(22deg)', transformOrigin: '50% 100%', transition: 'transform 0.4s' } : {}),
          ...(prefs.board === 'glass' ? { backdropFilter: 'blur(8px)' } : {}),
        }}
      >
      <Chessboard
        options={{
          position: fen,
          boardOrientation: orientation,
          allowDragging: canMove,
          canDragPiece: ({ piece }) => canMove && piece.pieceType[0] === turn,
          onPieceDrag: ({ square }) => setSelected(square as Square | null),
          onPieceDrop: ({ sourceSquare, targetSquare }) =>
            targetSquare ? tryMove(sourceSquare as Square, targetSquare as Square) : false,
          onSquareClick: ({ square }) => onSquareClick(square as Square),
          squareStyles,
          arrows: arrows.map((a) => ({ startSquare: a.from, endSquare: a.to, color: a.color ?? 'rgba(16,185,129,0.85)' })),
          darkSquareStyle: squareBase(look.dark),
          lightSquareStyle: squareBase(look.light),
          darkSquareNotationStyle: { color: inkLight, fontWeight: 700 },
          lightSquareNotationStyle: { color: inkDark, fontWeight: 700 },
          squareRenderer: ({ square, children }) => (
            // A custom renderer replaces the library's own square div, so apply the highlights here.
            <div style={{ position: 'relative', width: '100%', height: '100%', ...squareStyles[square] }}>
              {children}
              {badge && badge.square === square && (
                <span key={`${badge.square}-${badge.cls}`} className="pop pointer-events-none absolute -right-[12%] -top-[12%] z-10" style={{ width: '46%', height: '46%' }}>
                  <MoveBadge cls={badge.cls} size="100%" />
                </span>
              )}
            </div>
          ),
          showNotation: prefs.coords,
          ...(pieces ? { pieces } : {}),
          animationDurationInMs: chessPrefs.animationMs,
          boardStyle: framed
            ? { borderRadius: '8px', overflow: 'visible', boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.25)' }
            : {
                borderRadius: '12px',
                overflow: 'visible',
                boxShadow: '0 14px 36px -10px rgba(0,0,0,0.45), 0 0 0 3px color-mix(in oklab, var(--a-500) 35%, transparent)',
              },
        }}
      />
      </div>
      {resizable && <ResizeHandle />}
      {pendingPromo && (
        <div className="absolute inset-0 z-10 flex items-center justify-center rounded-[10px] bg-black/60">
          <div className="card flex flex-col items-center gap-3">
            <p className="text-sm text-slate-300">Promote to</p>
            <div className="flex gap-2">
              {PROMO_PIECES.map((p) => (
                <button
                  key={p}
                  className="btn-ghost h-14 w-14 text-3xl"
                  onClick={() => {
                    const { from, to } = pendingPromo
                    setPendingPromo(null)
                    setSelected(null)
                    onMove?.({ from, to, promotion: p })
                  }}
                >
                  {PROMO_ICON[p]}
                </button>
              ))}
            </div>
            <button className="text-xs text-slate-400 hover:text-slate-200" onClick={() => setPendingPromo(null)}>
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
