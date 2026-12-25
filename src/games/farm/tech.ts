// The machines of the modern farm: conveyor belts, sprinklers, picker robots, cages, solar panels and wind turbines.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { SHOP_KEYS, type Good, type Shop } from './data'
import type { FarmGame } from './engine'
import { machinePoints } from './eras'
import { BELTS, FH, FW, FX0, FZ0, SPRINKLERS } from './layout'
import { weather, type Weather } from './world'

const TOP = 0.5 // height of the belts
const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z)
const rod = (r: number, h: number, x = 0, y = 0, z = 0) => new THREE.CylinderGeometry(r, r, h, 8).translate(x, y, z)

export type Mats = ReturnType<typeof materials>
export function materials(w: Weather) {
  const std = (o: THREE.MeshStandardMaterialParameters) => weather(new THREE.MeshStandardMaterial(o), w) as THREE.MeshStandardMaterial
  return {
    steel: std({ color: '#9aa3a8', metalness: 0.75, roughness: 0.42 }),
    dark: std({ color: '#2b2f33', metalness: 0.4, roughness: 0.55 }),
    paint: std({ color: '#d98a1f', metalness: 0.15, roughness: 0.5 }),
    white: std({ color: '#eef0ea', metalness: 0.05, roughness: 0.35 }),
    green: std({ color: '#4d8f35', metalness: 0.1, roughness: 0.45 }),
    wood: std({ color: '#8a6238', roughness: 0.85 }),
    glow: new THREE.MeshBasicMaterial({ color: '#7df3ff', toneMapped: false }),
    solar: std({ color: '#14305e', metalness: 0.7, roughness: 0.16 }),
  }
}
function solid(geo: THREE.BufferGeometry | THREE.BufferGeometry[], mat: THREE.Material) {
  const list = Array.isArray(geo) ? geo.map((g) => (g.index ? g.toNonIndexed() : g)) : null
  const m = new THREE.Mesh(list ? mergeGeometries(list)! : (geo as THREE.BufferGeometry), mat)
  m.castShadow = m.receiveShadow = true
  return m
}

/** A barred cage, one unit wide. */
export function makeCage(m: Mats) {
  const g = new THREE.Group()
  const bars: THREE.BufferGeometry[] = []
  for (let i = 0; i <= 5; i++) {
    const k = -0.46 + i * 0.184
    for (const s of [-0.46, 0.46]) bars.push(rod(0.014, 0.84, k, 0.48, s), rod(0.014, 0.84, s, 0.48, k))
  }
  g.add(solid(bars, m.steel), solid([box(1.04, 0.08, 1.04, 0, 0.04, 0), box(1.04, 0.07, 0.09, 0, 0.92, -0.47), box(1.04, 0.07, 0.09, 0, 0.92, 0.47), box(0.09, 0.07, 0.86, -0.47, 0.92, 0), box(0.09, 0.07, 0.86, 0.47, 0.92, 0), box(0.86, 0.03, 0.07, 0, 0.93, 0)], m.wood))
  return g
}

/** A friendly hovering robot with a basket. */
export function makeRobot(m: Mats) {
  const g = new THREE.Group()
  const body = solid(new RoundedBoxGeometry(0.56, 0.46, 0.46, 4, 0.13).translate(0, 0.42, 0), m.white)
  const belly = solid(new RoundedBoxGeometry(0.6, 0.14, 0.5, 3, 0.06).translate(0, 0.24, 0), m.green)
  const head = solid(new RoundedBoxGeometry(0.48, 0.32, 0.38, 4, 0.12).translate(0, 0.83, 0.02), m.white)
  const face = solid(new RoundedBoxGeometry(0.38, 0.2, 0.06, 3, 0.03).translate(0, 0.83, 0.2), m.dark)
  const eyes = new THREE.Mesh(mergeGeometries([-0.09, 0.09].map((x) => new THREE.SphereGeometry(0.038, 12, 10).scale(1, 1.3, 0.5).translate(x, 0.84, 0.235)))!, m.glow)
  const neck = solid([rod(0.07, 0.1, 0, 0.67, 0), rod(0.012, 0.2, 0.14, 1.07, 0)], m.dark)
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8).translate(0.14, 1.18, 0), m.glow)
  // Open crate on the back, and arms that reach forward.
  const crate = solid([box(0.44, 0.03, 0.26, 0, 0.32, -0.37), box(0.44, 0.22, 0.03, 0, 0.42, -0.5), box(0.03, 0.22, 0.26, -0.21, 0.42, -0.37), box(0.03, 0.22, 0.26, 0.21, 0.42, -0.37)], m.wood)
  const arms = solid([-1, 1].map((s) => new THREE.CapsuleGeometry(0.045, 0.24, 4, 8).rotateX(1.15).translate(s * 0.34, 0.42, 0.16)), m.green)
  const jets = new THREE.Group()
  for (const x of [-0.17, 0.17]) {
    jets.add(solid(new THREE.CylinderGeometry(0.1, 0.13, 0.1, 16).translate(x, 0.13, 0), m.dark))
    const flame = new THREE.Mesh(new THREE.CircleGeometry(0.1, 20).rotateX(Math.PI / 2).translate(x, 0.075, 0), m.glow)
    jets.add(flame)
  }
  g.add(body, belly, head, face, eyes, neck, tip, crate, arms, jets)
  g.scale.setScalar(0.95)
  return g
}

