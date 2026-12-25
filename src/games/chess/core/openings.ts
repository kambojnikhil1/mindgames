// Opening book (Lichess chess-openings, CC0) and the personal repertoire with spaced repetition.
import { Chess } from 'chess.js'
import { supabase } from '../../../lib/supabase'
import { logActivity } from '../../../lib/training'
import { asset } from '../../../lib/paths'
export { STARTERS } from './starters'

// ---------------------------------------------------------------------------
// Book
// ---------------------------------------------------------------------------

interface BookData {
  names: Record<string, [string, string, string]> // epd -> [eco, name, pgn]
  next: Record<string, [string, number][]> // epd -> [[san, lines through it]]
}

let book: Promise<BookData> | null = null
export function loadBook(): Promise<BookData> {
  book ??= fetch(asset('/openings.json')).then((r) => {
    if (!r.ok) throw new Error('Could not load the opening book')
    return r.json()
  })
  return book
}

export const epd = (fen: string) => fen.split(' ').slice(0, 4).join(' ')

export interface OpeningName {
  eco: string
  name: string
  pgn: string
}

/** Name of the deepest named position along a sequence of SAN moves. */
export function nameFor(data: BookData, sans: string[]): (OpeningName & { ply: number }) | null {
  const c = new Chess()
  let found: (OpeningName & { ply: number }) | null = null
  for (let i = 0; i <= sans.length; i++) {
    const n = data.names[epd(c.fen())]
    if (n) found = { eco: n[0], name: n[1], pgn: n[2], ply: i }
    if (i < sans.length) {
      try {
        c.move(sans[i])
      } catch {
        break
      }
    }
  }
  return found
}

export function bookMoves(data: BookData, fen: string) {
  return (data.next[epd(fen)] ?? []).map(([san, lines]) => {
    const c = new Chess(fen)
    c.move(san)
    const n = data.names[epd(c.fen())]
    return { san, lines, name: n ? n[1] : null }
  })
}

// ---------------------------------------------------------------------------
// Repertoire
// ---------------------------------------------------------------------------

export interface RepLine {
  id: string
  color: 'w' | 'b'
  name: string
  pgn: string // space-separated SAN moves from the start position, e.g. "e4 e5 Nf3 Nc6 Bc4"
  ease: number
  interval_days: number
  next_review_at: string
  reviews: number
  lapses: number
  last_reviewed_at: string | null
  created_at: string
}

export const sansOf = (line: Pick<RepLine, 'pgn'>) => line.pgn.trim().split(/\s+/).filter(Boolean)

export function formatSans(sans: string[], startPly = 0) {
  return sans
    .map((s, i) => {
      const ply = startPly + i
      return ply % 2 === 0 ? `${ply / 2 + 1}. ${s}` : i === 0 ? `${Math.floor(ply / 2) + 1}… ${s}` : s
    })
    .join(' ')
}

const LOCAL_KEY = 'mindgames.chess.repertoire'
const readLocal = (): RepLine[] => {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_KEY) ?? '[]')
  } catch {
    return []
  }
}
const writeLocal = (lines: RepLine[]) => localStorage.setItem(LOCAL_KEY, JSON.stringify(lines))
const isRemote = (userId: string | null) => Boolean(supabase && userId)
const COLS = 'id, color, name, pgn, ease, interval_days, next_review_at, reviews, lapses, last_reviewed_at, created_at'

export async function listRepertoire(userId: string | null): Promise<RepLine[]> {
  if (isRemote(userId)) {
    const { data, error } = await supabase!.from('repertoire_lines').select(COLS).eq('user_id', userId!).order('created_at')
    if (error) throw error
    return (data ?? []).map((r) => ({ ...r, ease: Number(r.ease) })) as RepLine[]
  }
  return readLocal()
}

export async function addLines(userId: string | null, lines: { color: 'w' | 'b'; name: string; pgn: string }[]) {
  const existing = await listRepertoire(userId)
  const fresh = lines.filter((l) => !existing.some((e) => e.color === l.color && e.pgn === l.pgn))
  if (!fresh.length) return 0
  if (isRemote(userId)) {
    const { error } = await supabase!.from('repertoire_lines').insert(fresh.map((l) => ({ ...l, user_id: userId })))
    if (error) throw error
  } else {
    const now = new Date().toISOString()
    writeLocal([
      ...existing,
      ...fresh.map((l) => ({
        ...l,
        id: crypto.randomUUID(),
        ease: 2.5,
        interval_days: 0,
        next_review_at: now,
        reviews: 0,
        lapses: 0,
        last_reviewed_at: null,
        created_at: now,
      })),
    ])
  }
  return fresh.length
}

export async function deleteLine(userId: string | null, id: string) {
  if (isRemote(userId)) {
    const { error } = await supabase!.from('repertoire_lines').delete().eq('id', id)
    if (error) throw error
  } else writeLocal(readLocal().filter((l) => l.id !== id))
}

/** SM-2 style update. quality: 5 = perfect, 3 = one slip, 1 = several mistakes. */
export function schedule(line: RepLine, quality: number, now = new Date()) {
  let { ease, interval_days, lapses } = line
  ease = Math.max(1.3, ease + 0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02))
  if (quality < 3) {
    interval_days = 0
    lapses += 1
  } else if (interval_days === 0) interval_days = 1
  else if (interval_days === 1) interval_days = 3
  else interval_days = Math.round(interval_days * ease)
  // A failed line comes back in 10 minutes; others at the start of the due day.
  const next = new Date(now.getTime() + (interval_days === 0 ? 10 * 60_000 : interval_days * 86_400_000 - 3_600_000))
  return {
    ease: Math.round(ease * 100) / 100,
    interval_days,
    lapses,
    reviews: line.reviews + 1,
    next_review_at: next.toISOString(),
    last_reviewed_at: now.toISOString(),
  }
}

export async function recordReview(userId: string | null, line: RepLine, mistakes: number) {
  logActivity()
  const quality = mistakes === 0 ? 5 : mistakes === 1 ? 3 : 1
  const upd = schedule(line, quality)
  if (isRemote(userId)) {
    const { error } = await supabase!.from('repertoire_lines').update(upd).eq('id', line.id)
    if (error) throw error
  } else writeLocal(readLocal().map((l) => (l.id === line.id ? { ...l, ...upd } : l)))
  return { ...line, ...upd }
}

export const isDue = (l: RepLine, now = Date.now()) => new Date(l.next_review_at).getTime() <= now
