import type { Variant } from './engine'
export interface CheckersPrefs { variant: Variant; board: 'classic' | 'walnut' | 'marble' | 'sky' | 'night'; pieces: 'redblack' | 'ivory' | 'jelly' | 'animals'; showMoves: boolean; speed: number }
export const CHECKERS_DEFAULTS: CheckersPrefs = { variant: 'english', board: 'walnut', pieces: 'redblack', showMoves: true, speed: 900 }
const grain = 'repeating-linear-gradient(93deg, rgba(0,0,0,.07) 0 2px, transparent 2px 10px)'
export const BOARDS: Record<CheckersPrefs['board'], { label: string; light: string; dark: string; frame: string }> = {
  classic: { label: 'Classic', light: '#fde8c8', dark: 'linear-gradient(135deg,#3f7d4e,#2c5f3a)', frame: 'linear-gradient(135deg,#5b3a1e,#2a180b)' },
  walnut: { label: 'Walnut', light: `${grain}, #ecc997`, dark: `${grain}, linear-gradient(135deg,#8b5a33,#6b4123)`, frame: 'linear-gradient(135deg,#4a2c16,#1c0f06)' },
  marble: { label: 'Marble', light: 'linear-gradient(120deg,#fff,#e5e7eb 45%,#f9fafb)', dark: 'linear-gradient(120deg,#64748b,#334155 45%,#475569)', frame: 'linear-gradient(135deg,#cbd5e1,#64748b)' },
  sky: { label: 'Sky', light: '#e0f2fe', dark: 'linear-gradient(135deg,#38bdf8,#0284c7)', frame: 'linear-gradient(135deg,#fef9c3,#fde047)' },
  night: { label: 'Night', light: '#3b3b6d', dark: 'linear-gradient(135deg,#1e1b4b,#0f0d2b)', frame: 'linear-gradient(135deg,#a78bfa,#4c1d95)' },
}
export const PIECES: Record<CheckersPrefs['pieces'], { label: string; c: [string, string]; ink: [string, string]; icon?: [string, string]; names: [string, string] }> = {
  redblack: { label: 'Red & black', c: ['#dc2626', '#27272a'], ink: ['#fecaca', '#a1a1aa'], names: ['Red', 'Black'] },
  ivory: { label: 'Ivory & ebony', c: ['#f5e6c8', '#4a2511'], ink: ['#a98350', '#d6a77a'], names: ['Ivory', 'Ebony'] },
  jelly: { label: 'Jelly', c: ['#ec4899', '#06b6d4'], ink: ['#fff', '#fff'], names: ['Pink', 'Blue'] },
  animals: { label: 'Cats & dogs', c: ['#fb923c', '#60a5fa'], ink: ['#7c2d12', '#1e3a8a'], icon: ['🐱', '🐶'], names: ['Cats', 'Dogs'] },
}
