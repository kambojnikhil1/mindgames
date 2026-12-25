// Card thumbnail: a hand snapping into melds while the wild joker shimmers.
import PlayingCard, { type Card } from '../../platform/cards/PlayingCard'
import '../../platform/cards/cards.css'

const SEQ: Card[] = [{ rank: 4, suit: 'H', id: 'a' }, { rank: 5, suit: 'H', id: 'b' }, { rank: 6, suit: 'H', id: 'c' }]
const SET: Card[] = [{ rank: 13, suit: 'S', id: 'd' }, { rank: 13, suit: 'D', id: 'e' }, { rank: 0, suit: 'S', id: 'f' }]

export default function RummyPreview() {
  return (
    <div className="absolute inset-0 overflow-hidden" style={{ background: 'radial-gradient(120% 90% at 50% 0%, #38bdf8, #1e3a8a 75%)', ['--card-w' as string]: '48px' }}>
      <style>{`
        @keyframes rp-in { 0%,15% { transform: translate(var(--sx), var(--sy)) rotate(var(--sr)); } 45%,85% { transform: translate(0,0) rotate(0); } 100% { transform: translate(var(--sx), var(--sy)) rotate(var(--sr)); } }
        @keyframes rp-tag { 0%,40% { opacity: 0; transform: scale(.4) } 50%,85% { opacity: 1; transform: scale(1) } 100% { opacity: 0 } }
        @keyframes rp-shine { 0%,100% { filter: drop-shadow(0 0 0 #fde047) } 50% { filter: drop-shadow(0 0 10px #fde047) } }
      `}</style>
      {[SEQ, SET].map((g, gi) => (
        <div key={gi} className="absolute top-[30%] flex" style={{ left: gi ? '54%' : '10%' }}>
          {g.map((c, k) => (
            <div key={c.id} style={{ marginLeft: k ? -22 : 0, animation: `rp-in 4s cubic-bezier(.3,1.3,.5,1) ${k * 0.08 + gi * 0.2}s infinite`, ['--sx' as string]: `${(k - 1) * 30 + (gi ? -40 : 40)}px`, ['--sy' as string]: `${60 + k * 8}px`, ['--sr' as string]: `${(k - 1) * 18}deg` }}>
              <div style={c.rank === 0 ? { animation: 'rp-shine 1.6s ease-in-out infinite' } : undefined}><PlayingCard card={c} /></div>
            </div>
          ))}
          <span className="absolute -bottom-6 left-0 rounded-full px-2 py-0.5 text-[10px] font-bold" style={{ background: gi ? '#7dd3fc' : '#34d399', color: '#052e16', animation: `rp-tag 4s ease ${gi * 0.2}s infinite` }}>{gi ? 'Set ✓' : 'Pure ✓'}</span>
        </div>
      ))}
      <div className="absolute right-4 top-4 rotate-12" style={{ ['--card-w' as string]: '36px' }}><PlayingCard card={null} faceUp={false} back="royal" /></div>
    </div>
  )
}
