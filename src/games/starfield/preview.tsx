import { useTicker } from '../../platform/motion'

const R = ['00112', '00112', '03112', '33342', '33444']
const S = [1, 3, 0, 4, 2]
const C = ['#f9a8d4', '#fde047', '#93c5fd', '#86efac', '#c4b5fd']
export default function StarPreview() {
  const n = Math.min(5, useTicker(700) % 9)
  return (
    <div className="tile-3d" style={{ background: 'radial-gradient(120% 90% at 50% 0%, #6d28d9, #1e1b4b 80%)' }}>
      <div className="tile-3d-plane grid grid-cols-5 rounded-lg border-4 border-indigo-950 shadow-2xl" style={{ width: 190 }}>
        {[...R.join('')].map((g, i) => (
          <span key={i} className="flex aspect-square items-center justify-center border border-black/20 text-2xl" style={{ background: C[Number(g)] }}>
            {S[Math.floor(i / 5)] === i % 5 && Math.floor(i / 5) < n && <span className="pop">⭐</span>}
          </span>
        ))}
      </div>
    </div>
  )
}
