// Resizable play area. A game opts in with `resizable` in its manifest; GameShell then
// sets the CSS variable --board-w on the stage and shows a size control in the game bar.
// Pages lay out with the `stage-grid` / `stage-board` classes (see index.css) and put a
// <ResizeHandle /> inside the board's (position: relative) box for drag-to-resize.
import { createContext, useContext, useEffect, useRef, useState, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { useGameSettings } from './gameSettings'
import type { GameManifest } from './types'

export type StageSize = number | 'fit'

interface StageCtx {
  size: StageSize
  set: (s: StageSize) => void
  min: number
  max: number
  def: number
  stage: RefObject<HTMLDivElement | null>
}

const Ctx = createContext<StageCtx | null>(null)
export const StageProvider = Ctx.Provider
// eslint-disable-next-line react-refresh/only-export-components
export const useStage = () => useContext(Ctx)

/** CSS value for --board-w. */
// eslint-disable-next-line react-refresh/only-export-components
export const stageVar = (s: StageSize) => (s === 'fit' ? 'max(320px, calc(100dvh - 230px))' : `${s}px`)

// eslint-disable-next-line react-refresh/only-export-components
export function useStageState(game: GameManifest, stage: RefObject<HTMLDivElement | null>): StageCtx | null {
  const r = game.resizable
  const [s, setS] = useGameSettings<{ stageSize: StageSize }>(game.key, { stageSize: r?.default ?? 560 })
  if (!r) return null
  const min = r.min ?? 280
  const max = r.max ?? 1100
  return { size: s.stageSize, set: (v) => setS({ stageSize: v }), min, max, def: r.default, stage }
}

/** Corner grip: drag to make the board bigger or smaller. */
export function ResizeHandle() {
  const ctx = useStage()
  const [drag, setDrag] = useState(false)
  if (!ctx) return null
  const onDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault()
    e.stopPropagation()
    const box = (e.currentTarget.closest('.stage-board') ?? e.currentTarget.parentElement) as HTMLElement
    const startW = box.getBoundingClientRect().width
    const x0 = e.clientX
    const y0 = e.clientY
    let w = startW
    setDrag(true)
    const move = (ev: PointerEvent) => {
      const d = Math.max(ev.clientX - x0, ev.clientY - y0)
      w = Math.round(Math.min(ctx.max, Math.max(ctx.min, startW + d)))
      ctx.stage.current?.style.setProperty('--board-w', `${w}px`)
    }
    const up = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      setDrag(false)
      ctx.set(w)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }
  return (
    <button
      onPointerDown={onDown}
      onDoubleClick={() => ctx.set(ctx.def)}
      className={`resize-grip ${drag ? 'is-dragging' : ''}`}
      title="Drag to resize · double-click to reset"
      aria-label="Resize the board"
    >
      <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden>
        <path d="M15 5 5 15M15 10l-5 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
    </button>
  )
}

const PRESETS: [string, number][] = [['S', 0.75], ['M', 1], ['L', 1.3], ['XL', 1.6]]

/** Size control for the game bar: presets, a slider and Fit to screen. */
export function SizeControl({ className }: { className: string }) {
  const ctx = useStage()
  const [open, setOpen] = useState(false)
  const btn = useRef<HTMLButtonElement>(null)
  const [pos, setPos] = useState({ top: 0, right: 0 })
  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => !(e.target as HTMLElement).closest('.size-pop') && setOpen(false)
    const k = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('mousedown', close)
    window.addEventListener('keydown', k)
    return () => {
      window.removeEventListener('mousedown', close)
      window.removeEventListener('keydown', k)
    }
  }, [open])
  if (!ctx) return null
  const px = ctx.size === 'fit' ? null : ctx.size
  const step = (d: number) => {
    const cur = px ?? ctx.stage.current?.querySelector('.stage-board')?.getBoundingClientRect().width ?? ctx.def
    ctx.set(Math.round(Math.min(ctx.max, Math.max(ctx.min, cur + d))))
  }
  const toggle = () => {
    const r = btn.current?.getBoundingClientRect()
    if (r) setPos({ top: r.bottom + 6, right: Math.max(8, window.innerWidth - r.right) })
    setOpen(!open)
  }
  const chip = (on: boolean) => `rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${on ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300' : 'border-slate-700 text-slate-300 hover:border-slate-500'}`
  return (
    <>
      <button className={className} onClick={() => step(-60)} title="Smaller board" aria-label="Smaller board">−</button>
      <button ref={btn} className={className} onClick={toggle} title="Board size" aria-label="Board size" aria-expanded={open}>
        ⤢<span className="hidden md:inline">Size</span>
      </button>
      <button className={className} onClick={() => step(60)} title="Bigger board" aria-label="Bigger board">+</button>
      {open &&
        createPortal(
          <div className="size-pop page-in fixed z-50 w-72 rounded-2xl border border-slate-700 bg-slate-900 p-4 shadow-2xl" style={{ top: pos.top, right: pos.right }} role="dialog" aria-label="Board size">
            <p className="mb-2 text-sm font-semibold">Board size</p>
            <div className="mb-3 grid grid-cols-5 gap-1.5">
              {PRESETS.map(([l, f]) => {
                const v = Math.round(ctx.def * f)
                return <button key={l} className={chip(px === v)} onClick={() => ctx.set(Math.min(ctx.max, v))}>{l}</button>
              })}
              <button className={chip(ctx.size === 'fit')} onClick={() => ctx.set('fit')} title="As big as the screen allows">Fit</button>
            </div>
            <input
              type="range"
              min={ctx.min}
              max={ctx.max}
              step={10}
              value={px ?? ctx.def}
              onChange={(e) => ctx.set(Number(e.target.value))}
              className="w-full accent-emerald-500"
              aria-label="Board width"
            />
            <div className="mt-1 flex justify-between text-xs text-slate-500">
              <span>{ctx.size === 'fit' ? 'Fits the screen' : `${px}px wide`}</span>
              <button className="text-emerald-400 hover:underline" onClick={() => ctx.set(ctx.def)}>Reset</button>
            </div>
            <p className="mt-3 text-xs text-slate-500">Tip: drag the ◢ corner of the board, or use ⛶ for full screen.</p>
          </div>,
          document.fullscreenElement ?? document.body,
        )}
    </>
  )
}
