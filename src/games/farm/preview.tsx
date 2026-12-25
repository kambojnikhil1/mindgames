// Card thumbnail: a tilted little farm field with hens hopping and eggs popping.
export default function FarmPreview() {
  return (
    <div className="absolute inset-0 overflow-hidden" style={{ background: 'linear-gradient(180deg,#38bdf8,#bae6fd 55%,#fef3c7)' }}>
      <style>{`
        @keyframes fp-hop { 0%,100% { transform: translate(0,0) } 25% { transform: translate(14px,-12px) } 50% { transform: translate(28px,0) } 75% { transform: translate(14px,-10px) } }
        @keyframes fp-egg { 0%,30% { transform: scale(0) } 45% { transform: scale(1.35) } 55%,90% { transform: scale(1) } 100% { transform: translate(60px,-80px) scale(.3); opacity: 0 } }
        @keyframes fp-grass { 0%,100% { transform: skewX(-6deg) } 50% { transform: skewX(6deg) } }
        @keyframes fp-cloud { 0% { transform: translateX(-30px) } 100% { transform: translateX(260px) } }
      `}</style>
      <span className="absolute top-3 text-3xl" style={{ animation: 'fp-cloud 14s linear infinite' }}>☁️</span>
      <div className="absolute left-1/2 top-[58%]" style={{ transform: 'translate(-50%,-50%) perspective(500px) rotateX(55deg) rotateZ(-25deg)', transformStyle: 'preserve-3d' }}>
        <div className="relative h-36 w-52 rounded-2xl" style={{ background: 'linear-gradient(135deg,#84cc16,#4d7c0f)', boxShadow: '0 24px 0 #78350f, 0 40px 40px rgba(0,0,0,.35)' }}>
          <div className="absolute inset-3 grid grid-cols-6 gap-1 rounded-xl p-1" style={{ background: '#a16207' }}>
            {Array.from({ length: 24 }, (_, i) => (
              <div key={i} className="rounded-sm" style={{ background: i % 5 === 0 || i % 7 === 3 ? '#92400e' : 'linear-gradient(#4ade80,#16a34a)', animation: 'fp-grass 2s ease-in-out infinite', animationDelay: `${(i % 6) * 0.15}s` }} />
            ))}
          </div>
        </div>
      </div>
      <span className="absolute left-[28%] top-[46%] text-4xl" style={{ animation: 'fp-hop 2.4s ease-in-out infinite' }}>🐔</span>
      <span className="absolute left-[52%] top-[56%] text-3xl" style={{ animation: 'fp-hop 2s ease-in-out .6s infinite' }}>🐓</span>
      <span className="absolute left-[44%] top-[64%] text-2xl" style={{ animation: 'fp-egg 3s ease-in-out infinite' }}>🥚</span>
      <span className="absolute right-4 top-[22%] text-5xl drop-shadow-lg">🏡</span>
    </div>
  )
}
