#!/usr/bin/env node
// Checks every lesson: FENs load, moves are legal, mates are mates, and
// "find the move" answers agree with Stockfish. Run: npm run validate:lessons
import { createRequire } from 'node:module'
import { Chess } from 'chess.js'
import { readFileSync } from 'node:fs'
import { LESSONS } from '../src/games/chess/core/lessons.ts'
import { STARTERS } from '../src/games/chess/core/starters.ts'

const require = createRequire(import.meta.url)
const engine = await new Promise((resolve) => {
  const listeners = new Set()
  const sf = require('stockfish')('lite-single', (line) => listeners.forEach((l) => l(line)))
  const api = {
    send: (c) => sf.processCommand(c),
    on: (fn) => listeners.add(fn),
    off: (fn) => listeners.delete(fn),
    quit: () => sf.terminate?.(),
  }
  const init = (l) => l === 'readyok' && (api.off(init), resolve(api))
  api.on(init)
  api.send('uci')
  api.send('isready')
})

function analyse(fen, depth = 18, multipv = 2) {
  return new Promise((resolve) => {
    const lines = {}
    const fn = (l) => {
      if (l.startsWith('info') && l.includes(' pv ')) {
        const mpv = Number(/multipv (\d+)/.exec(l)?.[1] ?? 1)
        const cp = /score cp (-?\d+)/.exec(l)
        const mate = /score mate (-?\d+)/.exec(l)
        lines[mpv] = { move: / pv (\S+)/.exec(l)[1], cp: cp ? Number(cp[1]) : null, mate: mate ? Number(mate[1]) : null }
      } else if (l.startsWith('bestmove')) {
        engine.off(fn)
        resolve(lines)
      }
    }
    engine.on(fn)
    engine.send('ucinewgame')
    engine.send(`setoption name MultiPV value ${multipv}`)
    engine.send(`position fen ${fen}`)
    engine.send(`go depth ${depth}`)
  })
}
const score = (l) => (l.mate !== null ? (l.mate > 0 ? 100000 - l.mate : -100000 - l.mate) : l.cp)
const fmt = (l) => (l ? (l.mate !== null ? `M${l.mate}` : `${l.cp}cp`) : '-')

let errors = 0
const fail = (where, msg) => {
  errors++
  console.log(`  ✗ ${where}: ${msg}`)
}

for (const lesson of LESSONS) {
  console.log(`${lesson.key}`)
  for (const [i, step] of lesson.steps.entries()) {
    const where = `step ${i + 1} (${step.kind})`
    if (!step.fen) continue
    let c
    try {
      c = new Chess(step.fen)
    } catch (e) {
      fail(where, `bad FEN: ${e.message}`)
      continue
    }
    if (step.kind === 'info') continue
    if (c.isGameOver()) {
      fail(where, 'position is already over')
      continue
    }
    if (step.kind === 'moves') {
      const g = new Chess(step.fen)
      for (const [j, uci] of step.moves.entries()) {
        try {
          g.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
        } catch {
          fail(where, `move ${j + 1} (${uci}) is illegal`)
          break
        }
      }
      if (step.engineCheck !== false) {
        // Each of the player's moves must be the engine's top choice (or equal to it).
        const r = new Chess(step.fen)
        for (let j = 0; j < step.moves.length; j++) {
          const uci = step.moves[j]
          if (j % 2 === 0) {
            const a = await analyse(r.fen())
            const best = a[1]
            if (best.move !== uci) {
              const alt = a[2]
              fail(where, `move ${uci} is not best; engine prefers ${best.move} (${fmt(best)}), 2nd ${alt?.move} (${fmt(alt)})`)
            } else if (a[2] && score(a[2]) >= score(best) - 50 && !(best.mate && best.mate > 0 && a[2].mate === null)) {
              console.log(`  ! ${where}: ${uci} best (${fmt(best)}) but ${a[2].move} is close (${fmt(a[2])})`)
            }
          }
          r.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
        }
      }
    }
    if (step.kind === 'mate') {
      const mates = c.moves({ verbose: true }).filter((m) => {
        const t = new Chess(step.fen)
        t.move(m)
        return t.isCheckmate()
      })
      if (!mates.length) fail(where, 'no mate in one exists')
      else console.log(`  ✓ ${where}: mates ${mates.map((m) => m.san).join(', ')}`)
    }
    if (step.kind === 'goal') {
      const a = await analyse(step.fen, 22, 1)
      const best = a[1]
      const userWhite = c.turn() === 'w'
      const s = score(best) // from side to move = user's side
      if (step.goal === 'hold') {
        if (Math.abs(s) > 150) fail(where, `hold position is not a draw (${fmt(best)}, best ${best.move})`)
        else console.log(`  ✓ ${where}: holdable (${fmt(best)}), best ${best.move}`)
      } else if (s < 300) fail(where, `not winning for the user (${fmt(best)})`)
      else console.log(`  ✓ ${where}: winning for ${userWhite ? 'White' : 'Black'} (${fmt(best)}), best ${best.move}`)
    }
  }
}
// Starter repertoires: legal, and the line stays in the opening book for at least 6 plies.
const book = JSON.parse(readFileSync(new URL('../public/openings.json', import.meta.url), 'utf8'))
console.log('starter repertoires')
for (const s of STARTERS) {
  for (const l of s.lines) {
    const c = new Chess()
    let inBook = 0
    try {
      for (const san of l.pgn.split(' ')) {
        if (book.next[c.fen().split(' ').slice(0, 4).join(' ')]?.some(([m]) => m === san) && inBook === c.history().length) inBook++
        c.move(san)
      }
    } catch (e) {
      fail(l.name, `illegal move: ${e.message}`)
      continue
    }
    if (inBook < 6) fail(l.name, `leaves the book after ${inBook} plies`)
  }
}
engine.quit()
console.log(errors ? `\n${errors} problem(s)` : '\nAll lessons OK')
process.exit(errors ? 1 : 0)
