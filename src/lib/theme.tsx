// Site-wide look & feel: light/dark mode, preset themes, accent colours, animated
// backgrounds, and per-game styles (chess boards and pieces, Sudoku symbols, Memory packs).
// Colours are applied as CSS variables that Tailwind's slate/emerald utilities read,
// so every page follows the theme without per-component changes.
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { supabase } from './supabase'
import { useAuth } from './auth'

// ---------------------------------------------------------------------------
// Palettes
// ---------------------------------------------------------------------------

const STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const
type Scale = string[] // 11 oklch() strings in STEPS order

const o = (l: number, c: number, h: number) => `oklch(${l}% ${c} ${h})`
const p = (...v: [number, number, number][]) => v.map(([l, c, h]) => o(l, c, h))

/** Accent palettes (Tailwind's, so they look right next to everything else). */
export const ACCENTS: Record<string, { label: string; scale: Scale; darkText: boolean }> = {
  emerald: { label: 'Emerald', darkText: true, scale: p([97.9, 0.021, 166], [95, 0.052, 163], [90.5, 0.093, 164], [84.5, 0.143, 165], [76.5, 0.177, 163], [69.6, 0.17, 162.5], [59.6, 0.145, 163], [50.8, 0.118, 165.6], [43.2, 0.095, 167], [37.8, 0.077, 169], [26.2, 0.051, 172.5]) },
  sky: { label: 'Sky', darkText: true, scale: p([97.7, 0.013, 236.6], [95.1, 0.026, 236.8], [90.1, 0.058, 230.9], [82.8, 0.111, 230.3], [74.6, 0.16, 232.7], [68.5, 0.169, 237.3], [58.8, 0.158, 242], [50, 0.134, 242.7], [44.3, 0.11, 240.8], [39.1, 0.09, 240.9], [29.3, 0.066, 243.2]) },
  cyan: { label: 'Cyan', darkText: true, scale: p([98.4, 0.019, 200.9], [95.6, 0.045, 203.4], [91.7, 0.08, 205], [86.5, 0.127, 207], [78.9, 0.154, 211.5], [71.5, 0.143, 215.2], [60.9, 0.126, 221.7], [52, 0.105, 223.1], [45, 0.085, 224.3], [39.8, 0.07, 227.4], [30.2, 0.056, 229.7]) },
  violet: { label: 'Violet', darkText: false, scale: p([96.9, 0.016, 293.8], [94.3, 0.029, 294.6], [89.4, 0.057, 293.3], [81.1, 0.111, 293.6], [70.2, 0.183, 293.5], [60.6, 0.25, 292.7], [54.1, 0.281, 293], [49.1, 0.27, 292.6], [43.2, 0.232, 292.8], [38, 0.189, 293.7], [28.3, 0.141, 291.1]) },
  fuchsia: { label: 'Fuchsia', darkText: false, scale: p([97.7, 0.017, 320], [95.2, 0.037, 318.9], [90.3, 0.076, 319.6], [83.3, 0.145, 321.4], [74, 0.238, 322.2], [66.7, 0.295, 322.2], [59.1, 0.293, 322.9], [51.8, 0.253, 324], [45.2, 0.211, 324.6], [40.1, 0.17, 325.6], [29.3, 0.136, 325.7]) },
  pink: { label: 'Pink', darkText: false, scale: p([97.1, 0.014, 343.2], [94.8, 0.028, 342.3], [89.9, 0.061, 343.2], [82.3, 0.12, 346], [71.8, 0.202, 349.8], [65.6, 0.241, 354.3], [59.2, 0.249, 0.6], [52.5, 0.223, 4], [45.9, 0.187, 3.8], [40.8, 0.153, 2.4], [28.4, 0.109, 3.9]) },
  rose: { label: 'Rose', darkText: false, scale: p([96.9, 0.015, 12.4], [94.1, 0.03, 12.6], [89.2, 0.058, 10], [81, 0.117, 11.6], [71.2, 0.194, 13.4], [64.5, 0.246, 16.4], [58.6, 0.253, 17.6], [51.4, 0.222, 16.9], [45.5, 0.188, 13.7], [41, 0.159, 10.3], [27.1, 0.105, 12.1]) },
  orange: { label: 'Orange', darkText: true, scale: p([98, 0.016, 73.7], [95.4, 0.038, 75.2], [90.1, 0.076, 70.7], [83.7, 0.128, 66.3], [75, 0.183, 55.9], [70.5, 0.213, 47.6], [64.6, 0.222, 41.1], [55.3, 0.195, 38.4], [47, 0.157, 37.3], [40.8, 0.123, 38.2], [26.6, 0.079, 36.3]) },
  amber: { label: 'Amber', darkText: true, scale: p([98.7, 0.022, 95.3], [96.2, 0.059, 95.6], [92.4, 0.12, 95.7], [87.9, 0.169, 91.6], [82.8, 0.189, 84.4], [76.9, 0.188, 70.1], [66.6, 0.179, 58.3], [55.5, 0.163, 49], [47.3, 0.137, 46.2], [41.4, 0.112, 45.9], [27.9, 0.077, 45.6]) },
  lime: { label: 'Lime', darkText: true, scale: p([98.6, 0.031, 120.8], [96.7, 0.067, 122.3], [93.8, 0.127, 124.3], [89.7, 0.196, 126.7], [84.1, 0.238, 128.9], [76.8, 0.233, 130.9], [64.8, 0.2, 131.7], [53.2, 0.157, 131.6], [45.3, 0.124, 130.9], [40.5, 0.101, 131.1], [27.4, 0.072, 132.1]) },
}

