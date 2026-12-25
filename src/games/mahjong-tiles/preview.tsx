import { useTicker } from '../../platform/motion'
import Face from './Face'
import { TILES } from './prefs'

const T: [number, number, number][] = [[0, 0, 4], [1, 0, 13], [2, 0, 31], [3, 0, 22], [0, 1, 34], [1, 1, 6], [2, 1, 6], [3, 1, 32], [0.5, 0.5, 29], [2.5, 0.5, 9]]
export default function MjPreview() {
  const t = useTicker(900) % 5
  const l = TILES.ivory
  return (
    <div className="tile-3d" style={{ background: 'radial-gradient(120% 90% at 50% 0%, #34d399, #0a2e1f 85%)' }}>
      <div className="tile-3d-plane relative" style={{ width: 232, height: 156 }}>
        {T.map(([x, y, f], i) => {
          const hit = f === 6 && t > 1, top = i > 7
          return <span key={i} className="absolute rounded-md p-1 transition-all duration-500" style={{ width: 54, height: 70, left: x * 57 - (top ? 6 : 0), top: y * 74 - (top ? 6 : 0), background: l.top, opacity: hit && t > 2 ? 0 : 1, transform: hit ? 'translateY(-10px) scale(1.08)' : undefined, zIndex: hit ? 9 : top ? 5 : 1, boxShadow: `${hit ? '0 0 0 3px #facc15,' : ''} 3px 3px 0 ${l.side}, 6px 6px 0 ${l.back}, 9px 11px 9px rgba(0,0,0,.4)` }}><Face f={f} set="classic" /></span>
        })}
      </div>
    </div>
  )
}
