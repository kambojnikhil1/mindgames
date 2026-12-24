import { Link } from 'react-router-dom'
import { GAMES } from '../config'
import { useAuth } from '../lib/auth'
import TodayCard from '../components/TodayCard'

const GAME_STYLE: Record<string, { from: string; to: string; tag: string }> = {
  chess: { from: '#7b6cf0', to: '#3b2fa8', tag: 'Learn · Puzzles · Play online' },
  sudoku: { from: '#f5b23c', to: '#d9600a', tag: 'Tiny 4×4 to Expert' },
  memory: { from: '#f472b6', to: '#b0247a', tag: 'Animals · Space · Dinos' },
  go: { from: '#64748b', to: '#1e293b', tag: 'Coming soon' },
}

export default function Home() {
  const { user, profile } = useAuth()
  return (
    <div className="space-y-10">
      <section className="relative overflow-hidden rounded-3xl border border-slate-800 bg-gradient-to-br from-emerald-500/25 via-slate-900/80 to-slate-950/80 p-8 backdrop-blur-sm sm:p-12">
        <div className="pointer-events-none absolute -right-10 -top-10 select-none text-[10rem] leading-none opacity-15 sm:text-[14rem]">♞</div>
        <p className="mb-2 inline-block rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-300">🧠 Games that make you smarter</p>
        <h1 className="text-4xl font-extrabold sm:text-6xl">
          {user ? (
            <>
              Welcome back{profile?.username ? `, ${profile.username}` : ''}! <span className="inline-block wiggle">👋</span>
            </>
          ) : (
            <>
              Train your mind, <span className="bg-gradient-to-r from-emerald-300 to-emerald-500 bg-clip-text text-transparent">one game at a time.</span>
            </>
          )}
        </h1>
        <p className="mt-4 max-w-2xl text-lg text-slate-300">
          Chess, Sudoku and Memory in one place. One account saves everything, and your dashboard shows your levels, points and play time for every game.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link to="/chess/play" className="btn-primary px-5 py-3 text-base">♞ Play chess</Link>
          <Link to="/dashboard" className="btn-ghost px-5 py-3 text-base">📊 My dashboard</Link>
          <Link to="/chess/puzzles?mode=daily" className="btn-ghost px-5 py-3 text-base">📅 Daily puzzle</Link>
        </div>
      </section>

      <section>
        <h2 className="mb-4 text-2xl font-bold">Pick a game</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {GAMES.map((g) => {
            const st = GAME_STYLE[g.key] ?? GAME_STYLE.go
            const inner = (
              <>
                <div className="pointer-events-none absolute -bottom-6 -right-4 select-none text-8xl opacity-25 transition group-hover:scale-110 group-hover:rotate-6">{g.emoji}</div>
                <div className="relative">
                  <div className="mb-3 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-white/20 text-4xl shadow-inner">{g.emoji}</div>
                  <h3 className="text-xl font-bold" style={{ fontFamily: 'var(--font-display)' }}>{g.name}</h3>
                  <p className="mt-1 text-sm text-white/85">{g.description}</p>
                  <p className="mt-3 inline-block rounded-full bg-black/20 px-2.5 py-0.5 text-xs font-medium">{st.tag}</p>
                </div>
              </>
            )
            const cls = 'group relative block min-h-48 overflow-hidden rounded-2xl p-5 text-white shadow-lg transition'
            const style = { background: `linear-gradient(135deg, ${st.from}, ${st.to})`, color: '#fff' }
            return g.available ? (
              <Link key={g.key} to={g.path} className={`${cls} hover:-translate-y-1 hover:shadow-2xl`} style={style}>
                {inner}
              </Link>
            ) : (
              <div key={g.key} className={`${cls} opacity-60`} style={style}>{inner}</div>
            )
          })}
        </div>
      </section>

      <TodayCard />

      <section className="card flex flex-wrap items-center gap-4">
        <span className="text-4xl">🎨</span>
        <div className="flex-1">
          <h2 className="text-lg font-bold">Make it yours</h2>
          <p className="text-sm text-slate-400">Tap <b>Theme</b> at the top to pick Space, Ocean, Candy, Jungle and more. Change chess boards and pieces, Sudoku animals and fruits, and Memory card packs.</p>
        </div>
      </section>
    </div>
  )
}
