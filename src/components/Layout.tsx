import { Suspense } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { isSupabaseConfigured } from '../lib/supabase'
import { SITE_NAME } from '../config'
import SupportButton from './SupportButton'
import ContactButton from './ContactButton'
import { useOnline } from '../platform/offline/offline'
import AchievementToast from './AchievementToast'
import SocialPresence from './SocialPresence'
import ThemePanel from './ThemePanel'
import BackgroundFx from './BackgroundFx'
import { usePlayTimeTracker } from '../lib/playtime'
import { useIsAdmin } from '../lib/admin'
import { gameForPath } from '../platform/registry'
import { Spinner } from '../platform/GameShell'

const LINKS = [
  ['/dashboard', '📊 Dashboard'],
  ['/games', '🎮 Games'],
  ['/leaderboard', '🏆 Leaderboard'],
  ['/friends', '👥 Friends'],
] as const

export default function Layout() {
  const { user, profile, signOut } = useAuth()
  const location = useLocation()
  const online = useOnline()
  const links = useIsAdmin() ? [...LINKS, ['/admin', '🛠️ Admin'] as const] : LINKS
  usePlayTimeTracker(location.pathname)
  // A game keeps its shell mounted while moving between its own sub-pages.
  const game = gameForPath(location.pathname)
  const pageKey = game?.key ?? location.pathname
  const navClass = ({ isActive }: { isActive: boolean }) =>
    `whitespace-nowrap rounded-full px-3 py-1.5 text-sm transition ${isActive ? 'bg-emerald-500/20 font-semibold text-emerald-300' : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-50'}`

  return (
    <div className="flex min-h-screen flex-col">
      <BackgroundFx />
      <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-slate-950/75 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-3 sm:gap-3 sm:px-4">
          <div className="flex items-center gap-4">
            <Link to="/" className="group flex items-center gap-1.5 text-lg font-extrabold" style={{ fontFamily: 'var(--font-display)' }}>
              <span className="wiggle inline-block text-2xl">🧠</span>
              <span className="bg-gradient-to-r from-emerald-300 to-emerald-500 bg-clip-text text-transparent">{SITE_NAME}</span>
            </Link>
            <nav className="hidden gap-0.5 xl:flex">
              {links.map(([to, label]) => (
                <NavLink key={to} to={to} className={navClass}>
                  {label}
                </NavLink>
              ))}
            </nav>
          </div>
          <div className="flex items-center gap-1 max-sm:[&_button]:!px-2 sm:gap-2">
            <ThemePanel />
            <ContactButton />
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
                <button className="btn-ghost whitespace-nowrap px-2 py-1.5 sm:px-3" onClick={signOut} aria-label="Sign out" title="Sign out"><span className="hidden sm:inline">Sign out</span><span className="sm:hidden" aria-hidden>🚪</span></button>
              </>
            ) : (
              isSupabaseConfigured && <Link to="/login" className="btn-primary whitespace-nowrap px-3 py-1.5">Sign in</Link>
            )}
          </div>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-4 pb-2 xl:hidden">
          {links.map(([to, label]) => (
            <NavLink key={to} to={to} className={navClass}>{label}</NavLink>
          ))}
        </nav>
      </header>
      {!online && (
        <div className="border-b border-amber-500/30 bg-amber-500/15 px-4 py-2 text-center text-sm text-amber-200">
          📴 You’re offline. Downloaded games still work. <Link to="/offline" className="font-semibold underline">See downloads</Link>
        </div>
      )}
      <main className={`mx-auto w-full flex-1 px-4 py-8 ${game?.resizable ? 'max-w-[1500px]' : 'max-w-6xl'}`}>
        <div key={pageKey} className="page-in">
          <Suspense fallback={<Spinner />}>
            <Outlet />
          </Suspense>
        </div>
        <AchievementToast />
        <SocialPresence />
      </main>
      <footer className="border-t border-slate-800 py-6 text-center text-xs text-slate-500">
        <div className="flex flex-wrap items-center justify-center gap-3">
          <span>© {new Date().getFullYear()} {SITE_NAME} · Engine: Stockfish (GPLv3)</span>
          <Link to="/offline" className="rounded-lg border border-emerald-500/40 px-3 py-1.5 text-emerald-300 hover:bg-emerald-500/10">📲 Play offline</Link>
          <ContactButton className="text-xs" />
          <SupportButton className="text-xs" />
        </div>
      </footer>
    </div>
  )
}
