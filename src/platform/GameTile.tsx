import { Suspense, lazy, useEffect, useRef, useState, type ComponentType } from 'react'
import { Link } from 'react-router-dom'
import { useTheme } from '../lib/theme'
import { CATEGORIES, type GameManifest } from './types'
import { isNew } from './registry'
import { useOfflineState } from './offline/offline'

const previews = new Map<string, ComponentType>()
const previewOf = (g: GameManifest) => {
  if (!g.preview) return null
  if (!previews.has(g.key)) previews.set(g.key, lazy(g.preview))
  return previews.get(g.key)!
}

/** Mount children only once the box scrolls into view (keeps long lists light). */
function useVisible<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el || seen) return
    if (!('IntersectionObserver' in window)) return setSeen(true)
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setSeen(true), { rootMargin: '200px' })
    io.observe(el)
    return () => io.disconnect()
  }, [seen])
  return [ref, seen] as const
}

/** Used until a game's own thumbnail loads, and for games without one. */
function FallbackScene({ game }: { game: GameManifest }) {
  return (
    <div className="absolute inset-0 overflow-hidden">
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <span key={i} className="tile-float absolute text-3xl opacity-40" style={{ left: `${8 + i * 16}%`, animationDelay: `${-i * 1.3}s`, animationDuration: `${6 + (i % 3)}s` }}>
          {game.emoji}
        </span>
      ))}
      <span className="tile-bob absolute inset-0 flex items-center justify-center text-7xl drop-shadow-2xl">{game.emoji}</span>
    </div>
  )
}

/** The card used for a game everywhere (catalog, home, dashboard suggestions). */
export default function GameTile({ game, size = 'md' }: { game: GameManifest; size?: 'sm' | 'md' }) {
  const { prefs, toggleFavorite } = useTheme()
  const fav = (prefs.favorites ?? []).includes(game.key)
  const soon = game.status === 'soon'
  const [box, visible] = useVisible<HTMLDivElement>()
  const Preview = previewOf(game)
  const sm = size === 'sm'
  const scene = visible ? (
    Preview ? (
      <Suspense fallback={<FallbackScene game={game} />}>
        <Preview />
      </Suspense>
    ) : (
      <FallbackScene game={game} />
    )
  ) : null

  const offline = !!useOfflineState().records[game.key]
  return (
    <div className={`game-tile group relative overflow-hidden rounded-3xl border border-white/10 bg-slate-900 shadow-lg transition duration-300 ${soon ? 'opacity-75' : 'hover:-translate-y-1.5 hover:shadow-2xl'}`}>
      <Link to={game.path} className="flex h-full flex-col" aria-label={`${game.name}: ${game.tagline}`}>
        {/* Thumbnail: the larger part of the card, animated. */}
        <div ref={box} className={`relative overflow-hidden text-white ${sm ? 'aspect-[16/10]' : 'aspect-[4/3]'}`} style={{ background: `radial-gradient(120% 90% at 30% 10%, ${game.colors[0]}, ${game.colors[1]})` }}>
          <div className="tile-scene absolute inset-0 transition duration-500 group-hover:scale-[1.04]">{scene}</div>
          <span className="tile-shine pointer-events-none absolute inset-0" aria-hidden />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/45 to-transparent" />
          <div className="absolute left-3 top-3 flex flex-wrap gap-1.5 text-[11px] font-bold">
            {soon ? (
              <span className="rounded-full bg-black/40 px-2 py-0.5 backdrop-blur">Coming soon</span>
            ) : (
              isNew(game) && <span className="tile-badge-new rounded-full bg-amber-300 px-2 py-0.5 text-amber-950">✨ New</span>
            )}
            {game.status === 'beta' && <span className="rounded-full bg-black/40 px-2 py-0.5 backdrop-blur">Beta</span>}
            {offline && <span className="rounded-full bg-emerald-500/85 px-2 py-0.5" title="Downloaded: plays without internet">✓ Offline</span>}
            {game.kids && !sm && <span className="rounded-full bg-black/40 px-2 py-0.5 backdrop-blur">🧸 Kids</span>}
          </div>
          <span className={`absolute bottom-2 left-3 flex items-center justify-center rounded-2xl bg-white/25 shadow-lg backdrop-blur transition group-hover:rotate-6 group-hover:scale-110 ${sm ? 'h-9 w-9 text-lg' : 'h-12 w-12 text-2xl'}`}>{game.emoji}</span>
        </div>

        <div className={`flex flex-1 flex-col ${sm ? 'p-3' : 'p-4'}`}>
          <h3 className={`truncate font-extrabold ${sm ? 'text-sm' : 'text-lg'}`} style={{ fontFamily: 'var(--font-display)' }}>{game.name}</h3>
          <p className="truncate text-xs text-slate-400">{game.tagline}</p>
          {!sm && (
            <div className="mt-3 flex items-center gap-1.5 text-[11px] font-semibold">
              <span className="rounded-full bg-slate-800 px-2 py-0.5 text-slate-300">{CATEGORIES[game.category].emoji} {CATEGORIES[game.category].label}</span>
              {!soon && (
                <span className="ml-auto rounded-full px-3 py-1 text-xs text-white shadow transition group-hover:scale-105" style={{ background: `linear-gradient(135deg, ${game.colors[0]}, ${game.colors[1]})` }}>
                  Play →
                </span>
              )}
            </div>
          )}
        </div>
      </Link>
      {!soon && (
        <button
          onClick={() => toggleFavorite(game.key)}
          className={`absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-black/30 text-lg backdrop-blur transition hover:scale-110 hover:bg-black/45 ${fav ? 'text-amber-300' : 'text-white/85'}`}
          aria-label={fav ? `Remove ${game.name} from favourites` : `Add ${game.name} to favourites`}
          aria-pressed={fav}
        >
          {fav ? '★' : '☆'}
        </button>
      )}
    </div>
  )
}
