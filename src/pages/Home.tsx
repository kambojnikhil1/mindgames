import { Suspense, lazy } from 'react'
import { Link } from 'react-router-dom'
import { useTheme } from '../lib/theme'
import { GAMES, LIVE_GAMES, getGame } from '../platform/registry'
import GameTile from '../platform/GameTile'
import type { GameManifest } from '../platform/types'
import { useAuth } from '../lib/auth'
import PortalStats from '../components/PortalStats'
import WhyCarousel from '../components/WhyCarousel'
import ContactButton from '../components/ContactButton'
const TodayCard = lazy(() => import('../components/TodayCard'))
const ChessDemo = lazy(() => import('../games/chess/demo').then((m) => ({ default: m.ChessDemo })))

const FEATURED = LIVE_GAMES.filter((g) => g.featured).sort((a, b) => a.featured! - b.featured!).slice(0, 9)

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
              Chess with a friendly AI coach, 3D Ludo and Carrom, Rummy, Teen Patti, Solitaire and Crazy Eights, Sudoku from tiny 4×4 to expert, and Memory. Download any game and play offline.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link to="/chess/play" className="btn-primary px-5 py-3 text-base">♞ Play chess</Link>
              <Link to="/sudoku" className="btn-ghost px-5 py-3 text-base">🔢 Sudoku</Link>
              <Link to="/ludo" className="btn-ghost px-5 py-3 text-base">🎲 Ludo</Link>
              <Link to="/carrom" className="btn-ghost px-5 py-3 text-base">🎯 Carrom</Link>
              <Link to="/dashboard" className="btn-ghost px-5 py-3 text-base">📊 My dashboard</Link>
            </div>
          </div>
          <div className="mx-auto w-full max-w-sm lg:max-w-md">
            <Suspense fallback={<div className="aspect-square w-full rounded-xl bg-slate-800/40" />}>
              <ChessDemo />
            </Suspense>
          </div>
        </div>
      </section>

      {/* Games */}
      <ContinuePlaying />
      <section>
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-2xl font-bold">Pick a game</h2>
          <Link to="/games" className="font-semibold text-emerald-400 hover:underline">Browse all {LIVE_GAMES.length} games →</Link>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURED.map((g) => <GameTile key={g.key} game={g} />)}
        </div>
        {GAMES.some((g) => g.status === 'soon') && (
          <p className="mt-3 text-sm text-slate-500">
            Coming soon: {GAMES.filter((g) => g.status === 'soon').map((g) => `${g.emoji} ${g.name}`).join(', ')}.
          </p>
        )}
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
        <WhyCarousel />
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

      <Suspense fallback={null}>

        <TodayCard />

      </Suspense>

      <section className="card flex flex-wrap items-center gap-4">
        <span className="text-4xl">🎨</span>
        <div className="flex-1">
          <h2 className="text-lg font-bold">Make it yours</h2>
          <p className="text-sm text-slate-400">
            Choose Rainbow Kids, calm Focus, Space, Ocean and more for the whole portal. Each game has its own ⚙️ Settings too: wooden, marble, glass or water boards, 3D or gold pieces, card packs and more.
          </p>
        </div>
        <Link to="/settings" className="btn-primary">Open settings</Link>
      </section>

      <section className="card flex flex-wrap items-center gap-4 border-sky-500/30">
        <span className="text-4xl">💬</span>
        <div className="flex-1">
          <h2 className="text-lg font-bold">Ideas, changes or a bug?</h2>
          <p className="text-sm text-slate-400">Ask for a new game or feature, suggest a change, or tell us what went wrong. We read every message.</p>
        </div>
        <ContactButton variant="primary" />
      </section>
    </div>
  )
}

function ContinuePlaying() {
  const { prefs } = useTheme()
  const recent = (prefs.recent ?? []).map(getGame).filter((g): g is GameManifest => !!g && g.status !== 'soon').slice(0, 4)
  if (!recent.length) return null
  return (
    <section>
      <h2 className="mb-3 text-lg font-bold">Continue playing</h2>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {recent.map((g) => <GameTile key={g.key} game={g} size="sm" />)}
      </div>
    </section>
  )
}
