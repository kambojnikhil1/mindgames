export interface MathPrefs { input: 'keypad' | 'choices'; seconds: number; scene: 'space' | 'savanna' | 'ocean' }
export const MATH_DEFAULTS: MathPrefs = { input: 'keypad', seconds: 60, scene: 'space' }
export const SCENES: Record<MathPrefs['scene'], { label: string; bg: string; hero: string; goal: string; trail: string }> = {
  space: { label: 'Space', bg: 'linear-gradient(#0b1030,#3b1d6e 70%,#7c3aed)', hero: '🚀', goal: '🪐', trail: '⭐' },
  savanna: { label: 'Savanna', bg: 'linear-gradient(#38bdf8,#fde68a 65%,#65a30d)', hero: '🐆', goal: '🏁', trail: '🌿' },
  ocean: { label: 'Ocean', bg: 'linear-gradient(#22d3ee,#0369a1 60%,#082f49)', hero: '🐬', goal: '🏝️', trail: '🫧' },
}
