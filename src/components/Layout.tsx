import { useRef } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { isSupabaseConfigured } from '../lib/supabase'
import { SITE_NAME } from '../config'
import SupportButton from './SupportButton'
import AchievementToast from './AchievementToast'
import SocialPresence from './SocialPresence'
import ThemePanel from './ThemePanel'
import BackgroundFx from './BackgroundFx'
import { gameOfPath, usePlayTimeTracker } from '../lib/playtime'
import FullscreenBar from './FullscreenBar'

const LINKS = [
  ['/dashboard', '📊 Dashboard'],
  ['/chess', '♞ Chess'],
  ['/sudoku', '🔢 Sudoku'],
  ['/memory', '🧠 Memory'],
  ['/leaderboard', '🏆 Leaderboard'],
  ['/friends', '👥 Friends'],
] as const

const CHESS_LINKS = [
  ['/chess', 'Home'],
  ['/chess/play', 'vs Computer'],
  ['/chess/online', 'Play online'],
  ['/chess/tournaments', 'Tournaments'],
  ['/chess/puzzles', 'Puzzles'],
  ['/chess/lessons', 'Lessons'],
  ['/chess/openings', 'Openings'],
  ['/chess/progress', 'Progress'],
  ['/chess/history', 'My games'],
] as const

export default function Layout() {
  const { user, profile, signOut } = useAuth()
  const location = useLocation()
  usePlayTimeTracker(location.pathname)
  const stage = useRef<HTMLDivElement>(null)
  const isGame = !!gameOfPath(location.pathname)
  const inChess = location.pathname.startsWith('/chess')
  const navClass = ({ isActive }: { isActive: boolean }) =>
    `whitespace-nowrap rounded-full px-3 py-1.5 text-sm transition ${isActive ? 'bg-emerald-500/20 font-semibold text-emerald-300' : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-50'}`

  return (
    <div className="flex min-h-screen flex-col">
      <BackgroundFx />
      <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-slate-950/75 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-4">
            <Link to="/" className="group flex items-center gap-1.5 text-lg font-extrabold" style={{ fontFamily: 'var(--font-display)' }}>
              <span className="wiggle inline-block text-2xl">🧠</span>
              <span className="bg-gradient-to-r from-emerald-300 to-emerald-500 bg-clip-text text-transparent">{SITE_NAME}</span>
            </Link>
            <nav className="hidden gap-0.5 xl:flex">
              {LINKS.map(([to, label]) => (
                <NavLink key={to} to={to} end={to === '/chess' ? false : undefined} className={navClass}>
                  {label}
                </NavLink>
              ))}
            </nav>
          </div>
          <div className="flex items-center gap-2">
            <ThemePanel />
            <SupportButton />
            {user ? (
              <>
                <Link
                  to={profile?.username ? `/u/${profile.username}` : '/profile'}
                  className="hidden items-center gap-2 text-sm text-slate-300 hover:text-slate-50 sm:flex"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500 text-xs font-bold" style={{ color: 'var(--on-accent)' }}>
                    {(profile?.username ?? user.email ?? '?')[0]?.toUpperCase()}
                  </span>
                  <span className="max-w-28 truncate">{profile?.username ?? user.email}</span>
                </Link>
                <button className="btn-ghost whitespace-nowrap px-3 py-1.5" onClick={signOut}>Sign out</button>
              </>
            ) : (
              isSupabaseConfigured && <Link to="/login" className="btn-primary whitespace-nowrap px-3 py-1.5">Sign in</Link>
            )}
          </div>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-4 pb-2 xl:hidden">
          {LINKS.map(([to, label]) => (
            <NavLink key={to} to={to} className={navClass}>{label}</NavLink>
          ))}
        </nav>
        {inChess && (
          <nav className="border-t border-slate-800/60 bg-slate-900/40">
            <div className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 py-1.5">
              {CHESS_LINKS.map(([to, label]) => (
                <NavLink key={to} to={to} end={to === '/chess'} className={navClass}>{label}</NavLink>
              ))}
            </div>
          </nav>
        )}
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <div ref={stage} className="game-stage">
          <div key={location.pathname} className="page-in">
            <Outlet />
          </div>
          {isGame && <FullscreenBar target={stage} />}
        </div>
        <AchievementToast />
        <SocialPresence />
      </main>
      <footer className="border-t border-slate-800 py-6 text-center text-xs text-slate-500">
        <div className="flex flex-wrap items-center justify-center gap-3">
          <span>© {new Date().getFullYear()} {SITE_NAME} · Engine: Stockfish (GPLv3)</span>
          <SupportButton className="text-xs" />
        </div>
      </footer>
    </div>
  )
}
