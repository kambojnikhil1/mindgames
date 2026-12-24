import { Link } from 'react-router-dom'
import { GAMES } from '../config'
import { useAuth } from '../lib/auth'
import TodayCard from '../components/TodayCard'

export default function Home() {
  const { user, profile } = useAuth()
  return (
    <div>
      <section className="mb-10 rounded-3xl border border-slate-800 bg-gradient-to-br from-emerald-900/40 via-slate-900 to-slate-950 p-8 sm:p-12">
        <h1 className="text-3xl font-extrabold sm:text-5xl">
          {user ? `Welcome back${profile?.username ? `, ${profile.username}` : ''}!` : 'Train your mind, one game at a time.'}
        </h1>
        <p className="mt-3 max-w-2xl text-slate-300">
          Learn and refine your skills, review every game with a strong engine, then test yourself against the computer or real opponents.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link to="/chess/play" className="btn-primary px-5 py-3 text-base">♞ Play chess now</Link>
          <Link to="/chess/puzzles?mode=daily" className="btn-ghost px-5 py-3 text-base">📅 Daily puzzle</Link>
          <Link to="/chess/puzzles" className="btn-ghost px-5 py-3 text-base">🧩 Train tactics</Link>
        </div>
      </section>

      <TodayCard />

      <h2 className="mb-4 text-xl font-semibold">Games</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {GAMES.map((g) =>
          g.available ? (
            <Link key={g.key} to={g.path} className="card transition hover:border-emerald-500/60">
              <div className="mb-2 text-4xl">{g.emoji}</div>
              <h3 className="font-semibold">{g.name}</h3>
              <p className="mt-1 text-sm text-slate-400">{g.description}</p>
            </Link>
          ) : (
            <div key={g.key} className="card opacity-50">
              <div className="mb-2 flex items-center justify-between text-4xl">
                {g.emoji}
                <span className="rounded bg-slate-800 px-2 py-0.5 text-xs text-slate-400">Coming soon</span>
              </div>
              <h3 className="font-semibold">{g.name}</h3>
              <p className="mt-1 text-sm text-slate-400">{g.description}</p>
            </div>
          ),
        )}
      </div>
    </div>
  )
}
