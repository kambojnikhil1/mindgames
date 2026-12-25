import { useTicker } from '../../platform/motion'
import TileView from './TileView'

const F: [number, number, number, number][][] = [ // id, value, row, col
  [[1, 512, 2, 0], [2, 512, 2, 1], [3, 64, 1, 0], [4, 8, 0, 2], [5, 32, 2, 2]],
  [[1, 1024, 2, 0], [2, 1024, 2, 0], [3, 64, 1, 0], [4, 8, 0, 0], [5, 32, 2, 1], [6, 1024, 1, 2]],
  [[1, 2048, 2, 0], [3, 64, 1, 0], [4, 8, 0, 0], [5, 32, 2, 1], [7, 4, 0, 2]],
]
export default function MergePreview() {
  const f = F[useTicker(1300) % 3]
  return (
    <div className="tile-3d" style={{ background: 'radial-gradient(120% 90% at 50% 0%, #fdba74, #9a3412 85%)' }}>
      <div className="tile-3d-plane relative rounded-2xl bg-orange-950/80 shadow-2xl" style={{ width: 204, height: 204 }}>
        {f.map(([id, v, r, c]) => <span key={id} className="absolute h-1/3 w-1/3 p-1.5 transition-all duration-300" style={{ left: `${c * 33.3}%`, top: `${r * 33.3}%` }}><TileView v={v} skin="gems" /></span>)}
      </div>
    </div>
  )
}
