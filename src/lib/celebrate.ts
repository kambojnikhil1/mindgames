// A short burst of confetti for wins, solved puzzles and finished lessons.
const COLORS = ['var(--a-400)', 'var(--a-300)', '#f472b6', '#facc15', '#60a5fa', '#a78bfa', '#fb923c']

export function celebrate(count = 70) {
  if (typeof document === 'undefined' || document.documentElement.dataset.motion === 'off') return
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
  for (let i = 0; i < count; i++) {
    const el = document.createElement('div')
    el.className = 'confetti-piece'
    el.style.left = `${Math.random() * 100}vw`
    el.style.background = COLORS[i % COLORS.length]
    el.style.setProperty('--dx', `${(Math.random() - 0.5) * 200}px`)
    el.style.setProperty('--rot', `${(Math.random() - 0.5) * 1080}deg`)
    el.style.animationDelay = `${Math.random() * 0.4}s`
    el.style.width = `${6 + Math.random() * 8}px`
    if (Math.random() < 0.3) el.style.borderRadius = '50%'
    document.body.appendChild(el)
    window.setTimeout(() => el.remove(), 2600)
  }
}
