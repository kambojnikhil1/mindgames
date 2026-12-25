export interface TypePrefs { car: string; rivals: number; pace: 'relaxed' | 'steady' | 'fast' | 'match'; big: boolean; clicks: boolean }
export const TYPE_DEFAULTS: TypePrefs = { car: '#ef4444', rivals: 3, pace: 'steady', big: false, clicks: false }
export const CARS = ['#ef4444', '#f59e0b', '#22c55e', '#0ea5e9', '#8b5cf6', '#ec4899', '#111827', '#f8fafc']
export const PACE: Record<TypePrefs['pace'], { label: string; wpm: number[] }> = { relaxed: { label: 'Relaxed', wpm: [12, 18, 24] }, steady: { label: 'Steady', wpm: [28, 36, 45] }, fast: { label: 'Fast', wpm: [55, 68, 82] }, match: { label: 'Match me', wpm: [] } }
