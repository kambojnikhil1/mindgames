export interface PicPrefs { autoCross: boolean; check: boolean; ink: string }
export const PIC_DEFAULTS: PicPrefs = { autoCross: true, check: false, ink: 'emerald' }
export const INKS: Record<string, string> = { emerald: 'linear-gradient(145deg,#34d399,#059669)', ocean: 'linear-gradient(145deg,#38bdf8,#0369a1)', grape: 'linear-gradient(145deg,#c084fc,#7e22ce)', cherry: 'linear-gradient(145deg,#fb7185,#be123c)', honey: 'linear-gradient(145deg,#fcd34d,#d97706)', ink: 'linear-gradient(145deg,#64748b,#1e293b)' }
