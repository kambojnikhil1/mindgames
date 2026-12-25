import type { Rules, Seat } from '../../platform/duel'

// Seat 0 starts at the bottom and moves up. Piece: 1/2 = man of seat 0/1, 3/4 = king.
export type Variant = 'english' | 'international' | 'russian'
export interface CState { b: number[]; turn: Seat; last: number[]; taken: number[]; quiet: number }
export interface VariantDef { n: number; rows: number; flying: boolean; backCapture: boolean; maxRule: boolean; first: Seat; label: string; blurb: string }
export const VARIANTS: Record<Variant, VariantDef> = {
  english: { n: 8, rows: 3, flying: false, backCapture: false, maxRule: false, first: 0, label: 'Classic 8×8', blurb: 'Kings move one step. Any capture may be chosen.' },
  international: { n: 10, rows: 4, flying: true, backCapture: true, maxRule: true, first: 0, label: 'International 10×10', blurb: 'Flying kings. You must take as many pieces as possible.' },
  russian: { n: 8, rows: 3, flying: true, backCapture: true, maxRule: false, first: 0, label: 'Flying kings 8×8', blurb: 'Kings fly along diagonals, men capture backwards.' },
}
export const owner = (p: number): Seat | -1 => (p === 0 ? -1 : ((p + 1) % 2) as Seat)
export const isKing = (p: number) => p > 2

export function makeRules(variant: Variant): Rules<CState> & { paths: (s: CState) => number[][] } {
  const V = VARIANTS[variant], n = V.n
  const D = [[-1, -1], [-1, 1], [1, -1], [1, 1]]
  const inside = (r: number, c: number) => r >= 0 && c >= 0 && r < n && c < n
  const lastRow = (who: Seat) => (who === 0 ? 0 : n - 1)

  /** Every complete capture path from `from`. */
  const captures = (b: number[], from: number, piece: number): { path: number[]; taken: number[] }[] => {
    const me = owner(piece)
    const out: { path: number[]; taken: number[] }[] = []
    const go = (at: number, p: number, path: number[], taken: number[]) => {
      const r = Math.floor(at / n), c = at % n
      let any = false
      for (const [dr, dc] of D) {
        if (!isKing(p) && !V.backCapture && dr !== (me === 0 ? -1 : 1)) continue
        let y = r + dr, x = c + dc
        if (isKing(p) && V.flying) while (inside(y, x) && (b[y * n + x] === 0 || y * n + x === from)) { y += dr; x += dc }
        const mid = y * n + x
        if (!inside(y, x) || owner(b[mid]) !== 1 - me || taken.includes(mid)) continue
        y += dr; x += dc
        while (inside(y, x) && (b[y * n + x] === 0 || y * n + x === from)) {
          const to = y * n + x
          any = true
          // Russian rules: a man that reaches the last row goes on as a king. Elsewhere the English man stops there.
          const crowned = !isKing(p) && y === lastRow(me as Seat)
          if (crowned && variant === 'english') out.push({ path: [...path, to], taken: [...taken, mid] })
          else go(to, crowned && variant === 'russian' ? p + 2 : p, [...path, to], [...taken, mid])
          if (!(isKing(p) && V.flying)) break
          y += dr; x += dc
        }
      }
      if (!any && taken.length) out.push({ path, taken })
    }
    go(from, piece, [from], [])
    return out
  }
  const cache = new WeakMap<CState, { path: number[]; taken: number[] }[]>()
  const legal = (s: CState) => {
    const hit = cache.get(s)
    if (hit) return hit
    let caps: { path: number[]; taken: number[] }[] = []
    const quiet: { path: number[]; taken: number[] }[] = []
    s.b.forEach((p, i) => {
      if (!p || owner(p) !== s.turn) return
      caps.push(...captures(s.b, i, p))
      const r = Math.floor(i / n), c = i % n
      for (const [dr, dc] of D) {
        if (!isKing(p) && dr !== (s.turn === 0 ? -1 : 1)) continue
        let y = r + dr, x = c + dc
        while (inside(y, x) && s.b[y * n + x] === 0) {
          quiet.push({ path: [i, y * n + x], taken: [] })
          if (!(isKing(p) && V.flying)) break
          y += dr; x += dc
        }
      }
    })
    if (caps.length && V.maxRule) { const m = Math.max(...caps.map((x) => x.taken.length)); caps = caps.filter((x) => x.taken.length === m) }
    const out = caps.length ? caps : quiet
    cache.set(s, out)
    return out
  }
  return {
    paths: (s) => legal(s).map((m) => m.path),
    initial: () => {
      const b = Array(n * n).fill(0)
      for (let i = 0; i < n * n; i++) {
        const r = Math.floor(i / n)
        if ((r + (i % n)) % 2 === 0) continue
        if (r < V.rows) b[i] = 2
        else if (r >= n - V.rows) b[i] = 1
      }
      return { b, turn: V.first, last: [], taken: [], quiet: 0 }
    },
    turn: (s) => s.turn,
    moves: (s) => [...new Set(legal(s).map((m) => m.path.join('-')))],
    play: (s, m) => {
      const mv = legal(s).find((x) => x.path.join('-') === m)
      if (!mv) return s
      const b = s.b.slice(), from = mv.path[0], to = mv.path[mv.path.length - 1]
      let p = b[from]
      const man = !isKing(p)
      b[from] = 0
      for (const t of mv.taken) b[t] = 0
      const crownedOnWay = variant === 'russian' && mv.path.slice(1).some((x) => Math.floor(x / n) === lastRow(s.turn))
      if (man && (Math.floor(to / n) === lastRow(s.turn) || crownedOnWay)) p += 2
      b[to] = p
      return { b, turn: (1 - s.turn) as Seat, last: mv.path, taken: mv.taken, quiet: man || mv.taken.length ? 0 : s.quiet + 1 }
    },
    result: (s) => (legal(s).length === 0 ? ((1 - s.turn) as Seat) : s.quiet >= 50 ? 'draw' : null),
    score: (s, me) => {
      let v = 0
      s.b.forEach((p, i) => {
        if (!p) return
        const o = owner(p) as Seat, r = Math.floor(i / n), c = i % n
        const adv = o === 0 ? n - 1 - r : r
        const w = isKing(p) ? (V.flying ? 340 : 170) : 100 + adv * 3 + (adv === 0 ? 8 : 0)
        v += (w + (c > 1 && c < n - 2 ? 3 : 0)) * (o === me ? 1 : -1)
      })
      return v
    },
    order: (_, ms) => ms.slice().sort((a, b) => b.split('-').length - a.split('-').length),
  }
}
export const RULES = { english: makeRules('english'), international: makeRules('international'), russian: makeRules('russian') }
