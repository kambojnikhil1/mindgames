import { useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useTheme } from '../lib/theme'
import { GAMES, LIVE_GAMES, getGame, isNew } from '../platform/registry'
import { CATEGORIES, type GameCategory, type GameManifest } from '../platform/types'
import GameTile from '../platform/GameTile'

type Sort = 'popular' | 'az' | 'new'

export default function Catalog() {
  const { prefs } = useTheme()
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const cat = params.get('cat') as GameCategory | null
  const filter = params.get('only') // fav | kids | new
  const sort = (params.get('sort') as Sort) ?? 'popular'
  const set = (k: string, v: string | null) => {
    const p = new URLSearchParams(params)
    if (v) p.set(k, v)
    else p.delete(k)
    setParams(p, { replace: true })
  }

  const recent = (prefs.recent ?? []).map(getGame).filter((g): g is GameManifest => !!g && g.status !== 'soon').slice(0, 6)
  const favs = prefs.favorites ?? []

  const counts = useMemo(() => {
    const c: Partial<Record<GameCategory, number>> = {}
    for (const g of GAMES) c[g.category] = (c[g.category] ?? 0) + 1
    return c
  }, [])

  const list = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean)
    const rank = (g: GameManifest) => (favs.includes(g.key) ? 0 : 1)
    return GAMES.filter((g) => {
      if (cat && g.category !== cat) return false
      if (filter === 'fav' && !favs.includes(g.key)) return false
      if (filter === 'kids' && !g.kids) return false
      if (filter === 'new' && !isNew(g)) return false
      const hay = [g.name, g.tagline, g.description, CATEGORIES[g.category].label, ...(g.tags ?? [])].join(' ').toLowerCase()
      return words.every((w) => hay.includes(w))
    }).sort((a, b) => {
      const soon = (a.status === 'soon' ? 1 : 0) - (b.status === 'soon' ? 1 : 0)
      if (soon) return soon
      if (sort === 'az') return a.name.localeCompare(b.name)
      if (sort === 'new') return b.added.localeCompare(a.added)
      const ra = (prefs.recent ?? []).indexOf(a.key)
      const rb = (prefs.recent ?? []).indexOf(b.key)
      return rank(a) - rank(b) || (ra < 0 ? 99 : ra) - (rb < 0 ? 99 : rb) || a.name.localeCompare(b.name)
    })
  }, [q, cat, filter, sort, favs, prefs.recent])

  const pill = (on: boolean) => `whitespace-nowrap rounded-full border px-3 py-1.5 text-sm transition ${on ? 'border-emerald-500 bg-emerald-500/15 font-semibold text-emerald-300' : 'border-slate-700 text-slate-300 hover:border-slate-500'}`

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold">🎮 All games</h1>
          <p className="text-slate-400">{LIVE_GAMES.length} games to play{GAMES.length > LIVE_GAMES.length ? `, ${GAMES.length - LIVE_GAMES.length} on the way` : ''}. One account saves them all.</p>
        </div>
        <input
          type="search"
          className="input w-full sm:w-72"
          placeholder="🔍 Search games…"
          value={q}
          onChange={(e) => set('q', e.target.value || null)}
          aria-label="Search games"
        />
      </div>

      {recent.length > 0 && !q && !cat && !filter && (
        <section>
          <h2 className="mb-3 text-lg font-bold">Continue playing</h2>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
            {recent.map((g) => <GameTile key={g.key} game={g} size="sm" />)}
          </div>
        </section>
      )}

      <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Category">
        <button className={pill(!cat)} onClick={() => set('cat', null)}>All <span className="text-slate-500">{GAMES.length}</span></button>
        {(Object.keys(CATEGORIES) as GameCategory[]).filter((c) => counts[c]).map((c) => (
          <button key={c} className={pill(cat === c)} onClick={() => set('cat', cat === c ? null : c)}>
            {CATEGORIES[c].emoji} {CATEGORIES[c].label} <span className="text-slate-500">{counts[c]}</span>
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {([['fav', '⭐ Favourites'], ['kids', '🧸 For kids'], ['new', '✨ New']] as const).map(([k, l]) => (
          <button key={k} className={pill(filter === k)} onClick={() => set('only', filter === k ? null : k)} aria-pressed={filter === k}>{l}</button>
        ))}
        <label className="ml-auto flex items-center gap-2 text-sm text-slate-400">
          Sort
          <select className="input py-1" value={sort} onChange={(e) => set('sort', e.target.value === 'popular' ? null : e.target.value)}>
            <option value="popular">For you</option>
            <option value="new">Newest</option>
            <option value="az">A–Z</option>
          </select>
        </label>
      </div>

      {list.length ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((g) => <GameTile key={g.key} game={g} />)}
        </div>
      ) : (
        <p className="card text-center text-slate-400">
          {filter === 'fav' ? 'No favourites yet: tap ☆ on any game to add it.' : 'No games match. Try another search.'}
        </p>
      )}
    </div>
  )
}
