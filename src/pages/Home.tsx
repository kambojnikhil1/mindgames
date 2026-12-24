import { Link } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import TodayCard from '../components/TodayCard'
import PortalStats from '../components/PortalStats'
import { ChessDemo, MemoryDemo, SudokuDemo } from '../components/HomeDemos'

const BENEFITS = [
  { icon: '🧠', title: 'Memory and focus', text: 'Holding a plan, remembering where the pairs are, keeping track of candidates: these all exercise working memory, the “mental notepad” we use for learning.' },
  { icon: '🧩', title: 'Problem solving', text: 'Every puzzle is a small problem. You spot patterns, test ideas and check for mistakes: the same habits that help in maths and science.' },
  { icon: '⏳', title: 'Patience and planning', text: 'Chess rewards thinking a few moves ahead and not grabbing the first idea. Practising that pause builds self-control.' },
  { icon: '💪', title: 'A growth mindset', text: 'Levels, streaks and ratings make progress visible. Seeing effort turn into improvement teaches that ability grows with practice.' },
  { icon: '😌', title: 'Calm, deep focus', text: 'A good puzzle can pull you into “flow”: full attention, time flies. A healthier break than endless scrolling.' },
  { icon: '🤝', title: 'Learning from mistakes', text: 'The coach shows what went wrong and why. Losing becomes a lesson, and winning with friends is more fun.' },
]

