export interface ReversiPrefs { board: 'felt' | 'ocean' | 'walnut' | 'night' | 'candy'; discs: 'classic' | 'gold' | 'fruit' | 'neon'; showMoves: boolean; speed: number }
export const REVERSI_DEFAULTS: ReversiPrefs = { board: 'felt', discs: 'classic', showMoves: true, speed: 800 }
export const BOARDS: Record<ReversiPrefs['board'], { label: string; cell: string; line: string; frame: string }> = {
  felt: { label: 'Green felt', cell: 'radial-gradient(circle at 35% 30%, #22a35a, #15803d)', line: '#0b4d26', frame: 'linear-gradient(135deg,#5b3a1e,#2a180b)' },
  ocean: { label: 'Ocean', cell: 'radial-gradient(circle at 35% 30%, #38bdf8, #0369a1)', line: '#0c4a6e', frame: 'linear-gradient(135deg,#e0f2fe,#7dd3fc)' },
  walnut: { label: 'Walnut', cell: 'repeating-linear-gradient(92deg, rgba(0,0,0,.08) 0 2px, transparent 2px 11px), linear-gradient(135deg,#c08552,#8d5a34)', line: '#4a2c16', frame: 'linear-gradient(135deg,#3b2412,#1c0f06)' },
  night: { label: 'Night', cell: 'radial-gradient(circle at 35% 30%, #3b3b6d, #1e1b4b)', line: '#0f0d2b', frame: 'linear-gradient(135deg,#a78bfa,#4c1d95)' },
  candy: { label: 'Candy', cell: 'radial-gradient(circle at 35% 30%, #fbcfe8, #f472b6)', line: '#be185d', frame: 'linear-gradient(135deg,#fde68a,#f9a8d4)' },
}
export const DISCS: Record<ReversiPrefs['discs'], { label: string; a: string; b: string; ea?: string; eb?: string; names: [string, string] }> = {
  classic: { label: 'Black & white', a: 'radial-gradient(circle at 32% 26%, #6b7280, #111827 55%, #000)', b: 'radial-gradient(circle at 32% 26%, #fff, #e5e7eb 60%, #9ca3af)', names: ['Black', 'White'] },
  gold: { label: 'Ruby & gold', a: 'radial-gradient(circle at 32% 26%, #fda4af, #be123c 55%, #6b0a20)', b: 'radial-gradient(circle at 32% 26%, #fef9c3, #eab308 60%, #854d0e)', names: ['Ruby', 'Gold'] },
  fruit: { label: 'Fruit', a: 'radial-gradient(circle at 32% 26%, #fca5a5, #dc2626)', b: 'radial-gradient(circle at 32% 26%, #fef08a, #facc15)', ea: '🍓', eb: '🍋', names: ['Berry', 'Lemon'] },
  neon: { label: 'Neon', a: 'radial-gradient(circle at 50% 50%, #0f172a 45%, #22d3ee 52%, #0891b2)', b: 'radial-gradient(circle at 50% 50%, #0f172a 45%, #f472b6 52%, #be185d)', names: ['Cyan', 'Pink'] },
}