export function makeSprinkler(m: Mats) {
  const g = new THREE.Group()
  const head = new THREE.Group()
  head.add(solid([rod(0.045, 0.09, 0, 0, 0), new THREE.CylinderGeometry(0.018, 0.018, 0.34, 8).rotateZ(Math.PI / 2), box(0.05, 0.06, 0.05, -0.17, 0.015, 0), box(0.05, 0.06, 0.05, 0.17, 0.015, 0)], m.paint))
  head.position.y = 0.62
  g.add(solid([rod(0.03, 0.62, 0, 0.31, 0), rod(0.09, 0.05, 0, 0.03, 0)], m.steel), head)
  return { group: g, head }
}

export function makeSolar(m: Mats) {
  const g = new THREE.Group()
  const top = new THREE.Group()
  const cells: THREE.BufferGeometry[] = []
  for (let x = 0; x < 6; x++) for (let y = 0; y < 3; y++) cells.push(box(0.35, 0.03, 0.42, -0.95 + x * 0.38, 0.03, -0.45 + y * 0.45))
  top.add(solid(box(2.35, 0.05, 1.42), m.steel), solid(cells, m.solar))
  top.rotation.x = 0.62
  top.position.y = 0.95
  g.add(top, solid([rod(0.05, 1, -0.75, 0.48, 0), rod(0.05, 1, 0.75, 0.48, 0), box(1.9, 0.06, 0.5, 0, 0.03, 0)], m.dark))
  return g
}

export function makeTurbine(m: Mats) {
  const g = new THREE.Group()
  const blades = new THREE.Group()
  blades.add(solid([0, 1, 2].map((i) => new THREE.CylinderGeometry(0.05, 0.24, 4.4, 6).scale(1, 1, 0.25).translate(0, 2.3, 0).rotateZ((i * Math.PI * 2) / 3)), m.white), solid(new THREE.SphereGeometry(0.28, 14, 10), m.white))
  blades.position.set(0, 10, 0.75)
  g.add(solid(new THREE.CylinderGeometry(0.16, 0.36, 10, 14).translate(0, 5, 0), m.white), solid(new RoundedBoxGeometry(0.5, 0.5, 1.3, 3, 0.15).translate(0, 10, 0.1), m.white), blades)
  return { group: g, blades }
}

