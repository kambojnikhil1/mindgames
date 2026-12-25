import { tileLook, type MergePrefs } from './prefs'

/** One tile; its size comes from the parent (container units keep the number in proportion). */
export default function TileView({ v, skin, className = '' }: { v: number; skin: MergePrefs['skin']; className?: string }) {
  const l = tileLook(skin, v)
  const len = String(v).length
  const size = [46, 46, 42, 34, 27, 22, 19][Math.min(6, len)]
  return (
    <span className={`flex h-full w-full ${className}`} style={{ containerType: 'inline-size' }}>
      <span className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden rounded-[14%] leading-none" style={{ background: l.bg, color: l.ink, boxShadow: 'inset 0 -5px 0 rgba(0,0,0,.2), inset 0 3px 2px rgba(255,255,255,.4), 0 7px 14px -6px rgba(0,0,0,.55)', fontFamily: 'var(--font-display)', fontWeight: 800 }}>
        {skin === 'gems' && <span className="absolute inset-0" style={{ background: 'linear-gradient(115deg, rgba(255,255,255,.42) 0 22%, transparent 22.5% 60%, rgba(0,0,0,.12) 60.5%)' }} />}
        {l.icon && <span style={{ fontSize: '42cqw' }}>{l.icon}</span>}
        <span className="relative" style={{ fontSize: `${l.icon ? Math.min(24, size) : size}cqw`, marginTop: l.icon ? '3cqw' : 0, textShadow: l.ink === '#fff' ? '0 2px 4px rgba(0,0,0,.35)' : undefined }}>{v}</span>
      </span>
    </span>
  )
}
