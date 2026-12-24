#!/usr/bin/env node
// Build public/openings.json from the Lichess chess-openings TSVs (CC0).
// Source: https://github.com/lichess-org/chess-openings (a.tsv .. e.tsv)
// Usage: node scripts/build-openings.mjs <dir-with-tsv-files>
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { Chess } from 'chess.js'

const dir = process.argv[2]
if (!dir) {
  console.error('Usage: node scripts/build-openings.mjs <dir-with-a.tsv..e.tsv>')
  process.exit(1)
}

const epd = (fen) => fen.split(' ').slice(0, 4).join(' ')
const names = {} // epd -> [eco, name, pgn]
const next = {} // epd -> { san: count }
let lines = 0

for (const f of readdirSync(dir).filter((f) => f.endsWith('.tsv')).sort()) {
  for (const row of readFileSync(join(dir, f), 'utf8').split('\n').slice(1)) {
    if (!row.trim()) continue
    const [eco, name, pgn] = row.split('\t')
    const c = new Chess()
    c.loadPgn(pgn)
    const sans = c.history()
    const r = new Chess()
    for (const san of sans) {
      const key = epd(r.fen())
      next[key] ??= {}
      next[key][san] = (next[key][san] ?? 0) + 1
      r.move(san)
    }
    const key = epd(r.fen())
    // Keep the shortest line's name for a position (the most general name).
    if (!names[key] || names[key][2].length > pgn.length) names[key] = [eco, name, pgn]
    lines++
  }
}

// next[epd]: book moves sorted by how many named lines continue through them.
const nextOut = Object.fromEntries(
  Object.entries(next).map(([k, v]) => [k, Object.entries(v).sort((a, b) => b[1] - a[1]).map(([san, n]) => [san, n])]),
)
writeFileSync('public/openings.json', JSON.stringify({ names, next: nextOut }))
console.log(`${lines} lines, ${Object.keys(names).length} named positions, ${Object.keys(nextOut).length} positions with book moves`)
