// Draws the eight village pictures behind the stage map, from the game's own models.
// One little scene per level stands beside the road. Run with render.cjs (see the README one folder up).
import * as THREE from 'three'
import { skinned } from '../../../src/games/farm/critters'
import { LEVELS } from '../../../src/games/farm/data'
import { makeBelt, makeCage, makeRobot, makeSolar, makeSprinkler, makeTurbine, materials } from '../../../src/games/farm/tech'
import { loadAssets, parts, place, rng, weather, type Assets } from '../../../src/games/farm/world'

/** thing, x, z, turn, size. x and z count from the middle of the scene. */
type Item = [string, number, number, number?, number?]
const SCENES: Item[][] = [
  // The hen yard
  [['coop', -1, -1.2, 0.2, 1.7], ['nest', 1.7, 0.6, 0, 1], ['hen', 0.2, 1.4, 0.6, 2], ['hen', 3.1, -0.6, -1, 1.8]],
  [['stall', -1.8, -0.4, 0.15, 1], ['stall2', 1.3, -0.8, -0.1, 1], ['wooden_crate_01', 3.3, 0.4, 0.4, 2], ['egg', 3.3, 0.4, 0, 3, ], ['wine_barrel_01', -3.7, 0.4, 0, 1.2]],
  [['coop', -2.4, -1.2, 0.3, 1.5], ['coop', 1.8, -1.4, -0.2, 1.5], ['hen', -1, 1, 1, 1.8], ['hen', 0.8, 0.8, -0.6, 1.7], ['rooster', 2.8, 1, -0.8, 2], ['hen', -3, 1.4, 0.3, 1.6]],
  [['tree', -2.6, -1.4, 0, 0.8], ['fox', 0, 0.7, 0.9, 2.3], ['tree_stump_01', 2.8, 0.6, 0, 1.8], ['bush', 2.4, -1.2, 0, 1.2], ['hen', 3.6, 1.5, -1, 1.5]],
  [['bakery', -0.8, -0.8, 0.25, 0.92]],
  [['stall2', -1.6, -0.8, 0.1, 1.15], ['cake', 1.7, 0.7, 0, 4.2], ['cake', 3, -0.2, 1, 3]],
  [['home_b', -1, -1.4, 0.2, 0.85], ['cake', 2.2, 0.8, 0, 3.4], ['wicker_basket_01', 0.8, 1.6, 0, 2.6], ['hen', 3.4, 1.4, -0.8, 1.7]],
  [['tent', -1.4, -0.9, 0, 1], ['tent2', 2, -1, 0, 0.8], ['flags', 0, 0.9, 0, 1], ['bale', 3.6, 0.8, 0.4, 0.8], ['hen', -3, 1.6, 0.6, 1.8]],
  // Wool and weaving
  [['home_a', -1.8, -1.6, 0.25, 0.8], ['sheep', 1.4, 0.8, 0.8, 1.7], ['sheep', 3.4, -0.4, -0.7, 1.5], ['gate', -0.6, 1.4, 0, 1]],
  [['fence', -2.4, -1.6, 0, 1.2], ['fence', 0, -1.6, 0, 1.2], ['fence', 2.4, -1.6, 0, 1.2], ['sheep', -1.8, 0.4, 0.5, 1.6], ['hen', 0.6, 1, 0, 2], ['flowers', 2, 0.6, 0, 1.4], ['raven', 2.9, 0.8, -0.8, 1.6]],
  [['weaver', -0.4, -0.8, -0.2, 0.95]],
  [['wool', -1.8, 0.7, 0, 5], ['wool', -0.3, -0.5, 1, 4], ['cloth', 1.4, 0.7, 0.4, 4.4], ['stall', 2.6, -1.6, -0.2, 1]],
  [['table', 0, 0.4, 0, 1], ['home_c', -0.8, -2.4, 0.1, 0.75], ['flags', 0.4, -0.4, 0, 0.9]],
  [['home_d', -1.4, -1.5, 0.2, 0.85], ['cloth', 1.8, 0.9, 0.3, 4.6], ['spool', 3.2, 0.2, 0, 4], ['spool', 3.9, 0.8, 0, 3.2]],
  [['barn', -0.8, -1.8, 0.2, 0.62], ['sheep', 2.4, 0.9, -0.5, 1.4], ['sheep', 0.8, 1.7, 0.6, 1.4], ['sheep', -1.6, 1.8, 0.4, 1.3], ['rabbit', 3.6, 1.8, -0.7, 2.4]],
  [['stall', -2.4, -0.8, 0.2, 1], ['stall2', 0.4, -1.2, 0, 1], ['stall', 3, -0.8, -0.2, 1], ['pumpkins', 0.4, 1, 0, 1]],
  // Cow country
  [['cow', 0.6, 0.4, 0.7, 1.55], ['flowers', -2, 0.8, 0, 1.6], ['tree', -2.8, -1.4, 0, 0.7], ['trough', 2.8, -1.2, 0.1, 1]],
  [['cart', 0, 0, 0.3, 1], ['milk', 2.8, 0.8, 0, 4], ['milk', -2.8, 0.6, 0.6, 4]],
  [['dairy', -0.6, -0.9, 0.35, 0.95], ['cheese', 2.8, 1.2, 0.4, 3.8]],
  [['bakery', -2.4, -1.2, 0.2, 0.55], ['weaver', 0.6, -1.4, 0, 0.55], ['dairy', 3.2, -1, -0.2, 0.55], ['sign', 0.4, 1.2, 0, 1.4]],
  [['store', -0.6, -0.9, 0.3, 0.95], ['cloth', 2, 1.2, 0, 3.4], ['cheese', 3.3, 0.6, 0.5, 3.4]],
  [['cow', -2, 0.4, 0.6, 1.2], ['sheep', 0.6, 1.2, 0.2, 1.3], ['hen', 2.2, 1.4, -0.5, 1.6], ['cow', 2.6, -0.8, -0.8, 1.2], ['fence', -1, -2, 0, 1.2], ['fence', 1.4, -2, 0, 1.2]],
  [['table', 0, 1, 0, 1.1], ['house', -0.4, -2, 0.1, 0.7], ['flags', 0.4, 0, 0, 1]],
  [['barn', -1, -1.6, 0.25, 0.72], ['cup', 2.6, 0.7, 0, 1.1], ['flowers', 3.6, 1.6, 0, 1]],
  // Truffle woods
  [['tree', -2.4, -1.2, 0, 0.9], ['pig', 0.4, 0.8, 0.8, 2.2], ['truffle', 2.6, 1.1, 0, 3.6], ['bush', 2.6, -1, 0, 1.1]],
  [['cloud', 0, -1, 0, 1], ['pond', 0.6, 0.8, 0, 1], ['cow', -2.8, 0.2, 0.7, 1.1]],
  [['home_b', -1, -1.4, 0.2, 0.9], ['pie', 2.2, 1, 0, 4.4], ['wine_barrel_01', 3.6, -0.2, 0, 1.4]],
  [['coins', -1.8, 0.6, 0, 1.2], ['pig', 1, 0.4, -0.5, 2], ['fence', -0.4, -1.6, 0, 1.2], ['fence', 2, -1.6, 0, 1.2], ['boar', 3.6, 1, -0.9, 1.7]],
  [['mud', 0, 0.6, 0, 1], ['pig', 0.2, 0.5, 0.6, 1.9], ['boar', -2.4, 0.4, 0.9, 1.9], ['tree', 2.8, -1.4, 0, 0.8]],
  [['home_c', -0.8, -1.4, 0.2, 0.9], ['pie', 1.8, 1, 0, 3.8], ['pie', 3.1, 0.2, 1, 3], ['flags', 0, 0.8, 0, 0.7]],
  [['pig', 2.6, 0.9, -0.6, 1.6], ['cow', -0.4, -0.4, 0.5, 1.2], ['sheep', -2.6, 0.8, 0.5, 1.3], ['hen', 1, 1.8, 0, 1.7], ['silo', 2.6, -1.8, 0, 0.7]],
  [['podium', 0, -0.4, 0, 1], ['truffle', 0, 0.2, 0, 3], ['home_a', -3, -1.6, 0.4, 0.62], ['wine_barrel_01', 2.8, 0.6, 0, 1.5]],
  // Village orders
  [['gate', -1.2, 1, 0.3, 1.5], ['house', -0.6, -1.6, 0.1, 0.8], ['sign', 2.4, 0.9, -0.2, 1.7], ['dog', 1, 1.6, 0.4, 1.8]],
  [['snowhut', -0.8, -1.4, 0.2, 0.9], ['wool', 2, 0.9, 0, 4.6], ['cloth', 3.3, 0, 0.5, 3.4]],
  [['store', -0.4, -0.9, 0.2, 1], ['wooden_crate_01', 2.8, 0.8, 0.3, 2.4], ['wicker_basket_01', 2.2, 1.7, 0, 2.4]],
  [['chapel', -0.8, -1.4, 0.15, 1], ['bigcake', 2.4, 0.8, 0, 1]],
  [['home_c', -1.6, -1.4, 0.2, 0.8], ['milk', 0.8, 0.8, 0, 3.8], ['milk', 1.8, 0.9, 1, 3.8], ['milk', 2.8, 1, 2, 3.8], ['cow', 3.4, -1, -0.8, 1.1]],
  [['house', -0.6, -1.4, 0.2, 1], ['wooden_lantern_01', 1.8, 1, 0, 2.6], ['wine_barrel_01', 2.8, 0.8, 0, 1.5], ['wine_barrel_01', 3.4, -0.3, 0, 1.5]],
  [['fountain', 0, 0.8, 0, 1], ['stall', -3, -0.6, 0.35, 0.9], ['stall2', 3, -0.6, -0.35, 0.9], ['home_d', 0, -2.4, 0, 0.7]],
  [['home_a', -2.6, -1.4, 0.3, 0.7], ['home_b', 0.4, -1.8, 0, 0.7], ['home_c', 3.2, -1.3, -0.3, 0.7], ['cake', 0.6, 1.1, 0, 3.4]],
  // Golden valley
  [['sunflowers', 0, 0, 0, 1], ['pump', 2.6, -1.4, 0, 0.75]],
  [['shelves', 0, -0.3, 0, 1], ['egg', 2.9, 1, 0, 7], ['wooden_crate_01', -2.9, 1, 0.3, 2.4]],
  [['moon', 0, -1.6, 0, 1], ['fox', -1.6, 0.8, 0.8, 2], ['fox', 1.6, 0.6, -0.7, 2.2], ['tree', -3.4, -1.4, 0, 0.6]],
  [['cheese', -1.6, 0.6, 0.3, 5], ['pie', 1.4, 0.8, 0, 5], ['home_d', 0.4, -2, 0, 0.7]],
  [['barn', 0, -2.2, 0, 0.6], ['sheep', -2.8, 0.6, 0.6, 1.3], ['hen', -1, 1.4, 0.4, 1.6], ['hen', 0.4, 0.9, 0, 1.6], ['hen', 1.6, 1.6, -0.4, 1.6], ['sheep', 3, 0.4, -0.6, 1.3]],
  [['castle', 0, -1.2, 0, 1], ['horse', 2.8, 1.2, -0.8, 1.2]],
  [['bale', -2, 0.4, 0.4, 1.2], ['bale', -3, -0.8, 0.8, 1.2], ['tractor', 1.2, 0.2, 0.8, 1.1], ['sunflowers', 0, -1.8, 0, 0.8]],
  [['house', 0.4, -1.4, -0.1, 1], ['cup', -2.6, 0.7, 0, 1.4], ['flags', 1, 0.9, 0, 0.9]],
  // Machine age
  [['grassy', 0, 0.4, 0, 1], ['sprinkler', -1.5, 0.6, 0, 3], ['sprinkler', 1.5, 0.4, 0.8, 3], ['pump', 0, -1.8, 0, 0.7]],
  [['robot', 0, 0.6, 0.35, 2.4], ['wicker_basket_01', 2, 1.1, 0, 2.6], ['egg', 1.9, 1.2, 0, 3], ['coop', -2.6, -1, 0.3, 1.4]],
  [['belt', 0, 0.8, 0, 1], ['bakery', -2.6, -1.4, 0.2, 0.6], ['weaver', 2.2, -1.6, -0.1, 0.65]],
  [['truck', 0.2, 0.4, 1.9, 1], ['solar', -2.8, -1.4, 0.2, 1], ['sign', 3, -1, 0, 1.4]],
  [['cagefox', -1.3, 0.6, 0, 2.2], ['cageboar', 1.6, 0.4, 0, 2.4], ['tree', -3, -1.6, 0, 0.6], ['tree', 3.4, -1.8, 0, 0.6]],
  [['kitchen2', -2.2, -1.2, 0.2, 0.75], ['dairy', 1.8, -1.2, -0.1, 0.8], ['belt', 0, 1.2, 0, 0.9]],
  [['moon', 0.6, -1.8, 0, 0.8], ['dog', -0.8, 0.9, 0.6, 2.4], ['coop', 2, -0.4, -0.3, 1.5], ['wooden_lantern_01', 0.8, 1.4, 0, 2.4]],
  [['factory', 0, -1, 0, 1], ['tractor', 2.8, 1, -0.7, 0.8]],
  // Smart farm
  [['robot', -1.8, 0.8, 0.5, 2.1], ['robot', 0.4, 0.4, 0, 2.3], ['robot', 2.5, 0.9, -0.5, 2.1], ['solar', 0, -1.8, 0, 1.2]],
  [['grassy', 0, 0.6, 0, 1], ['sprinkler', 0, 0.8, 0.5, 3.4], ['cow', -2.6, 0.2, 0.6, 1.2], ['tower', 2.6, -1, 0, 1]],
  [['factory', -1, -1.4, 0.1, 0.85], ['belt', 0.4, 1, 0, 1]],
  [['mast', 0, -0.8, 0, 1], ['store', -2.4, -0.9, 0.3, 0.75], ['truck', 2.2, 0.8, -2, 0.8]],
  [['cageboar', -1.9, 0.6, 0, 2.2], ['cagerabbit', 0.4, 1, 0, 1.6], ['cagefox', 2.4, 0.6, 0, 2.1], ['tree', 0.4, -1.8, 0, 0.9], ['bush', 3.6, -1.2, 0, 1]],
  [['house', -1, -1.3, 0.2, 0.8], ['solar', 2.2, -0.8, -0.2, 1.1], ['robot', 1, 1.2, 0.3, 1.7], ['dog', -1.4, 1.6, 0.5, 1.5]],
  [['towers', 0, -1.2, 0, 1], ['truck', 0.4, 1.2, 1.7, 0.8]],
  [['turbine', -2.6, -1.4, 0.1, 0.62], ['turbine', 2.8, -1.6, -0.1, 0.55], ['dome', 0, -0.4, 0, 1], ['robot', 2.3, 1.3, -0.3, 1.7], ['solar', -2.6, 0.9, 0.2, 0.9]],
]
const TONE = [
  { grass: '#8fae4e', far: '#ffffff', sun: '#fff0d2', trees: 0.24 }, { grass: '#93b35a', far: '#f4ffe8', sun: '#fff4e0', trees: 0.27 },
  { grass: '#9dbb4c', far: '#ffffff', sun: '#fff0d2', trees: 0.24 }, { grass: '#7d9244', far: '#ffd9a0', sun: '#ffdca8', trees: 0.12 },
  { grass: '#8cab4c', far: '#ffffff', sun: '#fff0d2', trees: 0.25 }, { grass: '#a3b04c', far: '#ffe9a8', sun: '#ffd596', trees: 0.15 },
  { grass: '#86a552', far: '#ffffff', sun: '#fff4e4', trees: 0.26 }, { grass: '#7fae5c', far: '#e6fff2', sun: '#f4f6ff', trees: 0.3 },
]
/** Where the levels lie along the road, in world units. */
export const ROAD: [number, number][] = [[-20.4, 3.4], [-14.9, -0.6], [-9.2, 3.3], [-3.2, -0.7], [2.8, 3.3], [8.8, -0.7], [14.6, 3.2], [20.2, -0.8]]
const [W, H] = [52, 26]
const TILT = 0.92

