import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ACHIEVEMENTS, checkAchievements, earnedAchievements, getStreak } from '../../../lib/training'
import { useAuth } from '../../../lib/auth'

export default function Achievements() {
  const { user, loading } = useAuth()
  const [earned, setEarned] = useState<Record<string, string>>({})
  const [streak, setStreak] = useState(0)

  useEffect(() => {
    if (loading) return
    const uid = user?.id ?? null
    // Catch up on anything earned before achievements existed, then load.
    checkAchievements(uid).finally(() => {
      earnedAchievements(uid).then(setEarned)
      getStreak(uid).then(setStreak)
    })
  }, [user, loading])

  const count = ACHIEVEMENTS.filter((a) => a.key in earned).length

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">🏆 Achievements</h1>
          <p className="text-slate-400">
            {count} of {ACHIEVEMENTS.length} unlocked
            {!user && !loading && (
              <>
                {' · '}
                <Link to="/login?next=/chess/achievements" className="text-emerald-400">Sign in</Link> to keep them in your account
              </>
            )}
          </p>
        </div>
        <div className="card flex items-center gap-3 px-5 py-3">
          <span className="text-3xl">{streak > 0 ? '🔥' : '💤'}</span>
          <div>
            <p className="text-2xl font-bold">{streak} day{streak === 1 ? '' : 's'}</p>
            <p className="text-xs text-slate-400">Training streak</p>
          </div>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {ACHIEVEMENTS.map((a) => {
          const has = a.key in earned
          const when = earned[a.key]
          return (
            <div key={a.key} className={`card flex items-center gap-4 p-4 ${has ? 'border-amber-400/40' : 'opacity-60'}`}>
              <span className={`text-4xl ${has ? '' : 'grayscale'}`}>{has ? a.icon : '🔒'}</span>
              <div>
                <p className="font-semibold">{a.name}</p>
                <p className="text-sm text-slate-400">{a.description}</p>
                {has && when && <p className="mt-1 text-xs text-amber-300/80">Unlocked {new Date(when).toLocaleDateString()}</p>}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
