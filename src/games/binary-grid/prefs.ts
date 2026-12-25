export type Look = 'sunmoon' | 'digits' | 'fruit' | 'pets' | 'coins'
export interface BinaryPrefs { look: Look; errors: boolean; counts: boolean }
export const BINARY_DEFAULTS: BinaryPrefs = { look: 'sunmoon', errors: true, counts: true }
export const LOOKS: Record<Look, { label: string; s: [string, string]; bg: [string, string]; ink?: [string, string] }> = {
  sunmoon: { label: 'Sun & moon', s: ['☀️', '🌙'], bg: ['linear-gradient(145deg,#fde68a,#f59e0b)', 'linear-gradient(145deg,#6366f1,#1e1b4b)'] },
  digits: { label: '0 & 1', s: ['0', '1'], bg: ['linear-gradient(145deg,#38bdf8,#0369a1)', 'linear-gradient(145deg,#fb923c,#c2410c)'] },
  fruit: { label: 'Fruit', s: ['🍋', '🫐'], bg: ['linear-gradient(145deg,#fef9c3,#fde047)', 'linear-gradient(145deg,#ddd6fe,#8b5cf6)'] },
  pets: { label: 'Cats & dogs', s: ['🐱', '🐶'], bg: ['linear-gradient(145deg,#fed7aa,#fb923c)', 'linear-gradient(145deg,#bae6fd,#38bdf8)'] },
  coins: { label: 'Gold & silver', s: ['●', '○'], bg: ['radial-gradient(circle at 35% 30%,#fef3c7,#d97706)', 'radial-gradient(circle at 35% 30%,#fff,#94a3b8)'], ink: ['#92400e', '#334155'] },
}
