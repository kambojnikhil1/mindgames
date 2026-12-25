// Shared training state: lesson progress, guest activity log, streaks, achievements.
// Signed-in users are stored in Supabase; guests in localStorage.
import { supabase } from './supabase'
import { LESSONS, type Level } from '../games/chess/core/lessons'

const local = {
  get<T>(key: string, fallback: T): T {
    try {
      const v = localStorage.getItem(key)
      return v ? (JSON.parse(v) as T) : fallback
    } catch {
      return fallback
    }
  },
  set(key: string, v: unknown) {
    localStorage.setItem(key, JSON.stringify(v))
  },
}

const remote = (userId: string | null) => Boolean(supabase && userId)
const today = () => new Date().toISOString().slice(0, 10)

// ---------------------------------------------------------------------------
// Activity (guests) & streaks
// ---------------------------------------------------------------------------

/** Record that the user trained today (guests only; the server derives it for signed-in users). */
export function logActivity() {
  const days = local.get<string[]>('mindgames.activity', [])
  const d = today()
  if (!days.includes(d)) local.set('mindgames.activity', [...days.slice(-400), d])
}

function localStreak(): number {
  const days = new Set(local.get<string[]>('mindgames.activity', []))
  // Older guest data: also count puzzle attempts and games.
  for (const a of local.get<{ attempts: { at: string }[] }>('mindgames.chess.puzzles', { attempts: [] }).attempts) days.add(a.at.slice(0, 10))
  for (const g of local.get<{ created_at: string }[]>('mindgames.chess.games', [])) days.add(g.created_at.slice(0, 10))
  const d = new Date()
  if (!days.has(d.toISOString().slice(0, 10))) d.setUTCDate(d.getUTCDate() - 1)
  let n = 0
  while (days.has(d.toISOString().slice(0, 10))) {
    n++
    d.setUTCDate(d.getUTCDate() - 1)
  }
  return n
}

export async function getStreak(userId: string | null): Promise<number> {
  if (remote(userId)) {
    const { data, error } = await supabase!.rpc('my_streak')
    if (!error && typeof data === 'number') return data
  }
  return localStreak()
}

// ---------------------------------------------------------------------------
// Lesson progress
// ---------------------------------------------------------------------------

export interface LessonProgress {
  lesson_key: string
  completed: boolean
  score: number | null
}

export async function getLessonProgress(userId: string | null): Promise<Record<string, LessonProgress>> {
  const out: Record<string, LessonProgress> = local.get('mindgames.lessons', {})
  if (remote(userId)) {
    const { data } = await supabase!.from('lesson_progress').select('lesson_key, completed, score').eq('user_id', userId!)
    for (const r of (data ?? []) as LessonProgress[]) out[r.lesson_key] = r
  }
  return out
}

export async function completeLesson(userId: string | null, key: string, score: number) {
  logActivity()
  const all = local.get<Record<string, LessonProgress>>('mindgames.lessons', {})
  const best = Math.max(score, all[key]?.score ?? 0)
  all[key] = { lesson_key: key, completed: true, score: best }
  local.set('mindgames.lessons', all)
  if (remote(userId)) {
    await supabase!
      .from('lesson_progress')
      .upsert({ user_id: userId, lesson_key: key, completed: true, score: best, updated_at: new Date().toISOString() })
  }
}

export function levelComplete(progress: Record<string, LessonProgress>, level: Level) {
  return LESSONS.filter((l) => l.level === level).every((l) => progress[l.key]?.completed)
}

// ---------------------------------------------------------------------------
// Achievements
// ---------------------------------------------------------------------------

export interface AchievementDef {
  key: string
  name: string
  description: string
  icon: string
}

// Mirrors the rows inserted by supabase/migrations/*_training.sql.
export const ACHIEVEMENTS: AchievementDef[] = [
  { key: 'first_game', name: 'First move', description: 'Finish your first chess game', icon: '♟' },
  { key: 'first_win_ai', name: 'Machine tamer', description: 'Beat the computer for the first time', icon: '🤖' },
  { key: 'beat_expert', name: 'Giant slayer', description: 'Beat the computer on Expert or higher', icon: '🏆' },
  { key: 'accuracy_90', name: 'Precision', description: 'Play a reviewed game with 90%+ accuracy', icon: '🎯' },
  { key: 'first_online_win', name: 'Real rival', description: 'Win your first game against a person', icon: '⚔️' },
  { key: 'rated_10', name: 'Competitor', description: 'Finish 10 rated online games', icon: '📊' },
  { key: 'puzzles_10', name: 'Warm-up', description: 'Solve 10 puzzles', icon: '🧩' },
  { key: 'puzzles_100', name: 'Tactician', description: 'Solve 100 puzzles', icon: '🧠' },
  { key: 'puzzles_500', name: 'Pattern master', description: 'Solve 500 puzzles', icon: '💎' },
  { key: 'puzzle_1800', name: 'Sharp eye', description: 'Reach a puzzle rating of 1800', icon: '🦅' },
  { key: 'lesson_first', name: 'Student', description: 'Complete your first lesson', icon: '📘' },
  { key: 'path_beginner', name: 'Foundations', description: 'Complete every Beginner lesson', icon: '🎓' },
  { key: 'path_intermediate', name: 'Tactics school', description: 'Complete every Intermediate lesson', icon: '🏅' },
  { key: 'path_advanced', name: 'Endgame expert', description: 'Complete every Advanced lesson', icon: '👑' },
  { key: 'repertoire_5', name: 'Opening book', description: 'Save 5 lines to your repertoire', icon: '📖' },
  { key: 'drills_25', name: 'Booked up', description: 'Complete 25 opening drills', icon: '🔁' },
  { key: 'streak_3', name: 'Habit forming', description: 'Train 3 days in a row', icon: '✨' },
  { key: 'streak_7', name: 'On a roll', description: 'Train 7 days in a row', icon: '🔥' },
  { key: 'streak_30', name: 'Unstoppable', description: 'Train 30 days in a row', icon: '🌋' },
]