const RED = p([97.1, 0.013, 17.4], [93.6, 0.032, 17.7], [88.5, 0.062, 18.3], [80.8, 0.114, 19.6], [70.4, 0.191, 22.2], [63.7, 0.237, 25.3], [57.7, 0.245, 27.3], [50.5, 0.213, 27.5], [44.4, 0.177, 26.9], [39.6, 0.141, 25.7], [25.8, 0.092, 26])
const AMBER = ACCENTS.amber.scale

// Lightness of each surface step. Dark mode matches Tailwind's slate; light mode inverts it
// (cards become white, text dark) so existing classes keep their meaning.
const SURFACE_L = {
  dark: [98.4, 96.8, 92.9, 86.9, 70.4, 55.4, 44.6, 37.2, 27.9, 20.8, 12.9],
  light: [15, 21, 28, 37, 47, 55, 72, 86, 92.5, 100, 96.6],
}

function surfaceScale(mode: 'dark' | 'light', hue: number, chroma: number): Scale {
  return SURFACE_L[mode].map((l) => {
    // Less colour at the extremes keeps text crisp and whites clean.
    const c = l > 95 ? chroma * 0.35 : l < 20 ? chroma * 1.1 : chroma
    return o(l, Number(c.toFixed(3)), hue)
  })
}

// In light mode, light accent shades are used for text/tints on dark backgrounds;
// swap them for their dark counterparts. Mid shades (500-700) stay for buttons.
const LIGHT_ACCENT_ORDER = [10, 9, 8, 7, 6, 5, 6, 7, 2, 1, 0]

// ---------------------------------------------------------------------------
// Preferences
// ---------------------------------------------------------------------------

export type Background = 'none' | 'aurora' | 'stars' | 'bubbles' | 'floaties' | 'grid'

export interface Preset {
  key: string
  label: string
  emoji: string
  mode: 'dark' | 'light'
  hue: number
  chroma: number
  accent: string
  background: Background
  board: string
  floaties?: string[]
  /** Extra-colourful look for children. */
  kids?: boolean
  /** Distraction-free look for adults: no effects. */
  calm?: boolean
}

