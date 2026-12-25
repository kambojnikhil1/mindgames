export interface Question { text: string; answer: number; key: string }
export interface Level { key: string; emoji: string; label: string; sub: string; ops: string; max: number; bg: string }
const R = (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1))

/** Questions grow harder as `heat` (0 to 1) rises. */
export function ask(ops: string, max: number, heat: number, table?: number): Question {
  const op = ops[R(0, ops.length - 1)]
  const m = Math.max(5, Math.round(max * (0.45 + 0.55 * heat)))
  let a: number, b: number
  switch (op) {
    case '+': a = R(1, m); b = R(1, Math.max(2, m - (max <= 10 ? a : 0) || 2)); return { text: `${a} + ${b}`, answer: a + b, key: `${a}+${b}` }
    case '-': a = R(2, m); b = R(1, a); return { text: `${a} − ${b}`, answer: a - b, key: `${a}-${b}` }
    case '×': { const t = max > 60 ? 12 : 10; a = table ?? R(2, 4 + Math.round((t - 4) * heat)); b = R(table ? 1 : 2, t); if (!table && Math.random() < 0.5) [a, b] = [b, a]; return { text: `${a} × ${b}`, answer: a * b, key: `${a}x${b}` } }
    case '÷': b = R(2, 5 + Math.round(6 * heat)); a = b * R(2, 10); return { text: `${a} ÷ ${b}`, answer: a / b, key: `${a}/${b}` }
    case '²': a = R(3, 9 + Math.round(8 * heat)); return { text: `${a}²`, answer: a * a, key: `${a}^2` }
    case '%': { const p = [10, 20, 25, 50, 75][R(0, 4)]; b = R(1, 5 + Math.round(10 * heat)) * 20; return { text: `${p}% of ${b}`, answer: (p * b) / 100, key: `${p}%${b}` } }
    case '?': a = R(2, m); b = R(1, m); return Math.random() < 0.5 ? { text: `${a} + ▢ = ${a + b}`, answer: b, key: `${a}+?${b}` } : { text: `▢ − ${b} = ${a}`, answer: a + b, key: `?-${b}=${a}` }
    default: { const x = R(2, 9), y = R(2, 9), z = R(1, m); return { text: `${x} × ${y} + ${z}`, answer: x * y + z, key: `${x}x${y}+${z}` } }
  }
}
/** Four choices with believable wrong answers. */
export function choices(answer: number): number[] {
  const s = new Set([answer])
  const near = [1, -1, 2, -2, 10, -10, 3, -3, 5].sort(() => Math.random() - 0.5)
  for (const d of near) if (s.size < 4 && answer + d >= 0) s.add(answer + d)
  while (s.size < 4) s.add(answer + s.size + 10)
  return [...s].sort((a, b) => a - b)
}
