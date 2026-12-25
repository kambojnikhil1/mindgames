export type FaceSet = 'classic' | 'zoo' | 'fruit' | 'letters'
export interface MjPrefs { faces: FaceSet; tile: 'ivory' | 'jade' | 'rose' | 'onyx'; table: 'forest' | 'sunset' | 'ocean' | 'plum'; dimBlocked: boolean }
export const MJ_DEFAULTS: MjPrefs = { faces: 'classic', tile: 'ivory', table: 'forest', dimBlocked: false }
export const FACES: Record<FaceSet, string> = { classic: 'Classic', zoo: 'Animals', fruit: 'Food', letters: 'Letters' }
export const TILES: Record<MjPrefs['tile'], { label: string; top: string; side: string; back: string }> = {
  ivory: { label: 'Ivory', top: 'linear-gradient(145deg,#fffdf5,#f3e6c8)', side: '#dcc79a', back: '#15803d' },
  jade: { label: 'Jade', top: 'linear-gradient(145deg,#f0fdf4,#c5ebd3)', side: '#86cfa4', back: '#065f46' },
  rose: { label: 'Rose', top: 'linear-gradient(145deg,#fff5f7,#fbd5e0)', side: '#eaa5ba', back: '#9d174d' },
  onyx: { label: 'Night', top: 'linear-gradient(145deg,#f8fafc,#cbd5e1)', side: '#94a3b8', back: '#1e1b4b' },
}
export const TABLES: Record<MjPrefs['table'], string> = {
  forest: 'radial-gradient(120% 100% at 50% 20%, #1f7a4d, #0a2e1f)', sunset: 'radial-gradient(120% 100% at 50% 20%, #fb923c, #7c2d12)',
  ocean: 'radial-gradient(120% 100% at 50% 20%, #0ea5e9, #0c2d4d)', plum: 'radial-gradient(120% 100% at 50% 20%, #a855f7, #2e1065)',
}
