import { PICTURES } from './pictures'
import { rng } from '../../platform/kit'

export interface Picture { id: string; name: string; n: number; cells: number[]; colors: (string | null)[]; rows: number[][]; cols: number[][] }
export const clueOf = (l: number[]) => {
  const out: number[] = []
  let k = 0
  for (const v of l) if (v) k++; else if (k) { out.push(k); k = 0 }
  if (k) out.push(k)
  return out
}
export const rowOf = <T,>(g: T[], n: number, r: number) => g.slice(r * n, r * n + n)
export const colOf = <T,>(g: T[], n: number, c: number) => Array.from({ length: n }, (_, r) => g[r * n + c])

export const total = (n: number) => PICTURES[n].length
export function picture(n: number, i: number): Picture {
  const [name, hex, col] = PICTURES[n][i].split('|')
  const cells = [...hex].flatMap((h) => [...parseInt(h, 16).toString(2).padStart(4, '0')].map(Number)).slice(0, n * n)
  const colors = cells.map((_, k) => { const c = col.slice(k * 3, k * 3 + 3); return c === '...' ? null : `#${c}` })
  return { id: `${n}-${i}`, name, n, cells, colors, rows: Array.from({ length: n }, (_, r) => clueOf(rowOf(cells, n, r))), cols: Array.from({ length: n }, (_, c) => clueOf(colOf(cells, n, c))) }
}
export const dailyPicture = (day: number) => picture(10, Math.floor(rng(day)() * total(10)))
