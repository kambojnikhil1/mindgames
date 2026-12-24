#!/usr/bin/env node
// Import the Lichess puzzle database (CC0) into Supabase, or build the small
// bundled sample used in guest mode.
//
// Source: https://database.lichess.org/#puzzles  (lichess_db_puzzle.csv.zst, ~250 MB)
// Needs Node 22.15+ (built-in zstd).
//
// Usage:
//   # Import into Supabase (needs the service role key; never ship it to the browser)
//   SUPABASE_URL=https://xxx.supabase.co SUPABASE_SERVICE_ROLE_KEY=... \
//     node scripts/import-puzzles.mjs --supabase [--limit 300000] [--file lichess_db_puzzle.csv.zst]
//
//   # Rebuild the guest-mode sample (public/puzzles/sample.json)
//   node scripts/import-puzzles.mjs --sample 3000 [--file lichess_db_puzzle.csv.zst]
//
// Without --file the CSV is streamed straight from database.lichess.org.

import { createReadStream, writeFileSync, mkdirSync } from 'node:fs'
import { Readable, Transform } from 'node:stream'
import { createInterface } from 'node:readline'
import { createZstdDecompress } from 'node:zlib'
import { dirname } from 'node:path'

const URL_DEFAULT = 'https://database.lichess.org/lichess_db_puzzle.csv.zst'

const args = process.argv.slice(2)
const opt = (name, def) => {
  const i = args.indexOf(`--${name}`)
  if (i === -1) return def
  const v = args[i + 1]
  return v === undefined || v.startsWith('--') ? true : v
}

const file = opt('file', null)
const toSupabase = opt('supabase', false) === true
const sampleSize = Number(opt('sample', 0))
const limit = Number(opt('limit', 300000))
const minPopularity = Number(opt('min-popularity', 80))
const minPlays = Number(opt('min-plays', 300))
const maxRd = Number(opt('max-rd', 90))
const out = opt('out', 'public/puzzles/sample.json')

if (!toSupabase && !sampleSize) {
  console.error('Pass --supabase or --sample N. See the header of this file for usage.')
  process.exit(1)
}

async function openInput() {
  let stream
  if (file) {
    stream = createReadStream(file)
  } else {
    console.log(`Downloading ${URL_DEFAULT} …`)
    const res = await fetch(URL_DEFAULT)
    if (!res.ok) throw new Error(`Download failed: HTTP ${res.status}`)
    stream = Readable.fromWeb(res.body)
  }
  const isZst = file ? file.endsWith('.zst') : true
  return isZst ? stream.pipe(skipSkippableFrames()).pipe(createZstdDecompress()) : stream
}

// Lichess's .zst starts with a zstd "skippable frame" (magic 0x184D2A5?), which
// Node's decoder rejects. Drop any such frames at the start of the stream.
function skipSkippableFrames() {
  let buf = Buffer.alloc(0)
  let done = false
  return new Transform({
    transform(chunk, _enc, cb) {
      if (done) return cb(null, chunk)
      buf = Buffer.concat([buf, chunk])
      while (buf.length >= 8 && (buf.readUInt32LE(0) & 0xfffffff0) === 0x184d2a50) {
        const size = 8 + buf.readUInt32LE(4)
        if (buf.length < size) return cb()
        buf = buf.subarray(size)
      }
      if (buf.length < 8) return cb()
      done = true
      cb(null, buf)
    },
    flush(cb) {
      cb(null, done ? undefined : buf)
    },
  })
}

function parse(line) {
  // CSV has no quoted commas in practice; GameUrl and OpeningTags are the last fields.
  const [id, fen, moves, rating, rd, popularity, plays, themes, , openingTags] = line.split(',')
  return {
    id,
    fen,
    moves: moves.split(' '),
    rating: Number(rating),
    rating_deviation: Number(rd),
    popularity: Number(popularity),
    nb_plays: Number(plays),
    themes: themes ? themes.split(' ') : [],
    opening_tags: openingTags ? openingTags.split(' ') : [],
  }
}

const keep = (p) => p.popularity >= minPopularity && p.nb_plays >= minPlays && p.rating_deviation <= maxRd

async function main() {
  const rl = createInterface({ input: await openInput(), crlfDelay: Infinity })
  let header = true
  let seen = 0
  let kept = 0

  // Sample mode: reservoir-sample per 200-point rating bucket so every level is covered.
  const buckets = new Map()
  const perBucket = sampleSize ? Math.ceil(sampleSize / 14) : 0 // 400..3200 ≈ 14 buckets
  const bucketSeen = new Map()

  // Supabase mode
  let supabase = null
  let batch = []
  if (toSupabase) {
    const { createClient } = await import('@supabase/supabase-js')
    const url = process.env.SUPABASE_URL
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY
    if (!url || !key) throw new Error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY')
    supabase = createClient(url, key, { auth: { persistSession: false } })
  }
  const flush = async () => {
    if (!batch.length) return
    const rows = batch.map(({ nb_plays: _n, ...r }) => r)
    batch = []
    for (let attempt = 1; ; attempt++) {
      const { error } = await supabase.from('puzzles').upsert(rows, { onConflict: 'id', ignoreDuplicates: true })
      if (!error) break
      if (attempt >= 4) throw error
      console.warn(`Batch failed (${error.message}), retrying…`)
      await new Promise((r) => setTimeout(r, 2000 * attempt))
    }
  }

  try {
  for await (const line of rl) {
    if (header) {
      header = false
      if (line.startsWith('PuzzleId')) continue
    }
    if (!line) continue
    seen++
    const p = parse(line)
    if (!keep(p)) continue

    if (sampleSize) {
      const b = Math.max(400, Math.min(3000, Math.floor(p.rating / 200) * 200))
      const n = (bucketSeen.get(b) ?? 0) + 1
      bucketSeen.set(b, n)
      const arr = buckets.get(b) ?? []
      if (arr.length < perBucket) arr.push(p)
      else {
        const j = Math.floor(Math.random() * n)
        if (j < perBucket) arr[j] = p
      }
      buckets.set(b, arr)
    } else {
      batch.push(p)
      kept++
      if (batch.length >= 1000) {
        await flush()
        process.stdout.write(`\rImported ${kept.toLocaleString()} (scanned ${seen.toLocaleString()})`)
      }
      if (kept >= limit) break
    }
  }
  } catch (e) {
    // A partially downloaded .zst ends with a decode error; keep what was read.
    if (seen < 1000) throw e
    console.warn(`\nInput ended early (${e.message}); using the ${seen.toLocaleString()} rows read.`)
  }

  if (sampleSize) {
    const all = [...buckets.values()].flat().sort((a, b) => a.rating - b.rating)
    // Compact tuple format: [id, fen, moves, rating, themes]
    const compact = all.map((p) => [p.id, p.fen, p.moves.join(' '), p.rating, p.themes.join(' ')])
    mkdirSync(dirname(out), { recursive: true })
    writeFileSync(out, JSON.stringify(compact))
    console.log(`Wrote ${compact.length} puzzles to ${out} (scanned ${seen.toLocaleString()})`)
  } else {
    await flush()
    console.log(`\nDone: ${kept.toLocaleString()} puzzles imported.`)
  }
  process.exit(0)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
