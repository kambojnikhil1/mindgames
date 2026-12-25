// "Download for offline" button in the game bar, with a small popover.
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import type { GameManifest } from '../types'
import { formatBytes, useOfflineGame } from './offline'

export function ProgressRing({ value, size = 18 }: { value: number; size?: number }) {
  const r = size / 2 - 2
  const c = 2 * Math.PI * r
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2.5" />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - Math.max(0.05, value))} style={{ transition: 'stroke-dashoffset .3s' }} />
    </svg>
  )
}

export default function OfflineButton({ game, className }: { game: GameManifest; className: string }) {
  const o = useOfflineGame(game.key)
  const [open, setOpen] = useState(false)
  const btn = useRef<HTMLButtonElement>(null)
  const [pos, setPos] = useState({ top: 0, right: 0 })
  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => !(e.target as HTMLElement).closest('.offline-pop') && setOpen(false)
    const k = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('mousedown', close)
    window.addEventListener('keydown', k)
    return () => {
      window.removeEventListener('mousedown', close)
      window.removeEventListener('keydown', k)
    }
  }, [open])
  if (o.status === 'unsupported' || !o.available) return null
  const busy = o.status === 'downloading' || o.status === 'updating'
  const toggle = () => {
    const r = btn.current?.getBoundingClientRect()
    if (r) setPos({ top: r.bottom + 6, right: Math.max(8, window.innerWidth - r.right) })
    setOpen(!open)
  }
  const label = o.status === 'ready' ? 'Offline' : busy ? `${Math.round(o.progress * 100)}%` : 'Offline'
  return (
    <>
      <button ref={btn} className={`${className} ${o.status === 'ready' ? 'text-emerald-400' : ''}`} onClick={toggle} title="Play offline" aria-label="Play offline" aria-expanded={open}>
        {busy ? <ProgressRing value={o.progress} /> : <span aria-hidden>{o.status === 'ready' ? '✅' : '⬇️'}</span>}
        <span className="hidden md:inline">{label}</span>
      </button>
      {open &&
        createPortal(
          <div className="offline-pop page-in fixed z-50 w-80 rounded-2xl border border-slate-700 bg-slate-900 p-4 shadow-2xl" style={{ top: pos.top, right: pos.right }} role="dialog" aria-label="Play offline">
            <div className="mb-3 flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl text-2xl" style={{ background: `linear-gradient(135deg, ${game.colors[0]}, ${game.colors[1]})` }}>{game.emoji}</span>
              <div>
                <p className="font-bold">{game.name} offline</p>
                <p className="text-xs text-slate-400">{formatBytes(o.bytes)} on this device</p>
              </div>
            </div>
            {o.status === 'ready' ? (
              <>
                <p className="mb-3 rounded-xl bg-emerald-500/10 px-3 py-2 text-sm text-emerald-300">✅ Ready. {game.name} works with no internet, on this device and browser.</p>
                <button className="btn-ghost w-full text-sm" onClick={() => o.remove()}>Remove download</button>
              </>
            ) : busy ? (
              <div>
                <div className="mb-2 h-2 overflow-hidden rounded-full bg-slate-800"><div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${o.progress * 100}%` }} /></div>
                <p className="text-sm text-slate-400">{o.status === 'updating' ? 'Updating to the latest version…' : 'Downloading…'}</p>
              </div>
            ) : (
              <>
                <p className="mb-3 text-sm text-slate-300">Save {game.name} on this device so you can play it on a plane, in the car, or anywhere without internet.</p>
                <button className="btn-primary w-full" onClick={() => o.download()}>⬇️ Download ({formatBytes(o.bytes)})</button>
              </>
            )}
            {o.error && <p className="mt-2 text-sm text-rose-400">{o.error}</p>}
            {game.onlineOnly && <p className="mt-3 text-xs text-slate-500">Still needs internet: {game.onlineOnly}.</p>}
            <p className="mt-2 text-xs text-slate-500">Scores you make offline are sent to the leaderboard when you are back online.</p>
            <Link to="/offline" className="mt-3 block text-center text-sm text-emerald-400 hover:underline" onClick={() => setOpen(false)}>All downloads & install the app →</Link>
          </div>,
          document.body,
        )}
    </>
  )
}
