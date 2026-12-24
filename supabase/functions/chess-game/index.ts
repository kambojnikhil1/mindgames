// Supabase Edge Function: validates chess moves for games between people.
//
// POST { game_id, uci, ply } with the player's access token (supabase.functions.invoke
// adds it). The move is checked with chess.js against the game's stored PGN, then
// written by public.apply_move(), which also runs the clock and ends the game.
//
// Deploy: Supabase Dashboard -> Edge Functions -> Deploy a new function -> Via editor,
// name it `chess-game`, paste this file, and turn OFF "Verify JWT" (we verify here).
// Or with the CLI: npx supabase functions deploy chess-game --no-verify-jwt

import { createClient } from 'npm:@supabase/supabase-js@2'
import { Chess } from 'npm:chess.js@1.4.0'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

export interface MoveCheck {
  ok: boolean
  error?: string
  san?: string
  uci?: string
  fen?: string
  result?: '1-0' | '0-1' | '1/2-1/2' | null
  termination?: string | null
}

/** Pure move validation: replay the game's PGN, try the move, detect game end. */
export function checkMove(pgn: string, uci: string): MoveCheck {
  if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci)) return { ok: false, error: 'Bad move format' }
  const chess = new Chess()
  if (pgn.trim()) chess.loadPgn(pgn)
  let move
  try {
    move = chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
  } catch {
    return { ok: false, error: 'Illegal move' }
  }
  let result: MoveCheck['result'] = null
  let termination: string | null = null
  if (chess.isCheckmate()) {
    result = chess.turn() === 'w' ? '0-1' : '1-0'
    termination = 'checkmate'
  } else if (chess.isStalemate()) {
    result = '1/2-1/2'
    termination = 'stalemate'
  } else if (chess.isInsufficientMaterial()) {
    result = '1/2-1/2'
    termination = 'insufficient material'
  } else if (chess.isThreefoldRepetition()) {
    result = '1/2-1/2'
    termination = 'threefold repetition'
  } else if (chess.isDraw()) {
    result = '1/2-1/2'
    termination = '50-move rule'
  }
  return { ok: true, san: move.san, uci: move.from + move.to + (move.promotion ?? ''), fen: chess.fen(), result, termination }
}

if (typeof Deno !== 'undefined' && import.meta.main) {
  Deno.serve(async (req) => {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
    if (req.method !== 'POST') return json({ ok: false, error: 'POST only' }, 405)

    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
      auth: { persistSession: false },
    })

    const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
    const { data: userData, error: authError } = await admin.auth.getUser(token)
    if (authError || !userData.user) return json({ ok: false, error: 'Sign in to play' }, 401)
    const userId = userData.user.id

    let body: { game_id?: string; uci?: string; ply?: number }
    try {
      body = await req.json()
    } catch {
      return json({ ok: false, error: 'Bad request' }, 400)
    }
    if (!body.game_id || !body.uci || typeof body.ply !== 'number') return json({ ok: false, error: 'Bad request' }, 400)

    const { data: game, error: gameError } = await admin
      .from('games')
      .select('id, status, pgn, ply, white_id, black_id')
      .eq('id', body.game_id)
      .single()
    if (gameError || !game) return json({ ok: false, error: 'Game not found' }, 404)
    if (game.status !== 'active') return json({ ok: false, error: 'Game is over' })
    if (userId !== game.white_id && userId !== game.black_id) return json({ ok: false, error: 'Not your game' }, 403)
    if (body.ply !== game.ply + 1) return json({ ok: false, error: 'Out of sync' })

    const check = checkMove(game.pgn ?? '', body.uci)
    if (!check.ok) return json(check)

    const { data, error } = await admin.rpc('apply_move', {
      p_game: game.id,
      p_user: userId,
      p_ply: body.ply,
      p_san: check.san,
      p_uci: check.uci,
      p_fen: check.fen,
      p_result: check.result,
      p_termination: check.termination,
    })
    if (error) return json({ ok: false, error: error.message }, 500)
    return json(data)
  })
}
