import { useMemo } from 'react'
import { MEMORY_PACKS, useTheme } from '../../lib/theme'
import { motionOk, useTicker } from '../../platform/motion'

export function MemoryDemo() {
  const { prefs } = useTheme()
  const pack = MEMORY_PACKS[prefs.memoryPack] ?? MEMORY_PACKS.animals
  const t = useTicker(900)
  // 3×4 board of 6 pairs, revealed one guess (two cards) at a time.
  const layout = useMemo(() => [0, 3, 1, 5, 2, 4, 3, 0, 5, 1, 4, 2], [])
  const script = useMemo(() => [[0, 7], [1, 6], [2, 9], [3, 8], [4, 11], [5, 10]], [])
  const phase = motionOk() ? t % (script.length * 2 + 3) : script.length * 2
  const matched = new Set<number>()
  script.slice(0, Math.floor(phase / 2)).forEach(([a, b]) => (matched.add(a), matched.add(b)))
  const open = phase % 2 === 1 && script[Math.floor(phase / 2)] ? script[Math.floor(phase / 2)] : []
  return (
    <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
      {layout.map((sym, i) => {
        const up = matched.has(i) || open.includes(i)
        return (
          <span key={i} className={`flip-card aspect-square ${up ? 'up' : ''}`}>
            <span className="flip-inner block">
              <span className="flip-face back text-sm" style={{ background: 'linear-gradient(135deg, rgba(255,255,255,0.35), rgba(255,255,255,0.1))', border: '1px solid rgba(255,255,255,0.4)' }}>
                {pack.back}
              </span>
              <span className="flip-face front text-xl" style={{ background: '#fff', color: '#111827' }}>{pack.symbols[sym]}</span>
            </span>
          </span>
        )
      })}
    </div>
  )
}
