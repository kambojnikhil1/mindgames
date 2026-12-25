// Carrom physics in board units: the playing surface spans -1..1 on both axes.
// Discs slide with constant friction, bounce off the cushions and each other, and drop
// into a corner pocket when their centre passes over it.

export type Kind = 'white' | 'black' | 'queen' | 'striker'
export interface Disc { id: string; kind: Kind; x: number; y: number; vx: number; vy: number; r: number; m: number; pocketed: boolean; pocket?: number }

export const COIN_R = 0.043
export const STRIKER_R = 0.056
export const POCKET_R = 0.064
export const POCKETS: [number, number][] = [[-0.94, -0.94], [0.94, -0.94], [0.94, 0.94], [-0.94, 0.94]]
/** Striker line for each player: 0 = near (bottom, +y), 1 = far (top, -y). */
export const BASE_Y = [0.7, -0.7]
export const BASE_X = 0.62
export const MAX_SPEED = 5.2
const FRICTION = 1.15 // units/s²
const WALL_E = 0.7
const DISC_E = 0.9

export function rack(): Disc[] {
  const d: Disc[] = []
  const coin = (kind: Kind, x: number, y: number) => d.push({ id: `${kind}${d.length}`, kind, x, y, vx: 0, vy: 0, r: COIN_R, m: 1, pocketed: false })
  const g = COIN_R * 2.02
  coin('queen', 0, 0)
  for (let k = 0; k < 6; k++) coin(k % 2 ? 'black' : 'white', Math.cos((k * Math.PI) / 3) * g, Math.sin((k * Math.PI) / 3) * g)
  for (let k = 0; k < 6; k++) coin(k % 2 ? 'white' : 'black', Math.cos((k * Math.PI) / 3) * g * 2, Math.sin((k * Math.PI) / 3) * g * 2)
  for (let k = 0; k < 6; k++) coin(k % 2 ? 'black' : 'white', Math.cos((k * Math.PI) / 3 + Math.PI / 6) * g * Math.sqrt(3), Math.sin((k * Math.PI) / 3 + Math.PI / 6) * g * Math.sqrt(3))
  d.push({ id: 'striker', kind: 'striker', x: 0, y: BASE_Y[0], vx: 0, vy: 0, r: STRIKER_R, m: 2.7, pocketed: false })
  return d
}

export const striker = (discs: Disc[]) => discs.find((d) => d.kind === 'striker')!
export const moving = (discs: Disc[]) => discs.some((d) => !d.pocketed && (d.vx !== 0 || d.vy !== 0))

/** Advance the world by dt seconds (call with small dt). Returns discs pocketed in this step. */
export function step(discs: Disc[], dt: number): Disc[] {
  const live = discs.filter((d) => !d.pocketed)
  const dropped: Disc[] = []
  for (const d of live) {
    const sp = Math.hypot(d.vx, d.vy)
    if (sp === 0) continue
    const nsp = Math.max(0, sp - FRICTION * dt)
    if (nsp < 0.004) {
      d.vx = d.vy = 0
      continue
    }
    d.vx *= nsp / sp
    d.vy *= nsp / sp
    d.x += d.vx * dt
    d.y += d.vy * dt
  }
  // Pockets come before cushions so discs heading into a corner fall in.
  for (const d of live) {
    for (let i = 0; i < 4; i++) {
      const [px, py] = POCKETS[i]
      if (Math.hypot(d.x - px, d.y - py) < POCKET_R) {
        d.pocketed = true
        d.pocket = i
        d.vx = d.vy = 0
        dropped.push(d)
        break
      }
    }
  }
  for (const d of live) {
    if (d.pocketed) continue
    const lim = 1 - d.r
    if (d.x < -lim) (d.x = -lim), (d.vx = Math.abs(d.vx) * WALL_E)
    if (d.x > lim) (d.x = lim), (d.vx = -Math.abs(d.vx) * WALL_E)
    if (d.y < -lim) (d.y = -lim), (d.vy = Math.abs(d.vy) * WALL_E)
    if (d.y > lim) (d.y = lim), (d.vy = -Math.abs(d.vy) * WALL_E)
  }
  for (let i = 0; i < live.length; i++) {
    const a = live[i]
    if (a.pocketed) continue
    for (let j = i + 1; j < live.length; j++) {
      const b = live[j]
      if (b.pocketed) continue
      const dx = b.x - a.x
      const dy = b.y - a.y
      const dist = Math.hypot(dx, dy)
      const min = a.r + b.r
      if (dist >= min || dist === 0) continue
      const nx = dx / dist
      const ny = dy / dist
      // Push apart in proportion to mass.
      const over = min - dist
      const tm = a.m + b.m
      a.x -= nx * over * (b.m / tm)
      a.y -= ny * over * (b.m / tm)
      b.x += nx * over * (a.m / tm)
      b.y += ny * over * (a.m / tm)
      const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny
      if (rel >= 0) continue
      const jimp = (-(1 + DISC_E) * rel) / (1 / a.m + 1 / b.m)
      a.vx -= (jimp / a.m) * nx
      a.vy -= (jimp / a.m) * ny
      b.vx += (jimp / b.m) * nx
      b.vy += (jimp / b.m) * ny
      onHit?.(Math.abs(rel))
    }
  }
  return dropped
}