export const PRESETS: Preset[] = [
  { key: 'midnight', label: 'Midnight', emoji: '🌌', mode: 'dark', hue: 262, chroma: 0.04, accent: 'emerald', background: 'aurora', board: 'classic' },
  { key: 'daylight', label: 'Daylight', emoji: '☀️', mode: 'light', hue: 250, chroma: 0.02, accent: 'sky', background: 'aurora', board: 'sky' },
  { key: 'space', label: 'Space', emoji: '🚀', mode: 'dark', hue: 285, chroma: 0.07, accent: 'violet', background: 'stars', board: 'grape' },
  { key: 'ocean', label: 'Ocean', emoji: '🐠', mode: 'dark', hue: 228, chroma: 0.07, accent: 'cyan', background: 'bubbles', board: 'ocean' },
  { key: 'candy', label: 'Candy', emoji: '🍭', mode: 'light', hue: 350, chroma: 0.06, accent: 'pink', background: 'floaties', board: 'candy', floaties: ['🍭', '🍬', '🧁', '🍩', '⭐', '💖'] },
  { key: 'jungle', label: 'Jungle', emoji: '🦁', mode: 'dark', hue: 150, chroma: 0.05, accent: 'lime', background: 'floaties', board: 'mint', floaties: ['🍃', '🦋', '🌿', '🐞', '🌼', '🦜'] },
  { key: 'sunset', label: 'Sunset', emoji: '🌅', mode: 'dark', hue: 25, chroma: 0.05, accent: 'orange', background: 'aurora', board: 'wood' },
  { key: 'lemonade', label: 'Lemonade', emoji: '🍋', mode: 'light', hue: 95, chroma: 0.05, accent: 'amber', background: 'bubbles', board: 'sunshine' },
  { key: 'arcade', label: 'Arcade', emoji: '🕹️', mode: 'dark', hue: 300, chroma: 0.04, accent: 'fuchsia', background: 'grid', board: 'neon' },
  { key: 'rainbow', label: 'Rainbow Kids', emoji: '🌈', mode: 'light', hue: 300, chroma: 0.05, accent: 'fuchsia', background: 'floaties', board: 'rainbow', floaties: ['🌈', '🦄', '⭐', '🎈', '🍭', '🐻', '🚀', '🌸'], kids: true },
  { key: 'focus', label: 'Focus', emoji: '🎯', mode: 'dark', hue: 250, chroma: 0, accent: 'sky', background: 'none', board: 'wood', calm: true },
  { key: 'mint', label: 'Mint', emoji: '🌱', mode: 'light', hue: 165, chroma: 0.04, accent: 'emerald', background: 'floaties', board: 'mint', floaties: ['♞', '🧩', '🔢', '🧠', '⭐', '♛'] },
]

export const BACKGROUNDS: { key: Background; label: string }[] = [
  { key: 'none', label: 'Plain' },
  { key: 'aurora', label: 'Aurora' },
  { key: 'stars', label: 'Stars' },
  { key: 'bubbles', label: 'Bubbles' },
  { key: 'floaties', label: 'Floating fun' },
  { key: 'grid', label: 'Retro grid' },
]

/**
 * Chess board looks. `light`/`dark` are CSS backgrounds (so they can be textures),
 * `frame` is the border around the board, `ink` colours the coordinates.
 */
export interface BoardLook {
  label: string
  group: 'Materials' | 'Colours' | 'Kids'
  light: string
  dark: string
  frame?: string
  ink?: [string, string]
  /** CSS animation for squares (e.g. rippling water). */
  animate?: string
}

const grain = (a: number, angle: number) => `repeating-linear-gradient(${angle}deg, rgba(70,35,10,${a}) 0 1.5px, transparent 1.5px 6px, rgba(70,35,10,${a / 2}) 6px 7px, transparent 7px 11px)`
const brushed = 'repeating-linear-gradient(90deg, rgba(255,255,255,0.09) 0 1px, transparent 1px 3px)'

