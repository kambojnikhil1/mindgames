import { useMemo, useState, type CSSProperties } from 'react'
import { Chess, type Square } from 'chess.js'
import { Chessboard } from 'react-chessboard'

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
}

const PROMO_PIECES = ['q', 'r', 'b', 'n'] as const
const PROMO_ICON: Record<string, string> = { q: '♛', r: '♜', b: '♝', n: '♞' }

export default function Board({ fen, orientation = 'white', movableColor = null, lastMove, arrows = [], highlight = [], onMove }: BoardProps) {
  const [selected, setSelected] = useState<Square | null>(null)
  const [pendingPromo, setPendingPromo] = useState<{ from: Square; to: Square } | null>(null)
  const [prevFen, setPrevFen] = useState(fen)
  if (prevFen !== fen) {
    // Position changed (a move was played or the game was reset): drop any selection.
    setPrevFen(fen)
    setSelected(null)
    setPendingPromo(null)
  }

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
    squareStyles[lastMove.from] = { background: 'rgba(250, 204, 21, 0.35)' }
    squareStyles[lastMove.to] = { background: 'rgba(250, 204, 21, 0.45)' }
  }
  if (chess.inCheck()) {
    const king = chess
      .board()
      .flat()
      .find((p) => p && p.type === 'k' && p.color === turn)
    if (king) squareStyles[king.square] = { background: 'radial-gradient(circle, rgba(239,68,68,0.9) 0%, rgba(239,68,68,0.3) 60%, transparent 75%)' }
  }
  for (const sq of highlight) squareStyles[sq] = { background: 'rgba(59, 130, 246, 0.55)' }
  if (selected) {
    squareStyles[selected] = { ...squareStyles[selected], background: 'rgba(16, 185, 129, 0.45)' }
    for (const m of legalTargets) {
      squareStyles[m.to] = {
        ...squareStyles[m.to],
        background: m.captured
          ? 'radial-gradient(circle, transparent 55%, rgba(16,185,129,0.6) 56%)'
          : 'radial-gradient(circle, rgba(16,185,129,0.6) 22%, transparent 24%)',
      }
    }
  }

  return (
    <div className="relative w-full select-none">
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
          darkSquareStyle: { backgroundColor: '#769656' },
          lightSquareStyle: { backgroundColor: '#eeeed2' },
          animationDurationInMs: 180,
          boardStyle: { borderRadius: '10px', overflow: 'hidden', boxShadow: '0 10px 30px rgba(0,0,0,0.4)' },
        }}
      />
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
