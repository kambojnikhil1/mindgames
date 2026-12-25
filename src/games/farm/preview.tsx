// Card thumbnail: a real picture of the farm that drifts slowly, with cloud shadows and sun passing over it.
const cover = `${import.meta.env.BASE_URL}farm/cover.webp`

export default function FarmPreview() {
  return (
    <div className="absolute inset-0 overflow-hidden" style={{ background: '#46602a' }}>
      <style>{`
        @keyframes fp-pan { 0% { transform: scale(1.55) translate(12%, -7%) } 45% { transform: scale(1.3) translate(-6%, -2%) } 100% { transform: scale(1.75) translate(-16%, 6%) } }
        @keyframes fp-cloud { from { transform: translateX(-70%) } to { transform: translateX(120%) } }
        @keyframes fp-sun { 0%, 100% { opacity: .25 } 50% { opacity: .6 } }
        .fp-img { animation: fp-pan 18s ease-in-out infinite alternate }
        .fp-cloud { animation: fp-cloud 13s linear infinite }
        .fp-sun { animation: fp-sun 6s ease-in-out infinite }
        @media (prefers-reduced-motion: reduce) { .fp-img, .fp-cloud, .fp-sun { animation: none } }
      `}</style>
      <img src={cover} alt="" className="fp-img absolute inset-0 h-full w-full object-cover" draggable={false} />
      <div className="fp-cloud absolute inset-y-0 left-0 w-full" style={{ background: 'radial-gradient(closest-side, rgba(10,20,10,.38), transparent)' }} />
      <div className="fp-sun absolute inset-0" style={{ background: 'radial-gradient(120% 90% at 0% 0%, rgba(255,226,160,.65), transparent 60%)' }} />
    </div>
  )
}
