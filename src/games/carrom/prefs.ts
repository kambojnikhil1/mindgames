export interface CarromPrefs { level: 'easy' | 'smart'; board: 'maple' | 'teak' | 'candy'; flipView: boolean }
export const CARROM_DEFAULTS: CarromPrefs = { level: 'easy', board: 'maple', flipView: true }
