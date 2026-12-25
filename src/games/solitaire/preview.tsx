// Card thumbnail: a fan of cards dealing out on felt, an Ace sailing up to its pile.
import PlayingCard, { type Card } from '../../platform/cards/PlayingCard'
import '../../platform/cards/cards.css'

const FAN: Card[] = [
  { rank: 13, suit: 'S', id: 'a' }, { rank: 12, suit: 'H', id: 'b' }, { rank: 11, suit: 'C', id: 'c' }, { rank: 10, suit: 'D', id: 'd' }, { rank: 1, suit: 'H', id: 'e' },
]

export default function SolitairePreview() {
  return (
    <div className="absolute inset-0 overflow-hidden" style={{ background: 'radial-gradient(120% 90% at 50% 0%, #22c55e, #0f5132 75%)', ['--card-w' as string]: '62px' }}>
      <style>{`
        @keyframes sol-fan { 0%,100% { transform: rotate(calc(var(--i) * 11deg - 22deg)) translateY(-4px); } 50% { transform: rotate(calc(var(--i) * 14deg - 28deg)) translateY(-14px); } }
        @keyframes sol-fly { 0%,20% { transform: translate(0,0) rotate(0); opacity: 1 } 60% { transform: translate(90px,-70px) rotate(380deg) scale(1.1); } 80%,100% { transform: translate(110px,-58px) rotate(360deg); opacity: 0 } }
        @keyframes sol-bob { 0%,100% { transform: translateY(0) rotateY(0) } 50% { transform: translateY(-6px) rotateY(180deg) } }
      `}</style>
      <div className="absolute left-1/2 top-[58%] h-0 w-0">
        {FAN.map((c, i) => (
          <div key={c.id} className="absolute" style={{ left: -31, top: -86, transformOrigin: '50% 140%', ['--i' as string]: i, animation: `sol-fan 4s ease-in-out ${i * 0.08}s infinite` }}>
            <div style={i === 4 ? { animation: 'sol-fly 4s ease-in-out infinite' } : undefined}>
              <PlayingCard card={c} />
            </div>
          </div>
        ))}
      </div>
      <div className="absolute right-4 top-4 flex gap-1.5" style={{ ['--card-w' as string]: '34px' }}>
        {['♠', '♥', '♦', '♣'].map((s) => (
          <div key={s} className="pc-slot" style={{ fontSize: 16 }}>{s}</div>
        ))}
      </div>
      <div className="absolute left-4 top-4" style={{ ['--card-w' as string]: '40px', animation: 'sol-bob 3s ease-in-out infinite', transformStyle: 'preserve-3d' }}>
        <PlayingCard card={null} faceUp={false} back="ruby" />
      </div>
    </div>
  )
}
