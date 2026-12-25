// Where everything on the farm stands. x runs left to right, z towards the player, 1 unit = 1 field square.
export type Quality = 'high' | 'medium' | 'low'

// The field the hens live in.
export const FW = 9
export const FH = 6
export const FX0 = -4.5
export const FZ0 = -2.2

type House = { kind: 'home_a' | 'home_b' | 'home_c' | 'home_d'; x: number; z: number; ry: number; s?: number }
type Tree = ['oak' | 'elm', number, number, number]

export const LAYOUT = {
  barn: { x: -7.6, z: -7.4, ry: 0.42 },
  house: { x: 7.4, z: -7.4, ry: -0.3 },
  store: { x: 9.3, z: 0.9, ry: -0.42 },
  coop: { x: 0, z: -3.1, ry: 0 },
  well: { x: 6.7, z: -2.2, ry: 0.25 },
  pump: { x: 2.6, z: -9.2, ry: 0.35 },
  truck: { x: 8.2, z: 6.9 },
  road: 6.9,
  yard: { x0: -14.4, x1: 13, z0: -11.6, z1: 5 },
  paddock: { x1: -6.6, z0: -2.7 },
  village: [
    { kind: 'home_b', x: -16.5, z: -17.5, ry: 0.5 },
    { kind: 'home_c', x: -6.5, z: -19.5, ry: 0.15 },
    { kind: 'home_a', x: 2.6, z: -18, ry: -0.1 },
    { kind: 'home_d', x: 10.5, z: -20.5, ry: -0.35 },
    { kind: 'home_b', x: 19.5, z: -16.5, ry: -0.6 },
    { kind: 'home_a', x: -23.5, z: -7.5, ry: 1.1 },
    { kind: 'home_d', x: -22.5, z: 1.8, ry: 1.35 },
    { kind: 'home_c', x: 23.5, z: 0.4, ry: -1.35 },
    { kind: 'home_a', x: 28.5, z: -9, ry: -1 },
    { kind: 'home_c', x: -13, z: -28, ry: 0.4 },
    { kind: 'home_a', x: 5, z: -29, ry: 0 },
    { kind: 'home_b', x: 21, z: -28, ry: -0.5 },
    { kind: 'home_d', x: -33, z: 1, ry: 1.5 },
    { kind: 'home_b', x: 35, z: 1.5, ry: -1.5 },
  ] as House[],
  crops: [
    { x: 18.2, z: -7.2, w: 6.5, d: 8, color: '#f3cf74', tall: 1.7 },
    { x: -2, z: 14.2, w: 15, d: 7.5, color: '#f6d684', tall: 1.7 },
    { x: -19, z: -1.8 + 14.5, w: 9, d: 6, color: '#a9cf62', tall: 1.2 },
  ],
  trees: [
    ['oak', -13, -10.2, 0.92], ['elm', 12, -10.4, 0.85], ['elm', -1.6, -9.9, 0.7], ['oak', -13.6, 3.4, 0.62], ['elm', 12.2, -4.8, 0.62],
    ['oak', -12.5, -15, 1], ['elm', -1.5, -14.6, 0.9], ['oak', 7, -15, 0.95], ['elm', 15.2, -13.8, 0.95], ['oak', -18.8, -12, 1], ['elm', -18.4, 3, 0.8], ['oak', 18.5, 3.6, 0.75],
  ] as Tree[],
  bushes: [
    [5.2, -9.8, 0.75], [10, -9.2, 0.85], [9.6, -5.1, 0.55], [4.7, -6.1, 0.5], [-11.2, -4.1, 0.7], [-4.1, -9.9, 0.8], [12.2, 3.6, 0.7], [12.3, -1.6, 0.6], [-10.9, -10.4, 0.9], [-6.1, 5.8, 0.5], [4.5, 5.9, 0.45],
  ] as [number, number, number][],
}