let a: Assets
const w = { time: { value: 2 }, sun: { value: new THREE.Vector3(-0.5, 0.8, 0.35).normalize() } }
const canvas = (cw: number, ch: number, draw: (c: CanvasRenderingContext2D) => void) => {
  const cv = document.createElement('canvas')
  cv.width = cw
  cv.height = ch
  draw(cv.getContext('2d')!)
  const t = new THREE.CanvasTexture(cv)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}
const std = (color: string, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...o })
const mesh = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
  const o = new THREE.Mesh(g, m)
  o.position.set(x, y, z)
  o.castShadow = o.receiveShadow = true
  return o
}
const box = (bw: number, bh: number, bd: number) => new THREE.BoxGeometry(bw, bh, bd)
const cyl = (r0: number, r1: number, h: number, n = 20) => new THREE.CylinderGeometry(r0, r1, h, n)
const model = (file: 'buildings' | 'factories' | 'props' | 'trees', name: string) => {
  const g = new THREE.Group()
  for (const [geo, mat] of parts(a.models[file], name, true)) {
    mat.vertexColors = true
    g.add(mesh(geo, weather(mat, w)))
  }
  return g
}
const stripes = (c1: string, c2 = '#fff6e4') => canvas(256, 64, (c) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? c1 : c2; c.fillRect(i * 32, 0, 32, 64) } })
const wood = () => std('#8d6237')
const animal = (n: 'hen' | 'rooster' | 'cow' | 'horse' | 'sheep' | 'pig' | 'fox' | 'dog' | 'rabbit' | 'raven', tint?: string) => {
  const size = n === 'hen' ? 0.84 / 12.65 : n === 'rooster' ? 0.82 / 11.94 : n === 'raven' ? 0.42 : 1
  const { root, inner } = skinned(a.models[n], size, w)
  const clip = a.models[n].animations.find((c) => /Idle1|Sitting.000/.test(c.name))
  if (clip) {
    const m = new THREE.AnimationMixer(inner)
    m.clipAction(clip).play()
    m.update(0.4)
  }
  if (tint) root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.material = (m.material as THREE.MeshStandardMaterial).clone(); (m.material as THREE.MeshStandardMaterial).color.set(tint) } })
  const g = new THREE.Group()
  if (n === 'raven') { root.position.y = 1.5; root.rotation.y = Math.PI }
  g.add(root)
  return g
}
const group = (...o: THREE.Object3D[]) => { const g = new THREE.Group(); g.add(...o); return g }
const at = (o: THREE.Object3D, x: number, y: number, z: number, ry = 0, s = 1) => { o.position.set(x, y, z); o.rotation.y = ry; o.scale.multiplyScalar(s); return o }
const goods = (n: string) => {
  if (n === 'egg') return group(at(mesh(new THREE.SphereGeometry(0.115, 24, 18).scale(1, 1.28, 1), std('#ecc9a0', { roughness: 0.45 })), 0, 0.15, 0))
  if (n === 'pie') return group(mesh(cyl(0.33, 0.26, 0.15, 32), std('#c08040'), 0, 0.08, 0), mesh(new THREE.TorusGeometry(0.315, 0.045, 8, 36).rotateX(Math.PI / 2), std('#d99a50'), 0, 0.16, 0), mesh(new THREE.SphereGeometry(0.29, 28, 10, 0, 7, 0, Math.PI / 2).scale(1, 0.3, 1), std('#70401c', { roughness: 0.4 }), 0, 0.15, 0), ...[-0.15, 0, 0.15].flatMap((k) => [mesh(box(0.5, 0.03, 0.05), std('#d99a50'), 0, 0.245, k), mesh(box(0.05, 0.03, 0.5), std('#d99a50'), k, 0.25, 0)]))
  if (n === 'truffle') return group(...[[0, 0, 0.2], [0.24, 0.06, 0.14], [-0.2, 0.14, 0.13]].map(([x, z, r]) => mesh(new THREE.IcosahedronGeometry(r, 3), std('#4a3427'), x, r * 0.8, z)))
  return model('factories', n)
}
function make(n: string): THREE.Object3D {
  const m = materials(w)
  switch (n) {
    case 'hen': case 'rooster': case 'cow': case 'horse': case 'sheep': case 'pig': case 'fox': case 'dog': case 'rabbit': case 'raven': return animal(n)
    case 'boar': return animal('pig', '#57432f')
    case 'egg': case 'cake': case 'wool': case 'cloth': case 'milk': case 'cheese': case 'truffle': case 'pie': return goods(n)
    case 'bakery': return group(model('factories', 'bakery'), at(model('factories', 'bakery_sails'), 0, 4.45, 1.55))
    case 'weaver': return group(model('factories', 'weaver'), at(model('factories', 'weaver_wheel'), 2.98, 0.95, 0))
    case 'dairy': return group(model('factories', 'dairy'), at(model('factories', 'dairy_churn'), -0.1, 0.8, 1.95))
    case 'spool': case 'silo': return model('factories', n)
    case 'kitchen2': return group(model('buildings', 'home_b'), at(goods('pie'), 0, 0.1, 3, 0, 3))
    case 'tractor': return group(model('factories', 'tractor_body'), ...([['b', -0.64, 0.78, -0.62], ['b', 0.64, 0.78, -0.62], ['f', -0.5, 0.42, 1.35], ['f', 0.5, 0.42, 1.35]] as const).map(([k, x, y, z]) => at(model('factories', `tractor_wheel_${k}`), x, y, z)))
    case 'nest': return group(mesh(new THREE.TorusGeometry(0.85, 0.32, 10, 30).rotateX(Math.PI / 2).scale(1, 0.9, 1), std('#c9a04c', { roughness: 1 }), 0, 0.25, 0), mesh(cyl(0.8, 0.8, 0.2), std('#a57f38'), 0, 0.12, 0), ...[[-0.3, 0.1], [0.32, 0.18], [0.02, -0.28]].map(([x, z], i) => at(goods('egg'), x, 0.1, z, i, 4.2)))
    case 'stall': case 'stall2': {
      const top = mesh(box(2.8, 0.06, 1.9), new THREE.MeshStandardMaterial({ map: stripes(n === 'stall' ? '#c8372d' : '#2f6fb5'), roughness: 0.8 }), 0, 2.15, 0.1)
      top.rotation.x = 0.3
      return group(top, mesh(box(2.5, 0.9, 0.8), wood(), 0, 0.45, 0.3), ...[-1.2, 1.2].flatMap((x) => [-0.7, 0.8].map((z) => mesh(box(0.09, z < 0 ? 2.4 : 1.95, 0.09), wood(), x, z < 0 ? 1.2 : 0.97, z))), ...(['egg', 'cheese', 'cake'] as const).map((g, i) => at(goods(g), -0.75 + i * 0.75, 0.9, 0.35, i, g === 'egg' ? 3 : 1.5)))
    }
    case 'tent': case 'tent2': {
      const c = n === 'tent' ? '#d0402f' : '#e0a52a'
      const t = stripes(c)
      t.wrapS = THREE.RepeatWrapping
      t.repeat.x = 2
      const cloth = new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 })
      return group(mesh(cyl(1.75, 1.75, 1.7, 32), cloth, 0, 0.85, 0), mesh(new THREE.ConeGeometry(2.05, 1.7, 32), cloth, 0, 2.5, 0), mesh(cyl(0.03, 0.03, 0.8), wood(), 0, 3.6, 0), mesh(box(0.55, 0.3, 0.02), std(c), 0.28, 3.85, 0), mesh(box(0.9, 1.35, 0.1), std('#3b2413'), 0, 0.68, 1.73))
    }
    case 'flags': {
      const g = group(mesh(cyl(0.05, 0.05, 2.6), wood(), -3, 1.3, 0), mesh(cyl(0.05, 0.05, 2.6), wood(), 3, 1.3, 0))
      const cols = ['#d0402f', '#e8b530', '#3a7fc4', '#4d9140']
      for (let i = 0; i < 13; i++) {
        const k = (i + 0.5) / 13
        const f = mesh(new THREE.ConeGeometry(0.19, 0.42, 3).scale(1, 1, 0.12).rotateZ(Math.PI), std(cols[i % 4]), -3 + k * 6, 2.45 - Math.sin(k * Math.PI) * 0.7 - 0.15, 0)
        g.add(f)
      }
      return g
    }
    case 'table': return group(mesh(box(4.4, 0.1, 1.3), std('#f4ead2'), 0, 0.85, 0), mesh(box(4.5, 0.45, 0.04), new THREE.MeshStandardMaterial({ map: stripes('#c8372d') }), 0, 0.65, 0.66), ...[-1.9, 1.9].map((x) => mesh(box(0.12, 0.8, 1), wood(), x, 0.4, 0)), ...(['cake', 'pie', 'cheese', 'cake', 'milk'] as const).map((g, i) => at(goods(g), -1.7 + i * 0.85, 0.9, 0, i, 1.9)))
    case 'pumpkins': return group(...[[-1.2, 0, 0.5], [-0.2, 0.3, 0.38], [0.8, -0.1, 0.55], [1.6, 0.5, 0.33]].map(([x, z, r]) => group(mesh(new THREE.SphereGeometry(r, 18, 12).scale(1, 0.78, 1), std('#d9771e', { roughness: 0.55 }), x, r * 0.72, z), mesh(cyl(0.05, 0.08, 0.22), std('#5c7030'), x, r * 1.55, z))))
    case 'cart': return group(mesh(box(2.4, 0.5, 1.4), wood(), 0, 0.95, 0), ...[-0.75, 0.75].map((z) => mesh(new THREE.TorusGeometry(0.6, 0.09, 8, 24), std('#5c3d20'), 0.3, 0.62, z)), mesh(box(2, 0.1, 0.1), wood(), 2, 0.7, 0), ...[-0.7, 0, 0.7].map((x, i) => at(goods('milk'), x, 1.15, 0, i, 2.6)))
    case 'cup': { const gold = std('#e9b93c', { metalness: 0.85, roughness: 0.25 }); return group(mesh(box(1.1, 0.35, 1.1), std('#5d3b1e'), 0, 0.18, 0), mesh(cyl(0.12, 0.38, 0.6), gold, 0, 0.65, 0), mesh(cyl(0.75, 0.3, 1.1, 28), gold, 0, 1.45, 0), ...[-0.8, 0.8].map((x) => mesh(new THREE.TorusGeometry(0.3, 0.07, 8, 20), gold, x, 1.55, 0))) }
    case 'cloud': { const c = std('#d5dde3', { roughness: 1 }); return group(...[[-1.2, 3.6, 0.9], [0, 3.9, 1.25], [1.3, 3.6, 0.95], [0.4, 3.4, 0.9]].map(([x, y, r]) => mesh(new THREE.SphereGeometry(r, 20, 14), c, x, y, 0)), ...Array.from({ length: 26 }, (_, i) => mesh(cyl(0.025, 0.025, 0.45, 5), std('#6fb3dc'), -1.7 + (i * 0.61) % 3.5, 0.6 + (i * 0.83) % 2.1, -0.6 + (i * 0.37) % 1.3))) }
    case 'pond': return group(mesh(new THREE.CircleGeometry(2.1, 40).rotateX(-Math.PI / 2).scale(1.2, 1, 0.7), std('#3f8fb0', { roughness: 0.08, metalness: 0.2 }), 0, 0.05, 0), ...Array.from({ length: 16 }, (_, i) => mesh(new THREE.DodecahedronGeometry(0.24, 0), std('#8d8a80'), Math.cos(i * 0.393) * 2.55, 0.08, Math.sin(i * 0.393) * 1.5)))
    case 'mud': return group(mesh(new THREE.CircleGeometry(1.9, 40).rotateX(-Math.PI / 2).scale(1.3, 1, 0.7), std('#5a3b22', { roughness: 0.3 }), 0, 0.05, 0))
    case 'coins': { const gold = std('#e9b93c', { metalness: 0.85, roughness: 0.3 }); return group(...[[0, 0, 7], [0.75, 0.1, 5], [-0.7, 0.2, 4], [0.2, 0.7, 3]].flatMap(([x, z, n]) => Array.from({ length: n }, (_, i) => mesh(cyl(0.36, 0.36, 0.11, 24), gold, x + (i % 2) * 0.03, 0.06 + i * 0.13, z)))) }
    case 'podium': return group(mesh(box(2.2, 0.8, 1.4), std('#7d5229'), 0, 0.4, 0), mesh(box(2.4, 0.1, 1.6), std('#c8372d'), 0, 0.85, 0)).add(at(goods('truffle'), 0, 0.9, 0, 0, 1.6))
    case 'chapel': return group(mesh(box(2.4, 2.2, 3), std('#efe6d2'), 0, 1.1, 0), mesh(new THREE.ConeGeometry(2.35, 1.5, 4).rotateY(Math.PI / 4).scale(0.82, 1, 1), std('#8a4a35'), 0, 2.95, 0), mesh(box(1.1, 4, 1.1), std('#f5eddc'), 0, 2, 1.7), mesh(new THREE.ConeGeometry(0.95, 1.9, 4).rotateY(Math.PI / 4), std('#4f6680'), 0, 4.9, 1.7), mesh(box(0.55, 1.1, 0.06), std('#5a3a1e'), 0, 0.55, 2.28), mesh(cyl(0.22, 0.22, 0.06).rotateX(Math.PI / 2), std('#6fa7c9'), 0, 2.6, 2.28))
    case 'snowhut': return model('buildings', 'home_d')
    case 'bigcake': return group(...[[1.05, 0.35], [0.75, 1.0], [0.45, 1.6]].map(([r, y]) => group(mesh(cyl(r, r, 0.62, 36), std('#fbf1e6', { roughness: 0.5 }), 0, y, 0), mesh(new THREE.TorusGeometry(r, 0.07, 8, 36).rotateX(Math.PI / 2), std('#e58aa2'), 0, y + 0.28, 0))), mesh(new THREE.SphereGeometry(0.16, 14, 10), std('#c8372d'), 0, 2.05, 0))
    case 'fountain': return group(mesh(cyl(1.5, 1.6, 0.5, 32), std('#a9a498'), 0, 0.25, 0), mesh(cyl(1.3, 1.3, 0.04, 32), std('#4fa3c7', { roughness: 0.1 }), 0, 0.51, 0), mesh(cyl(0.18, 0.28, 1.3), std('#a9a498'), 0, 1, 0), mesh(cyl(0.7, 0.3, 0.25, 24), std('#a9a498'), 0, 1.7, 0), mesh(new THREE.SphereGeometry(0.3, 16, 10).scale(1, 1.3, 1), std('#bfe4f3', { transparent: true, opacity: 0.8 }), 0, 1.95, 0))
    case 'flowers': return group(...Array.from({ length: 26 }, (_, i) => { const [x, z] = [Math.cos(i * 2.4) * Math.sqrt(i) * 0.24, Math.sin(i * 2.4) * Math.sqrt(i) * 0.18]; return group(mesh(cyl(0.015, 0.015, 0.35, 5), std('#5b8a36'), x, 0.17, z), mesh(new THREE.SphereGeometry(0.1, 10, 8).scale(1, 0.6, 1), std(['#f3c53c', '#e8637c', '#fff4e6', '#a778d8'][i % 4]), x, 0.38, z)) }))
    case 'sunflowers': return group(...Array.from({ length: 24 }, (_, i) => { const [x, z] = [-2.6 + (i % 8) * 0.75 + (i > 7 && i < 16 ? 0.35 : 0), -0.9 + Math.floor(i / 8) * 0.95]; const f = group(mesh(cyl(0.5, 0.5, 0.08, 14).rotateX(1.1), std('#f0b41f'), 0, 0, 0), mesh(cyl(0.23, 0.23, 0.12, 14).rotateX(1.1), std('#5b3718'), 0, 0.02, 0.03)); return group(mesh(cyl(0.05, 0.05, 1.6, 6), std('#5b8a36'), x, 0.8, z), at(f, x, 1.7, z + 0.08), mesh(new THREE.SphereGeometry(0.22, 8, 6).scale(1.6, 0.2, 0.8), std('#5b8a36'), x, 0.85, z)) }))
    case 'shelves': return group(mesh(box(4.6, 3, 0.1), std('#6d4826'), 0, 1.5, -0.55), ...[0.15, 1.05, 1.95, 2.95].map((y) => mesh(box(4.6, 0.09, 1.1), wood(), 0, y, 0)), ...[-2.3, 0, 2.3].map((x) => mesh(box(0.09, 3, 1.1), wood(), x, 1.5, 0)), ...(['egg', 'cake', 'wool', 'cloth', 'milk', 'cheese', 'pie', 'truffle', 'cake', 'egg', 'cloth', 'milk'] as const).map((g, i) => at(goods(g), -1.75 + (i % 4) * 1.15, 0.2 + Math.floor(i / 4) * 0.9, 0.1, i, g === 'egg' ? 2.6 : 1.7)))
    case 'moon': return group(mesh(new THREE.SphereGeometry(1.15, 36, 24), new THREE.MeshBasicMaterial({ color: '#fff0b8' }), 0, 3.4, 0), ...[[-2.2, 4], [2.3, 4.3], [1.9, 2.5]].map(([x, y]) => mesh(new THREE.OctahedronGeometry(0.17), new THREE.MeshBasicMaterial({ color: '#fff6d0' }), x, y, 0)))
    case 'castle': { const st = std('#c2bbab'); const roof = std('#3f6796'); return group(mesh(box(3.4, 2.2, 1.8), st, 0, 1.1, 0), ...[-1.9, 1.9].flatMap((x) => [mesh(cyl(0.7, 0.78, 3.6, 20), st, x, 1.8, 0.3), mesh(new THREE.ConeGeometry(0.95, 1.6, 20), roof, x, 4.4, 0.3)]), ...Array.from({ length: 6 }, (_, i) => mesh(box(0.35, 0.35, 0.3), st, -1.2 + i * 0.48, 2.38, 0.75)), mesh(cyl(0.6, 0.7, 4.4, 20), st, 0, 2.2, -0.7), mesh(new THREE.ConeGeometry(0.85, 1.7, 20), roof, 0, 5.2, -0.7), mesh(box(0.9, 1.3, 0.1), std('#4a2f18'), 0, 0.65, 0.92), mesh(box(0.6, 0.34, 0.02), std('#c8372d'), 0.32, 6.2, -0.7)) }
    case 'grassy': return group(...Array.from({ length: 170 }, (_, i) => mesh(new THREE.ConeGeometry(0.07, 0.5 + (i % 5) * 0.08, 4), std(['#5f9c34', '#74ad3d', '#4f8a2c'][i % 3]), Math.cos(i * 2.4) * Math.sqrt(i) * 0.25, 0.25, Math.sin(i * 2.4) * Math.sqrt(i) * 0.13)))
    case 'sprinkler': return group(makeSprinkler(m).group, ...Array.from({ length: 22 }, (_, i) => { const k = (i % 11) / 10; const s = i < 11 ? 1 : -1; return mesh(new THREE.SphereGeometry(0.022, 6, 5), std('#a9dcf2', { roughness: 0.1 }), s * (0.17 + k * 0.62), 0.66 + Math.sin(k * 2.7) * 0.22 - k * k * 0.42, 0) }))
    case 'robot': return makeRobot(m)
    case 'solar': return makeSolar(m)
    case 'turbine': return makeTurbine(m).group
    case 'belt': { const rub = std('#4a4d50'); const b = makeBelt(m, [rub, rub], [[-3.6, 0], [3.6, 0]]); b.scale.set(1, 1.5, 1.5); return group(b, ...(['wool', 'cake', 'cheese', 'cloth', 'milk'] as const).map((g, i) => at(goods(g), -2.8 + i * 1.4, 0.76, (i % 2 ? 0.28 : -0.28), i, 1.7))) }
    case 'cagefox': return group(makeCage(m), at(animal('fox'), 0, 0.08, 0.05, 0.9, 0.62))
    case 'cageboar': return group(makeCage(m), at(animal('pig', '#57432f'), 0, 0.08, 0, 0.9, 0.62))
    case 'cagerabbit': return group(makeCage(m), at(animal('rabbit'), 0, 0.08, 0, 0.6, 1.3))
    case 'truck': { const g = new THREE.Group(); for (const k of ['truck_body', 'truck_bed', 'truck_wheel0', 'truck_wheel1', 'truck_wheel2']) { const o = a.models.truck.scene.getObjectByName(k)!.clone(); o.traverse((x) => { x.castShadow = x.receiveShadow = true }); g.add(o) } return g }
    case 'factory': { const br = std('#a4553a'); return group(mesh(box(5, 2.2, 2.4), br, 0, 1.1, 0), ...[-1.67, 0, 1.67].map((x) => mesh(new THREE.CylinderGeometry(0.96, 0.96, 2.4, 3).rotateX(Math.PI / 2).rotateY(0).scale(1, 0.75, 1), std('#59646c', { metalness: 0.4 }), x, 2.5, 0)), ...[-1.7, -0.6, 0.6, 1.7].map((x) => mesh(box(0.7, 0.8, 0.06), std('#a9d8ec', { roughness: 0.15 }), x, 1.2, 1.21)), ...[-1.9, 1.5].map((x) => group(mesh(cyl(0.24, 0.32, 3), std('#7d3f2c'), x, 3.4, -0.7), ...[0, 1, 2].map((k) => mesh(new THREE.SphereGeometry(0.32 + k * 0.14, 14, 10), std('#e4e4e0', { transparent: true, opacity: 0.8 }), x + 0.25 + k * 0.45, 5.2 + k * 0.45, -0.7))))) }
    case 'tower': return group(mesh(cyl(0.9, 0.9, 1.5, 24), std('#dfe5e6', { metalness: 0.3, roughness: 0.4 }), 0, 3, 0), mesh(new THREE.ConeGeometry(1, 0.6, 24), std('#3f86a8'), 0, 4, 0), ...[0, 1, 2, 3].map((i) => mesh(cyl(0.06, 0.06, 2.4), m.steel, Math.cos(i * 1.57 + 0.8) * 0.65, 1.2, Math.sin(i * 1.57 + 0.8) * 0.65)))
    case 'mast': return group(mesh(cyl(0.05, 0.2, 5), m.steel, 0, 2.5, 0), ...[1, 2, 3].map((k) => mesh(new THREE.TorusGeometry(k * 0.45, 0.05, 6, 40, 1.6).rotateZ(-0.8 + 0), m.glow, 0, 5, 0)), ...[1, 2, 3].map((k) => mesh(new THREE.TorusGeometry(k * 0.45, 0.05, 6, 40, 1.6).rotateZ(Math.PI - 0.8), m.glow, 0, 5, 0)), mesh(new THREE.SphereGeometry(0.18, 14, 10), std('#d0402f'), 0, 5, 0))
    case 'towers': return group(...[[-2, 4, '#7fa3b8'], [-0.7, 5.6, '#92b4c6'], [0.7, 4.6, '#6d92ab'], [2, 3.4, '#a4c0cd']].map(([x, h, c]) => { const t = canvas(64, 128, (q) => { q.fillStyle = c as string; q.fillRect(0, 0, 64, 128); for (let y = 6; y < 128; y += 14) for (let k = 5; k < 64; k += 15) { q.fillStyle = (y * k) % 5 ? '#e9f6fb' : '#ffe08a'; q.fillRect(k, y, 9, 8) } }); return mesh(box(1.15, h as number, 1.15), new THREE.MeshStandardMaterial({ map: t, roughness: 0.3, metalness: 0.2 }), x as number, (h as number) / 2, 0) }))
    case 'dome': return group(mesh(new THREE.SphereGeometry(1.9, 40, 20, 0, 7, 0, Math.PI / 2), std('#bfe9f2', { transparent: true, opacity: 0.42, roughness: 0.05, metalness: 0.1 }), 0, 0, 0), new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(1.92, 2)), new THREE.LineBasicMaterial({ color: '#ffffff' })).translateY(0), at(make('sunflowers'), 0, 0, 0, 0, 0.36), mesh(new THREE.TorusGeometry(1.9, 0.12, 8, 48).rotateX(Math.PI / 2), std('#dfe5e6'), 0, 0.08, 0))
    case 'tree': case 'bush': return group()
    case 'house': case 'barn': case 'coop': case 'store': case 'well': case 'gate': case 'fence': case 'sign': case 'trough': case 'bale': case 'sqbale': case 'home_a': case 'home_b': case 'home_c': case 'home_d': return model('buildings', n)
    case 'pump': return group(model('buildings', 'pump'), at(model('buildings', 'pump_wheel'), 0, 6.52, 0.36))
    default: return model('props', n)
  }
}

