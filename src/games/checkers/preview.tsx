import { useTicker } from '../../platform/motion'
import Piece from './Piece'
import { BOARDS } from './prefs'

const POS = [[3, 0], [3, 0], [1, 2], [1, 2], [0, 3]]
export default function CheckersPreview() {
  const t = useTicker(900) % 5
  const [r, c] = POS[t]
  const put = (y: number, x: number) => ({ left: `${x * 25}%`, top: `${y * 25}%` })
  return (
    <div className="tile-3d" style={{ background: 'radial-gradient(120% 90% at 50% 0%, #f87171, #7f1d1d 85%)' }}>
      <div className="tile-3d-plane relative overflow-hidden rounded-lg border-4 border-amber-950 shadow-2xl" style={{ width: 216, height: 216 }}>
        {Array.from({ length: 16 }, (_, i) => <span key={i} className="absolute h-1/4 w-1/4" style={{ ...put(i >> 2, i & 3), background: ((i >> 2) + (i & 3)) % 2 ? BOARDS.walnut.dark : BOARDS.walnut.light }} />)}
        <span className={`absolute h-1/4 w-1/4 p-0.5 transition-opacity duration-300 ${t > 1 ? 'opacity-0' : ''}`} style={put(2, 1)}><Piece p={2} set="redblack" /></span>
        <span className="absolute h-1/4 w-1/4 p-0.5" style={put(0, 1)}><Piece p={2} set="redblack" /></span>
        <span className="absolute h-1/4 w-1/4 p-0.5" style={put(3, 2)}><Piece p={1} set="redblack" /></span>
        <span className="absolute h-1/4 w-1/4 p-0.5 transition-all duration-500" style={put(r, c)}><Piece p={t === 4 ? 3 : 1} set="redblack" /></span>
      </div>
    </div>
  )
}