export const BOARDS: Record<string, BoardLook> = {
  wood: {
    label: 'Wood',
    group: 'Materials',
    light: `${grain(0.07, 97)}, linear-gradient(135deg, #f3dcb2, #ddb47c)`,
    dark: `${grain(0.16, 83)}, linear-gradient(135deg, #b7814d, #8c5a2e)`,
    frame: `${grain(0.25, 90)}, linear-gradient(135deg, #5a3419, #3a200e)`,
    ink: ['#8c5a2e', '#f3dcb2'],
  },
  marble: {
    label: 'Marble',
    group: 'Materials',
    light: 'linear-gradient(115deg, transparent 40%, rgba(150,150,160,0.25) 41%, transparent 43%), linear-gradient(35deg, transparent 60%, rgba(150,150,160,0.18) 61%, transparent 63%), linear-gradient(135deg, #fbfbfa, #e7e6e2)',
    dark: 'linear-gradient(120deg, transparent 35%, rgba(255,255,255,0.18) 36%, transparent 38%), linear-gradient(30deg, transparent 65%, rgba(255,255,255,0.12) 66%, transparent 68%), linear-gradient(135deg, #5f7f74, #3c5a50)',
    frame: 'linear-gradient(135deg, #d9d7d0, #a9a69c)',
    ink: ['#3c5a50', '#e7e6e2'],
  },
  glass: {
    label: 'Glass',
    group: 'Materials',
    light: 'linear-gradient(135deg, rgba(255,255,255,0.75), rgba(255,255,255,0.4))',
    dark: 'linear-gradient(135deg, rgba(120,170,235,0.65), rgba(70,110,200,0.45))',
    frame: 'linear-gradient(135deg, rgba(255,255,255,0.35), rgba(255,255,255,0.08))',
    ink: ['#3a5fb0', '#ffffff'],
  },
  metal: {
    label: 'Metal',
    group: 'Materials',
    light: `${brushed}, linear-gradient(135deg, #e4e7eb, #b3bac2)`,
    dark: `${brushed}, linear-gradient(135deg, #747c86, #4a5058)`,
    frame: `${brushed}, linear-gradient(135deg, #3b4047, #1f2226)`,
    ink: ['#4a5058', '#e4e7eb'],
  },
  water: {
    label: 'Water',
    group: 'Materials',
    light: 'radial-gradient(circle at 30% 25%, rgba(255,255,255,0.7), transparent 45%), linear-gradient(160deg, #e3f6ff, #b4e1f5)',
    dark: 'radial-gradient(circle at 70% 75%, rgba(255,255,255,0.25), transparent 40%), linear-gradient(160deg, #3fa6d6, #1d6696)',
    frame: 'linear-gradient(160deg, #0f4c75, #0a2f4d)',
    ink: ['#1d6696', '#e3f6ff'],
    animate: 'board-water 7s ease-in-out infinite alternate',
  },
  stone: {
    label: 'Stone',
    group: 'Materials',
    light: 'radial-gradient(circle at 20% 30%, rgba(0,0,0,0.05) 1px, transparent 2px), radial-gradient(circle at 70% 60%, rgba(0,0,0,0.06) 1px, transparent 2px), linear-gradient(135deg, #d8d3c8, #bdb6a8)',
    dark: 'radial-gradient(circle at 30% 70%, rgba(255,255,255,0.06) 1px, transparent 2px), radial-gradient(circle at 80% 20%, rgba(0,0,0,0.12) 1px, transparent 2px), linear-gradient(135deg, #7b7466, #5a5449)',
    frame: 'linear-gradient(135deg, #4a453c, #2e2b25)',
    ink: ['#5a5449', '#d8d3c8'],
  },
  classic: { label: 'Tournament green', group: 'Colours', light: '#eeeed2', dark: '#769656' },
  brown: { label: 'Brown', group: 'Colours', light: '#f0d9b5', dark: '#b58863' },
  ocean: { label: 'Ocean', group: 'Colours', light: '#dee6ef', dark: '#5b86a8' },
  grape: { label: 'Grape', group: 'Colours', light: '#ede4ff', dark: '#8b6ee8' },
  mint: { label: 'Mint', group: 'Colours', light: '#e3f8ee', dark: '#4fb38a' },
  chocolate: { label: 'Chocolate', group: 'Colours', light: '#f3dfc6', dark: '#7b4a2d' },
  ice: { label: 'Ice', group: 'Colours', light: '#f3f9ff', dark: '#a9c7e3' },
  neon: { label: 'Neon', group: 'Colours', light: '#3b2a5c', dark: '#1d1236', frame: '#0d0820', ink: ['#c084fc', '#c084fc'] },
  theme: { label: 'Match my theme', group: 'Colours', light: 'var(--color-emerald-100)', dark: 'var(--color-emerald-600)' },
  rainbow: {
    label: 'Rainbow',
    group: 'Kids',
    light: '#fffdf5',
    dark: 'linear-gradient(120deg, #ff5f6d, #ffb347, #ffe66d, #4cd964, #34aadc, #a66cff) fixed',
    frame: 'linear-gradient(120deg, #ff5f6d, #ffb347, #4cd964, #34aadc, #a66cff)',
    ink: ['#ffffff', '#a66cff'],
  },
  candy: { label: 'Candy', group: 'Kids', light: '#ffe4f1', dark: 'linear-gradient(135deg, #f9a8d4, #ec4899)', frame: '#f472b6', ink: ['#ffe4f1', '#db2777'] },
  sky: { label: 'Sky', group: 'Kids', light: '#e0f2fe', dark: 'linear-gradient(135deg, #7dd3fc, #38bdf8)', frame: '#0ea5e9', ink: ['#e0f2fe', '#0284c7'] },
  sunshine: { label: 'Sunshine', group: 'Kids', light: '#fff7c2', dark: 'linear-gradient(135deg, #fcd34d, #f59e0b)', frame: '#f59e0b', ink: ['#fff7c2', '#b45309'] },
  lava: { label: 'Lava', group: 'Kids', light: '#ffe2cc', dark: 'linear-gradient(135deg, #fb923c, #dc2626)', frame: '#7f1d1d', ink: ['#ffe2cc', '#b91c1c'] },
}

