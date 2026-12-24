// Save and load finished chess games: Supabase when signed in, localStorage otherwise.
import { supabase } from '../lib/supabase'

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
}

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
    if (!error && data) return data.id as string
    console.error('Saving to Supabase failed, keeping locally', error)
  }
  const id = `local-${crypto.randomUUID()}`
  writeLocal([
    { ...game, id, created_at: new Date().toISOString(), accuracy_white: null, accuracy_black: null },
    ...readLocal(),
  ])
  return id
}

export async function listGames(userId: string | null): Promise<SavedGame[]> {
  const local = readLocal()
  if (supabase && userId) {
    const { data, error } = await supabase
      .from('games')
      .select('id, created_at, opponent_type, ai_level, user_color, result, termination, pgn, accuracy_white, accuracy_black')
      .eq('game_key', 'chess')
      .eq('created_by', userId)
      .order('created_at', { ascending: false })
      .limit(100)
    if (!error && data) return [...(data as SavedGame[]), ...local]
  }
  return local
}

export async function getGame(id: string): Promise<SavedGame | null> {
  if (id.startsWith('local-')) return readLocal().find((g) => g.id === id) ?? null
  if (!supabase) return null
  const { data } = await supabase.from('games').select('*').eq('id', id).maybeSingle()
  return (data as SavedGame) ?? null
}

export async function saveAccuracy(id: string, w: number, b: number) {
  if (id.startsWith('local-')) {
    writeLocal(readLocal().map((g) => (g.id === id ? { ...g, accuracy_white: w, accuracy_black: b } : g)))
    return
  }
  await supabase?.from('games').update({ accuracy_white: w, accuracy_black: b }).eq('id', id)
}
