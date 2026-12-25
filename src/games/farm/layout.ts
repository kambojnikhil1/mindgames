// Where everything on the farm stands. x runs left to right, z towards the player, 1 unit = 1 field square.
export type Quality = 'high' | 'medium' | 'low'

// The lawn the animals live on.
export const FW = 14
export const FH = 9
export const FX0 = -7
export const FZ0 = -4.2

type House = { kind: 'home_a' | 'home_b' | 'home_c' | 'home_d'; x: number; z: number; ry: number; s?: number }
type Tree = ['oak' | 'elm', number, number, number]

export const LAYOUT = {
  barn: { x: -7.4, z: -10.6, ry: 0.36 },
  house: { x: 8.2, z: -10.8, ry: -0.3 },
  store: { x: 11.6, z: 2.3, ry: -0.5 },
  coop: { x: 0, z: -5.15, ry: 0 },
  well: { x: 9.3, z: -3.1, ry: 0.25 },
  pump: { x: 5, z: -13.1, ry: 0.35 },
  silo: { x: -12.6, z: -11, ry: 0.5 },
  /** Workshops; `pad` is where finished goods are put down. */
  bakery: { x: -12.4, z: -4.6, ry: 0.55, pad: { x: -8.7, z: -1.7 } },
  dairy: { x: -12.2, z: 2, ry: 0.72, pad: { x: -8.7, z: 4 } },
  weaver: { x: 13, z: -5.4, ry: -0.62, pad: { x: 10.2, z: -0.7 } },
  kitchen: { x: 1, z: -10.5, ry: 0.06, pad: { x: 3.4, z: -6.7 } },
  truck: { x: 7.6, z: 8.3 },
  road: 9,
  /** The tractor drives round this block, along the road and back past the wheat. */
  tractor: { x0: -30, x1: 30, z0: 9.95, z1: 22.5 },
  yard: { x0: -16.6, x1: 16.6, z0: -14.2, z1: 6.6 },
  paddock: { x0: -25, z0: -4.2 },
  deer: [['doe', 4.3, -15.5, 0.7], ['stag', 19.6, 1.6, -0.9], ['doe', 21.6, -0.2, -2.2]] as ['doe' | 'stag', number, number, number][],
  village: [
    { kind: 'home_b', x: -18.5, z: -20, ry: 0.5 },
    { kind: 'home_c', x: -7.5, z: -22, ry: 0.15 },
    { kind: 'home_a', x: 2.2, z: -20.5, ry: -0.1 },
    { kind: 'home_d', x: 11.5, z: -22.5, ry: -0.35 },
    { kind: 'home_b', x: 21, z: -18.5, ry: -0.6 },
    { kind: 'home_a', x: -28, z: -10.5, ry: 1.1 },
    { kind: 'home_d', x: -31, z: 1.8, ry: 1.35 },
    { kind: 'home_c', x: 29.5, z: 1.4, ry: -1.35 },
    { kind: 'home_a', x: 32, z: -9, ry: -1 },
    { kind: 'home_c', x: -14, z: -31, ry: 0.4 },
    { kind: 'home_a', x: 5, z: -32, ry: 0 },
    { kind: 'home_b', x: 22, z: -31, ry: -0.5 },
    { kind: 'home_d', x: -40, z: 1, ry: 1.5 },
    { kind: 'home_b', x: 41, z: 1.5, ry: -1.5 },
  ] as House[],
  crops: [
    { x: 22.6, z: -6, w: 7, d: 9, color: '#f3cf74', tall: 1.7 },
    { x: -3, z: 16.4, w: 18, d: 8, color: '#f6d684', tall: 1.7 },
    { x: 16, z: 16.4, w: 12, d: 8, color: '#a9cf62', tall: 1.2 },
  ],
  trees: [
    ['oak', -16.2, -13.4, 0.92], ['elm', 13.6, -12.6, 0.85], ['elm', -3.6, -14.9, 0.7], ['elm', 15.4, -1.4, 0.6],
    ['oak', -14, -17.6, 1], ['elm', -2.5, -17.4, 0.9], ['oak', 7, -17.6, 0.95], ['elm', 16.6, -16.6, 0.95], ['oak', -22.5, -15, 1], ['elm', -26, 5, 0.8], ['oak', 20.5, 4.6, 0.75], ['oak', -27.6, -5, 0.8],
  ] as Tree[],
  bushes: [
    [-2.2, -12.3, 0.6], [11.6, -12, 0.85], [5.2, -7.3, 0.5], [-15.8, -8.2, 0.7], [-4, -12.6, 0.8], [15.6, 5.2, 0.7], [15.8, -8.8, 0.6], [-14.6, -14, 0.9], [-7.9, 7.5, 0.5], [5.2, 7.4, 0.45], [-15.8, 5.6, 0.6], [-9.2, -5.9, 0.45],
  ] as [number, number, number][],
}

// ---- machines ----
const TRUNK: [number, number][] = [[-8.1, 5.95], [8.6, 5.95], [9.05, 4.9]]
/** The conveyor belts, from each workshop to the store. */
export const BELTS: Record<'bakery' | 'dairy' | 'weaver' | 'kitchen', [number, number][]> = {
  bakery: [[-10.2, -3], [-8.1, -1.4], ...TRUNK],
  dairy: [[-10, 3.4], [-8.1, 3.4], ...TRUNK],
  weaver: [[11.8, -3.4], [11.8, 0.8]],
  kitchen: [[2.6, -7.3], [7.95, -7.3], [7.95, 0.6], [9.5, 1.5]],
}
export const SPRINKLERS: [number, number][] = [[-4.6, -2.2], [0, -2.2], [4.6, -2.2], [-4.6, 2.7], [0, 2.7], [4.6, 2.7]]
