// "Why play mind games?" as an auto-playing carousel: big colourful slides that move on
// by themselves, pause while hovered or focused, and can be swiped or picked with the dots.
import { useCallback, useEffect, useRef, useState } from 'react'
import { motionOk } from '../platform/motion'

const SLIDES = [
  { icon: '🧠', title: 'Memory and focus', text: 'Holding a plan, remembering where the pairs are, keeping track of candidates: these all exercise working memory, the “mental notepad” we use for learning.', colors: ['#f472b6', '#7c3aed'], deco: ['🃏', '💭', '✨'] },
  { icon: '🧩', title: 'Problem solving', text: 'Every puzzle is a small problem. You spot patterns, test ideas and check for mistakes: the same habits that help in maths and science.', colors: ['#f59e0b', '#dc2626'], deco: ['🔢', '❓', '💡'] },
  { icon: '⏳', title: 'Patience and planning', text: 'Chess and Ludo reward thinking a few moves ahead and not grabbing the first idea. Practising that pause builds self-control.', colors: ['#22d3ee', '#2563eb'], deco: ['♞', '🎲', '🗺️'] },
  { icon: '💪', title: 'A growth mindset', text: 'Levels, streaks and ratings make progress visible. Seeing effort turn into improvement teaches that ability grows with practice.', colors: ['#34d399', '#047857'], deco: ['📈', '🏅', '🔥'] },
  { icon: '😌', title: 'Calm, deep focus', text: 'A good puzzle can pull you into “flow”: full attention, time flies. A healthier break than endless scrolling.', colors: ['#818cf8', '#312e81'], deco: ['🌙', '🎧', '🫧'] },
  { icon: '🤝', title: 'Learning together', text: 'Carrom, Ludo and card games are made for family and friends. Taking turns, winning kindly and losing gracefully are skills too.', colors: ['#fb923c', '#be185d'], deco: ['🎯', '🃏', '😄'] },
]

const INTERVAL = 5000

export default function WhyCarousel() {
  const [i, setI] = useState(0)
  const [paused, setPaused] = useState(false)
  const touch = useRef<number | null>(null)
  const n = SLIDES.length
  const go = useCallback((k: number) => setI(((k % n) + n) % n), [n])

  useEffect(() => {
    if (paused || !motionOk()) return
    const id = window.setTimeout(() => go(i + 1), INTERVAL)
    return () => clearTimeout(id)
  }, [i, paused, go])

  return (
    <div
      className="relative"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touch.current === null) return
        const dx = e.changedTouches[0].clientX - touch.current
        if (Math.abs(dx) > 40) go(i + (dx < 0 ? 1 : -1))
        touch.current = null
      }}
      role="region"
      aria-roledescription="carousel"
      aria-label="Why play mind games"
    >
      <div className="relative h-72 overflow-hidden rounded-3xl shadow-2xl sm:h-64" style={{ perspective: '1200px' }}>
        {SLIDES.map((s, k) => {
          const off = ((k - i + n + Math.floor(n / 2)) % n) - Math.floor(n / 2) // -2..3 relative position
          const active = off === 0
          return (
            <div
              key={s.title}
              className="absolute inset-0 flex items-center gap-6 p-6 text-white transition-all duration-700 ease-out sm:p-10"
              style={{
                background: `radial-gradient(120% 120% at 15% 20%, ${s.colors[0]}, ${s.colors[1]})`,
                transform: `translateX(${off * 100}%) rotateY(${off * -18}deg) scale(${active ? 1 : 0.85})`,
                opacity: active ? 1 : 0,
                pointerEvents: active ? 'auto' : 'none',
              }}
              role="group"
              aria-roledescription="slide"
              aria-label={`${k + 1} of ${n}: ${s.title}`}
              aria-hidden={!active}
            >
              {s.deco.map((d, j) => (
                <span key={j} className="why-deco pointer-events-none absolute text-5xl opacity-25" style={{ right: `${6 + j * 14}%`, top: `${12 + ((j * 31) % 60)}%`, animationDelay: `${-j * 1.4}s` }} aria-hidden>
                  {d}
                </span>
              ))}
              <span className={`why-icon hidden h-28 w-28 shrink-0 items-center justify-center rounded-[2rem] bg-white/20 text-6xl shadow-xl backdrop-blur sm:flex ${active ? 'is-on' : ''}`}>{s.icon}</span>
              <div className="relative max-w-2xl">
                <p className="mb-1 text-xs font-bold uppercase tracking-widest text-white/70">Why play? · {k + 1}/{n}</p>
                <h3 className="text-2xl font-extrabold sm:text-4xl" style={{ fontFamily: 'var(--font-display)' }}>
                  <span className="mr-2 sm:hidden">{s.icon}</span>
                  {s.title}
                </h3>
                <p className="mt-2 text-base text-white/90 sm:text-lg">{s.text}</p>
              </div>
            </div>
          )
        })}
        {!paused && motionOk() && (
          <span key={i} className="why-progress absolute bottom-0 left-0 h-1 bg-white/70" style={{ animationDuration: `${INTERVAL}ms` }} aria-hidden />
        )}
      </div>
      <button className="why-arrow left-2" onClick={() => go(i - 1)} aria-label="Previous">‹</button>
      <button className="why-arrow right-2" onClick={() => go(i + 1)} aria-label="Next">›</button>
      <div className="mt-3 flex justify-center gap-2">
        {SLIDES.map((s, k) => (
          <button
            key={s.title}
            onClick={() => go(k)}
            className={`h-2.5 rounded-full transition-all ${k === i ? 'w-8 bg-emerald-400' : 'w-2.5 bg-slate-600 hover:bg-slate-400'}`}
            aria-label={`Show ${s.title}`}
            aria-current={k === i}
          />
        ))}
      </div>
    </div>
  )
}