/** Optional hook for click sounds. */
let onHit: ((speed: number) => void) | null = null
export const setHitSound = (f: ((speed: number) => void) | null) => (onHit = f)

/** Is the striker at x on this baseline clear of coins? */
export function placeOk(discs: Disc[], x: number, y: number) {
  return discs.every((d) => d.kind === 'striker' || d.pocketed || Math.hypot(d.x - x, d.y - y) > d.r + STRIKER_R + 0.002)
}

/** Nearest legal striker x to the wanted one. */
export function nearestPlace(discs: Disc[], want: number, y: number) {
  for (let k = 0; k < 80; k++) {
    for (const s of [1, -1]) {
      const x = Math.max(-BASE_X, Math.min(BASE_X, want + s * k * 0.01))
      if (placeOk(discs, x, y)) return x
    }
  }
  return want
}

/** Put a coin back near the centre (after a foul or an uncovered queen). */
export function respot(discs: Disc[], d: Disc) {
  d.pocketed = false
  d.vx = d.vy = 0
  for (let ring = 0; ring < 10; ring++) {
    const n = ring === 0 ? 1 : ring * 6
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2
      const x = Math.cos(a) * ring * COIN_R * 2.05
      const y = Math.sin(a) * ring * COIN_R * 2.05
      if (discs.every((o) => o === d || o.pocketed || o.kind === 'striker' || Math.hypot(o.x - x, o.y - y) > o.r + d.r + 0.002)) {
        d.x = x
        d.y = y
        return
      }
    }
  }
}

function segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax
  const dy = by - ay
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)))
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy))
}

/** Computer shot: best striker position, direction and speed for pocketing one of `targets`. */
export function planShot(discs: Disc[], player: number, targets: Kind[], noise: number) {
  const y = BASE_Y[player]
  const live = discs.filter((d) => !d.pocketed && d.kind !== 'striker')
  let best: { x: number; ang: number; speed: number; score: number } | null = null
  for (const c of live) {
    if (!targets.includes(c.kind)) continue
    for (const [px, py] of POCKETS) {
      const cpx = px - c.x
      const cpy = py - c.y
      const dCP = Math.hypot(cpx, cpy)
      const ux = cpx / dCP
      const uy = cpy / dCP
      const gx = c.x - ux * (COIN_R + STRIKER_R)
      const gy = c.y - uy * (COIN_R + STRIKER_R)
      if (live.some((o) => o !== c && segDist(o.x, o.y, c.x, c.y, px, py) < COIN_R * 2)) continue
      for (let sx = -BASE_X; sx <= BASE_X + 1e-9; sx += 0.04) {
        if (!placeOk(discs, sx, y)) continue
        const vx = gx - sx
        const vy = gy - y
        const dSG = Math.hypot(vx, vy)
        const cos = (vx * ux + vy * uy) / dSG
        if (cos < 0.4) continue
        if (live.some((o) => o !== c && segDist(o.x, o.y, sx, y, gx, gy) < o.r + STRIKER_R)) continue
        const score = cos * 2 - dSG * 0.35 - dCP * 0.5
        if (!best || score > best.score) {
          const vc = Math.sqrt(2 * FRICTION * dCP) * 1.25 + 0.25
          const vsc = vc / (cos * 1.25)
          const speed = Math.min(MAX_SPEED, Math.sqrt(vsc * vsc + 2 * FRICTION * dSG))
          best = { x: sx, ang: Math.atan2(vy, vx), speed, score }
        }
      }
    }
  }
  if (!best) {
    // No clean cut: blast at the nearest target to break things up.
    const t = live.filter((d) => targets.includes(d.kind)).sort((a, b) => Math.abs(a.x) - Math.abs(b.x))[0] ?? live[0]
    const x = nearestPlace(discs, Math.max(-BASE_X, Math.min(BASE_X, t ? t.x * 0.5 : 0)), y)
    best = { x, ang: t ? Math.atan2(t.y - y, t.x - x) : player ? Math.PI / 2 : -Math.PI / 2, speed: MAX_SPEED * 0.8, score: 0 }
  }
  return { x: best.x, ang: best.ang + (Math.random() - 0.5) * 2 * noise, speed: best.speed * (1 + (Math.random() - 0.5) * noise * 2) }
}
