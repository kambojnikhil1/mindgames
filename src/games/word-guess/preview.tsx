import { useTicker } from '../../platform/motion'
import './word.css'

const ROWS: [string, string][] = [['PLANT', 'mnmmm'], ['LIGHT', 'hmmmm'], ['LEMON', 'hhhhh']]
const CLS = { h: 'hit', n: 'near', m: 'miss' } as const
export default function WordPreview() {
  const t = useTicker(1300) % 5
  const n = t === 0 ? 1 : Math.min(3, t)
  return (
    <div className="wg wg-glossy absolute inset-0 flex items-center justify-center" style={{ background: 'radial-gradient(120% 90% at 50% 0%, #34d399, #064e3b 80%)', ['--tile' as string]: '44px' }}>
      <div className="grid w-[62%] -translate-y-2 -rotate-3 gap-1.5">
        {ROWS.map(([w, m], r) => (
          <div key={w} className="grid grid-cols-5 gap-1.5">
            {[...w].map((c, i) => <span key={`${i}-${r < n}`} className={`wg-tile !text-xl ${r < n ? `show ${CLS[m[i] as 'h']}` : ''}`} style={{ ['--i' as string]: i }}>{r < n ? c : ''}</span>)}
          </div>
        ))}
      </div>
    </div>
  )
}
