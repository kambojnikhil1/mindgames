export interface MergePrefs { skin: 'gems' | 'candy' | 'planets' | 'animals' | 'mono' }
export const MERGE_DEFAULTS: MergePrefs = { skin: 'gems' }
export const SKIN_LABEL: Record<MergePrefs['skin'], string> = { gems: '💎 Gems', candy: '🍬 Candy', planets: '🪐 Planets', animals: '🐾 Animals', mono: '◼️ Mono' }
const HUES = [205, 175, 140, 85, 45, 25, 5, 335, 300, 265, 235, 200, 165]
const ANIMALS = ['🐜', '🐝', '🐭', '🐰', '🐱', '🐶', '🦊', '🐼', '🐯', '🦁', '🐘', '🐳', '🐉']
const PLANETS = ['🌑', '☄️', '🌘', '🌗', '🌕', '🔴', '🌍', '🔵', '🟠', '🪐', '☀️', '🌟', '🌌']
/** Look of a tile with value v. */
export function tileLook(skin: MergePrefs['skin'], v: number) {
  const k = Math.min(12, Math.log2(v) - 1)
  const h = HUES[k]
  if (skin === 'mono') return { bg: `hsl(220 10% ${92 - k * 6}%)`, ink: k > 5 ? '#fff' : '#111827', icon: '' }
  if (skin === 'candy') return { bg: `repeating-linear-gradient(45deg, rgba(255,255,255,.28) 0 9%, transparent 9% 18%), hsl(${(h + 130) % 360} 85% 62%)`, ink: '#fff', icon: '' }
  if (skin === 'planets') return { bg: `radial-gradient(circle at 30% 25%, hsl(${h} 60% 45%), hsl(${h} 70% 16%))`, ink: '#fff', icon: PLANETS[k] }
  if (skin === 'animals') return { bg: `linear-gradient(145deg, hsl(${h} 90% 86%), hsl(${h} 75% 68%))`, ink: '#1f2937', icon: ANIMALS[k] }
  return { bg: `linear-gradient(145deg, hsl(${h} 90% 68%), hsl(${h} 80% 42%) 60%, hsl(${h} 85% 30%))`, ink: '#fff', icon: '' }
}
