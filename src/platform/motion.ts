// Small helpers for animated thumbnails and demos.
import { useEffect, useState } from 'react'

export const motionOk = () =>
  typeof document !== 'undefined' && document.documentElement.dataset.motion !== 'off' && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** Ticks every `ms` while motion is allowed. */
export function useTicker(ms: number) {
  const [t, setT] = useState(0)
  useEffect(() => {
    if (!motionOk()) return
    const id = window.setInterval(() => setT((x) => x + 1), ms)
    return () => clearInterval(id)
  }, [ms])
  return t
}
