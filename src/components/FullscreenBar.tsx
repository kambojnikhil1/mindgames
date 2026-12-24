import { useEffect, useState, type RefObject } from 'react'
import ThemePanel from './ThemePanel'

/** Floating buttons on game pages: full screen on/off, and settings while in full screen. */
export default function FullscreenBar({ target }: { target: RefObject<HTMLElement | null> }) {
  const [isFull, setIsFull] = useState(false)
  useEffect(() => {
    const onChange = () => setIsFull(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])
  if (!document.fullscreenEnabled) return null
  const toggle = () => {
    if (document.fullscreenElement) document.exitFullscreen()
    else target.current?.requestFullscreen().catch(() => undefined)
  }
  return (
    <div className="fixed bottom-4 right-4 z-30 flex gap-2">
      {isFull && <ThemePanel />}
      <button
        className="btn-ghost group h-11 rounded-full bg-slate-900/90 px-3 text-lg shadow-lg backdrop-blur"
        onClick={toggle}
        title={isFull ? 'Exit full screen (Esc)' : 'Full screen'}
        aria-label={isFull ? 'Exit full screen' : 'Full screen'}
      >
        {isFull ? '🗗' : '⛶'}
        <span className="hidden text-sm group-hover:inline">{isFull ? 'Exit full screen' : 'Full screen'}</span>
      </button>
    </div>
  )
}
