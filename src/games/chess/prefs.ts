import { useGameSettings } from '../../platform/gameSettings'

export interface ChessGamePrefs {
  /** Minimum time before the computer replies (ms). */
  replyDelay: number
  /** How long a piece takes to slide (ms). */
  animationMs: number
  /** Show dots on the squares the picked-up piece can move to. */
  showLegal: boolean
}
export const CHESS_DEFAULTS: ChessGamePrefs = { replyDelay: 1000, animationMs: 450, showLegal: true }
export const useChessPrefs = () => useGameSettings('chess', CHESS_DEFAULTS)
