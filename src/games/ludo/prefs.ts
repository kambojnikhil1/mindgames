export interface LudoPrefs { level: 'easy' | 'smart'; speed: number; autoMove: boolean; table: 'wood' | 'felt' | 'space' }
export const LUDO_DEFAULTS: LudoPrefs = { level: 'smart', speed: 1, autoMove: true, table: 'wood' }