/** One stretch of a double belt: the near side runs to the store, the far side back to the workshop. */
export function makeBelt(m: Mats, runs: THREE.Material[], path: [number, number][]) {
  const g = new THREE.Group()
  const rails: THREE.BufferGeometry[] = []
  const legs: THREE.BufferGeometry[] = []
  // A round plate at every corner, where the goods turn.
  const plates = path.slice(1, -1).map(([x, z]) => new THREE.CylinderGeometry(0.47, 0.47, 0.12, 28).translate(x, TOP - 0.045, z))
  for (let i = 0; i + 1 < path.length; i++) {
    const [p0, p1] = [path[i], path[i + 1]]
    const full = Math.hypot(p1[0] - p0[0], p1[1] - p0[1])
    const [ux, uz] = [(p1[0] - p0[0]) / full, (p1[1] - p0[1]) / full]
    const [cut0, cut1] = [i ? 0.36 : 0, i + 2 < path.length ? 0.36 : 0]
    const [x0, z0, x1, z1] = [p0[0] + ux * cut0, p0[1] + uz * cut0, p1[0] - ux * cut1, p1[1] - uz * cut1]
    const len = full - cut0 - cut1
    const at = new THREE.Matrix4().makeRotationY(Math.atan2(x1 - x0, z1 - z0)).setPosition(x0, 0, z0)
    const put = (o: THREE.BufferGeometry) => o.applyMatrix4(at)
    for (const s of [-1, 1]) {
      const p = new THREE.PlaneGeometry(0.34, len).rotateX(-Math.PI / 2).translate(s * 0.19, TOP, len / 2)
      const uv = p.getAttribute('uv')
      for (let k = 0; k < uv.count; k++) uv.setY(k, -uv.getY(k) * (len) * 2)
      const belt = new THREE.Mesh(put(p), runs[s < 0 ? 0 : 1])
      belt.receiveShadow = true
      g.add(belt)
      rails.push(put(box(0.05, 0.14, len, s * 0.39, TOP - 0.02, len / 2)))
    }
    rails.push(put(box(0.03, 0.05, len, 0, TOP, len / 2)))
    legs.push(put(box(0.7, 0.05, len, 0, TOP - 0.1, len / 2)))
    const n = Math.max(1, Math.round(len / 1.9))
    for (let k = 0; k <= n; k++) for (const s of [-0.33, 0.33]) legs.push(put(box(0.06, TOP - 0.1, 0.06, s, (TOP - 0.1) / 2, (len * k) / n)))
  }
  g.add(solid(rails, m.paint), solid([...legs, ...plates], m.dark))
  return g
}

function rubber(w: Weather) {
  const cv = document.createElement('canvas')
  cv.width = cv.height = 64
  const c = cv.getContext('2d')!
  c.fillStyle = '#3a3d40'
  c.fillRect(0, 0, 64, 64)
  c.fillStyle = '#5d6165'
  c.fillRect(0, 0, 64, 7)
  c.fillStyle = '#26282a'
  c.fillRect(0, 7, 64, 4)
  const make = () => {
    const t = new THREE.CanvasTexture(cv)
    t.colorSpace = THREE.SRGBColorSpace
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    return weather(new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 }), w) as THREE.MeshStandardMaterial
  }
  return [make(), make()]
}

interface Ride { mesh: THREE.Object3D; path: THREE.Vector3[]; s: number; len: number; v: number; done?: () => void }

export class Tech {
  mats: Mats
  private scene: THREE.Scene
  private runs: THREE.MeshStandardMaterial[]
  private belts = {} as Record<Shop, THREE.Group>
  private heads: { group: THREE.Group; head: THREE.Group; on: number }[]
  private robots: THREE.Group[] = []
  private solar = new THREE.Group()
  private mills: { group: THREE.Group; blades: THREE.Group }[]
  private rides: Ride[] = []
  private goodMesh: (g: Good) => THREE.Object3D

  constructor(scene: THREE.Scene, w: Weather, goodMesh: (g: Good) => THREE.Object3D) {
    this.scene = scene
    this.goodMesh = goodMesh
    const m = (this.mats = materials(w))
    this.runs = rubber(w)
    for (const s of SHOP_KEYS) {
      // Bakery and dairy share the long belt along the front.
      const own = s === 'dairy' ? [BELTS.dairy[0], [-8.5, 3.4] as [number, number]] : BELTS[s]
      scene.add((this.belts[s] = makeBelt(m, this.runs, own)))
    }
    this.dairyTail = makeBelt(m, this.runs, [[-8.1, 3.4], ...BELTS.dairy.slice(2)])
    scene.add(this.dairyTail)
    this.heads = SPRINKLERS.map(([x, z]) => {
      const s = makeSprinkler(m)
      s.group.position.set(x, 0, z)
      scene.add(s.group)
      return { ...s, on: 0 }
    })
    for (let i = 0; i < 3; i++) {
      const r = makeRobot(m)
      this.robots.push(r)
      scene.add(r)
    }
    for (const [x, z] of [[-14.6, 5.1], [-12, 5.5]]) {
      const p = makeSolar(m)
      p.position.set(x, 0, z)
      p.rotation.y = 0.18
      this.solar.add(p)
    }
    scene.add(this.solar)
    this.mills = [[-2.5, -26, 0.2], [15.5, -26, -0.2], [-22, -25, 0.4]].map(([x, z, ry]) => {
      const t = makeTurbine(m)
      t.group.position.set(x, 0, z)
      t.group.rotation.y = ry
      scene.add(t.group)
      return t
    })
  }
  private dairyTail: THREE.Group