let renderer: THREE.WebGLRenderer
async function draw(season: number, width: number) {
  a ??= await loadAssets(() => {})
  const r = rng(40 + season * 7)
  const tone = TONE[season]
  const scene = new THREE.Scene()
  a.hdr.mapping = THREE.EquirectangularReflectionMapping
  scene.environment = a.hdr
  scene.environmentIntensity = 0.62
  const sun = new THREE.DirectionalLight(tone.sun, 5)
  sun.position.set(-26, 42, 22)
  sun.castShadow = true
  sun.shadow.mapSize.setScalar(4096)
  Object.assign(sun.shadow.camera, { left: -36, right: 36, top: 26, bottom: -26, near: 5, far: 110 })
  sun.shadow.normalBias = 0.05
  sun.shadow.radius = 3
  scene.add(sun)
  const road = new THREE.CatmullRomCurve3([[-34, 0.4], [-27, -0.4], ...ROAD, [26.5, 2.6], [34, 1]].map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'catmullrom', 0.6)
  const pts = road.getPoints(400)
  const offRoad = (x: number, z: number) => Math.min(...pts.map((p) => Math.hypot(p.x - x, p.z - z)))

  // Ground: grass photo toned per season, with the road and worn earth painted on.
  const [GW, GH] = [72, 48]
  const img = (t: THREE.Texture) => t.image as CanvasImageSource & { width: number; height: number }
  const K = 40
  const ground = canvas(GW * K, GH * K, (c) => {
    const X = (x: number) => (x + GW / 2) * K
    const Z = (z: number) => (z + GH / 2) * K
    const fill = (t: THREE.Texture, size: number) => { const p = c.createPattern(img(t), 'repeat')!; p.setTransform(new DOMMatrix().scale((size * K) / img(t).width)); c.fillStyle = p }
    fill(a.tex.grass, 7)
    c.fillRect(0, 0, GW * K, GH * K)
    c.globalCompositeOperation = 'color'
    c.fillStyle = tone.grass
    c.fillRect(0, 0, GW * K, GH * K)
    c.globalCompositeOperation = 'soft-light'
    c.fillStyle = tone.grass
    c.fillRect(0, 0, GW * K, GH * K)
    c.globalCompositeOperation = 'screen'
    c.globalAlpha = 0.14
    c.fillRect(0, 0, GW * K, GH * K)
    c.globalAlpha = 1
    c.globalCompositeOperation = 'source-over'
    for (let i = 0; i < 90; i++) {
      const [x, z, q] = [r(-36, 36), r(-24, 24), r(2, 6)]
      const g = c.createRadialGradient(X(x), Z(z), 0, X(x), Z(z), q * K)
      g.addColorStop(0, i % 2 ? 'rgba(235,240,150,.16)' : 'rgba(20,50,10,.2)')
      g.addColorStop(1, 'rgba(0,0,0,0)')
      c.fillStyle = g
      c.fillRect(X(x - q), Z(z - q), 2 * q * K, 2 * q * K)
    }
    // The road on its own sheet, so its edge can be soft.
    const cv = document.createElement('canvas')
    cv.width = GW * K
    cv.height = GH * K
    const d = cv.getContext('2d')!
    d.lineCap = d.lineJoin = 'round'
    d.filter = 'blur(7px)'
    d.lineWidth = 1.9 * K
    d.beginPath()
    pts.forEach((p, i) => (i ? d.lineTo(X(p.x), Z(p.z)) : d.moveTo(X(p.x), Z(p.z))))
    d.stroke()
    for (const [i, [x, z]] of ROAD.entries()) {
      const up = i % 2
      d.beginPath()
      d.ellipse(X(x), Z(z + (up ? -3.4 : 4)), 3 * K, 1.5 * K, 0, 0, 7)
      d.globalAlpha = 0.5
      d.fill()
      d.globalAlpha = 1
      d.lineWidth = 1.1 * K
      d.beginPath()
      d.moveTo(X(x), Z(z))
      d.lineTo(X(x), Z(z + (up ? -3 : 3.4)))
      d.stroke()
    }
    d.filter = 'none'
    d.globalCompositeOperation = 'source-in'
    const p = d.createPattern(img(a.tex.path), 'repeat')!
    p.setTransform(new DOMMatrix().scale((3 * K) / img(a.tex.path).width))
    d.fillStyle = p
    d.fillRect(0, 0, cv.width, cv.height)
    d.fillStyle = 'rgba(206,168,112,.45)'
    d.globalCompositeOperation = 'source-atop'
    d.fillRect(0, 0, cv.width, cv.height)
    c.drawImage(cv, 0, 0)
  })
  const land = new THREE.Mesh(new THREE.PlaneGeometry(GW, GH).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: ground, roughness: 1 }))
  land.receiveShadow = true
  scene.add(land)

  const trees: Record<'oak' | 'elm' | 'bush', { m: THREE.Matrix4; c: THREE.Color }[]> = { oak: [], elm: [], bush: [] }
  const plant = (k: 'oak' | 'elm' | 'bush', x: number, z: number, s: number) => trees[k].push({ m: place(x, -0.05, z, r(0, 6.28), s), c: new THREE.Color().setHSL(tone.trees + r(-0.04, 0.04), r(0.4, 0.62), r(0.45, 0.62)) })
  const taken: [number, number, number][] = []
  ROAD.forEach(([x, z], i) => {
    const up = i % 2
    const [cx, cz] = [x, z + (up ? -4.6 : 4.6)]
    taken.push([cx, cz, 4.3])
    const spot = new THREE.Group()
    spot.position.set(cx, 0, cz)
    for (const [n, dx, dz, ry = 0, s = 1] of SCENES[season * 8 + i]) {
      if (n === 'tree' || n === 'bush') { plant(n === 'bush' ? 'bush' : i % 3 ? 'oak' : 'elm', cx + dx, cz + dz, s * (n === 'bush' ? 1 : 0.62)); continue }
      const o = make(n)
      o.position.x += dx
      o.position.z += dz
      o.rotation.y += ry
      o.scale.multiplyScalar(s)
      // Whatever its own origin, stand it on the ground.
      spot.add(o)
    }
    scene.add(spot)
  })
  // Crop fields and hay in the gaps.
  for (let i = 0, t = 0; i < 4 && t < 400; t++) {
    const [x, z] = [r(-24, 24), r() < 0.5 ? r(-9, -6) : r(8, 10)]
    if (offRoad(x, z) < 3.4 || taken.some(([tx, tz, d]) => Math.hypot(tx - x, tz - z) < d + 1.6)) continue
    const g = new THREE.Group()
    const c = std(['#dcb545', '#c9a238', '#7fa33c', '#a678c4'][i], { roughness: 1 })
    for (let k = 0; k < 6; k++) g.add(mesh(new THREE.CapsuleGeometry(0.2, 3.2, 3, 8).rotateZ(Math.PI / 2).scale(1, 1.1, 1), c, 0, 0.12, -1.3 + k * 0.52))
    if (i < 2) g.add(at(model('buildings', 'bale'), 2.4, 0, 1.2, 0.5, 0.75))
    g.position.set(x, 0, z)
    g.rotation.y = r(-0.2, 0.2)
    scene.add(g)
    taken.push([x, z, 3.1])
    i++
  }
  // Woods along the top and bottom, a few trees between.
  for (let i = 0, t = 0; i < 150 && t < 5000; t++) {
    const [x, z] = [r(-34, 34), r(-19, 19)]
    const edge = Math.abs(z) > 9.5
    if (offRoad(x, z) < 2.6 || taken.some(([tx, tz, d]) => Math.hypot(tx - x, tz - z) < d || (d > 3 && Math.hypot(tx - x, tz - (z - 2.8)) < d - 0.3)) || offRoad(x, z - 2.6) < 1.7 || (!edge && r() < 0.8)) continue
    const s = r(0.42, 0.72)
    taken.push([x, z, 1.7])
    plant(r() < 0.25 ? 'bush' : r() < 0.55 ? 'oak' : 'elm', x, z, s)
    i++
  }
  const leaf = new THREE.MeshStandardMaterial({ map: a.tex.leaf, vertexColors: true, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.8 })
  weather(leaf, w, { leafy: true })
  const depth = new THREE.MeshDepthMaterial({ map: a.tex.leaf, alphaTest: 0.4, side: THREE.DoubleSide })
  const scatter = (g: THREE.BufferGeometry, m: THREE.Material, l: { m: THREE.Matrix4; c: THREE.Color }[], tint: boolean) => {
    if (!l.length) return
    const o = new THREE.InstancedMesh(g, m, l.length)
    l.forEach((t, i) => { o.setMatrixAt(i, t.m); if (tint) o.setColorAt(i, t.c) })
    o.castShadow = o.receiveShadow = true
    if (tint) o.customDepthMaterial = depth
    scene.add(o)
  }
  for (const k of ['oak', 'elm'] as const) {
    const [trunk, bark] = parts(a.models.trees, `${k}_trunk`)[0]
    scatter(trunk, bark, trees[k], false)
    scatter(parts(a.models.trees, `${k}_leaves`, true)[0][0], leaf, trees[k], true)
  }
  scatter(parts(a.models.trees, 'bush', true)[0][0], leaf, trees.bush, true)

  const cam = new THREE.OrthographicCamera(-W / 2, W / 2, (H / 2) * Math.sin(TILT), (-H / 2) * Math.sin(TILT), 1, 200)
  cam.position.set(0, Math.sin(TILT) * 70, Math.cos(TILT) * 70)
  cam.lookAt(0, 0, 0)
  const height = Math.round((width * H * Math.sin(TILT)) / W)
  renderer ??= new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
  renderer.setSize(width, height)
  renderer.shadowMap.enabled = true
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 0.92
  document.body.replaceChildren(renderer.domElement)
  // Models are lit through the farm's own shader; clouds would put random shade on the map.
  w.time.value = 0
  renderer.render(scene, cam)
  const on = (x: number, z: number) => { const v = new THREE.Vector3(x, 0, z).project(cam); return [+(50 + v.x * 50).toFixed(2), +(50 - v.y * 50).toFixed(2)] }
  return { url: renderer.domElement.toDataURL('image/png'), height, stops: ROAD.map(([x, z]) => on(x, z)), road: pts.filter((_, i) => i % 5 === 0).map((p) => on(p.x, p.z)), names: LEVELS.slice(season * 8, season * 8 + 8).map((l) => l.name) }
}
;(window as unknown as { draw: typeof draw }).draw = draw
