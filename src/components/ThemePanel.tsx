import { useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useLocation } from 'react-router-dom'
import { gameOfPath } from '../lib/playtime'
import { SETTINGS_TABS, SettingsBody, type SettingsTab } from './Settings'

/** Header button + side panel with quick settings. Opens on the current game's tab. */
export default function ThemePanel() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button className="btn-ghost px-3 py-1.5" onClick={() => setOpen(true)} aria-label="Settings and themes" title="Settings & themes">
        <span className="wiggle inline-block">🎨</span>
        <span className="hidden 2xl:inline">Settings</span>
      </button>
      {open && createPortal(<Panel onClose={() => setOpen(false)} />, document.fullscreenElement ?? document.body)}
    </>
  )
}

function Panel({ onClose }: { onClose: () => void }) {
  const { pathname } = useLocation()
  const [tab, setTab] = useState<SettingsTab>(() => gameOfPath(pathname) ?? 'general')
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40" onClick={onClose}>
      <aside
        className="page-in h-full w-full max-w-md overflow-y-auto border-l border-slate-800 bg-slate-950 p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Settings"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-bold">🎨 Make it yours</h2>
          <button className="text-2xl text-slate-400 hover:text-slate-50" onClick={onClose} aria-label="Close">×</button>
        </div>
        <div className="mb-5 grid grid-cols-4 gap-1 rounded-lg bg-slate-800 p-1 text-xs">
          {SETTINGS_TABS.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`rounded-md px-1 py-1.5 ${tab === t.key ? 'bg-emerald-500 font-semibold' : 'text-slate-300'}`}
              style={tab === t.key ? { color: 'var(--on-accent)' } : undefined}
            >
              {t.label}
            </button>
          ))}
        </div>
        <SettingsBody tab={tab} />
        <Link to={`/settings?tab=${tab}`} onClick={onClose} className="mt-6 block text-center text-sm text-emerald-400 hover:underline">
          Open the full settings page →
        </Link>
      </aside>
    </div>
  )
}
