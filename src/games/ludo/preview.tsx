// Card thumbnail: a tilted Ludo board with a tumbling 3D die and hopping tokens.
import { motionOk, useTicker } from '../../platform/motion'

const C = ['#ef4444', '#22c55e', '#facc15', '#3b82f6']
const PIPS: Record<number, number[][]> = { 1: [[50, 50]], 2: [[28, 28], [72, 72]], 3: [[25, 25], [50, 50], [75, 75]], 4: [[28, 28], [72, 28], [28, 72], [72, 72]], 5: [[26, 26], [74, 26], [50, 50], [26, 74], [74, 74]], 6: [[28, 22], [72, 22], [28, 50], [72, 50], [28, 78], [72, 78]] }
const FACES: [number, string][] = [[1, 'translateZ(22px)'], [6, 'rotateY(180deg) translateZ(22px)'], [3, 'rotateY(90deg) translateZ(22px)'], [4, 'rotateY(-90deg) translateZ(22px)'], [2, 'rotateX(90deg) translateZ(22px)'], [5, 'rotateX(-90deg) translateZ(22px)']]
// A short loop of squares around the cross for the hopping token.
const LOOP = [[6, 1], [6, 2], [6, 3], [6, 4], [6, 5], [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6], [0, 7], [0, 8], [1, 8], [2, 8]]
const U = 12

export default function LudoPreview() {
  const t = useTicker(380)
  const k = motionOk() ? t : 4
  const [r, c] = LOOP[k % LOOP.length]
  const [r2, c2] = LOOP[(k + 7) % LOOP.length]
  return (
    <div className="absolute inset-0 overflow-hidden" style={{ background: 'radial-gradient(circle at 50% 20%, #fde68a, #f97316 55%, #9a3412)' }}>
      <div className="tile-3d">
        <div className="tile-3d-plane relative" style={{ width: U * 15, height: U * 15 }}>
          <div className="absolute -inset-2 rounded-xl" style={{ background: '#7c4a21', transform: 'translateZ(-5px)', boxShadow: '0 30px 40px rgba(0,0,0,0.45)' }} />
          <div className="absolute inset-0 overflow-hidden rounded-md bg-[#fffaf0]">
            {[[0, 0], [0, 9], [9, 9], [9, 0]].map(([y, x], i) => (
              <div key={i} className="absolute flex items-center justify-center" style={{ left: x * U, top: y * U, width: U * 6, height: U * 6, background: C[i] }}>
                <div className="grid h-2/3 w-2/3 grid-cols-2 place-items-center rounded-lg bg-white">
                  {[0, 1, 2, 3].map((j) => <span key={j} className="h-3 w-3 rounded-full" style={{ background: C[i] }} />)}
                </div>
              </div>
            ))}
            <div className="absolute" style={{ left: U, top: U * 7, width: U * 5, height: U, background: C[0] }} />
            <div className="absolute" style={{ left: U * 7, top: U, width: U, height: U * 5, background: C[1] }} />
            <div className="absolute" style={{ left: U * 9, top: U * 7, width: U * 5, height: U, background: C[2] }} />
            <div className="absolute" style={{ left: U * 7, top: U * 9, width: U, height: U * 5, background: C[3] }} />
            <div className="absolute" style={{ left: U * 6, top: U * 6, width: U * 3, height: U * 3, background: `conic-gradient(from 45deg, ${C[1]} 0 25%, ${C[2]} 0 50%, ${C[3]} 0 75%, ${C[0]} 0)` }} />
            <div className="absolute inset-0" style={{ backgroundImage: 'linear-gradient(rgba(0,0,0,0.12) 1px, transparent 1px), linear-gradient(90deg, rgba(0,0,0,0.12) 1px, transparent 1px)', backgroundSize: `${U}px ${U}px` }} />
          </div>
          {[[r, c, C[0]], [r2, c2, C[3]]].map(([y, x, col], i) => (
            <span key={i} className="absolute" style={{ left: (x as number) * U, top: (y as number) * U, width: U, height: U, transition: 'left .3s, top .3s', transformStyle: 'preserve-3d' }}>
              <span key={k} className="absolute bottom-1/2 left-0 block w-full" style={{ height: 20, transformOrigin: 'bottom', transform: 'rotateX(-90deg)', animation: 'ludo-hop .38s ease' }}>
                <span className="mx-auto block h-full w-[11px] rounded-t-full" style={{ background: `radial-gradient(circle at 35% 25%, #fff8, ${col} 45%)`, boxShadow: '0 2px 3px rgba(0,0,0,0.4)' }} />
              </span>
            </span>
          ))}
        </div>
      </div>
      <div className="absolute right-[12%] top-[16%]" style={{ perspective: '400px' }}>
        <div className="relative h-11 w-11" style={{ transformStyle: 'preserve-3d', animation: 'ludo-die 2.4s cubic-bezier(.4,.1,.3,1) infinite' }}>
          {FACES.map(([n, tf]) => (
            <div key={n} className="absolute inset-0 rounded-lg border border-slate-200 bg-white" style={{ transform: tf, backfaceVisibility: 'hidden' }}>
              {PIPS[n].map(([x, y], i) => <span key={i} className="absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ left: `${x}%`, top: `${y}%`, background: n === 1 ? '#dc2626' : '#1e293b' }} />)}
            </div>
          ))}
        </div>
      </div>
      <style>{`
        @keyframes ludo-die { 0% { transform: translateY(-30px) rotateX(0) rotateY(0) } 40% { transform: translateY(10px) rotateX(400deg) rotateY(250deg) } 55% { transform: translateY(-6px) rotateX(450deg) rotateY(300deg) } 70%,100% { transform: translateY(6px) rotateX(450deg) rotateY(360deg) } }
        @keyframes ludo-hop { 0% { transform: rotateX(-90deg) translateY(0) } 50% { transform: rotateX(-90deg) translateY(-10px) } 100% { transform: rotateX(-90deg) translateY(0) } }
      `}</style>
    </div>
  )
}
