import { useTicker } from '../../platform/motion'
import Car from './Car'

const TXT = 'ready set type'
export default function TypePreview() {
  const n = useTicker(260) % (TXT.length + 5)
  return (
    <div className="absolute inset-0 overflow-hidden" style={{ background: 'linear-gradient(#7dd3fc,#e0f2fe 34%,#65a30d 34%,#374151 40%)' }}>
      <p className="absolute inset-x-0 top-[9%] text-center font-mono text-2xl font-bold text-slate-700">{[...TXT].map((c, i) => <span key={i} style={{ color: i < n ? '#059669' : undefined }}>{c}</span>)}</p>
      {[['#ef4444', 1, 46], ['#0ea5e9', 0.75, 64]].map(([c, k, top]) => <span key={c} className="absolute w-24 transition-all duration-300" style={{ top: `${top}%`, left: `${4 + Math.min(1, n / TXT.length) * (k as number) * 62}%` }}><Car color={c as string} moving /></span>)}
      <span className="absolute bottom-0 right-0 top-[40%] w-5" style={{ background: 'repeating-conic-gradient(#fff 0 25%,#111 0 50%) 0 0/10px 10px' }} />
    </div>
  )
}
