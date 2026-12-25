// Card thumbnail: a 3D board where a knight hops around between standing pieces.
import { motionOk, useTicker } from '../../platform/motion'

const TOUR = ['b1', 'c3', 'd5', 'f6', 'h5', 'g3', 'e2', 'c1', 'a2', 'b4', 'd3']
const STATIC: [string, string, boolean][] = [
  ['e1', '♚', true], ['e8', '♚', false], ['d8', '♛', false], ['d1', '♛', true],
  ['a7', '♟', false], ['f7', '♟', false], ['g7', '♟', false], ['c6', '♞', false], ['h2', '♟', true], ['f2', '♟', true],
]
const xy = (sq: string) => [sq.charCodeAt(0) - 97, 8 - Number(sq[1])]
const S = 24

function Piece({ sq, glyph, white, hop }: { sq: string; glyph: string; white: boolean; hop?: number }) {
  const [x, y] = xy(sq)
  return (
    <span className="absolute left-0 top-0" style={{ width: S, height: S, transform: `translate3d(${x * S}px, ${y * S}px, 0)`, transition: 'transform 0.7s cubic-bezier(.5,0,.3,1)', transformStyle: 'preserve-3d' }}>
      <span
        key={hop}
        className="absolute bottom-1/2 left-0 flex w-full items-end justify-center leading-none"
        style={{
          fontSize: S * 1.35,
          transformOrigin: 'bottom center',
          transform: 'rotateX(-90deg)',
          color: white ? '#fff' : '#1f1633',
          textShadow: white ? '0 2px 0 #b9a8ff, 0 4px 6px rgba(0,0,0,0.45)' : '0 2px 0 #6d5bd0, 0 4px 6px rgba(0,0,0,0.5)',
          animation: hop !== undefined ? 'chess-hop 0.7s ease' : undefined,
        }}
      >
        {glyph}
      </span>
    </span>
  )
}

export default function ChessPreview() {
  const t = useTicker(950)
  const knight = TOUR[motionOk() ? t % TOUR.length : 3]
  return (
    <div className="tile-3d">
      <style>{'@keyframes chess-hop{0%{transform:rotateX(-90deg) translateY(0)}45%{transform:rotateX(-90deg) translateY(-22px)}100%{transform:rotateX(-90deg) translateY(0)}}'}</style>
      <div className="tile-3d-plane relative" style={{ width: S * 8, height: S * 8 }}>
        <div className="absolute -inset-2 rounded-lg" style={{ background: 'linear-gradient(135deg,#5b3d1e,#2c1a0b)', transform: 'translateZ(-6px)', boxShadow: '0 30px 40px rgba(0,0,0,0.5)' }} />
        <div className="absolute inset-0 grid grid-cols-8 overflow-hidden rounded-sm">
          {Array.from({ length: 64 }, (_, i) => (
            <span key={i} style={{ background: (Math.floor(i / 8) + i) % 2 ? '#8b6cf6' : '#e9e3ff', boxShadow: TOUR.includes(String.fromCharCode(97 + (i % 8)) + (8 - Math.floor(i / 8))) && knight === String.fromCharCode(97 + (i % 8)) + (8 - Math.floor(i / 8)) ? 'inset 0 0 0 3px #facc15' : undefined }} />
          ))}
        </div>
        {STATIC.map(([sq, g, w]) => <Piece key={sq} sq={sq} glyph={g} white={w} />)}
        <Piece sq={knight} glyph="♞" white hop={t} />
      </div>
    </div>
  )
}
