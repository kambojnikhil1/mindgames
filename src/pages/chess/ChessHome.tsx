import { Link } from 'react-router-dom'

const MODES = [
  { to: '/chess/play', title: 'Play vs Computer', desc: '8 strength levels with practice mode: undo, hints and threat warnings.', icon: '🤖', ready: true },
  { to: '/chess/analysis', title: 'Analysis', desc: 'Paste any PGN to see accuracy, blunders and the best moves from Stockfish.', icon: '🔍', ready: true },
  { to: '/chess/history', title: 'My games', desc: 'Every game you finish is saved. Replay and review it.', icon: '📚', ready: true },
  { to: '#', title: 'Puzzles', desc: 'Tactics trainer with themes and a puzzle rating.', icon: '🧩', ready: false },
  { to: '#', title: 'Play a friend', desc: 'Real-time games with clocks via a shareable link.', icon: '⚔️', ready: false },
  { to: '#', title: 'Openings & lessons', desc: 'Repertoire builder, drills and structured lessons.', icon: '🎓', ready: false },
]

export default function ChessHome() {
  return (
    <div>
      <h1 className="mb-1 text-3xl font-bold">♞ Chess</h1>
      <p className="mb-8 text-slate-400">Learn, train, then test yourself against the engine or a real opponent.</p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {MODES.map((m) =>
          m.ready ? (
            <Link key={m.title} to={m.to} className="card transition hover:border-emerald-500/60 hover:bg-slate-900">
              <div className="mb-3 text-3xl">{m.icon}</div>
              <h2 className="font-semibold">{m.title}</h2>
              <p className="mt-1 text-sm text-slate-400">{m.desc}</p>
            </Link>
          ) : (
            <div key={m.title} className="card opacity-60">
              <div className="mb-3 flex items-center justify-between text-3xl">
                {m.icon}
                <span className="rounded bg-slate-800 px-2 py-0.5 text-xs text-slate-400">Coming soon</span>
              </div>
              <h2 className="font-semibold">{m.title}</h2>
              <p className="mt-1 text-sm text-slate-400">{m.desc}</p>
            </div>
          ),
        )}
      </div>
    </div>
  )
}