export const PIECE_STYLES: Record<string, { label: string; hint: string }> = {
  shadow: { label: '2D with shadow', hint: 'Classic flat pieces with a soft shadow' },
  flat: { label: '2D flat', hint: 'Clean and simple' },
  '3d': { label: '3D shaded', hint: 'Rounded, lit pieces with depth' },
  glass: { label: 'Glass', hint: 'See-through crystal pieces' },
  metal: { label: 'Metal', hint: 'Silver against gold' },
  wood: { label: 'Wood', hint: 'Maple against walnut' },
  neon: { label: 'Neon glow', hint: 'Glowing pieces for dark boards' },
}

/** Board looks for Sudoku and Memory (same materials, simpler surfaces). */
export const SURFACES: Record<string, { label: string; board: string; cell: string; given: string; line: string; back: string }> = {
  plain: { label: 'Plain', board: 'var(--s-900)', cell: 'transparent', given: 'var(--s-100)', line: 'var(--s-400)', back: 'linear-gradient(135deg, var(--a-400), var(--a-700))' },
  wood: { label: 'Wood', board: `${grain(0.08, 95)}, linear-gradient(135deg, #f1d7a8, #d9ad72)`, cell: 'transparent', given: '#4a2a12', line: '#7a4a22', back: `${grain(0.2, 85)}, linear-gradient(135deg, #a8703d, #6e4520)` },
  glass: { label: 'Glass', board: 'linear-gradient(135deg, rgba(255,255,255,0.22), rgba(255,255,255,0.06))', cell: 'rgba(255,255,255,0.04)', given: 'var(--s-50)', line: 'rgba(255,255,255,0.55)', back: 'linear-gradient(135deg, rgba(255,255,255,0.45), rgba(255,255,255,0.12))' },
  metal: { label: 'Metal', board: `${brushed}, linear-gradient(135deg, #d6dbe0, #a2aab3)`, cell: 'transparent', given: '#1f2430', line: '#4a5058', back: `${brushed}, linear-gradient(135deg, #8a929c, #4a5058)` },
  water: { label: 'Water', board: 'radial-gradient(circle at 25% 20%, rgba(255,255,255,0.5), transparent 40%), linear-gradient(160deg, #d6f1fc, #a5d8ef)', cell: 'transparent', given: '#0b3a5c', line: '#2b7fb0', back: 'radial-gradient(circle at 30% 25%, rgba(255,255,255,0.4), transparent 45%), linear-gradient(160deg, #3fa6d6, #1d6696)' },
  paper: { label: 'Paper', board: 'repeating-linear-gradient(0deg, rgba(0,0,0,0.025) 0 1px, transparent 1px 4px), #fbf8ef', cell: 'transparent', given: '#1f2937', line: '#6b7280', back: 'repeating-linear-gradient(45deg, #e8e1cf 0 6px, #f4efe2 6px 12px)' },
  rainbow: { label: 'Rainbow', board: 'linear-gradient(135deg, #fff1f2, #fef9c3, #dcfce7, #e0f2fe, #f3e8ff)', cell: 'transparent', given: '#3b0764', line: '#a855f7', back: 'linear-gradient(135deg, #ff5f6d, #ffb347, #4cd964, #34aadc, #a66cff)' },
}

