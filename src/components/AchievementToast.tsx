import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { onAchievements, type AchievementDef } from '../lib/training'
import { sounds } from '../chess/sound'

/** Pops up when new achievements are earned anywhere in the app. */
export default function AchievementToast() {
  const [items, setItems] = useState<(AchievementDef & { uid: number })[]>([])

  useEffect(
    () =>
      onAchievements((defs) => {
        sounds.end()
        const stamped = defs.map((d, i) => ({ ...d, uid: Date.now() + i }))
        setItems((cur) => [...cur, ...stamped])
        for (const d of stamped) setTimeout(() => setItems((cur) => cur.filter((x) => x.uid !== d.uid)), 6000)
      }),
    [],
  )

  if (!items.length) return null
  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-50 flex flex-col gap-2" role="status" aria-live="polite">
      {items.map((a) => (
        <Link
          key={a.uid}
          to="/chess/achievements"
          className="pointer-events-auto flex items-center gap-3 rounded-xl border border-amber-400/50 bg-slate-900 px-4 py-3 shadow-2xl shadow-black/50"
        >
          <span className="text-3xl">{a.icon}</span>
          <span>
            <span className="block text-xs uppercase tracking-wide text-amber-300">Achievement unlocked</span>
            <span className="block font-semibold">{a.name}</span>
            <span className="block text-xs text-slate-400">{a.description}</span>
          </span>
        </Link>
      ))}
    </div>
  )
}
