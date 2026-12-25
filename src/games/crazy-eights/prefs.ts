export interface C8Prefs { players: number; level: 'easy' | 'smart'; speed: number; back: string; felt: 'green' | 'blue' | 'red' | 'purple'; showPlayable: boolean }
export const C8_DEFAULTS: C8Prefs = { players: 3, level: 'easy', speed: 900, back: 'candy', felt: 'purple', showPlayable: true }