  /** Shows what this farm has. */
  equip(g: FarmGame) {
    const n = machinePoints(g.up)
    for (const s of SHOP_KEYS) this.belts[s].visible = g.up.line > 0 && g.shops[s].built
    this.dairyTail.visible = this.belts.dairy.visible && !this.belts.bakery.visible
    for (const h of this.heads) h.group.visible = g.up.sprinkler > 0
    this.robots.forEach((r, i) => (r.visible = i < g.robots.length))
    this.solar.visible = n > 0
    this.mills.forEach((m, i) => (m.group.visible = n >= [5, 8, 10][i]))
  }
  clear() {
    for (const r of this.rides) this.scene.remove(r.mesh)
    this.rides = []
  }

  /** Goods ride the belt: to the store, or back to the workshop. */
  ride(shop: Shop, good: Good, n: number, home: boolean, done: () => void) {
    const path = BELTS[shop].map(([x, z]) => new THREE.Vector3(x, TOP, z))
    if (!home) path.reverse()
    const len = path.reduce((a, p, i) => (i ? a + p.distanceTo(path[i - 1]) : 0), 0)
    for (let i = 0; i < Math.min(n, 6); i++) {
      const mesh = this.goodMesh(good)
      mesh.scale.multiplyScalar(0.72)
      mesh.visible = false
      this.scene.add(mesh)
      this.rides.push({ mesh, path, len, s: -i * 0.75, v: Math.max(3, len / 5), done: i ? undefined : done })
    }
  }
  /** The sprinkler nearest to a square. */
  headFor(x: number, z: number) {
    const h = [...this.heads].sort((a, b) => a.group.position.distanceToSquared(new THREE.Vector3(x, 0, z)) - b.group.position.distanceToSquared(new THREE.Vector3(x, 0, z)))[0]
    h.on = 1.6
    return h.group.position.clone().setY(0.66)
  }

  update(g: FarmGame, dt: number, clock: number) {
    const on = g.tech('line') > 0
    this.runs[1].map!.offset.y -= on ? dt * 3 : 0
    this.runs[0].map!.offset.y += on ? dt * 3 : 0
    for (const h of this.heads) {
      h.on = Math.max(0, h.on - dt)
      h.head.rotation.y += dt * (h.on ? 11 : 0)
    }
    for (const m of this.mills) if (m.group.visible) m.blades.rotation.z -= dt * 1.1
    this.robots.forEach((v, i) => {
      const r = g.robots[i]
      if (!r) return
      // Rises over the fences on its way to a workshop.
      const edge = Math.min(Math.abs(r.x - (FX0 - 0.45)), Math.abs(r.x - (FX0 + FW + 0.45)), Math.abs(r.z - (FZ0 - 0.45)), Math.abs(r.z - (FZ0 + FH + 0.45)))
      const hop = Math.max(0, 1 - edge / 1.3)
      v.position.set(r.x, 0.16 + Math.sin(clock * 2.4 + i * 2) * 0.05 + hop * hop * (3 - 2 * hop) * 1.15, r.z)
      v.rotation.set(Math.min(0.22, r.speed * 0.08), r.yaw, Math.sin(clock * 1.7 + i) * 0.03)
    })
    for (let i = this.rides.length - 1; i >= 0; i--) {
      const r = this.rides[i]
      r.s += r.v * dt
      if (r.s >= r.len) {
        this.scene.remove(r.mesh)
        r.done?.()
        this.rides.splice(i, 1)
        continue
      }
      r.mesh.visible = r.s > 0
      let s = Math.max(0, r.s)
      let k = 0
      while (k < r.path.length - 2 && s > r.path[k].distanceTo(r.path[k + 1])) s -= r.path[k].distanceTo(r.path[++k])
      const [a, b] = [r.path[k], r.path[k + 1]]
      const d = a.distanceTo(b)
      const [ux, uz] = [(b.x - a.x) / d, (b.z - a.z) / d]
      r.mesh.position.set(a.x + ux * s + uz * 0.19, TOP, a.z + uz * s - ux * 0.19)
    }
  }
}
