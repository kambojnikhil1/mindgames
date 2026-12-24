import { Link } from 'react-router-dom'
import { GeneralSettings } from '../components/Settings'
import { LIVE_GAMES } from '../platform/registry'

export default function SettingsPage() {
  const withSettings = LIVE_GAMES.filter((g) => g.settings)
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="mb-1 text-3xl font-extrabold">⚙️ Settings</h1>
        <p className="text-slate-400">The look and sound of the whole portal. Changes apply straight away.</p>
      </div>
      <div className="card">
        <GeneralSettings />
      </div>
      {withSettings.length > 0 && (
        <section className="card">
          <h2 className="mb-1 text-lg font-bold">Game settings</h2>
          <p className="mb-4 text-sm text-slate-400">Each game keeps its own boards, pieces and options. Open them from ⚙️ Settings in the game bar, or here:</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {withSettings.map((g) => (
              <Link key={g.key} to={`${g.path}?settings=1`} className="flex items-center gap-3 rounded-xl border border-slate-800 p-3 transition hover:border-emerald-500/60">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg" style={{ background: `linear-gradient(135deg, ${g.colors[0]}, ${g.colors[1]})` }}>{g.emoji}</span>
                <span className="font-semibold">{g.name}</span>
                <span className="ml-auto text-sm text-emerald-400">Open →</span>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
