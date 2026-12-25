import { useTicker } from '../../platform/motion'
import { DISCS } from './prefs'
import './reversi.css'

const F = ['................', '.....ba..ab.....', '.....ba..aaa....', '..b..bb..bba....', '..b..bbb.bbb....']
export default function ReversiPreview() {
  const f = F[1 + (useTicker(1100) % 4)]
  const d = DISCS.classic
  return (
    <div className="tile-3d" style={{ background: 'radial-gradient(120% 90% at 50% 0%, #34d399, #064e3b 80%)' }}>
      <div className="tile-3d-plane grid grid-cols-4 gap-1 rounded-xl bg-emerald-950 p-2 shadow-2xl" style={{ width: 210 }}>
        {[...f].map((c, i) => (
          <span key={i} className="relative aspect-square rounded-sm" style={{ background: '#16a34a', transformStyle: 'preserve-3d' }}>
            {c !== '.' && <span className={`rv-disc ${c === 'b' ? 'b' : ''}`}><span style={{ background: d.a }} /><span style={{ background: d.b }} /></span>}
          </span>
        ))}
      </div>
    </div>
  )
}
