import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useTheme } from '../lib/theme'
import { CATEGORIES, type GameManifest } from './types'
import { isNew } from './registry'

/** The card used for a game everywhere (catalog, home, dashboard suggestions). */
export default function GameTile({ game, children, size = 'md' }: { game: GameManifest; children?: ReactNode; size?: 'sm' | 'md' }) {
  const { prefs, toggleFavorite } = useTheme()
  const fav = (prefs.favorites ?? []).includes(game.key)
  const soon = game.status === 'soon'
  return (
    <div className={`group relative overflow-hidden rounded-2xl text-white shadow-lg transition ${soon ? 'opacity-70' : 'hover:-translate-y-1 hover:shadow-2xl'}`} style={{ background: `linear-gradient(135deg, ${game.colors[0]}, ${game.colors[1]})` }}>
      <Link to={game.path} className={`flex h-full flex-col ${size === 'sm' ? 'p-4' : 'p-5'}`} aria-label={`${game.name}: ${game.tagline}`}>
        <div className="flex items-center gap-3">
          <span className={`flex items-center justify-center rounded-xl bg-white/20 ${size === 'sm' ? 'h-10 w-10 text-xl' : 'h-12 w-12 text-2xl'}`}>{game.emoji}</span>
          <div className="min-w-0 flex-1">
            <h3 className={`truncate font-bold ${size === 'sm' ? 'text-base' : 'text-xl'}`}>{game.name}</h3>
            <p className="truncate text-xs text-white/80">{game.tagline}</p>
          </div>
        </div>
        {children && <div className="my-4 flex flex-1 items-center justify-center">{children}</div>}
        {size === 'md' && !children && <p className="mt-3 line-clamp-2 text-sm text-white/85">{game.description}</p>}
        <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
          <span className="rounded-full bg-black/20 px-2 py-0.5">{CATEGORIES[game.category].emoji} {CATEGORIES[game.category].label}</span>
          {game.kids && <span className="rounded-full bg-black/20 px-2 py-0.5">🧸 Kids</span>}
          {soon ? (
            <span className="rounded-full bg-black/30 px-2 py-0.5">Coming soon</span>
          ) : (
            isNew(game) && <span className="rounded-full bg-amber-300 px-2 py-0.5 text-amber-950">✨ New</span>
          )}
          {game.status === 'beta' && <span className="rounded-full bg-black/30 px-2 py-0.5">Beta</span>}
          {!soon && <span className="ml-auto rounded-full bg-white/20 px-3 py-1 text-xs transition group-hover:bg-white/30">Play →</span>}
        </div>
      </Link>
      {!soon && (
        <button
          onClick={() => toggleFavorite(game.key)}
          className={`absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-black/20 text-lg transition hover:scale-110 hover:bg-black/30 ${fav ? 'text-amber-300' : 'text-white/80'}`}
          aria-label={fav ? `Remove ${game.name} from favourites` : `Add ${game.name} to favourites`}
          aria-pressed={fav}
        >
          {fav ? '★' : '☆'}
        </button>
      )}
      <span className="pointer-events-none absolute -bottom-6 -right-4 text-8xl opacity-15 transition group-hover:scale-110 group-hover:opacity-25" aria-hidden>{game.emoji}</span>
    </div>
  )
}
