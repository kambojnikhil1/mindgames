// Card thumbnail: a tilted grid filling itself in, with digits floating up.
import { SudokuDemo } from './demo'

export default function SudokuPreview() {
  return (
    <div className="absolute inset-0">
      {['3', '7', '1', '9', '5', '2'].map((d, i) => (
        <span key={i} className="tile-float absolute text-2xl font-extrabold text-white/60" style={{ left: `${6 + i * 16}%`, animationDelay: `${-i * 1.1}s` }}>{d}</span>
      ))}
      <div className="tile-3d">
        <div className="tile-3d-plane w-40 sm:w-44" style={{ filter: 'drop-shadow(0 18px 18px rgba(0,0,0,0.35))' }}>
          <SudokuDemo />
        </div>
      </div>
    </div>
  )
}
