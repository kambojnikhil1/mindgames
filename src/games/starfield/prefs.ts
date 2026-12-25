export interface StarPrefs { auto: boolean; errors: boolean; icon: string; palette: 'candy' | 'space' | 'pastel' | 'earth' }
export const STAR_DEFAULTS: StarPrefs = { auto: false, errors: true, icon: '⭐', palette: 'candy' }
export const PALETTES: Record<StarPrefs['palette'], string[]> = {
  candy: ['#f9a8d4', '#fdba74', '#fde047', '#86efac', '#67e8f9', '#93c5fd', '#c4b5fd', '#fca5a5', '#cbd5e1', '#d9f99d'],
  space: ['#4c1d95', '#1e3a8a', '#155e75', '#14532d', '#713f12', '#7f1d1d', '#831843', '#334155', '#3f6212', '#0f766e'],
  pastel: ['#fbcfe8', '#fed7aa', '#fef3c7', '#bbf7d0', '#a5f3fc', '#bfdbfe', '#ddd6fe', '#fecaca', '#e2e8f0', '#d6d3d1'],
  earth: ['#d6a77a', '#a3b18a', '#e9c46a', '#84a98c', '#cb997e', '#8ecae6', '#b8b8d1', '#e5989b', '#b7b7a4', '#ddbea9'],
}
export const ICONS = ['⭐', '🌟', '👑', '🦄', '🐱', '🌸', '🚀', '🍓']
