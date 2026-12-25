import { useTicker } from '../../platform/motion'
import { LOOKS } from './prefs'

const G = '0110100101101001'
const ORDER = [5, 10, 0, 15, 3, 12, 6, 9, 1, 14, 2, 13, 4, 11, 7, 8]
export default function BinaryPreview() {
  const n = 4 + (useTicker(450) % 17)
  const l = LOOKS.sunmoon
  return (
    <div className="tile-3d" style={{ background: 'radial-gradient(120% 90% at 50% 0%, #818cf8, #1e1b4b 85%)' }}>
      <div className="tile-3d-plane grid grid-cols-4 gap-1.5 rounded-2xl bg-slate-950/70 p-2 shadow-2xl" style={{ width: 206 }}>
        {[...G].map((v, i) => <span key={i} className="flex aspect-square items-center justify-center rounded-lg bg-slate-800 text-2xl">{ORDER.indexOf(i) < n && <span className="pop flex h-full w-full items-center justify-center rounded-lg" style={{ background: l.bg[Number(v)] }}>{l.s[Number(v)]}</span>}</span>)}
      </div>
    </div>
  )
}
