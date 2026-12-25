export interface RummyPrefs { players: number; level: 'easy' | 'smart'; speed: number; back: string; felt: 'green' | 'blue' | 'red' | 'purple'; noJokerPickup: boolean }
export const RUMMY_DEFAULTS: RummyPrefs = { players: 2, level: 'easy', speed: 1100, back: 'royal', felt: 'blue', noJokerPickup: true }
