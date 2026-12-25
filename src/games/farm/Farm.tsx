import { useEffect, useRef, useState } from 'react'
import { celebrate, formatTime, playSound } from '../../platform/sdk'
import type { FarmScene, FarmState } from './scene'
import './farm.css'

export default function Farm() {
  const host = useRef<HTMLDivElement>(null)
  const scene = useRef<FarmScene | null>(null)
  const [playing, setPlaying] = useState(false)
  const [st, setSt] = useState<FarmState | null>(null)
  const [toast, setToast] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!playing || !host.current) return
    let dead = false
    setLoading(true)
    import('./scene').then(({ FarmScene }) => {
      if (dead || !host.current) return
      const sc = new FarmScene(host.current)
      sc.onState = setSt
      sc.onToast = (t) => {
        setToast(t)
        window.setTimeout(() => setToast(''), 2400)
      }
      scene.current = sc
      setLoading(false)
    })
    return () => {
      dead = true
      scene.current?.dispose()
      scene.current = null
    }
  }, [playing])

  const won = !!st?.won
  useEffect(() => {
    if (won) {
      celebrate(160)
      playSound('win')
    }
  }, [won])

  if (!playing)
    return (
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="farm-hero relative overflow-hidden rounded-3xl p-6 text-white shadow-2xl sm:p-10">
          <div className="relative z-10 max-w-md">
            <span className="rounded-full bg-white/25 px-3 py-1 text-xs font-bold">PREVIEW · demo level</span>
            <h1 className="mt-3 text-4xl font-extrabold sm:text-5xl" style={{ fontFamily: 'var(--font-display)' }}>Mind your Farm</h1>
            <p className="mt-2 text-white/90">Water the field, keep your hens happy, collect their eggs and send the truck to market. Reach 🪙 250 to finish the day.</p>
            <button className="mt-5 rounded-2xl bg-amber-400 px-6 py-3 text-lg font-extrabold text-amber-950 shadow-lg transition hover:scale-105" onClick={() => setPlaying(true)}>🌱 Start the day</button>
          </div>
          <div className="farm-hero-art" aria-hidden>
            <span className="fh-barn">🏡</span>
            <span className="fh-hen h1">🐔</span>
            <span className="fh-hen h2">🐔</span>
            <span className="fh-egg">🥚</span>
            <span className="fh-sun">☀️</span>
            <span className="fh-cloud">☁️</span>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-4">
          {[['💧', 'Tap the field', 'Water from the well grows grass'], ['🐔', 'Hens eat', 'Fed hens lay eggs'], ['🥚', 'Tap eggs', 'They go to the store'], ['🚚', 'Sell', 'The truck brings back coins']].map(([e, a, b]) => (
            <div key={a} className="card text-center">
              <p className="text-3xl">{e}</p>
              <p className="font-bold">{a}</p>
              <p className="text-xs text-slate-400">{b}</p>
            </div>
          ))}
        </div>
      </div>
    )

  const pct = st ? Math.min(100, (st.coins / st.goal) * 100) : 0
  const stars = st ? (st.time < 150 ? 3 : st.time < 240 ? 2 : 1) : 0
  return (
    <div className="farm-wrap">
      <div ref={host} className="farm-stage">
        {loading && <div className="absolute inset-0 grid place-items-center text-white/80">Building the farm…</div>}
        {st && (
          <>
            <div className="farm-hud top">
              <div className="farm-pill gold">🪙 <b>{st.coins}</b></div>
              <div className="farm-goal">
                <div className="flex justify-between text-[11px] font-bold"><span>Goal 🪙{st.goal}</span><span>⏱ {formatTime(st.time * 1000)}</span></div>
                <div className="farm-bar"><i style={{ width: `${pct}%` }} /></div>
              </div>
              <div className="farm-pill blue" title="Water in the well">
                {Array.from({ length: st.maxWater }, (_, i) => <span key={i} className={i < st.water ? '' : 'opacity-25'}>💧</span>)}
              </div>
            </div>
            <div className="farm-hud bottom">
              <button className="farm-btn" onClick={() => scene.current?.buyChicken()}>
                <span className="text-2xl">🐔</span>
                <span>Buy hen<br /><small>🪙30</small></span>
              </button>
              <div className="farm-pill">🐔 {st.chickens}{st.hungry > 0 && <span className="ml-1 text-rose-300">· {st.hungry} hungry!</span>}</div>
              <button className="farm-btn sell" disabled={st.selling} onClick={() => scene.current?.sell()}>
                <span className="text-2xl">🚚</span>
                <span>{st.selling ? 'On the road…' : <>Sell {st.stored} 🥚<br /><small>🪙10 each</small></>}</span>
              </button>
            </div>
          </>
        )}
        {toast && <div className="farm-toast">{toast}</div>}
        {won && st && (
          <div className="farm-win page-in">
            <p className="text-5xl">{'⭐'.repeat(stars)}{'☆'.repeat(3 - stars)}</p>
            <h2 className="mt-2 text-3xl font-extrabold">Day complete!</h2>
            <p className="text-white/85">You earned 🪙{st.coins} in {formatTime(st.time * 1000)}.</p>
            <div className="mt-4 flex justify-center gap-2">
              <button className="rounded-xl bg-amber-400 px-5 py-2 font-bold text-amber-950" onClick={() => { setPlaying(false); window.setTimeout(() => setPlaying(true)) }}>Play again</button>
              <button className="rounded-xl bg-white/20 px-5 py-2 font-bold" onClick={() => setPlaying(false)}>Menu</button>
            </div>
          </div>
        )}
      </div>
      <p className="mt-2 text-center text-xs text-slate-500">Drag to turn the view · scroll or pinch to zoom · tap the field to water it · tap eggs to collect</p>
    </div>
  )
}
