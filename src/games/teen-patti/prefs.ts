export interface TPPrefs { players: number; boot: number; level: 'easy' | 'smart'; speed: number; back: string; table: 'royal' | 'ruby' | 'night' | 'gold' }
export const TP_DEFAULTS: TPPrefs = { players: 4, boot: 100, level: 'smart', speed: 1000, back: 'ruby', table: 'royal' }