export const PIECE_SETS: Record<string, { label: string; white: string | null; black: string | null }> = {
  classic: { label: 'Classic', white: null, black: null },
  teams: { label: 'Pink vs Blue', white: '#ff8fc7', black: '#2f6fe0' },
  fire: { label: 'Fire vs Ice', white: '#ffb347', black: '#4fb3e8' },
  royal: { label: 'Gold vs Purple', white: '#ffd54a', black: '#7b3fe4' },
  forest: { label: 'Lime vs Forest', white: '#c6f36b', black: '#1f7a4d' },
  candy: { label: 'Candy', white: '#fff0a8', black: '#e0457b' },
}

export const SUDOKU_SYMBOLS: Record<string, { label: string; symbols: string[] }> = {
  numbers: { label: '123 Numbers', symbols: ['1', '2', '3', '4', '5', '6', '7', '8', '9'] },
  animals: { label: '🐶 Animals', symbols: ['🐶', '🐱', '🐭', '🐰', '🦊', '🐻', '🐼', '🐸', '🐵'] },
  fruits: { label: '🍎 Fruits', symbols: ['🍎', '🍊', '🍋', '🍉', '🍇', '🍓', '🍒', '🍑', '🥝'] },
  space: { label: '🚀 Space', symbols: ['🚀', '🌙', '⭐', '🪐', '☄️', '🛸', '🌍', '👽', '☀️'] },
  colors: { label: '🔴 Colours', symbols: ['🔴', '🟠', '🟡', '🟢', '🔵', '🟣', '🟤', '⚫', '⚪'] },
}

export const MEMORY_PACKS: Record<string, { label: string; symbols: string[]; back: string }> = {
  mix: { label: '🎲 Mix', back: '❓', symbols: ['♞', '♛', '🧠', '🎯', '🧩', '⚡', '🔥', '🌙', '⭐', '🍀', '🎲', '🪐', '🦉', '🐙', '🌵', '🍉', '🎈', '🔔', '🚀', '🎵'] },
  animals: { label: '🐼 Animals', back: '🐾', symbols: ['🐶', '🐱', '🐭', '🐹', '🐰', '🦊', '🐻', '🐼', '🐨', '🐯', '🦁', '🐮', '🐷', '🐸', '🐵', '🐔', '🐧', '🦄', '🐙', '🦋'] },
  dinos: { label: '🦖 Dinos & sea', back: '🥚', symbols: ['🦖', '🦕', '🐊', '🐢', '🦎', '🐍', '🐳', '🐬', '🦈', '🐠', '🐡', '🦀', '🦞', '🦑', '🐙', '🐚', '🪸', '🌋', '🌴', '🥥'] },
  food: { label: '🍕 Yummy', back: '🍽️', symbols: ['🍕', '🍔', '🍟', '🌭', '🍿', '🧁', '🍩', '🍪', '🍫', '🍦', '🍉', '🍓', '🍌', '🍇', '🍒', '🥕', '🌽', '🥨', '🧀', '🥞'] },
  space: { label: '🚀 Space', back: '✨', symbols: ['🚀', '🛸', '🌍', '🌙', '⭐', '🌟', '☄️', '🪐', '👽', '🛰️', '🔭', '🌌', '☀️', '🌈', '⚡', '🌠', '👨‍🚀', '🧑‍🚀', '🌑', '💫'] },
  sports: { label: '⚽ Sports', back: '🏆', symbols: ['⚽', '🏀', '🏈', '⚾', '🎾', '🏐', '🏉', '🎱', '🏓', '🏸', '🥊', '⛳', '🏹', '🛹', '🚴', '🏊', '⛷️', '🏆', '🥇', '🎳'] },
}

