import { ANSWERS } from './answers'

export type Mark = 'hit' | 'near' | 'miss'
export const TRIES = 6

/** Marks for a guess, counting repeated letters properly. */
export function judge(guess: string, answer: string): Mark[] {
  const out: Mark[] = Array(guess.length).fill('miss')
  const left: Record<string, number> = {}
  for (let i = 0; i < answer.length; i++) {
    if (guess[i] === answer[i]) out[i] = 'hit'
    else left[answer[i]] = (left[answer[i]] ?? 0) + 1
  }
  for (let i = 0; i < guess.length; i++) {
    if (out[i] !== 'hit' && left[guess[i]] > 0) {
      out[i] = 'near'
      left[guess[i]]--
    }
  }
  return out
}

/** Best known mark per letter, for colouring the keyboard. */
export function keyMarks(guesses: string[], answer: string) {
  const rank = { miss: 0, near: 1, hit: 2 }
  const m: Record<string, Mark> = {}
  for (const g of guesses) judge(g, answer).forEach((k, i) => { if (!m[g[i]] || rank[k] > rank[m[g[i]]]) m[g[i]] = k })
  return m
}

/** Hard mode: every clue so far must be used. Returns what is missing, or null. */
export function hardModeProblem(guess: string, prev: string[], answer: string): string | null {
  for (const p of prev) {
    const marks = judge(p, answer)
    for (let i = 0; i < p.length; i++) if (marks[i] === 'hit' && guess[i] !== p[i]) return `Letter ${i + 1} must be ${p[i].toUpperCase()}`
    for (let i = 0; i < p.length; i++) if (marks[i] === 'near' && !guess.includes(p[i])) return `Use the letter ${p[i].toUpperCase()}`
  }
  return null
}

export const answerFor = (len: number, n: number) => ANSWERS[len][((n % ANSWERS[len].length) + ANSWERS[len].length) % ANSWERS[len].length]

const loaders: Record<number, () => Promise<{ default: string }>> = { 4: () => import('./dict4'), 5: () => import('./dict5'), 6: () => import('./dict6') }
const cache: Record<number, Promise<Set<string>>> = {}
export const dictionary = (len: number) =>
  (cache[len] ??= loaders[len]().then(({ default: s }) => {
    const set = new Set<string>()
    for (let i = 0; i < s.length; i += len) set.add(s.slice(i, i + len))
    return set
  }))