type Listener = (defs: AchievementDef[]) => void
const listeners = new Set<Listener>()
/** Subscribe to "new achievement earned" events (used by the toast). */
export function onAchievements(fn: Listener) {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

function pathClaims(progress: Record<string, LessonProgress>) {
  return (['beginner', 'intermediate', 'advanced'] as const).filter((l) => levelComplete(progress, l)).map((l) => `path_${l}`)
}

/** Guest-mode achievement checks from local data. */
async function localEarned(): Promise<string[]> {
  const out: string[] = []
  const games = local.get<{ result: string; user_color: 'w' | 'b'; ai_level: number | null; accuracy_white: number | null; accuracy_black: number | null; pgn: string }[]>('mindgames.chess.games', [])
  const won = (g: (typeof games)[number]) => (g.result === '1-0' && g.user_color === 'w') || (g.result === '0-1' && g.user_color === 'b')
  if (games.some((g) => g.result !== '*')) out.push('first_game')
  if (games.some(won)) out.push('first_win_ai')
  if (games.some((g) => won(g) && (g.ai_level ?? 0) >= 6)) out.push('beat_expert')
  if (games.some((g) => ((g.user_color === 'w' ? g.accuracy_white : g.accuracy_black) ?? 0) >= 90 && g.pgn.length > 60)) out.push('accuracy_90')
  const pz = local.get<{ rating: { rating: number }; attempts: { solved: boolean }[] }>('mindgames.chess.puzzles', { rating: { rating: 1500 }, attempts: [] })
  const solved = pz.attempts.filter((a) => a.solved).length
  if (solved >= 10) out.push('puzzles_10')
  if (solved >= 100) out.push('puzzles_100')
  if (solved >= 500) out.push('puzzles_500')
  if (pz.attempts.length && pz.rating.rating >= 1800) out.push('puzzle_1800')
  const lessons = local.get<Record<string, LessonProgress>>('mindgames.lessons', {})
  if (Object.values(lessons).some((l) => l.completed)) out.push('lesson_first')
  out.push(...pathClaims(lessons))
  const rep = local.get<{ reviews: number }[]>('mindgames.chess.repertoire', [])
  if (rep.length >= 5) out.push('repertoire_5')
  if (rep.reduce((a, r) => a + (r.reviews ?? 0), 0) >= 25) out.push('drills_25')
  const streak = localStreak()
  if (streak >= 3) out.push('streak_3')
  if (streak >= 7) out.push('streak_7')
  if (streak >= 30) out.push('streak_30')
  return out
}

/** Check for newly earned achievements and announce them. Call after any training action. */
export async function checkAchievements(userId: string | null): Promise<AchievementDef[]> {
  let fresh: string[] = []
  try {
    if (remote(userId)) {
      const progress = await getLessonProgress(userId)
      const { data } = await supabase!.rpc('refresh_achievements', { p_claims: pathClaims(progress) })
      fresh = (data as string[] | null) ?? []
    } else {
      const have = new Set(local.get<string[]>('mindgames.achievements', []))
      const now = await localEarned()
      fresh = now.filter((k) => !have.has(k))
      local.set('mindgames.achievements', [...have, ...fresh])
    }
  } catch (e) {
    console.error('Achievement check failed', e)
  }
  const defs = fresh.map((k) => ACHIEVEMENTS.find((a) => a.key === k)).filter(Boolean) as AchievementDef[]
  if (defs.length) listeners.forEach((l) => l(defs))
  return defs
}

export async function earnedAchievements(userId: string | null): Promise<Record<string, string>> {
  if (remote(userId)) {
    const { data } = await supabase!.from('user_achievements').select('achievement_key, earned_at').eq('user_id', userId!)
    return Object.fromEntries(((data ?? []) as { achievement_key: string; earned_at: string }[]).map((r) => [r.achievement_key, r.earned_at]))
  }
  return Object.fromEntries(local.get<string[]>('mindgames.achievements', []).map((k) => [k, '']))
}
