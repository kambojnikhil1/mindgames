import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { celebrate, formatTime, playSound, useGameSettings } from '../../platform/sdk'
import type { FarmScene, FarmState } from './scene'
import { FARM_DEFAULTS, type FarmPrefs } from './prefs'
import './farm.css'

const QUALITY: [FarmPrefs['quality'], string][] = [['auto', 'Auto'], ['high', 'High'], ['medium', 'Medium'], ['low', 'Low']]

export default function Farm() {
  const host = useRef<HTMLDivElement>(null)
  const scene = useRef<FarmScene | null>(null)
  const [prefs, setPrefs] = useGameSettings('farm', FARM_DEFAULTS)
  const [playing, setPlaying] = useState(false)
  const [round, setRound] = useState(0)
  const [st, setSt] = useState<FarmState | null>(null)
  const [toast, setToast] = useState('')
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState(false)
  const [menu, setMenu] = useState(false)
  const [isFull, setIsFull] = useState(false)

  useEffect(() => {
    const on = () => setIsFull(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', on)
    return () => document.removeEventListener('fullscreenchange', on)
  }, [])

  // The game covers the whole page: stop the page behind it from scrolling.
  useEffect(() => {
    if (!playing) return
    const old = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
    return () => {
      document.documentElement.style.overflow = old
    }
  }, [playing])

  useEffect(() => {
    if (!playing || !host.current) return
    let dead = false
    let timer = 0
    let mine: FarmScene | null = null
    import('./scene')
      .then(({ FarmScene }) => {
        if (dead || !host.current) return
        mine = new FarmScene(host.current, prefs.quality)
        scene.current = mine
        mine.onState = setSt
        mine.onToast = (t) => {
          setToast(t)
          window.clearTimeout(timer)
          timer = window.setTimeout(() => setToast(''), 2400)
        }
        return mine.load((p) => !dead && setProgress(p))
      })
      .then(() => !dead && setProgress(1))
      .catch((e) => {
        console.error(e)
        if (!dead) setError(true)
      })
    return () => {
      dead = true
      window.clearTimeout(timer)
      mine?.dispose()
      scene.current = null
    }
  }, [playing, round, prefs.quality])

  const won = !!st?.won
  useEffect(() => {
    if (won) {
      celebrate(160)
      playSound('win')
    }
  }, [won])

  useEffect(() => {
    scene.current?.setPaused(menu)
  }, [menu])

  const goFull = () => document.documentElement.requestFullscreen?.().catch(() => undefined)
  const reset = () => {
    setSt(null)
    setToast('')
    setError(false)
    setProgress(0)
    setMenu(false)
  }
  const start = () => {
    reset()
    setPlaying(true)
    goFull()
  }
  const again = () => {
    reset()
    setRound((r) => r + 1)
  }
  const quit = () => {
    reset()
    setPlaying(false)
    if (document.fullscreenElement) document.exitFullscreen().catch(() => undefined)
  }

  if (!playing)
    return (
      <div className="mx-auto max-w-4xl space-y-6">
        <div style={{ backgroundImage: `linear-gradient(90deg, rgba(20,26,10,.78), rgba(20,26,10,.35) 55%, transparent), url(${import.meta.env.BASE_URL}farm/cover.webp)` }} className="farm-hero relative overflow-hidden rounded-3xl p-6 text-white shadow-2xl sm:p-10">
          <div className="relative z-10 max-w-md">
            <span className="rounded-full bg-white/25 px-3 py-1 text-xs font-bold">PREVIEW · demo level</span>
            <h1 className="mt-3 text-4xl font-extrabold sm:text-5xl" style={{ fontFamily: 'var(--font-display)' }}>Mind your Farm</h1>
            <p className="mt-2 text-white/90">Water the field, keep your hens happy, collect their eggs and send the truck to market. Reach 🪙 250 to finish the day.</p>
            <button className="mt-5 rounded-2xl bg-amber-400 px-6 py-3 text-lg font-extrabold text-amber-950 shadow-lg transition hover:scale-105" onClick={start}>🌱 Start the day</button>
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
  const ready = progress >= 1 && !!st
  return createPortal(
    <div className="farm-full" role="application" aria-label="Mind your Farm">
      <div ref={host} className="farm-canvas" />
      {!ready && (
        <div className="farm-loading">
          <p className="text-3xl font-extrabold" style={{ fontFamily: 'var(--font-display)' }}>Mind your Farm</p>
          {error ? (
            <>
              <p>The farm could not be loaded. Check your connection and try again.</p>
              <div className="flex gap-2"><button className="farm-btn" onClick={again}>Try again</button><button className="farm-btn plain" onClick={quit}>Leave</button></div>
            </>
          ) : (
            <>
              <div className="farm-bar w-64"><i style={{ width: `${Math.max(4, progress * 100)}%` }} /></div>
              <p className="text-sm text-white/80">Waking up the animals…</p>
            </>
          )}
        </div>
      )}
      {ready && (
        <>
          <div className="farm-hud top">
            <button className="farm-icon" onClick={() => setMenu(true)} aria-label="Menu" title="Menu">☰</button>
            <div className="farm-pill">🪙 <b>{st.coins}</b><span className="opacity-70">/ {st.goal}</span><span className="farm-bar w-16 sm:w-32"><i style={{ width: `${pct}%` }} /></span></div>
            <div className="farm-pill">⏱ {formatTime(st.time * 1000)}</div>
            <div className="farm-pill" title="Water in the well">💧 {st.water}<span className="opacity-70">/ {st.maxWater}</span></div>
            <div className="farm-pill">🐔 {st.chickens}{st.hungry > 0 && <span className="text-amber-300">{st.hungry} hungry</span>}</div>
          </div>
          <div className="farm-zoom">
            <button className="farm-icon" onClick={() => scene.current?.zoom(0.8)} aria-label="Zoom in">+</button>
            <button className="farm-icon" onClick={() => scene.current?.zoom(1.25)} aria-label="Zoom out">−</button>
          </div>
          <div className="farm-hud bottom">
            <button className="farm-btn" onClick={() => scene.current?.buyChicken()}>🐔 <span>Buy hen<small>🪙 30</small></span></button>
            <button className="farm-btn sell" disabled={st.selling || !st.stored} onClick={() => scene.current?.sell()}>
              🚚 <span>{st.selling ? 'At the market…' : `Sell ${st.stored} ${st.stored === 1 ? 'egg' : 'eggs'}`}<small>🪙 10 each</small></span>
            </button>
          </div>
        </>
      )}
      {toast && !menu && <div className="farm-toast" role="status">{toast}</div>}
      {menu && (
        <div className="farm-shade" onClick={() => setMenu(false)}>
          <div className="farm-panel" role="dialog" aria-label="Menu" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-2xl font-extrabold">Paused</h2>
            <ul className="list-disc space-y-1 pl-5 text-left text-sm text-white/85">
              <li>Tap the field to water it. Grass grows there.</li>
              <li>Hens eat grass and lay eggs. Tap eggs to collect them.</li>
              <li>Sell eggs with the truck and buy more hens.</li>
              <li>Drag to turn, scroll or pinch to zoom, right-drag or two fingers to move.</li>
            </ul>
            <div>
              <p className="mb-1 text-left text-sm font-semibold">Graphics <span className="font-normal text-white/60">(changing this restarts the day)</span></p>
              <div className="grid grid-cols-4 gap-1.5">
                {QUALITY.map(([k, l]) => <button key={k} className={`farm-chip ${prefs.quality === k ? 'on' : ''}`} onClick={() => { if (k !== prefs.quality) { reset(); setPrefs({ quality: k }) } }}>{l}</button>)}
              </div>
            </div>
            <button className="farm-btn w-full justify-center" onClick={() => setMenu(false)}>Resume</button>
            <div className="grid grid-cols-2 gap-2">
              {document.fullscreenEnabled && <button className="farm-btn plain justify-center" onClick={() => (isFull ? document.exitFullscreen() : goFull())}>{isFull ? 'Exit full screen' : 'Full screen'}</button>}
              <button className="farm-btn plain justify-center" onClick={quit}>Leave farm</button>
            </div>
          </div>
        </div>
      )}
      {won && st && !menu && (
        <div className="farm-shade">
          <div className="farm-panel" role="dialog" aria-label="Day complete">
            <p className="text-5xl">{'⭐'.repeat(stars)}{'☆'.repeat(3 - stars)}</p>
            <h2 className="text-3xl font-extrabold">Day complete!</h2>
            <p className="text-white/85">You earned 🪙{st.coins} in {formatTime(st.time * 1000)}.</p>
            <button className="farm-btn w-full justify-center" onClick={again}>Play again</button>
            <button className="farm-btn plain w-full justify-center" onClick={quit}>Leave farm</button>
          </div>
        </div>
      )}
    </div>,
    document.body,
  )
}
