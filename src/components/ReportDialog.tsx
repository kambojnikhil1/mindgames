import { useState } from 'react'
import { createPortal } from 'react-dom'
import { REPORT_REASONS, reportPlayer, type ReportReason } from '../lib/social'

/** Report a player for fair-play or behaviour problems. */
export default function ReportDialog({ player, gameId, onClose }: { player: { id: string; username: string }; gameId: string | null; onClose: () => void }) {
  const [reason, setReason] = useState<ReportReason>('engine')
  const [details, setDetails] = useState('')
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle')
  const [error, setError] = useState('')

  const submit = async () => {
    setState('busy')
    try {
      await reportPlayer(player.id, gameId, reason, details)
      setState('done')
    } catch (e) {
      setError((e as Error).message)
      setState('idle')
    }
  }

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={onClose}>
      <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={`Report ${player.username}`}>
        {state === 'done' ? (
          <div className="space-y-3 text-center">
            <p className="text-4xl">🛡️</p>
            <h2 className="text-lg font-semibold">Thanks, report received</h2>
            <p className="text-sm text-slate-400">We review reports to keep games fair. Accounts reported by several players are hidden from leaderboards until reviewed.</p>
            <button className="btn-primary" onClick={onClose}>Close</button>
          </div>
        ) : (
          <>
            <h2 className="mb-1 text-lg font-semibold">⚑ Report {player.username}</h2>
            <p className="mb-4 text-sm text-slate-400">{gameId ? 'About this game.' : 'About this player.'} False reports may be ignored.</p>
            <div className="mb-3 space-y-2">
              {REPORT_REASONS.map((r) => (
                <label key={r.key} className="flex cursor-pointer items-center gap-2 text-sm">
                  <input type="radio" name="reason" className="accent-emerald-500" checked={reason === r.key} onChange={() => setReason(r.key)} />
                  {r.label}
                </label>
              ))}
            </div>
            <textarea className="input mb-3 h-24 w-full" maxLength={1000} placeholder="What happened? (optional)" value={details} onChange={(e) => setDetails(e.target.value)} />
            {error && <p className="mb-3 text-sm text-red-400">{error}</p>}
            <div className="flex gap-2">
              <button className="btn-primary flex-1" disabled={state === 'busy'} onClick={submit}>Send report</button>
              <button className="btn-ghost" onClick={onClose}>Cancel</button>
            </div>
          </>
        )}
      </div>
    </div>,
    document.body,
  )
}
