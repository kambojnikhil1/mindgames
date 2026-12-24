import { useSearchParams } from 'react-router-dom'
import { SETTINGS_TABS, SettingsBody, type SettingsTab } from '../components/Settings'

export default function SettingsPage() {
  const [params, setParams] = useSearchParams()
  const tab = (SETTINGS_TABS.find((t) => t.key === params.get('tab'))?.key ?? 'general') as SettingsTab
  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="mb-1 text-3xl font-extrabold">⚙️ Settings</h1>
      <p className="mb-6 text-slate-400">General look and sound, plus the style of each game. Changes apply straight away.</p>
      <div className="grid gap-6 md:grid-cols-[200px_1fr]">
        <nav className="flex gap-1 overflow-x-auto md:flex-col" aria-label="Settings sections">
          {SETTINGS_TABS.map((t) => (
            <button
              key={t.key}
              onClick={() => setParams({ tab: t.key })}
              className={`whitespace-nowrap rounded-lg px-3 py-2 text-left text-sm transition ${tab === t.key ? 'bg-emerald-500/20 font-semibold text-emerald-300' : 'text-slate-300 hover:bg-slate-800'}`}
            >
              {t.label}
            </button>
          ))}
          <p className="mt-2 hidden px-3 text-xs text-slate-500 md:block">{tab === 'general' ? 'Applies to the whole portal.' : 'Only for this game.'}</p>
        </nav>
        <div className="card">
          <SettingsBody tab={tab} />
        </div>
      </div>
    </div>
  )
}
