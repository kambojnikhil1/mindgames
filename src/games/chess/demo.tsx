// Auto-playing board for the home page hero.
import { useMemo } from 'react'
import { Chess } from 'chess.js'
import Board from './core/Board'
import { motionOk, useTicker } from '../../platform/motion'

// Paul Morphy's "Opera Game" (Paris, 1858): a famous short attacking game.
const OPERA = 'e4 e5 Nf3 d6 d4 Bg4 dxe5 Bxf3 Qxf3 dxe5 Bc4 Nf6 Qb3 Qe7 Nc3 c6 Bg5 b5 Nxb5 cxb5 Bxb5+ Nbd7 O-O-O Rd8 Rxd7 Rxd7 Rd1 Qe6 Bxd7+ Nxd7 Qb8+ Nxb8 Rd8#'.split(' ')

export function ChessDemo() {
  const t = useTicker(1100)
  const positions = useMemo(() => {
    const c = new Chess()
    const out = [{ fen: c.fen(), last: null as null | { from: string; to: string } }]
    for (const san of OPERA) {
      const m = c.move(san)
      out.push({ fen: c.fen(), last: { from: m.from, to: m.to } })
    }
    return out
  }, [])
  // Play through, hold the final mate for a few beats, then start again.
  const cycle = positions.length + 4
  const i = motionOk() ? Math.min(positions.length - 1, t % cycle) : 22
  const p = positions[i]
  return (
    <div className="pointer-events-none">
      <Board fen={p.fen} lastMove={p.last} resizable={false} />
      <p className="mt-2 text-center text-xs text-slate-400">
        {i === positions.length - 1 ? '♚ Checkmate! Morphy’s Opera Game, Paris 1858' : `Move ${Math.ceil(i / 2) || 1} · the Opera Game, 1858`}
      </p>
    </div>
  )
}

