import { Link, NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { isSupabaseConfigured } from '../lib/supabase'
import { SITE_NAME } from '../config'
import SupportButton from './SupportButton'
import AchievementToast from './AchievementToast'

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
            <nav className="hidden gap-1 md:flex">
              <NavLink to="/chess" end className={navClass}>Chess</NavLink>
              <NavLink to="/chess/online" className={navClass}>Play online</NavLink>
              <NavLink to="/chess/puzzles" className={navClass}>Puzzles</NavLink>
              <NavLink to="/chess/lessons" className={navClass}>Lessons</NavLink>
              <NavLink to="/chess/openings" className={navClass}>Openings</NavLink>
              <NavLink to="/chess/progress" className={navClass}>Progress</NavLink>
            </nav>
          </div>
          <div className="flex items-center gap-2">
            <SupportButton />
            {user ? (
              <>
                <Link to="/profile" className="hidden text-sm text-slate-300 hover:text-white sm:inline">
                  {profile?.username ?? user.email}
                </Link>
                <button className="btn-ghost px-3 py-1.5" onClick={signOut}>Sign out</button>
              </>
            ) : (
              isSupabaseConfigured && <Link to="/login" className="btn-primary px-3 py-1.5">Sign in</Link>
            )}
          </div>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-4 pb-2 md:hidden">
          <NavLink to="/chess" end className={navClass}>Chess</NavLink>
          <NavLink to="/chess/online" className={navClass}>Online</NavLink>
          <NavLink to="/chess/puzzles" className={navClass}>Puzzles</NavLink>
          <NavLink to="/chess/lessons" className={navClass}>Lessons</NavLink>
          <NavLink to="/chess/openings" className={navClass}>Openings</NavLink>
          <NavLink to="/chess/progress" className={navClass}>Progress</NavLink>
          <NavLink to="/chess/history" className={navClass}>Games</NavLink>
        </nav>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <Outlet />
        <AchievementToast />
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
