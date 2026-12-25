// Glicko-2 rating for a single game (puzzle attempt). Same math as
// supabase/migrations/*_puzzles.sql so guest ratings match signed-in ones.
// Reference: http://www.glicko.net/glicko/glicko2.pdf

export interface Rating {
  rating: number
  rd: number
  volatility: number
}

const SCALE = 173.7178
const TAU = 0.75
const EPS = 0.000001

export const DEFAULT_RATING: Rating = { rating: 1500, rd: 350, volatility: 0.06 }

/** Update `player` after playing `opponent` (a puzzle's rating). score: 1 = solved, 0 = failed. */
export function glicko2(player: Rating, opponent: { rating: number; rd: number }, score: 0 | 1): Rating {
  const mu = (player.rating - 1500) / SCALE
  const phi = player.rd / SCALE
  const sigma = player.volatility
  const muJ = (opponent.rating - 1500) / SCALE
  const phiJ = opponent.rd / SCALE

  const g = 1 / Math.sqrt(1 + (3 * phiJ * phiJ) / (Math.PI * Math.PI))
  const E = 1 / (1 + Math.exp(-g * (mu - muJ)))
  const v = 1 / (g * g * E * (1 - E))
  const delta = v * g * (score - E)

  // New volatility (Illinois algorithm)
  const a = Math.log(sigma * sigma)
  const f = (x: number) => {
    const ex = Math.exp(x)
    return (ex * (delta * delta - phi * phi - v - ex)) / (2 * (phi * phi + v + ex) ** 2) - (x - a) / (TAU * TAU)
  }
  let A = a
  let B: number
  if (delta * delta > phi * phi + v) {
    B = Math.log(delta * delta - phi * phi - v)
  } else {
    let k = 1
    while (f(a - k * TAU) < 0) k++
    B = a - k * TAU
  }
  let fA = f(A)
  let fB = f(B)
  for (let i = 0; i < 100 && Math.abs(B - A) > EPS; i++) {
    const C = A + ((A - B) * fA) / (fB - fA)
    const fC = f(C)
    if (fC * fB <= 0) {
      A = B
      fA = fB
    } else {
      fA = fA / 2
    }
    B = C
    fB = fC
  }
  const newSigma = Math.exp(A / 2)

  const phiStar = Math.sqrt(phi * phi + newSigma * newSigma)
  const newPhi = 1 / Math.sqrt(1 / (phiStar * phiStar) + 1 / v)
  const newMu = mu + newPhi * newPhi * g * (score - E)

  return {
    rating: Math.max(400, Math.min(3500, newMu * SCALE + 1500)),
    // Keep some uncertainty so ratings keep moving (Lichess floors RD too).
    rd: Math.max(45, Math.min(350, newPhi * SCALE)),
    volatility: Math.min(0.1, newSigma),
  }
}
