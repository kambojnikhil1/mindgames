// Card thumbnail: a hand fanning open while a wild 8 spins onto the pile and the suits cycle.
import PlayingCard, { type Card } from '../../platform/cards/PlayingCard'
import '../../platform/cards/cards.css'
import { motionOk, useTicker } from '../../platform/motion'

const HAND: Card[] = [
  { rank: 3, suit: 'C', id: 'a' }, { rank: 9, suit: 'H', id: 'b' }, { rank: 8, suit: 'S', id: 'c' }, { rank: 12, suit: 'D', id: 'd' }, { rank: 5, suit: 'H', id: 'e' },
]
const SUITS = ['♠', '♥', '♦', '♣']

export default function CrazyEightsPreview() {
  const t = useTicker(1200)
  const k = motionOk() ? t : 0
  return (
    <div className="absolute inset-0 overflow-hidden" style={{ background: 'radial-gradient(120% 90% at 50% 0%, #a855f7, #4c1d95 75%)', ['--card-w' as string]: '56px' }}>
      <style>{`
        @keyframes c8p-spin { from { transform: translate(-50%,-50%) rotateY(0) rotateZ(-8deg) } to { transform: translate(-50%,-50%) rotateY(360deg) rotateZ(-8deg) } }
        @keyframes c8p-fan { 0%,100% { transform: rotate(calc((var(--i) - 2) * 9deg)) } 50% { transform: rotate(calc((var(--i) - 2) * 16deg)) translateY(-6px) } }
      `}</style>
      <div className="absolute left-1/2 top-[34%]" style={{ perspective: '600px' }}>
        <div style={{ animation: 'c8p-spin 3.6s linear infinite', transformStyle: 'preserve-3d' }}>
          <PlayingCard card={{ rank: 8, suit: 'H', id: 'w' }} />
        </div>
      </div>
      <span key={k} className="pop absolute right-5 top-16 flex h-11 w-11 items-center justify-center rounded-full bg-white text-2xl shadow-xl" style={{ color: k % 4 === 1 || k % 4 === 2 ? '#dc2626' : '#111827' }}>
        {SUITS[k % 4]}
      </span>
      <div className="absolute bottom-[-28px] left-1/2 h-0 w-0">
        {HAND.map((c, i) => (
          <div key={c.id} className="absolute" style={{ left: -28, top: -96, transformOrigin: '50% 150%', ['--i' as string]: i, animation: `c8p-fan 3s ease-in-out ${i * 0.06}s infinite` }}>
            <PlayingCard card={c} hint={c.rank === 8} />
          </div>
        ))}
      </div>
      {['🤖', '🦊', '🐼'].map((a, i) => (
        <span key={a} className="tile-bob absolute text-2xl" style={{ left: `${8 + i * 9}%`, top: '40%', animationDelay: `${-i * 0.7}s` }}>{a}</span>
      ))}
    </div>
  )
}
