import { useTicker } from '../../platform/motion'

const Q = [['7 × 8', '56'], ['45 + 38', '83'], ['81 ÷ 9', '9'], ['12²', '144']]
export default function MathPreview() {
  const t = useTicker(800)
  const [q, a] = Q[Math.floor(t / 2) % 4]
  return (
    <div className="absolute inset-0 overflow-hidden" style={{ background: 'linear-gradient(#0b1030,#3b1d6e 70%,#7c3aed)' }}>
      {Array.from({ length: 12 }, (_, i) => <span key={i} className="absolute h-1 w-1 rounded-full bg-white" style={{ left: `${(i * 41) % 100}%`, top: `${(i * 29) % 80}%`, opacity: 0.3 + (i % 4) * 0.2 }} />)}
      <div className="absolute inset-x-0 top-[24%] text-center text-white">
        <p key={q} className="pop text-4xl font-extrabold drop-shadow-lg">{q}</p>
        <p className="mt-1 h-10 text-3xl font-extrabold text-amber-300">{t % 2 ? <span className="pop inline-block">= {a}</span> : ''}</p>
      </div>
      <span className="absolute bottom-[28%] text-4xl transition-all duration-700" style={{ left: `${6 + (t % 8) * 10}%` }}><span className="inline-block rotate-45">🚀</span></span>
    </div>
  )
}
