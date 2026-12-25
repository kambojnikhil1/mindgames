import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { LESSONS, LEVELS } from '../core/lessons'
import { getLessonProgress, type LessonProgress } from '../../../lib/training'
import { useAuth } from '../../../lib/auth'

export default function Lessons() {
  const { user, loading } = useAuth()
  const [progress, setProgress] = useState<Record<string, LessonProgress>>({})

  useEffect(() => {
    if (!loading) getLessonProgress(user?.id ?? null).then(setProgress)
  }, [user, loading])

  const done = LESSONS.filter((l) => progress[l.key]?.completed).length
  const next = LESSONS.find((l) => !progress[l.key]?.completed)

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">🎓 Lessons</h1>
          <p className="text-slate-400">A learning path from your first moves to key endgames. Each lesson is interactive.</p>
        </div>
        <div className="w-full max-w-xs">
          <div className="mb-1 flex justify-between text-xs text-slate-400">
            <span>{done} of {LESSONS.length} complete</span>
            <span>{Math.round((done / LESSONS.length) * 100)}%</span>
          </div>
          <div className="h-2 rounded bg-slate-800">
            <div className="h-full rounded bg-emerald-500 transition-all" style={{ width: `${(done / LESSONS.length) * 100}%` }} />
          </div>
          {next && (
            <Link to={`/chess/lessons/${next.key}`} className="btn-primary mt-3 w-full">
              {done === 0 ? 'Start learning' : 'Continue'}: {next.title} →
            </Link>
          )}
        </div>
      </div>

      {LEVELS.map((level) => {
        const lessons = LESSONS.filter((l) => l.level === level.key)
        const levelDone = lessons.filter((l) => progress[l.key]?.completed).length
        return (
          <section key={level.key}>
            <div className="mb-3 flex items-baseline justify-between">
              <div>
                <h2 className="text-lg font-semibold">{level.title}</h2>
                <p className="text-sm text-slate-400">{level.description}</p>
              </div>
              <span className="text-sm text-slate-400">{levelDone}/{lessons.length}</span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {lessons.map((l) => {
                const p = progress[l.key]
                return (
                  <Link
                    key={l.key}
                    to={`/chess/lessons/${l.key}`}
                    className={`card flex items-start gap-3 p-4 transition hover:border-emerald-500/60 ${p?.completed ? 'border-emerald-700/50' : ''}`}
                  >
                    <span className="text-3xl">{l.icon}</span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-semibold">{l.title}</h3>
                        {p?.completed && <span className="text-sm text-emerald-400">✓</span>}
                      </div>
                      <p className="text-sm text-slate-400">{l.summary}</p>
                      <p className="mt-1 text-xs text-slate-500">
                        {l.steps.length} steps{p?.score != null ? ` · best ${p.score}%` : ''}
                      </p>
                    </div>
                  </Link>
                )
              })}
            </div>
          </section>
        )
      })}
    </div>
  )
}
