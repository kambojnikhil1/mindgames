import { useTicker } from '../../platform/motion'

const PIC = ['.oo....oo.', 'opoo..oopo', 'oooooooooo', 'ooooooooo.', 'ookoooookoo'.slice(0, 10), 'oooooooooo', 'owwwkkwwwo', '.owwwwwwo.', '..owwwwo..', '....oo....']
const C: Record<string, string> = { o: '#f97316', p: '#fecaca', k: '#1f2937', w: '#fff7ed' }
export default function PicPreview() {
  const n = (useTicker(160) % 34) * 5
  return (
    <div className="tile-3d" style={{ background: 'radial-gradient(120% 90% at 50% 0%, #f472b6, #831843 85%)' }}>
      <div className="tile-3d-plane grid grid-cols-10 overflow-hidden rounded-lg border-4 border-pink-950 bg-white shadow-2xl" style={{ width: 200 }}>
        {[...PIC.join('')].map((c, i) => {
          const on = (i * 37) % 100 < n
          return <span key={i} className="aspect-square transition-colors duration-300" style={{ background: on ? (C[c] ?? '#fdf2f8') : '#fff', boxShadow: 'inset 0 0 0 .5px #e2e8f0' }} />
        })}
      </div>
    </div>
  )
}
