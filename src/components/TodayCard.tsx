import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { LESSONS } from '../games/chess/core/lessons'
import { isDue, listRepertoire } from '../games/chess/core/openings'
import { getLessonProgress, getStreak } from '../lib/training'
import { useAuth } from '../lib/auth'

/** Daily training plan: streak, next lesson, due opening drills, daily puzzle. */
export default function TodayCard() {
  const { user, loading } = useAuth()
  const [streak, setStreak] = useState<number | null>(null)
  const [nextLesson, setNextLesson] = useState<(typeof LESSONS)[number] | null | undefined>(undefined)
  const [due, setDue] = useState<number | null>(null)
  const [repSize, setRepSize] = useState(0)

  useEffect(() => {
    if (loading) return
    const uid = user?.id ?? null
    getStreak(uid).then(setStreak)
    getLessonProgress(uid).then((p) => setNextLesson(LESSONS.find((l) => !p[l.key]?.completed) ?? null))
    listRepertoire(uid)
      .then((lines) => {
        setRepSize(lines.length)
        setDue(lines.filter((l) => isDue(l)).length)
      })
      .catch(() => setDue(0))
  }, [user, loading])

  const items = [
    { to: '/chess/puzzles?mode=daily', icon: '📅', title: 'Daily puzzle', sub: 'One puzzle, same for everyone' },
    nextLesson
      ? { to: `/chess/lessons/${nextLesson.key}`, icon: nextLesson.icon, title: `Lesson: ${nextLesson.title}`, sub: nextLesson.summary }
      : nextLesson === null
        ? { to: '/chess/lessons', icon: '🎓', title: 'All lessons complete', sub: 'Replay any lesson to beat your score' }
        : null,
    repSize === 0
      ? { to: '/chess/openings?tab=repertoire', icon: '📖', title: 'Build an opening repertoire', sub: 'Start with a ready-made set of lines' }
      : { to: '/chess/openings?tab=drill', icon: '🔁', title: due ? `${due} opening line${due > 1 ? 's' : ''} to review` : 'Openings reviewed', sub: due ? 'Spaced repetition keeps them fresh' : 'Nothing due, nice work' },
    { to: '/chess/puzzles', icon: '🧩', title: 'Tactics training', sub: 'Rated puzzles at your level' },
  ].filter(Boolean) as { to: string; icon: string; title: string; sub: string }[]

  return (
    <section className="mb-10">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-xl font-semibold">Today’s training</h2>
        <Link to="/chess/achievements" className="flex items-center gap-2 rounded-full bg-slate-800 px-3 py-1 text-sm hover:bg-slate-700" title="Days in a row with any training">
          <span>{streak ? '🔥' : '💤'}</span>
          <span className="font-semibold">{streak ?? '–'}</span>
          <span className="text-slate-400">day streak</span>
        </Link>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {items.map((it) => (
          <Link key={it.to + it.title} to={it.to} className="card flex items-start gap-3 p-4 transition hover:border-emerald-500/60">
            <span className="text-2xl">{it.icon}</span>
            <span className="min-w-0">
              <span className="block font-medium">{it.title}</span>
              <span className="block text-xs text-slate-400">{it.sub}</span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  )
}
