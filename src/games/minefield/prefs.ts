export type Skin = 'classic' | 'garden' | 'ocean' | 'space' | 'desert'
export interface MinePrefs { skin: Skin; tapFlag: boolean; shake: boolean }
export const MINE_DEFAULTS: MinePrefs = { skin: 'garden', tapFlag: false, shake: true }
export const SKINS: Record<Skin, { label: string; mine: string; flag: string; cover: [string, string]; open: [string, string]; ink?: string }> = {
  garden: { label: 'Garden bees', mine: '🐝', flag: '🌷', cover: ['#6cc24a', '#5db33c'], open: ['#e9d3a7', '#e1c896'] },
  classic: { label: 'Classic', mine: '💣', flag: '🚩', cover: ['#94a3b8', '#8796ac'], open: ['#e2e8f0', '#d6dee8'] },
  ocean: { label: 'Ocean', mine: '🐙', flag: '⚓', cover: ['#22a7d8', '#1b98c7'], open: ['#d8f3fb', '#c9ebf6'] },
  space: { label: 'Space', mine: '👾', flag: '🚀', cover: ['#6d5bd0', '#6150c2'], open: ['#241f47', '#2b2553'], ink: 'dark' },
  desert: { label: 'Desert', mine: '🦂', flag: '🌵', cover: ['#e8a657', '#dd9945'], open: ['#fbeed3', '#f5e3bf'] },
}
export const NUM = ['', '#2563eb', '#15803d', '#dc2626', '#6d28d9', '#b45309', '#0e7490', '#111827', '#64748b']
export const NUM_DARK = ['', '#7dd3fc', '#86efac', '#fca5a5', '#d8b4fe', '#fdba74', '#67e8f9', '#fff', '#cbd5e1']
