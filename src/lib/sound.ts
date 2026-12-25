// Tiny synthesized sounds so we don't need audio files.
import { soundsEnabled } from '../lib/theme'

let ctx: AudioContext | null = null

function beep(freq: number, duration: number, volume = 0.15, type: OscillatorType = 'triangle') {
  if (!soundsEnabled()) return
  try {
    ctx ??= new AudioContext()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = type
    osc.frequency.value = freq
    gain.gain.setValueAtTime(volume, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration)
    osc.connect(gain).connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + duration)
  } catch {
    // Audio not available; ignore.
  }
}

export const sounds = {
  move: () => beep(520, 0.08),
  capture: () => beep(300, 0.12, 0.2, 'square'),
  check: () => beep(880, 0.15, 0.18),
  end: () => {
    beep(440, 0.2)
    setTimeout(() => beep(660, 0.3), 180)
  },
  win: () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => beep(f, 0.22, 0.14), i * 110)),
  pop: () => beep(760, 0.06, 0.1, 'sine'),
  match: () => {
    beep(660, 0.1, 0.12, 'sine')
    setTimeout(() => beep(990, 0.14, 0.12, 'sine'), 90)
  },
  miss: () => beep(220, 0.12, 0.08, 'sine'),
}

export const playSound = (k: keyof typeof sounds) => sounds[k]()

export function playMoveSound(move: { captured?: string; san: string }) {
  if (move.san.includes('#')) sounds.end()
  else if (move.san.includes('+')) sounds.check()
  else if (move.captured) sounds.capture()
  else sounds.move()
}