export default function Home() {
  const { user, profile } = useAuth()
  return (
    <div className="space-y-14">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-slate-800 bg-gradient-to-br from-emerald-500/25 via-slate-900/80 to-slate-950/80 p-6 backdrop-blur-sm sm:p-10">
        <div className="grid items-center gap-8 lg:grid-cols-[1.15fr_1fr]">
          <div>
            <p className="mb-3 inline-block rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-300">🧠 Games that make you smarter</p>
            <h1 className="text-4xl font-extrabold leading-tight sm:text-6xl">
              {user ? (
                <>
                  Welcome back{profile?.username ? `, ${profile.username}` : ''}! <span className="wiggle inline-block">👋</span>
                </>
              ) : (
                <>
                  Train your mind,{' '}
                  <span className="bg-gradient-to-r from-emerald-300 to-emerald-500 bg-clip-text text-transparent">one game at a time.</span>
                </>
              )}
            </h1>
            <p className="mt-4 max-w-xl text-lg text-slate-300">
              Chess with a friendly AI coach, Sudoku from tiny 4×4 to expert, and Memory with animal, dino and space cards. One account saves everything.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link to="/chess/play" className="btn-primary px-5 py-3 text-base">♞ Play chess</Link>
              <Link to="/sudoku" className="btn-ghost px-5 py-3 text-base">🔢 Sudoku</Link>
              <Link to="/memory" className="btn-ghost px-5 py-3 text-base">🧠 Memory</Link>
              <Link to="/dashboard" className="btn-ghost px-5 py-3 text-base">📊 My dashboard</Link>
            </div>
          </div>
          <div className="mx-auto w-full max-w-sm lg:max-w-md">
            <ChessDemo />
          </div>
        </div>
      </section>

      {/* Games */}
      <section>
        <h2 className="mb-4 text-2xl font-bold">Pick a game</h2>
        <div className="grid gap-4 md:grid-cols-3">
          <GameCard to="/chess" title="Chess" emoji="♞" from="#7b6cf0" to2="#3b2fa8" tag="AI coach · Puzzles · Lessons · Online">
            <ul className="space-y-1 text-sm text-white/90">
              <li>🤖 A coach that rates every move and explains it</li>
              <li>🧩 Thousands of puzzles at your level</li>
              <li>🏟️ Play friends and join tournaments</li>
            </ul>
          </GameCard>
          <GameCard to="/sudoku" title="Sudoku" emoji="🔢" from="#f5b23c" to2="#d9600a" tag="Tiny 4×4 to Expert · Daily">
            <div className="mx-auto w-40">
              <SudokuDemo />
            </div>
          </GameCard>
          <GameCard to="/memory" title="Memory" emoji="🧠" from="#f472b6" to2="#b0247a" tag="Animals · Dinos · Space · Food">
            <div className="mx-auto w-44">
              <MemoryDemo />
            </div>
          </GameCard>
        </div>
        <p className="mt-3 text-sm text-slate-500">⚫ Go is coming soon.</p>
      </section>

      <PortalStats />

      {/* Why */}
      <section aria-labelledby="why-h">
        <div className="mb-5 max-w-2xl">
          <h2 id="why-h" className="text-2xl font-bold">Why play mind games?</h2>
          <p className="mt-1 text-slate-400">
            Games like these are a fun way to practise the thinking skills psychologists call <em>executive functions</em>: planning, focus, memory and self-control.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {BENEFITS.map((b) => (
            <div key={b.title} className="card group">
              <div className="mb-2 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/15 text-2xl transition group-hover:scale-110 group-hover:rotate-6">{b.icon}</div>
              <h3 className="font-bold">{b.title}</h3>
              <p className="mt-1 text-sm text-slate-400">{b.text}</p>
            </div>
          ))}
        </div>
        <div className="mt-5 grid gap-4 md:grid-cols-[1.3fr_1fr]">
          <blockquote className="card relative overflow-hidden">
            <span className="absolute -left-1 -top-6 select-none text-8xl text-emerald-500/20">“</span>
            <p className="relative text-lg font-semibold">Every chess master was once a beginner.</p>
            <footer className="relative mt-1 text-sm text-slate-400">— Irving Chernev</footer>
          </blockquote>
          <div className="card">
            <h3 className="font-bold">💡 How to get the most out of it</h3>
            <ul className="mt-2 space-y-1 text-sm text-slate-300">
              <li>⏰ Little and often: 15–20 minutes a day beats one long session.</li>
              <li>🎯 Pick a level that feels slightly too hard.</li>
              <li>🔍 Review your mistakes with the coach after each game.</li>
              <li>🔥 Keep your streak going, and take breaks.</li>
            </ul>
          </div>
        </div>
      </section>

      <TodayCard />

      <section className="card flex flex-wrap items-center gap-4">
        <span className="text-4xl">🎨</span>
        <div className="flex-1">
          <h2 className="text-lg font-bold">Make it yours</h2>
          <p className="text-sm text-slate-400">
            Choose Rainbow Kids, calm Focus, Space, Ocean and more. Pick wooden, marble, glass, metal or water boards, and 3D, glass or gold pieces.
          </p>
        </div>
        <Link to="/settings" className="btn-primary">Open settings</Link>
      </section>
    </div>
  )
}

function GameCard({ to, title, emoji, from, to2, tag, children }: { to: string; title: string; emoji: string; from: string; to2: string; tag: string; children: React.ReactNode }) {
  return (
    <Link
      to={to}
      className="group relative flex min-h-64 flex-col gap-3 overflow-hidden rounded-2xl p-5 text-white shadow-lg transition hover:-translate-y-1 hover:shadow-2xl"
      style={{ background: `linear-gradient(135deg, ${from}, ${to2})`, color: '#fff' }}
    >
      <div className="pointer-events-none absolute -bottom-8 -right-6 select-none text-9xl opacity-15 transition group-hover:rotate-6 group-hover:scale-110">{emoji}</div>
      <div className="relative flex items-center gap-3">
        <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-white/20 text-3xl shadow-inner">{emoji}</span>
        <div>
          <h3 className="text-xl font-bold" style={{ fontFamily: 'var(--font-display)' }}>{title}</h3>
          <p className="text-xs text-white/80">{tag}</p>
        </div>
      </div>
      <div className="relative flex flex-1 items-center">{children}</div>
      <span className="relative self-start rounded-full bg-black/20 px-3 py-1 text-sm font-semibold transition group-hover:bg-black/30">Play →</span>
    </Link>
  )
}
