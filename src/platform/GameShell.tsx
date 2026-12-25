// Every game runs inside this shell: a game bar (sub-pages, how to play, leaderboard,
// favourite, the game's own settings, full screen), on-demand loading and an error
// boundary so one broken game never takes the portal down.
import { Component, Suspense, lazy, useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Link, NavLink, useLocation, useSearchParams } from 'react-router-dom'
import { useTheme } from '../lib/theme'
import type { GameManifest } from './types'
import { SizeControl, StageProvider, stageVar, useStageState } from './stage'
import OfflineButton from './offline/OfflineButton'

const cache = new Map<string, ComponentType>()
function lazyOnce(key: string, load: () => Promise<{ default: ComponentType }>) {
  if (!cache.has(key)) cache.set(key, lazy(load))
  return cache.get(key)!
}

export function Spinner({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-16 text-slate-400" role="status">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-slate-600 border-t-emerald-400" />
      {label}
    </div>
  )
}

class GameErrorBoundary extends Component<{ name: string; children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null }
  static getDerivedStateFromError(error: Error) {
    return { error }
  }
  componentDidCatch(error: Error) {
    console.error(`${this.props.name} crashed`, error)
  }
  render() {
    if (!this.state.error) return this.props.children
    if (!navigator.onLine)
      return (
        <div className="card mx-auto max-w-lg text-center">
          <p className="mb-2 text-4xl">📴</p>
          <h2 className="mb-1 text-lg font-bold">You’re offline</h2>
          <p className="mb-4 text-sm text-slate-400">{this.props.name} isn’t downloaded on this device yet. Connect to the internet to play, and tap ⬇️ Offline in the game bar to save it for next time.</p>
          <div className="flex justify-center gap-2">
            <button className="btn-primary" onClick={() => location.reload()}>Try again</button>
            <Link to="/offline" className="btn-ghost">Downloaded games</Link>
          </div>
        </div>
      )
    return (
      <div className="card mx-auto max-w-lg text-center">
        <p className="mb-2 text-4xl">😵</p>
        <h2 className="mb-1 text-lg font-bold">{this.props.name} hit a problem</h2>
        <p className="mb-4 text-sm text-slate-400">The rest of the portal is fine. Try reloading this game.</p>
        <div className="flex justify-center gap-2">
          <button className="btn-primary" onClick={() => location.reload()}>Reload</button>
          <Link to="/games" className="btn-ghost">Other games</Link>
        </div>
      </div>
    )
  }
}

function Drawer({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])
  return createPortal(
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40" onClick={onClose}>
      <aside
        className="page-in h-full w-full max-w-md overflow-y-auto border-l border-slate-800 bg-slate-950 p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label={title}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-bold">{title}</h2>
          <button className="text-2xl text-slate-400 hover:text-slate-50" onClick={onClose} aria-label="Close">×</button>
        </div>
        {children}
      </aside>
    </div>,
    document.fullscreenElement ?? document.body,
  )
}

