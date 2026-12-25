// Card thumbnail: cards flipping to find pairs, on a gently tilting table.
import { MemoryDemo } from './demo'

export default function MemoryPreview() {
  return (
    <div className="absolute inset-0 flex items-center justify-center" style={{ perspective: '700px' }}>
      <div className="w-48 sm:w-52" style={{ transform: 'rotateX(28deg)', animation: 'tile-bob 4s ease-in-out infinite' }}>
        <MemoryDemo />
      </div>
    </div>
  )
}