export interface Prefs {
  preset: string
  mode: 'dark' | 'light' | 'auto'
  accent: string
  background: Background
  animations: boolean
  sounds: boolean
  bigText: boolean
  board: string
  pieces: string
  pieceStyle: string
  boardTilt: boolean
  coords: boolean
  liveCoach: boolean
  evalBar: boolean
  coachArrows: boolean
  threatArrows: boolean
  sudokuSymbols: string
  sudokuSurface: string
  memoryPack: string
  memorySurface: string
  /** Each game's own settings, keyed by game key (see platform/gameSettings). */
  games: Record<string, Record<string, unknown>>
  /** Starred games, shown first in the catalog. */
  favorites: string[]
  /** Most recently played game keys, newest first. */
  recent: string[]
}

export const DEFAULT_PREFS: Prefs = {
  preset: 'midnight',
  mode: 'dark',
  accent: 'emerald',
  background: 'aurora',
  animations: true,
  sounds: true,
  bigText: false,
  board: 'classic',
  pieces: 'classic',
  pieceStyle: 'shadow',
  boardTilt: false,
  coords: true,
  liveCoach: true,
  evalBar: true,
  coachArrows: true,
  threatArrows: true,
  sudokuSymbols: 'numbers',
  sudokuSurface: 'plain',
  memoryPack: 'mix',
  memorySurface: 'plain',
  games: {},
  favorites: [],
  recent: [],
}

const KEY = 'mindgames.prefs'
export function loadPrefs(): Prefs {
  try {
    return { ...DEFAULT_PREFS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }
  } catch {
    return DEFAULT_PREFS
  }
}

/** Read the current sound preference outside React (used by sound effects). */
export const soundsEnabled = () => loadPrefs().sounds

export function presetOf(prefs: Prefs) {
  return PRESETS.find((x) => x.key === prefs.preset) ?? PRESETS[0]
}

function resolvedMode(prefs: Prefs): 'dark' | 'light' {
  if (prefs.mode !== 'auto') return prefs.mode
  return window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark'
}

export function applyTheme(prefs: Prefs) {
  const root = document.documentElement
  const preset = presetOf(prefs)
  const mode = resolvedMode(prefs)
  const surface = surfaceScale(mode, preset.hue, preset.chroma)
  const acc = ACCENTS[prefs.accent] ?? ACCENTS.emerald
  const accent = mode === 'light' ? LIGHT_ACCENT_ORDER.map((i) => acc.scale[i]) : acc.scale
  STEPS.forEach((s, i) => {
    root.style.setProperty(`--s-${s}`, surface[i])
    root.style.setProperty(`--a-${s}`, accent[i])
  })
  root.style.setProperty('--on-accent', acc.darkText ? o(20, 0.03, preset.hue) : '#ffffff')
  // Status colours need darker text shades on light backgrounds.
  const swap = mode === 'light'
  root.style.setProperty('--color-red-300', swap ? RED[7] : RED[3])
  root.style.setProperty('--color-red-400', swap ? RED[6] : RED[4])
  root.style.setProperty('--color-amber-300', swap ? AMBER[7] : AMBER[3])
  root.style.setProperty('--color-amber-400', swap ? AMBER[6] : AMBER[4])
  root.style.colorScheme = mode
  root.dataset.mode = mode
  root.dataset.preset = preset.key
  root.dataset.motion = prefs.animations ? 'on' : 'off'
  root.style.fontSize = prefs.bigText ? '112.5%' : ''
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', mode === 'light' ? '#ffffff' : '#0b1020')
}

