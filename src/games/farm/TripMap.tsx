// The picture map in the footer while the truck is away: it drives to town, sells, and comes home.
import { useEffect, useRef } from 'react'
import { beast, BEASTS, GOODS, GOOD_KEYS } from './data'
import { MAP_RATIO, ROUTE } from './route'
import type { FarmState } from './scene'

const base = `${import.meta.env.BASE_URL}farm/`
const [GO, BACK] = [0.45, 0.56] // parts of the trip: there, selling, home again

export function TripMap({ st, now, big, onSize }: { st: FarmState; now: () => number; big: boolean; onSize: () => void }) {
  const box = useRef<HTMLButtonElement>(null)
  const land = useRef<HTMLSpanElement>(null)
  const truck = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    let raf = 0
    const draw = () => {
      raf = requestAnimationFrame(draw)
      const k = now()
      if (k < 0 || !box.current || !land.current || !truck.current) return
      const there = k < GO ? k / GO : k < BACK ? 1 : 1 - (k - BACK) / (1 - BACK)
      // Pull away and stop gently.
      const e = there * there * (3 - 2 * there) * 0.35 + there * 0.65
      const at = e * (ROUTE.length - 1)
      const i = Math.min(ROUTE.length - 2, Math.floor(at))
      const [a, b] = [ROUTE[i], ROUTE[i + 1]]
      const f = at - i
      const turn = ((b[2] - a[2] + 540) % 360) - 180
      const heading = a[2] + turn * f + (k >= BACK ? 180 : 0)
      const frame = ((Math.round(heading / 15) % 24) + 24) % 24
      const x = a[0] + (b[0] - a[0]) * f
      const w = box.current.clientWidth
      const full = Math.max(w, box.current.clientHeight * MAP_RATIO)
      // On narrow screens the map slides along with the truck.
      const slide = Math.max(w - full, Math.min(0, w / 2 - (x / 100) * full))
      land.current.style.width = `${full}px`
      land.current.style.transform = `translateX(${slide}px)`
      const moving = k < GO || k >= BACK
      truck.current.style.left = `${x}%`
      truck.current.style.top = `${a[1] + (b[1] - a[1]) * f + (moving ? Math.sin(k * 900) * 0.25 : 0)}%`
      truck.current.style.backgroundPosition = `${(frame % 6) * 20}% ${(Math.floor(frame / 6) * 100) / 3}%`
    }
    draw()
    return () => cancelAnimationFrame(raf)
  }, [now])
  const k = st.trip
  const cargo = [...GOOD_KEYS.filter((g) => st.load[g] > 0).map((g) => `${st.load[g]} ${GOODS[g].icon}`), ...BEASTS.filter((b) => st.cargo[b] > 0).map((b) => `${st.cargo[b]} ${beast(b).icon}`)]
  return (
    <button ref={box} className={`farm-trip ${big ? 'big' : ''}`} onClick={onSize} aria-label={big ? 'Make the map smaller' : 'Make the map bigger'} title={big ? 'Smaller map' : 'Bigger map'}>
      <span ref={land} className="farm-land" style={{ backgroundImage: `url(${base}map.webp)` }}>
        <span className="farm-place" style={{ left: '7%', top: '78%' }}>Your farm</span>
        <span className="farm-place" style={{ left: '90%', top: '76%' }}>Market town</span>
        <i className="farm-cloud" /><i className="farm-cloud two" />
        <span ref={truck} className="farm-van" style={{ backgroundImage: `url(${base}truck-map.webp)` }} />
      </span>
      <span className="farm-trip-note">
        <b>{k < GO ? 'Driving to market' : k < BACK ? 'Selling…' : `Coming home with 🪙 ${st.value}`}</b>
        {k < BACK && <span>{cargo.join('  ')} · 🪙 {st.value}</span>}
      </span>
      <span className="farm-trip-size" aria-hidden>{big ? '⤡' : '⤢'}</span>
    </button>
  )
}
