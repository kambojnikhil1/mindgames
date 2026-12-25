// Build step for offline play. After Vite bundles the site it writes:
//   offline.json  which files the site shell needs, and which files each game needs
//   sw.js         the service worker (src/platform/offline/sw.js with the file lists filled in)
// A game's files are the chunks its manifest lazy-loads plus everything those chunks import,
// plus any `offlineFiles: [...]` listed in its manifest.ts (public files or font URLs).
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import type { Plugin } from 'vite'

interface ChunkLike { type: 'chunk'; fileName: string; code: string; isEntry: boolean; imports: string[]; dynamicImports: string[]; moduleIds: string[]; facadeModuleId: string | null; viteMetadata?: { importedCss: Set<string>; importedAssets: Set<string> } }
interface AssetLike { type: 'asset'; fileName: string; source: string | Uint8Array }

export default function offline(): Plugin {
  let root = process.cwd()
  return {
    name: 'mindgames-offline',
    apply: 'build',
    configResolved(c) {
      root = c.root
    },
    generateBundle(_opts, bundle) {
      const items = Object.values(bundle) as (ChunkLike | AssetLike)[]
      const byName = new Map(items.map((i) => [i.fileName, i]))
      const size = (f: string) => {
        const i = byName.get(f)
        if (i?.type === 'chunk') return Buffer.byteLength(i.code)
        if (i?.type === 'asset') return typeof i.source === 'string' ? Buffer.byteLength(i.source) : i.source.byteLength
        const p = join(root, 'public', f)
        return existsSync(p) ? statSync(p).size : 0
      }
      const norm = (id: string) => id.replaceAll('\\', '/')

      /** A chunk and everything it pulls in (static and lazy imports), skipping `stop` chunks. */
      const closure = (seeds: ChunkLike[], stop = new Set<string>()) => {
        const out = new Set<string>()
        const walk = (c: ChunkLike) => {
          if (out.has(c.fileName)) return
          out.add(c.fileName)
          c.viteMetadata?.importedCss.forEach((f) => out.add(f))
          c.viteMetadata?.importedAssets.forEach((f) => out.add(f))
          for (const f of [...c.imports, ...c.dynamicImports]) {
            const n = byName.get(f)
            if (n?.type === 'chunk' && !n.isEntry && !stop.has(n.fileName)) walk(n)
          }
        }
        seeds.forEach(walk)
        return out
      }

      const chunks = items.filter((i): i is ChunkLike => i.type === 'chunk')
      const entries = chunks.filter((c) => c.isEntry)
      // A game's entry points are the files its manifest lazy-loads (load, settings): chunks the
      // main bundle imports lazily whose own file is in src/games/<key>/. Card thumbnails
      // (preview.tsx) and home-page demos (demo.tsx) are part of the site shell instead.
      const lazyFromEntry = new Set(entries.flatMap((c) => c.dynamicImports))
      const gameOf = (c: ChunkLike) => {
        const id = c.facadeModuleId && norm(c.facadeModuleId)
        if (!id || !lazyFromEntry.has(c.fileName) || /\/(preview|demo|manifest)\.tsx?$/.test(id)) return null
        return id.match(/\/src\/games\/([^/]+)\//)?.[1] ?? null
      }
      const seeds = new Map<string, ChunkLike[]>()
      for (const c of chunks) {
        const key = gameOf(c)
        if (key) seeds.set(key, [...(seeds.get(key) ?? []), c])
      }
      const stop = new Set([...seeds.values()].flat().map((c) => c.fileName))

      const gamesDir = join(root, 'src/games')
      const games: Record<string, { files: string[]; bytes: number }> = {}
      for (const key of readdirSync(gamesDir)) {
        if (!existsSync(join(gamesDir, key, 'manifest.ts'))) continue
        const files = closure(seeds.get(key) ?? [])
        const src = readFileSync(join(gamesDir, key, 'manifest.ts'), 'utf8')
        const extra = src.match(/offlineFiles:\s*\[([^\]]*)\]/)?.[1] ?? ''
        for (const m of extra.matchAll(/['"`]([^'"`]+)['"`]/g)) files.add(m[1].replace(/^\//, ''))
        const list = [...files].sort()
        games[key] = { files: list, bytes: list.reduce((a, f) => a + size(f), 0) }
      }

      // The site shell: everything the main bundle reaches without entering a game.
      const core = new Set<string>(['', 'index.html', 'offline.json', ...closure(entries, stop)])
      for (const f of ['favicon.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png']) if (existsSync(join(root, 'public', f))) core.add(f)
      const html = byName.get('index.html')
      if (html?.type === 'asset') for (const m of String(html.source).matchAll(/href="(https:\/\/fonts\.googleapis\.com\/[^"]+)"/g)) core.add(m[1].replaceAll('&amp;', '&'))

      const coreList = [...core].sort()
      const version = createHash('sha256').update(JSON.stringify([coreList, games])).digest('hex').slice(0, 12)
      const index = { version, core: coreList, coreBytes: coreList.reduce((a, f) => a + size(f), 0), games }
      this.emitFile({ type: 'asset', fileName: 'offline.json', source: JSON.stringify(index) })
      const sw = readFileSync(join(root, 'src/platform/offline/sw.js'), 'utf8').replace("'__VERSION__'", JSON.stringify(version)).replace('__CORE__', JSON.stringify(coreList))
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: sw })
    },
  }
}
