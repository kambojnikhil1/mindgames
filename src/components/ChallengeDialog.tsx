import { useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { TIME_CONTROLS, createChallenge } from '../games/chess/core/online'
import { useAuth } from '../lib/auth'

/** Pick a time control and send a direct challenge to one player. */
export default function ChallengeDialog({ opponent, onClose }: { opponent: { id: string; username: string }; onClose: () => void }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [tc, setTc] = useState(() => localStorage.getItem('mindgames.chess.tc') ?? '5+3')
  const [color, setColor] = useState<'w' | 'b' | 'random'>('random')
  const [rated, setRated] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const selected = TIME_CONTROLS.find((t) => t.label === tc) ?? TIME_CONTROLS[5]

  const send = async () => {
    if (!user) return
    setBusy(true)
    try {
      const id = await createChallenge(user.id, selected, color, rated, opponent.id)
      navigate(`/chess/challenge/${id}`)
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={onClose}>
      <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={`Challenge ${opponent.username}`}>
        <h2 className="mb-4 text-lg font-semibold">⚔️ Challenge {opponent.username}</h2>
        <div className="mb-4 flex flex-wrap gap-2">
          {TIME_CONTROLS.map((t) => (
            <button
              key={t.label}
              onClick={() => setTc(t.label)}
              className={`rounded-lg border px-3 py-1.5 text-sm ${tc === t.label ? 'border-emerald-500 bg-emerald-500/10' : 'border-slate-700 hover:border-slate-500'}`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="mb-4 flex gap-2">
          {(
            [
              ['w', '♔ White'],
              ['random', '🎲 Random'],
              ['b', '♚ Black'],
            ] as const
          ).map(([c, label]) => (
            <button key={c} onClick={() => setColor(c)} className={`flex-1 rounded-lg border px-3 py-2 text-sm ${color === c ? 'border-emerald-500 bg-emerald-500/10' : 'border-slate-700'}`}>
              {label}
            </button>
          ))}
        </div>
        <label className="mb-4 flex items-center gap-2 text-sm">
          <input type="checkbox" className="accent-emerald-500" checked={rated && selected.initialMs !== null} disabled={selected.initialMs === null} onChange={(e) => setRated(e.target.checked)} />
          Rated
        </label>
        {error && <p className="mb-3 text-sm text-red-400">{error}</p>}
        <div className="flex gap-2">
          <button className="btn-primary flex-1" onClick={send} disabled={busy}>{busy ? 'Sending…' : 'Send challenge'}</button>
          <button className="btn-ghost" onClick={onClose}>Cancel</button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
