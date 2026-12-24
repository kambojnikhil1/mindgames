import { Link, NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { isSupabaseConfigured } from '../lib/supabase'
import { SITE_NAME } from '../config'
import SupportButton from './SupportButton'
import AchievementToast from './AchievementToast'
import SocialPresence from './SocialPresence'

const LINKS = [
  ['/chess', 'Chess'],
  ['/chess/online', 'Play online'],
  ['/chess/tournaments', 'Tournaments'],
  ['/chess/puzzles', 'Puzzles'],
  ['/chess/lessons', 'Lessons'],
  ['/chess/openings', 'Openings'],
  ['/leaderboard', 'Leaderboard'],
  ['/friends', 'Friends'],
] as const

export default function Layout() {
  const { user, profile, signOut } = useAuth()
  const navClass = ({ isActive }: { isActive: boolean }) =>
    `rounded-md px-3 py-1.5 text-sm ${isActive ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'}`

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b border-slate-800 bg-slate-950/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-4">
            <Link to="/" className="text-lg font-bold">
              🧠 {SITE_NAME}
            </Link>
            <nav className="hidden gap-0.5 lg:flex">
              {LINKS.map(([to, label]) => (
                <NavLink key={to} to={to} end={to === '/chess'} className={navClass}>{label}</NavLink>
              ))}
            </nav>
          </div>
          <div className="flex items-center gap-2">
            <SupportButton />
            {user ? (
              <>
                <Link to={profile?.username ? `/u/${profile.username}` : '/profile'} className="hidden text-sm text-slate-300 hover:text-white sm:inline">
                  {profile?.username ?? user.email}
                </Link>
                <button className="btn-ghost px-3 py-1.5" onClick={signOut}>Sign out</button>
              </>
            ) : (
              isSupabaseConfigured && <Link to="/login" className="btn-primary px-3 py-1.5">Sign in</Link>
            )}
          </div>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-4 pb-2 lg:hidden">
          {[...LINKS, ['/chess/progress', 'Progress'] as const].map(([to, label]) => (
            <NavLink key={to} to={to} end={to === '/chess'} className={navClass}>{label}</NavLink>
          ))}
        </nav>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <Outlet />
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
