// Card thumbnail: three cards flip to reveal a trail while chips rain into the pot.
import PlayingCard, { type Card } from '../../platform/cards/PlayingCard'
import '../../platform/cards/cards.css'
import './teenpatti.css'

const TRAIL: Card[] = [{ rank: 1, suit: 'S', id: 'a' }, { rank: 1, suit: 'H', id: 'b' }, { rank: 1, suit: 'D', id: 'c' }]

export default function TeenPattiPreview() {
  return (
    <div className="absolute inset-0 overflow-hidden" style={{ background: 'radial-gradient(90% 80% at 50% 55%, #1e8a5a, #064e3b 60%, #2a0e05)' }}>
      <style>{`
        @keyframes tpp-flip { 0%,20% { transform: rotateY(180deg) } 35%,85% { transform: rotateY(0) } 100% { transform: rotateY(180deg) } }
        @keyframes tpp-rain { 0% { transform: translate(var(--x), -60px) rotate(0); opacity: 0 } 15% { opacity: 1 } 60%,100% { transform: translate(0, 0) rotate(var(--r)); opacity: 1 } }
        @keyframes tpp-glow { 0%,30% { opacity: 0 } 45%,80% { opacity: 1 } 100% { opacity: 0 } }
      `}</style>
      <div className="absolute inset-x-[12%] inset-y-[18%] rounded-[50%] border-2 border-dashed border-yellow-300/30" />
      <div className="absolute left-1/2 top-[30%] flex -translate-x-1/2" style={{ perspective: 600, ['--card-w' as string]: '50px' }}>
        {TRAIL.map((c, k) => (
          <div key={c.id} style={{ marginLeft: k ? -14 : 0, rotate: `${(k - 1) * 12}deg`, transformOrigin: '50% 120%' }}>
            <div style={{ transformStyle: 'preserve-3d', animation: `tpp-flip 4.5s cubic-bezier(.4,1.4,.5,1) ${k * 0.15}s infinite` }}>
              <PlayingCard card={c} />
            </div>
          </div>
        ))}
      </div>
      <span className="absolute left-1/2 top-[14%] -translate-x-1/2 rounded-full bg-yellow-300 px-3 py-0.5 text-xs font-extrabold text-stone-900" style={{ animation: 'tpp-glow 4.5s ease infinite' }}>TRAIL!</span>
      <div className="absolute bottom-[16%] left-1/2 -translate-x-1/2" style={{ width: 30, height: 30 }}>
        {Array.from({ length: 7 }, (_, k) => (
          <i key={k} className={`tp-chip c${k % 4}`} style={{ ['--k' as string]: k, minWidth: 30, minHeight: 10, animation: `tpp-rain 4.5s cubic-bezier(.3,1.3,.6,1) ${k * 0.18}s infinite`, ['--x' as string]: `${(k - 3) * 22}px`, ['--r' as string]: '0deg' }} />
        ))}
      </div>
    </div>
  )
}
