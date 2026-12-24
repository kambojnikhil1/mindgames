import { useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { GeneralSettings } from './Settings'

/** Header button + side panel for the portal's look and feel. Game options live in each game. */
export default function ThemePanel() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button className="btn-ghost px-3 py-1.5" onClick={() => setOpen(true)} aria-label="Portal look and sound" title="Look & sound">
        <span className="wiggle inline-block">🎨</span>
      </button>
      {open &&
        createPortal(
          <div className="fixed inset-0 z-50 flex justify-end bg-black/40" onClick={() => setOpen(false)}>
            <aside
              className="page-in h-full w-full max-w-md overflow-y-auto border-l border-slate-800 bg-slate-950 p-5 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-label="Look and sound"
            >
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-xl font-bold">🎨 Look & sound</h2>
                <button className="text-2xl text-slate-400 hover:text-slate-50" onClick={() => setOpen(false)} aria-label="Close">×</button>
              </div>
              <GeneralSettings />
              <p className="mt-6 text-xs text-slate-500">Board styles, pieces, symbols and other game options are inside each game: look for ⚙️ Settings in the game bar.</p>
              <Link to="/settings" onClick={() => setOpen(false)} className="mt-3 block text-center text-sm text-emerald-400 hover:underline">
                Open the settings page →
              </Link>
            </aside>
          </div>,
          document.body,
        )}
    </>
  )
}
