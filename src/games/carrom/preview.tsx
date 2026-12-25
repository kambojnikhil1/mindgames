// Card thumbnail: a tilted carrom board; the striker flicks up and the coins scatter.
const COINS: [number, number, string][] = [
  [0, 0, '#e11d48'], [11, 0, '#fffaf0'], [-11, 0, '#262626'], [5.5, 9.5, '#262626'], [-5.5, 9.5, '#fffaf0'], [5.5, -9.5, '#fffaf0'], [-5.5, -9.5, '#262626'],
  [22, 0, '#262626'], [-22, 0, '#fffaf0'], [11, 19, '#fffaf0'], [-11, 19, '#262626'], [11, -19, '#262626'], [-11, -19, '#fffaf0'],
]

export default function CarromPreview() {
  return (
    <div className="absolute inset-0 overflow-hidden" style={{ background: 'radial-gradient(circle at 50% 20%, #fcd34d, #d97706 55%, #78350f)' }}>
      <style>{`
        @keyframes car-strike { 0%,15% { transform: translate(0, 70px) } 30% { transform: translate(0, 10px) } 60%,100% { transform: translate(-38px, -40px) } }
        @keyframes car-scatter { 0%,28% { transform: translate(0,0) } 60%,85% { transform: translate(var(--dx), var(--dy)) } 100% { transform: translate(0,0); opacity: 1 } }
        @keyframes car-sink { 0%,45% { transform: translate(0,0) scale(1); opacity: 1 } 70% { transform: translate(var(--dx), var(--dy)) scale(0.5); opacity: 0 } 90% { opacity: 0 } 100% { transform: none; opacity: 1 } }
      `}</style>
      <div className="tile-3d">
        <div className="tile-3d-plane relative h-48 w-48">
          <div className="absolute -inset-3 rounded-xl" style={{ background: 'linear-gradient(135deg,#3b2412,#1a0f06)', transform: 'translateZ(-6px)', boxShadow: '0 30px 40px rgba(0,0,0,0.5)' }} />
          <div className="absolute inset-0 rounded-md" style={{ background: 'radial-gradient(circle, #f6deb0, #e9c58b)' }}>
            {[[0, 0], [1, 0], [0, 1], [1, 1]].map(([x, y], i) => <span key={i} className="absolute h-5 w-5 rounded-full bg-black" style={{ left: x ? undefined : 3, right: x ? 3 : undefined, top: y ? undefined : 3, bottom: y ? 3 : undefined }} />)}
            <span className="absolute left-1/2 top-1/2 h-14 w-14 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#7c2d12]/70" />
            <span className="absolute inset-x-8 bottom-6 h-3 border-y-2 border-[#7c2d12]/70" />
            <span className="absolute inset-x-8 top-6 h-3 border-y-2 border-[#7c2d12]/70" />
            <div className="absolute left-1/2 top-1/2">
              {COINS.map(([x, y, col], i) => {
                const sink = i === 3 || i === 9
                return (
                  <span key={i} className="absolute h-[10px] w-[10px] rounded-full" style={{ left: x * 0.9 - 5, top: y * 0.9 - 5, background: `radial-gradient(circle at 35% 30%, #fff8, ${col} 55%)`, boxShadow: '0 2px 2px rgba(0,0,0,0.45)', animation: `${sink ? 'car-sink' : 'car-scatter'} 3.2s ease-out infinite`, ['--dx' as string]: sink ? `${x > 0 ? 80 : -80}px` : `${x * 1.6}px`, ['--dy' as string]: sink ? '-80px' : `${y * 1.6 - 6}px` }} />
                )
              })}
              <span className="absolute h-[14px] w-[14px] rounded-full border-2 border-sky-400 bg-white shadow-lg" style={{ left: -7, top: -7, animation: 'car-strike 3.2s cubic-bezier(.3,0,.2,1) infinite' }} />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
