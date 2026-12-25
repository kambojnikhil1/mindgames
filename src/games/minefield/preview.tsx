import { useTicker } from '../../platform/motion'
import { NUM, SKINS } from './prefs'

const N = '0001100012100fs310012fs3000123f'.slice(0, 25)
export default function MinePreview() {
  const t = useTicker(600) % 9
  const s = SKINS.garden
  return (
    <div className="tile-3d" style={{ background: 'radial-gradient(120% 90% at 50% 0%, #bae6fd, #15803d 85%)' }}>
      <div className="tile-3d-plane grid grid-cols-5 overflow-hidden rounded-xl shadow-2xl" style={{ width: 210 }}>
        {[...N].map((c, i) => {
          const danger = c === 'f' || c === 's', on = Math.floor(i / 5) + (i % 5) < t + 1
          return <span key={i} className="flex aspect-square items-center justify-center text-xl font-extrabold" style={{ background: on && !danger ? s.open[i % 2] : s.cover[i % 2], color: NUM[Number(c)] ?? undefined }}>{on ? (danger ? <span className="pop">{t > 7 ? s.mine : s.flag}</span> : c === '0' ? '' : c) : ''}</span>
        })}
      </div>
    </div>
  )
}
