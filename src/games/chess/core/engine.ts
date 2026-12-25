import { asset } from '../../../lib/paths'
// Thin wrapper around Stockfish (WASM, lite single-threaded) running in a Web Worker.
// Jobs run one at a time; each job sends UCI commands and resolves on "bestmove".

export interface EngineEval {
  /** Centipawns from White's point of view (undefined when a mate score is given). */
  cp?: number
  /** Moves to mate from White's point of view: positive = White mates. */
  mate?: number
  bestMove: string | null
  pv: string[]
  depth: number
}

export interface AiLevel {
  id: number
  name: string
  approxElo: string
  skill: number // Stockfish "Skill Level" 0..20
  depth: number
  moveTimeMs: number
}

export const AI_LEVELS: AiLevel[] = [
  { id: 1, name: 'Beginner', approxElo: '~400', skill: 0, depth: 1, moveTimeMs: 50 },
  { id: 2, name: 'Novice', approxElo: '~800', skill: 3, depth: 2, moveTimeMs: 100 },
  { id: 3, name: 'Casual', approxElo: '~1100', skill: 6, depth: 4, moveTimeMs: 200 },
  { id: 4, name: 'Club', approxElo: '~1400', skill: 9, depth: 6, moveTimeMs: 300 },
  { id: 5, name: 'Advanced', approxElo: '~1700', skill: 12, depth: 9, moveTimeMs: 500 },
  { id: 6, name: 'Expert', approxElo: '~2000', skill: 15, depth: 12, moveTimeMs: 800 },
  { id: 7, name: 'Master', approxElo: '~2400', skill: 18, depth: 15, moveTimeMs: 1200 },
  { id: 8, name: 'Maximum', approxElo: '2800+', skill: 20, depth: 22, moveTimeMs: 2000 },
]

const ENGINE_URL = asset('/engine/stockfish-19-lite-single.js')

export class Engine {
  private worker: Worker
  private queue: Promise<unknown> = Promise.resolve()
  private listener: ((line: string) => void) | null = null
  private ready: Promise<void>

  constructor() {
    this.worker = new Worker(ENGINE_URL)
    this.worker.onmessage = (e: MessageEvent) => {
      const line = typeof e.data === 'string' ? e.data : String(e.data)
      this.listener?.(line)
    }
    this.ready = this.run((send, done) => {
      send('uci')
      return (line) => {
        if (line === 'uciok') {
          send('isready')
        } else if (line === 'readyok') {
          done(undefined)
        }
      }
    })
  }

  /** Queue a job. `start` sends commands and returns a line handler; call `done` to finish. */
  private run<T>(
    start: (send: (cmd: string) => void, done: (v: T) => void) => (line: string) => void,
  ): Promise<T> {
    const job = this.queue.then(
      () =>
        new Promise<T>((resolve) => {
          const send = (cmd: string) => this.worker.postMessage(cmd)
          const done = (v: T) => {
            this.listener = null
            resolve(v)
          }
          this.listener = start(send, done)
        }),
    )
    this.queue = job.catch(() => undefined)
    return job
  }

  async evaluate(fen: string, opts: { depth?: number; moveTimeMs?: number; skill?: number } = {}) {
    await this.ready
    const whiteToMove = fen.split(' ')[1] === 'w'
    return this.run<EngineEval>((send, done) => {
      let last: EngineEval = { bestMove: null, pv: [], depth: 0 }
      send(`setoption name Skill Level value ${opts.skill ?? 20}`)
      send('ucinewgame')
      send(`position fen ${fen}`)
      const parts = ['go']
      if (opts.depth) parts.push(`depth ${opts.depth}`)
      if (opts.moveTimeMs) parts.push(`movetime ${opts.moveTimeMs}`)
      if (parts.length === 1) parts.push('depth 12')
      send(parts.join(' '))
      return (line) => {
        if (line.startsWith('info') && line.includes(' score ') && !line.includes(' multipv 2')) {
          const depth = Number(/ depth (\d+)/.exec(line)?.[1] ?? 0)
          const cp = /score cp (-?\d+)/.exec(line)
          const mate = /score mate (-?\d+)/.exec(line)
          const pv = / pv (.+)$/.exec(line)?.[1].split(' ') ?? []
          const sign = whiteToMove ? 1 : -1
          last = {
            depth,
            pv,
            bestMove: pv[0] ?? last.bestMove,
            cp: cp ? Number(cp[1]) * sign : undefined,
            mate: mate ? Number(mate[1]) * sign : undefined,
          }
        } else if (line.startsWith('bestmove')) {
          const best = line.split(' ')[1]
          done({ ...last, bestMove: best && best !== '(none)' ? best : null })
        }
      }
    })
  }

  /** Pick a move for the AI at the given level. */
  async bestMove(fen: string, level: AiLevel) {
    const res = await this.evaluate(fen, {
      depth: level.depth,
      moveTimeMs: level.moveTimeMs,
      skill: level.skill,
    })
    return res.bestMove
  }

  terminate() {
    this.worker.terminate()
  }
}

let shared: Engine | null = null
/** One engine for the whole app. */
export function getEngine() {
  if (!shared) shared = new Engine()
  return shared
}