// ---------------------------------------------------------------------------
// React context
// ---------------------------------------------------------------------------

interface ThemeCtx {
  prefs: Prefs
  setPrefs: (patch: Partial<Prefs>) => void
  setGamePrefs: (game: string, patch: Record<string, unknown>) => void
  toggleFavorite: (game: string) => void
  markPlayed: (game: string) => void
  choosePreset: (key: string) => void
  mode: 'dark' | 'light'
}

const Ctx = createContext<ThemeCtx | null>(null)

export function ThemeProvider({ children }: { children: ReactNode }) {
  const { user, profile } = useAuth()
  const [prefs, setState] = useState<Prefs>(loadPrefs)
  const [systemLight, setSystemLight] = useState(() => window.matchMedia?.('(prefers-color-scheme: light)').matches ?? false)
  const loadedFor = useRef<string | null>(null)

  useEffect(() => {
    applyTheme(prefs)
    localStorage.setItem(KEY, JSON.stringify(prefs))
  }, [prefs, systemLight])

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: light)')
    if (!mq) return
    const fn = () => setSystemLight(mq.matches)
    mq.addEventListener('change', fn)
    return () => mq.removeEventListener('change', fn)
  }, [])

  // One login, same look everywhere: load saved preferences from the account.
  useEffect(() => {
    if (!user || !profile || loadedFor.current === user.id) return
    loadedFor.current = user.id
    const saved = (profile as { preferences?: Partial<Prefs> | null }).preferences
    if (saved && Object.keys(saved).length) setState((cur) => ({ ...cur, ...saved }))
  }, [user, profile])

  // Save to the account (debounced) when signed in.
  useEffect(() => {
    if (!user || !supabase || loadedFor.current !== user.id) return
    const t = window.setTimeout(() => {
      supabase!.from('profiles').update({ preferences: prefs }).eq('id', user.id).then(({ error }) => error && console.warn('Could not save preferences', error.message))
    }, 1200)
    return () => clearTimeout(t)
  }, [prefs, user])

  const value = useMemo<ThemeCtx>(
    () => ({
      prefs,
      mode: prefs.mode === 'auto' ? (systemLight ? 'light' : 'dark') : prefs.mode,
      setPrefs: (patch) => setState((cur) => ({ ...cur, ...patch })),
      setGamePrefs: (game, patch) => setState((cur) => ({ ...cur, games: { ...cur.games, [game]: { ...cur.games?.[game], ...patch } } })),
      toggleFavorite: (game) =>
        setState((cur) => {
          const f = cur.favorites ?? []
          return { ...cur, favorites: f.includes(game) ? f.filter((x) => x !== game) : [game, ...f] }
        }),
      markPlayed: (game) =>
        setState((cur) => ((cur.recent ?? [])[0] === game ? cur : { ...cur, recent: [game, ...(cur.recent ?? []).filter((x) => x !== game)].slice(0, 12) })),
      choosePreset: (key) => {
        const pr = PRESETS.find((x) => x.key === key)
        if (!pr) return
        setState((cur) => ({
          ...cur,
          preset: pr.key,
          mode: pr.mode,
          accent: pr.accent,
          background: pr.background,
          board: pr.board,
          ...(pr.kids ? { pieces: 'teams', pieceStyle: '3d', sudokuSymbols: 'animals', sudokuSurface: 'rainbow', memoryPack: 'animals', memorySurface: 'rainbow', bigText: true, animations: true } : {}),
          ...(pr.calm ? { pieces: 'classic', pieceStyle: 'shadow', sudokuSymbols: 'numbers', sudokuSurface: 'paper', memorySurface: 'wood', animations: false, bigText: false } : {}),
        }))
      },
    }),
    [prefs, systemLight],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useTheme() {
  const c = useContext(Ctx)
  if (!c) throw new Error('useTheme must be used inside ThemeProvider')
  return c
}
