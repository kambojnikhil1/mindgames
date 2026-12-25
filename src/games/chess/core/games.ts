// Save and load finished chess games: Supabase when signed in, localStorage otherwise.
import { supabase } from '../../../lib/supabase'
import { checkAchievements, logActivity } from '../../../lib/training'

export interface SavedGame {
  id: string
  created_at: string
  opponent_type: 'ai' | 'human'
  ai_level: number | null
  user_color: 'w' | 'b'
  result: '1-0' | '0-1' | '1/2-1/2' | '*'
  termination: string
  pgn: string
  accuracy_white: number | null
  accuracy_black: number | null
  opponent_name?: string | null
  time_control?: string | null
  rated?: boolean
}

interface GameRow extends Omit<SavedGame, 'user_color'> {
  user_color: 'w' | 'b' | null
  white_id: string | null
  black_id: string | null
  status?: string
  white?: { username: string | null } | null
  black?: { username: string | null } | null
}

/** Human games store no user_color: work it out from who played White. */
function fromRow(row: GameRow, userId: string | null): SavedGame {
  const { white, black, white_id, black_id, ...rest } = row
  void black_id
  const color: 'w' | 'b' = row.user_color ?? (white_id === userId ? 'w' : 'b')
  const opp = color === 'w' ? black : white
  return { ...rest, user_color: color, opponent_name: opp?.username ?? null }
}

const ROW_SELECT =
  'id, created_at, opponent_type, ai_level, user_color, result, termination, pgn, accuracy_white, accuracy_black, white_id, black_id, status, time_control, rated, white:profiles!games_white_id_fkey(username), black:profiles!games_black_id_fkey(username)'

const LOCAL_KEY = 'mindgames.chess.games'

function readLocal(): SavedGame[] {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_KEY) ?? '[]') as SavedGame[]
  } catch {
    return []
  }
}

function writeLocal(games: SavedGame[]) {
  localStorage.setItem(LOCAL_KEY, JSON.stringify(games.slice(0, 200)))
}

export async function saveGame(
  game: Omit<SavedGame, 'id' | 'created_at' | 'accuracy_white' | 'accuracy_black'>,
  userId: string | null,
): Promise<string> {
  if (supabase && userId) {
    const { data, error } = await supabase
      .from('games')
      .insert({
        game_key: 'chess',
        status: 'finished',
        white_id: game.user_color === 'w' ? userId : null,
        black_id: game.user_color === 'b' ? userId : null,
        created_by: userId,
        opponent_type: game.opponent_type,
        ai_level: game.ai_level,
        user_color: game.user_color,
        result: game.result,
        termination: game.termination,
        pgn: game.pgn,
        ended_at: new Date().toISOString(),
      })
      .select('id')
      .single()
    if (!error && data) {
      checkAchievements(userId)
      return data.id as string
    }
    console.error('Saving to Supabase failed, keeping locally', error)
  }
  const id = `local-${crypto.randomUUID()}`
  writeLocal([
    { ...game, id, created_at: new Date().toISOString(), accuracy_white: null, accuracy_black: null },
    ...readLocal(),
  ])
  logActivity()
  checkAchievements(null)
  return id
}

export async function listGames(userId: string | null): Promise<SavedGame[]> {
  const local = readLocal()
  if (supabase && userId) {
    const { data, error } = await supabase
      .from('games')
      .select(ROW_SELECT)
      .eq('game_key', 'chess')
      .eq('status', 'finished')
      .or(`created_by.eq.${userId},white_id.eq.${userId},black_id.eq.${userId}`)
      .order('created_at', { ascending: false })
      .limit(100)
    if (error) console.error(error)
    if (!error && data) return [...(data as unknown as GameRow[]).map((r) => fromRow(r, userId)), ...local]
  }
  return local
}

export async function getGame(id: string): Promise<SavedGame | null> {
  if (id.startsWith('local-')) return readLocal().find((g) => g.id === id) ?? null
  if (!supabase) return null
  const { data } = await supabase.from('games').select(ROW_SELECT).eq('id', id).maybeSingle()
  if (!data) return null
  const { data: session } = await supabase.auth.getSession()
  return fromRow(data as unknown as GameRow, session.session?.user.id ?? null)
}

export async function saveAccuracy(id: string, w: number, b: number) {
  if (id.startsWith('local-')) {
    writeLocal(readLocal().map((g) => (g.id === id ? { ...g, accuracy_white: w, accuracy_black: b } : g)))
    checkAchievements(null)
    return
  }
  await supabase?.from('games').update({ accuracy_white: w, accuracy_black: b }).eq('id', id)
  const { data: session } = (await supabase?.auth.getSession()) ?? { data: null }
  if (session?.session) checkAchievements(session.session.user.id)
}
