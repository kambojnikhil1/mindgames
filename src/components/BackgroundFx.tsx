import { useMemo } from 'react'
import { presetOf, useTheme } from '../lib/theme'

const DEFAULT_FLOATIES = ['♞', '🧩', '🔢', '🧠', '⭐', '♛', '🎲', '✨']

// Deterministic pseudo-random so the layout is stable between renders.
const rand = (i: number, salt: number) => {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453
  return x - Math.floor(x)
}

/** Decorative animated layer behind the whole site. */
export default function BackgroundFx() {
  const { prefs } = useTheme()
  const preset = presetOf(prefs)
  const floaties = preset.floaties ?? DEFAULT_FLOATIES

  const content = useMemo(() => {
    switch (prefs.background) {
      case 'aurora':
        return (
          <div className="bg-fx fx-aurora">
            <span />
            <span />
            <span />
          </div>
        )
      case 'stars':
        return (
          <div className="bg-fx fx-stars">
            {Array.from({ length: 90 }, (_, i) => (
              <i
                key={i}
                style={{
                  left: `${rand(i, 1) * 100}%`,
                  top: `${rand(i, 2) * 100}%`,
                  animationDelay: `${rand(i, 3) * 3}s`,
                  transform: `scale(${0.6 + rand(i, 4) * 1.4})`,
                }}
              />
            ))}
            <b />
          </div>
        )
      case 'bubbles':
        return (
          <div className="bg-fx fx-bubbles">
            {Array.from({ length: 22 }, (_, i) => {
              const size = 12 + rand(i, 5) * 50
              return (
                <i
                  key={i}
                  style={{ left: `${rand(i, 6) * 100}%`, width: size, height: size, animationDuration: `${12 + rand(i, 7) * 16}s`, animationDelay: `${-rand(i, 8) * 25}s` }}
                />
              )
            })}
          </div>
        )
      case 'floaties':
        return (
          <div className="bg-fx fx-floaties">
            {Array.from({ length: 18 }, (_, i) => (
              <i
                key={i}
                style={{
                  left: `${rand(i, 9) * 100}%`,
                  fontSize: `${18 + rand(i, 10) * 26}px`,
                  animationDuration: `${18 + rand(i, 11) * 20}s`,
                  animationDelay: `${-rand(i, 12) * 35}s`,
                }}
              >
                {floaties[i % floaties.length]}
              </i>
            ))}
          </div>
        )
      case 'grid':
        return (
          <div className="bg-fx">
            <div className="fx-grid absolute inset-0" />
          </div>
        )
      default:
        return null
    }
  }, [prefs.background, floaties])

  return content
}