function useFullscreen() {
  const [isFull, setIsFull] = useState(!!document.fullscreenElement)
  useEffect(() => {
    const on = () => setIsFull(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', on)
    return () => document.removeEventListener('fullscreenchange', on)
  }, [])
  return isFull
}

const iconBtn = 'flex h-9 min-w-9 items-center justify-center gap-1.5 rounded-lg px-2 text-sm text-slate-300 transition hover:bg-slate-800 hover:text-slate-50'

export default function GameShell({ game }: { game: GameManifest }) {
  const { pathname } = useLocation()
  const [params, setParams] = useSearchParams()
  const { prefs, toggleFavorite, markPlayed } = useTheme()
  const stage = useRef<HTMLDivElement>(null)
  const isFull = useFullscreen()
  const [panel, setPanel] = useState<'settings' | 'help' | null>(() => (params.get('settings') ? 'settings' : null))
  const fav = (prefs.favorites ?? []).includes(game.key)
  const stageCtx = useStageState(game, stage)

  useEffect(() => markPlayed(game.key), [game.key, markPlayed])
  useEffect(() => {
    if (params.get('settings')) {
      const p = new URLSearchParams(params)
      p.delete('settings')
      setParams(p, { replace: true })
    }
  }, [params, setParams])

  const Game = game.load ? lazyOnce(game.key, game.load) : null
  const Settings = game.settings ? lazyOnce(game.key + ':settings', game.settings) : null
  const toggleFull = () => {
    if (document.fullscreenElement) document.exitFullscreen()
    else stage.current?.requestFullscreen().catch(() => undefined)
  }
  const navClass = ({ isActive }: { isActive: boolean }) =>
    `whitespace-nowrap rounded-full px-3 py-1.5 text-sm transition ${isActive ? 'bg-emerald-500/20 font-semibold text-emerald-300' : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-50'}`

  return (
    <StageProvider value={stageCtx}>
    <div ref={stage} className="game-stage" style={stageCtx ? ({ '--board-w': stageVar(stageCtx.size) } as React.CSSProperties) : undefined}>
      <div className="mb-6 rounded-2xl border border-slate-800/80 bg-slate-900/50 backdrop-blur">
        <div className="flex flex-wrap items-center gap-2 px-3 py-2">
          <Link to={game.path} className="flex items-center gap-2 pr-2 font-bold">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg text-lg" style={{ background: `linear-gradient(135deg, ${game.colors[0]}, ${game.colors[1]})` }}>
              {game.emoji}
            </span>
            {game.name}
            {game.status === 'beta' && <span className="rounded bg-amber-500/20 px-1.5 text-[10px] font-semibold uppercase text-amber-300">beta</span>}
          </Link>
          <div className="ml-auto flex items-center gap-0.5">
            {game.howToPlay && (
              <button className={iconBtn} onClick={() => setPanel('help')} title="How to play" aria-label="How to play">❓<span className="hidden md:inline">How to play</span></button>
            )}
            {game.leaderboard && (
              <Link className={iconBtn} to={`/leaderboard?game=${game.key}`} title="Leaderboard" aria-label="Leaderboard">🏆<span className="hidden md:inline">Leaderboard</span></Link>
            )}
            <button className={iconBtn} onClick={() => toggleFavorite(game.key)} title={fav ? 'Remove from favourites' : 'Add to favourites'} aria-label={fav ? 'Remove from favourites' : 'Add to favourites'} aria-pressed={fav}>
              <span className={fav ? 'text-amber-400' : ''}>{fav ? '★' : '☆'}</span>
            </button>
            {Settings && (
              <button className={iconBtn} onClick={() => setPanel('settings')} title={`${game.name} settings`} aria-label={`${game.name} settings`}>⚙️<span className="hidden md:inline">Settings</span></button>
            )}
            {game.load && <OfflineButton game={game} className={iconBtn} />}
            {stageCtx && <SizeControl className={iconBtn} />}
            {document.fullscreenEnabled && (
              <button className={iconBtn} onClick={toggleFull} title={isFull ? 'Exit full screen (Esc)' : 'Full screen'} aria-label={isFull ? 'Exit full screen' : 'Full screen'}>
                {isFull ? '🗗' : '⛶'}
              </button>
            )}
          </div>
        </div>
        {game.nav && (
          <nav className="flex gap-1 overflow-x-auto border-t border-slate-800/60 px-3 py-1.5" aria-label={`${game.name} sections`}>
            {game.nav.map((n) => (
              <NavLink key={n.to} to={n.to ? `${game.path}/${n.to}` : game.path} end={!n.to} className={navClass}>{n.label}</NavLink>
            ))}
          </nav>
        )}
      </div>

      <GameErrorBoundary name={game.name}>
        <Suspense fallback={<Spinner label={`Loading ${game.name}…`} />}>
          <div key={pathname} className="page-in">
            {Game ? <Game /> : <ComingSoon game={game} />}
          </div>
        </Suspense>
      </GameErrorBoundary>

      {panel === 'settings' && Settings && (
        <Drawer title={`⚙️ ${game.name} settings`} onClose={() => setPanel(null)}>
          <Suspense fallback={<Spinner />}>
            <Settings />
          </Suspense>
          <p className="mt-6 text-xs text-slate-500">
            These only change {game.name}. Mode, colours, sounds and text size are in the{' '}
            <Link to="/settings" className="text-emerald-400 hover:underline" onClick={() => setPanel(null)}>portal settings</Link>.
          </p>
        </Drawer>
      )}
      {panel === 'help' && game.howToPlay && (
        <Drawer title={`❓ How to play ${game.name}`} onClose={() => setPanel(null)}>
          <p className="mb-4 text-slate-300">{game.description}</p>
          <ol className="list-decimal space-y-2 pl-5 text-sm text-slate-300">
            {game.howToPlay.map((h) => <li key={h}>{h}</li>)}
          </ol>
        </Drawer>
      )}
    </div>
    </StageProvider>
  )
}

function ComingSoon({ game }: { game: GameManifest }) {
  return (
    <div className="card mx-auto max-w-lg text-center">
      <p className="mb-2 text-5xl">{game.emoji}</p>
      <h1 className="mb-1 text-2xl font-bold">{game.name} is coming soon</h1>
      <p className="mb-4 text-slate-400">{game.description}</p>
      <Link to="/games" className="btn-primary">Browse other games</Link>
    </div>
  )
}
