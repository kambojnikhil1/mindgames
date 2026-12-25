// Draws the farm and plays it: shows the state of the rules engine (engine.ts), and turns taps into actions.
// The land, village and weather are in world.ts, grass in grass.ts, animals in critters.ts, positions in layout.ts.
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { ANIMALS, BEASTS, FREE, KINDS, GOODS, GOOD_KEYS, NO_UPGRADES, SHOPS, SHOP_KEYS, UPGRADES, WILD, type Beast, type Difficulty, type Good, type Kind, type Level, type Machine, type Mode, type Shop, type Upgrades, type Wild } from './data'
import { FarmGame, LIFE, type Animal, type FarmEvent, type Fox, type Item, type Order } from './engine'
import { onLawn, skinned, visitor, Walker, Wildlife, type Visitor } from './critters'
import { FieldGrass } from './grass'
import { FH, FW, FX0, FZ0, LAYOUT, type Quality } from './layout'
import type { FarmSound } from './sound'
import { makeCage, Tech } from './tech'
import { buildWorld, loadAssets, parts, place, weather, type Assets, type World } from './world'

/** What the screens around the farm need to know. */
export interface FarmState {
  coins: number; earned: number; water: number; maxWater: number; store: Record<Good, number>; used: number; capacity: number; truckSize: number; trip: number
  goods: Good[]; made: Record<Good, number>; price: Record<Good, number>; wanted: Good | null; wantedLeft: number
  orders: Order[]; served: number; chased: number; shelves: number; shelfPrice: number; load: Record<Good, number>; value: number; rain: boolean
  shops: Record<Shop, 'none' | 'plot' | 'idle' | 'busy'>
  counts: Record<Kind, number>; hungry: number; progress: number[]; time: number; limit: number; stars: number; over: 'won' | 'lost' | null; lost: number; foxes: Wild[]; caged: number
  cargo: Record<Beast, number>; pens: Record<Wild, number>; worth: Record<Beast, number>; caught: number; up: Upgrades; hired: Machine[]
}

const HEN_SIZE = 0.84 / 12.65 // the hen model is 12.65 units tall
const SIZE: Record<Kind, number> = { hen: 1, sheep: 1.12, cow: 1.04, pig: 1 }
const WELL = new THREE.Vector3(LAYOUT.well.x, 0, LAYOUT.well.z)
const STORE_DOOR = new THREE.Vector3(LAYOUT.store.x - 0.95, 0.75, LAYOUT.store.z + 1.75)
const TRUCK_HOME = new THREE.Vector3(LAYOUT.truck.x, 0, LAYOUT.truck.z)

const rnd = (a: number, b: number) => a + Math.random() * (b - a)
const ease = (t: number) => 1 - Math.pow(1 - t, 3)
const inOut = (t: number) => t * t * (3 - 2 * t)
const back = (t: number) => {
  const c = 1.9
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2)
}

type Move = 'Idle1' | 'Walk' | 'Eating'
interface HenView { root: THREE.Group; mixer: THREE.AnimationMixer; moves: Record<Move, THREE.AnimationAction>; now: Move; size: number }
interface AnimalView { root: THREE.Object3D; hen?: HenView; walker?: Walker; size: number; bubble: THREE.Sprite; tall: number }
interface ItemView { mesh: THREE.Group; hit: THREE.Mesh; ring: THREE.Mesh; born: number; body: THREE.Object3D }
interface FoxView { w: Visitor; hit: THREE.Mesh; ring: THREE.Mesh; hen: HenView | null; loot: THREE.Object3D | null; cage: THREE.Group | null }
interface Fx { obj: THREE.Object3D; t: number; life: number; update: (k: number, dt: number) => void; done?: () => void }
type Target = { kind: 'fox'; id: number } | { kind: 'item'; id: number } | { kind: 'shop'; shop: Shop } | { kind: 'truck' | 'store' } | { kind: 'cell'; i: number } | null

function pickQuality(q: 'auto' | Quality): Quality {
  if (q !== 'auto') return q
  const phone = matchMedia('(pointer: coarse)').matches
  const mem = (navigator as { deviceMemory?: number }).deviceMemory ?? (phone ? 4 : 8)
  const cores = navigator.hardwareConcurrency || 4
  if (mem <= 3 || cores <= 4) return phone ? 'low' : 'medium'
  return phone ? 'medium' : 'high'
}

export class FarmScene {
  onState: (s: FarmState) => void = () => {}
  onToast: (t: string) => void = () => {}
  /** The player tapped the store. */
  onStore: () => void = () => {}
  /** The player tapped the truck. */
  onMarket: () => void = () => {}
  onEnd: (won: boolean) => void = () => {}
  sound: FarmSound | null = null
  /** 1, 2 or 3 times as fast. */
  speed = 1

  private host: HTMLElement
  private quality: Quality
  private auto: boolean
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(32, 1, 0.5, 420)
  private controls: OrbitControls
  private ro: ResizeObserver
  private raf = 0
  private last = 0
  private clock = 0
  private frame = 0
  private pixels = 1
  private slow = { frames: 0, ms: 0 }
  private dead = false
  private paused = false

  private assets!: Assets
  private world!: World
  private grass!: FieldGrass
  private wild!: Wildlife
  private game!: FarmGame
  /** Behind the menu the farm runs by itself and the camera drifts. */
  private demo = true
  private animals = new Map<number, AnimalView>()
  private items = new Map<number, ItemView>()
  private foxes = new Map<number, FoxView>()
  private dog: Walker | null = null
  private henMats: THREE.MeshStandardMaterial[] = []
  private hens = 0
  private rooster!: { mixer: THREE.AnimationMixer; crow: () => void }
  private fx: Fx[] = []
  private bucket!: THREE.Group
  private rope!: THREE.Mesh
  private bucketAnim = 0
  private truck!: THREE.Group
  private truckBody = new THREE.Group()
  private wheels: THREE.Object3D[] = []
  private truckHit!: THREE.Mesh
  private storeHit!: THREE.Mesh
  private shopHit = {} as Record<Shop, THREE.Mesh>
  private badges = {} as Record<Shop, { sprite: THREE.Sprite; cv: HTMLCanvasElement; key: string }>
  private storeBadge!: { sprite: THREE.Sprite; cv: HTMLCanvasElement; key: string }
  private shower!: { mesh: THREE.LineSegments; time: { value: number }; fade: { value: number } }
  private spin = { bakery: 0, dairy: 0, weaver: 0, kitchen: 0 } as Record<Shop, number>
  private hover!: THREE.Mesh
  /** What stands on the shelves in front of the store, per good, and the little signs. */
  private stock = {} as Record<Good, THREE.InstancedMesh[]>
  private signs!: { cv: HTMLCanvasElement; map: THREE.CanvasTexture; key: string }
  private tech!: Tech
  private soft!: THREE.Texture
  private ray = new THREE.Raycaster()
  private ptr = new THREE.Vector2()
  private ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
  private downAt: { x: number; y: number } | null = null
  private fit = 30
  private glide = 0
  private from = new THREE.Vector3()
  private fromT = new THREE.Vector3()
  private lastEmit = 0
  private tractorAt = 40

  constructor(host: HTMLElement, quality: 'auto' | Quality) {
    this.host = host
    this.auto = quality === 'auto'
    this.quality = pickQuality(quality)
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
    this.pixels = Math.min({ high: 2, medium: 1.5, low: 1 }[this.quality], window.devicePixelRatio)
    this.renderer.setPixelRatio(this.pixels)
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.renderer.shadowMap.autoUpdate = false
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 0.88
    host.appendChild(this.renderer.domElement)
    this.renderer.domElement.style.touchAction = 'none'

    this.controls = new OrbitControls(this.camera, this.renderer.domElement)
    this.controls.enableDamping = true
    this.controls.dampingFactor = 0.08
    this.controls.screenSpacePanning = false
    this.controls.minDistance = 9
    this.controls.minPolarAngle = 0.35
    this.controls.maxPolarAngle = 1.4
    this.controls.minAzimuthAngle = -1.05
    this.controls.maxAzimuthAngle = 1.05
    this.controls.enabled = false
    this.ro = new ResizeObserver(() => this.resize())
  }

  /** Downloads the models and builds the farm. It then runs by itself until `begin`. */
  async load(onProgress: (p: number) => void) {
    const a = await loadAssets(onProgress)
    if (this.dead) return
    this.assets = a
    this.world = buildWorld(a, this.scene, this.quality)
    this.softSprite()
    this.grass = new FieldGrass(this.scene, this.world.weather, this.quality, this.world.wet)
    this.hover = new THREE.Mesh(new THREE.RingGeometry(1.3, 1.38, 56), new THREE.MeshBasicMaterial({ color: '#dff4ff', transparent: true, opacity: 0.7, depthWrite: false, toneMapped: false }))
    this.hover.rotation.x = -Math.PI / 2
    this.hover.position.y = 0.3
    this.hover.visible = false
    this.scene.add(this.hover)
    this.wellBucket()
    this.storeShelves()
    this.tech = new Tech(this.scene, this.world.weather, (g) => this.goodMesh(g))
    this.makeTruck()
    this.makeTargets()
    this.makeRain()
    this.birds()
    this.wild = new Wildlife(this.scene, a, this.world.weather, this.quality)
    this.wild.onCall = (n, x) => !this.demo && this.sound?.play(n, n === 'raven' ? 0.5 : 0.25, x)
    this.rest()
    this.ro.observe(this.host)
    this.resize(true)
    onProgress(0.95)
    await this.renderer.compileAsync(this.scene, this.camera)
    if (this.dead) return
    const el = this.renderer.domElement
    el.addEventListener('pointermove', this.onMove)
    el.addEventListener('pointerdown', this.onDown)
    el.addEventListener('pointerup', this.onUp)
    el.addEventListener('pointerleave', this.onLeave)
    this.last = performance.now()
    this.raf = requestAnimationFrame(this.loop)
  }

  /** Start a level. */
  begin(level: Level, mode: Mode, difficulty: Difficulty, up: Upgrades, off: Machine[] = []) {
    const g = new FarmGame(level, mode, difficulty, up)
    g.off = new Set(off)
    this.setGame(g)
    this.demo = false
    this.paused = false
    this.controls.enabled = true
    this.glide = 1
    this.from.copy(this.camera.position)
    this.fromT.copy(this.controls.target)
    this.rooster.crow()
    this.sound?.play('crow', 0.5, -0.2)
    this.emit(true)
  }
  /** The peaceful farm behind the menu. */
  rest(own?: Upgrades) {
    if (own) this.own = own
    const up = { ...this.own, soil: 3, store: 3, dog: 1, auto: 0 }
    this.setGame(new FarmGame({ ...FREE, start: { hen: 6, sheep: 3, cow: 2, pig: 1 }, have: SHOP_KEYS, fox: 0, orders: 0, rain: 0, wanted: false, light: (['morning', 'noon', 'evening'] as const)[Math.floor(Math.random() * 3)] }, 'free', 'easy', up))
    this.demo = true
    this.paused = false
    this.controls.enabled = false
    if (this.hover) this.hover.visible = false
  }
  private own: Upgrades = NO_UPGRADES
  private setGame(g: FarmGame) {
    for (const v of this.animals.values()) this.scene.remove(v.root, v.bubble)
    for (const v of this.items.values()) this.scene.remove(v.mesh)
    for (const v of this.foxes.values()) {
      this.scene.remove(v.w.root)
      if (v.cage) this.scene.remove(v.cage)
      if (v.hen) this.scene.remove(v.hen.root)
    }
    this.animals.clear()
    this.items.clear()
    this.foxes.clear()
    if (this.dog) this.scene.remove(this.dog.root)
    this.dog = null
    this.hens = 0
    this.game = g
    for (const a of g.animals) this.animalView(a)
    this.tech.clear()
    this.equip()
    this.truck.visible = true
    this.truck.position.copy(TRUCK_HOME)
    this.truckBody.rotation.x = 0
    for (const s of SHOP_KEYS) {
      const plot = !g.shops[s].built && !!g.level.build?.includes(s)
      this.world.shops[s].group.visible = !plot
      this.world.shops[s].group.scale.setScalar(1)
      this.world.shops[s].plot.visible = plot
      this.badges[s].key = ''
    }
    this.world.setLight(g.level.light)
    this.shower.fade.value = 0
    this.shower.mesh.visible = false
    this.sound?.loop('rain', 0)
    this.storeBadge.key = ''
    this.updateStock()
  }

  /** Shows the machines and the dog this farm has now. */
  private equip() {
    const g = this.game
    if (g.dog && !this.dog) {
      this.dog = new Walker(this.assets.models.dog, 'dog', 1, this.world.weather)
      this.scene.add(this.dog.root)
    }
    this.tech.equip(g)
  }
  /** An upgrade was bought in the middle of the day. */
  upgrade(up: Upgrades) {
    this.own = up
    if (this.demo) return this.rest()
    this.game.upgrade(up)
    this.equip()
    this.emit(true)
  }
  hire(m: Machine) {
    this.game.hire(m)
    this.flush()
  }
  setOff(off: Machine[]) {
    this.game.off = new Set(off)
  }
  setPaused(p: boolean) {
    this.paused = p
  }
  zoom(f: number) {
    const off = this.camera.position.clone().sub(this.controls.target)
    off.setLength(THREE.MathUtils.clamp(off.length() * f, this.controls.minDistance, this.controls.maxDistance))
    this.camera.position.copy(this.controls.target).add(off)
  }
  buy(k: Kind) {
    this.game.buy(k)
    this.flush()
  }
  serve(id: number) {
    this.game.serve(id)
    this.flush()
  }
  addShelf() {
    this.game.addShelf()
    this.flush()
  }
  /** How far the truck is on its trip, 0..1; below 0 when it is home. */
  get tripNow() {
    return this.game.trip < 0 ? -1 : this.game.trip / this.game.tripTime
  }
  sell(load: Partial<Record<Good, number>>, herd: Partial<Record<Beast, number>>) {
    this.game.sell(load, herd)
    this.flush()
  }

  // ---- things that move ----------------------------------------------------------

  private softSprite() {
    const cv = document.createElement('canvas')
    cv.width = cv.height = 64
    const c = cv.getContext('2d')!
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32)
    g.addColorStop(0, 'rgba(255,255,255,.9)')
    g.addColorStop(0.5, 'rgba(255,255,255,.35)')
    g.addColorStop(1, 'rgba(255,255,255,0)')
    c.fillStyle = g
    c.fillRect(0, 0, 64, 64)
    this.soft = new THREE.CanvasTexture(cv)
  }

  private prop(name: string, s = 1) {
    const g = new THREE.Group()
    for (const [geo, mat] of parts(this.assets.models.props, name, true)) {
      const m = new THREE.Mesh(geo, mat)
      m.castShadow = m.receiveShadow = true
      g.add(m)
    }
    g.scale.setScalar(s)
    return g
  }

  private wellBucket() {
    this.bucket = this.prop('wooden_bucket_01', 0.9)
    this.bucket.position.set(WELL.x, 1.02, WELL.z)
    this.rope = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1, 5).translate(0, -0.5, 0), new THREE.MeshStandardMaterial({ color: '#8d7650', roughness: 1 }))
    this.rope.position.set(WELL.x, 1.68, WELL.z)
    this.scene.add(this.bucket, this.rope)
    this.hangBucket(0)
  }
  private hangBucket(down: number) {
    this.bucket.position.y = 0.98 - down * 0.62
    this.rope.scale.y = 1.68 - this.bucket.position.y - 0.3
  }

  /** A stepped stand in front of the store with every kind of goods in its own place, so you can see what you have. */
  private storeShelves() {
    const { x, z, ry } = LAYOUT.store
    const g = new THREE.Group()
    g.applyMatrix4(place(x, 0, z, ry).multiply(place(0.1, 0, 2.05)))
    this.scene.add(g)
    const wood = weather(new THREE.MeshStandardMaterial({ color: '#8b6034', roughness: 0.85 }), this.world.weather)
    const pale = weather(new THREE.MeshStandardMaterial({ color: '#b5884f', roughness: 0.85 }), this.world.weather)
    const plank = (w: number, h: number, d: number, px: number, py: number, pz: number, m: THREE.Material) => {
      const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m)
      o.position.set(px, py, pz)
      o.castShadow = o.receiveShadow = true
      g.add(o)
    }
    const COL = 0.84
    // Raw goods in front, what the workshops make of them on the step behind.
    const tiers = [{ y: 0.34, z: 0.42 }, { y: 0.86, z: -0.28 }]
    for (const t of tiers) {
      plank(COL * 4 + 0.1, 0.05, 0.68, 0, t.y, t.z, pale)
      plank(COL * 4 + 0.1, 0.16, 0.04, 0, t.y + 0.03, t.z + 0.35, wood)
      for (let i = 0; i <= 4; i++) plank(0.04, 0.2, 0.68, (i - 2) * COL, t.y + 0.09, t.z, wood)
      for (const sx of [-1, 1]) for (const dz of [-0.28, 0.28]) plank(0.08, t.y, 0.08, sx * COL * 1.95, t.y / 2, t.z + dz, wood)
    }
    const chains: [Good, Good][] = [['egg', 'cake'], ['wool', 'cloth'], ['milk', 'cheese'], ['truffle', 'pie']]
    chains.forEach((pair, col) => pair.forEach((good, tier) => {
      const t = tiers[tier]
      const m = new THREE.Matrix4()
      const model = this.goodMesh(good)
      model.updateMatrixWorld(true)
      const size = good === 'egg' ? 0.95 : 0.6
      this.stock[good] = (model.children as THREE.Mesh[]).map((part) => {
        const im = new THREE.InstancedMesh(part.geometry, part.material, 6)
        for (let i = 0; i < 6; i++) im.setMatrixAt(i, m.copy(place((col - 1.5) * COL + ((i % 3) - 1) * 0.25, t.y + 0.03, t.z + 0.14 - Math.floor(i / 3) * 0.3, i * 1.3, size)).multiply(part.matrixWorld))
        im.count = 0
        im.castShadow = im.receiveShadow = true
        im.computeBoundingSphere()
        g.add(im)
        return im
      })
    }))
    // One picture holds all the little signs.
    const cv = document.createElement('canvas')
    cv.width = 1024
    cv.height = 256
    const map = new THREE.CanvasTexture(cv)
    map.colorSpace = THREE.SRGBColorSpace
    this.signs = { cv, map, key: '' }
    tiers.forEach((t, tier) => {
      const p = new THREE.PlaneGeometry(COL * 4, 0.21)
      const uv = p.getAttribute('uv')
      for (let i = 0; i < uv.count; i++) uv.setY(i, (uv.getY(i) + (tier ? 0 : 1)) / 2)
      const o = new THREE.Mesh(p, new THREE.MeshBasicMaterial({ map, transparent: true, toneMapped: false }))
      o.position.set(0, t.y + 0.04, t.z + 0.385)
      g.add(o)
    })
  }

  private makeTruck() {
    const t = new THREE.Group()
    const add = (name: string, to: THREE.Object3D) => {
      const src = this.assets.models.truck.scene.getObjectByName(name)!
      const o = src.clone()
      o.traverse((c) => {
        const m = c as THREE.Mesh
        if (!m.isMesh) return
        m.castShadow = m.receiveShadow = true
        weather(m.material as THREE.Material, this.world.weather)
      })
      to.add(o)
      return o
    }
    t.add(this.truckBody)
    add('truck_body', this.truckBody)
    add('truck_bed', this.truckBody)
    for (const [x, z, s] of [[-0.45, -0.7, 1.35], [0.4, -0.85, 1.35], [-0.35, -1.45, 1.35], [0.45, -1.6, 1.35]]) {
      const c = this.prop('wooden_crate_01', s)
      c.position.set(x, 0.78, z)
      c.rotation.y = rnd(-0.2, 0.2)
      this.truckBody.add(c)
    }
    for (const w of ['truck_wheel0', 'truck_wheel1', 'truck_wheel2']) {
      // The compressor may have wrapped the mesh in its own node: spin around the axle.
      const axle = new THREE.Group()
      const m = add(w, axle)
      axle.position.copy(m.position)
      m.updateMatrixWorld(true)
      const c = new THREE.Box3().setFromObject(m).getCenter(new THREE.Vector3())
      axle.position.set(0, c.y, c.z)
      m.position.sub(axle.position)
      t.add(axle)
      this.wheels.push(axle)
    }
    t.rotation.y = Math.PI / 2 // drives to the right
    t.position.copy(TRUCK_HOME)
    this.truck = t
    this.scene.add(t)
  }

  /** Repaints the brown feathers; the red comb, beak and legs keep their colour. */
  private dye(src: THREE.MeshStandardMaterial, kind: 'white' | 'dark') {
    const img = src.map!.image as ImageBitmap
    const cv = document.createElement('canvas')
    cv.width = cv.height = 512
    const c = cv.getContext('2d', { willReadFrequently: true })!
    c.drawImage(img, 0, 0, 512, 512)
    const d = c.getImageData(0, 0, 512, 512)
    for (let i = 0; i < d.data.length; i += 4) {
      const px = (i / 4) % 512
      if (px > 318) continue // right side of the picture: comb, eyes, beak and legs
      const [r, g, b] = [d.data[i], d.data[i + 1], d.data[i + 2]]
      if (r > 190 && g < 130 && b > 90) continue // red skin of the face
      const l = (r * 0.4 + g * 0.45 + b * 0.15) / 255
      const v = kind === 'white' ? 0.5 + Math.min(0.46, l * 1.25) : l * 0.42 + 0.02
      const tint = kind === 'white' ? [255, 247, 232] : [255, 236, 224]
      for (let k = 0; k < 3; k++) d.data[i + k] = v * tint[k]
    }
    c.putImageData(d, 0, 0)
    const map = new THREE.CanvasTexture(cv)
    map.colorSpace = THREE.SRGBColorSpace
    map.flipY = src.map!.flipY
    map.wrapS = map.wrapT = THREE.RepeatWrapping
    map.repeat.copy(src.map!.repeat)
    map.offset.copy(src.map!.offset)
    map.channel = src.map!.channel
    const m = src.clone()
    m.map = map
    return m
  }

  // ---- things to tap -------------------------------------------------------------

  private makeTargets() {
    const none = new THREE.MeshBasicMaterial({ visible: false })
    const box = (w: number, h: number, d: number, m: THREE.Matrix4) => {
      const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), none)
      o.applyMatrix4(m)
      this.scene.add(o)
      o.updateMatrixWorld()
      return o
    }
    for (const s of SHOP_KEYS) {
      const { x, z, ry } = LAYOUT[s]
      this.shopHit[s] = s === 'bakery' ? box(5.6, 4.4, 4, place(x, 0, z, ry).multiply(place(0.9, 0, 0.2))) : box(5.2, 3, 4, place(x, 0, z, ry).multiply(place(0.5, 0, 0.5)))
      this.badges[s] = this.makeBadge(this.world.shops[s].badge)
    }
    this.storeBadge = this.makeBadge(new THREE.Vector3(LAYOUT.store.x, 3.9, LAYOUT.store.z))
    this.truckHit = box(4.4, 2, 2.2, place(0, 0, 0))
    this.storeHit = box(3.8, 2.6, 3, place(LAYOUT.store.x, 0, LAYOUT.store.z, LAYOUT.store.ry))
  }

  private makeBadge(at: THREE.Vector3) {
    const cv = document.createElement('canvas')
    cv.width = cv.height = 192
    const map = new THREE.CanvasTexture(cv)
    map.colorSpace = THREE.SRGBColorSpace
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthTest: false, toneMapped: false, fog: false }))
    sprite.renderOrder = 9
    sprite.position.copy(at)
    sprite.visible = false
    this.scene.add(sprite)
    return { sprite, cv, key: '' }
  }
  /** Sign above the store: how full it is, and whether an order can be filled. */
  private updateStoreBadge() {
    const g = this.game
    const b = this.storeBadge
    const ready = g.orders.filter((o) => g.canServe(o)).length
    b.sprite.visible = !this.demo && !g.over
    if (!b.sprite.visible) return
    b.sprite.position.y = 3.9 + (ready ? Math.abs(Math.sin(this.clock * 3.2)) * 0.22 : 0)
    b.sprite.scale.setScalar(Math.max(1.35, this.camera.position.distanceTo(b.sprite.position) * 0.062))
    const key = `${g.used}|${g.capacity}|${g.orders.length}|${ready}`
    if (key === b.key) return
    b.key = key
    const c = b.cv.getContext('2d')!
    const full = g.used / g.capacity
    c.clearRect(0, 0, 192, 192)
    c.beginPath()
    c.arc(96, 100, 76, 0, Math.PI * 2)
    c.fillStyle = ready ? '#3f7a24' : full > 0.9 ? '#a93418' : 'rgba(30,26,18,.9)'
    c.fill()
    c.lineWidth = 11
    c.strokeStyle = 'rgba(255,255,255,.35)'
    c.stroke()
    c.beginPath()
    c.arc(96, 100, 76, -Math.PI / 2, -Math.PI / 2 + Math.min(1, full) * Math.PI * 2)
    c.strokeStyle = '#ffd04a'
    c.stroke()
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = '#fff'
    c.font = '800 54px system-ui, sans-serif'
    c.fillText('📦', 96, 80)
    c.font = '800 36px system-ui, sans-serif'
    c.fillText(`${g.used}/${g.capacity}`, 96, 134)
    if (g.orders.length) {
      c.beginPath()
      c.arc(154, 38, 34, 0, Math.PI * 2)
      c.fillStyle = '#e2b13c'
      c.fill()
      c.fillStyle = '#2b1d04'
      c.font = '800 44px system-ui, sans-serif'
      c.fillText(String(g.orders.length), 154, 41)
    }
    b.sprite.material.map!.needsUpdate = true
  }

  /** Falling streaks over the farm, moved on the graphics card. */
  private makeRain() {
    const n = { high: 2600, medium: 1600, low: 800 }[this.quality]
    const pos = new Float32Array(n * 6)
    const end = new Float32Array(n * 2)
    for (let i = 0; i < n; i++) {
      const [x, y, z] = [rnd(-24, 24), rnd(0, 20), rnd(-20, 16)]
      pos.set([x, y, z, x, y, z], i * 6)
      end[i * 2 + 1] = 1
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('end', new THREE.BufferAttribute(end, 1))
    const time = { value: 0 }
    const fade = { value: 0 }
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { time, fade },
      vertexShader: 'attribute float end; uniform float time; varying float a; void main() { vec3 p = position; p.y = mod(p.y - time * 17.0, 20.0) + end * 0.75; p.x += p.y * 0.09; a = 1.0 - end; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }',
      fragmentShader: 'uniform float fade; varying float a; void main() { gl_FragColor = vec4(0.82, 0.89, 0.95, fade * (0.12 + 0.4 * a)); }',
    })
    const mesh = new THREE.LineSegments(g, m)
    mesh.frustumCulled = false
    mesh.visible = false
    this.scene.add(mesh)
    this.shower = { mesh, time, fade }
  }
  private updateRain(dt: number) {
    const s = this.shower
    const to = this.game.rain > 0 ? 1 : 0
    const was = s.fade.value
    s.time.value += dt
    s.fade.value = Math.abs(to - was) < 0.01 ? to : THREE.MathUtils.damp(was, to, 1.6, dt)
    s.mesh.visible = s.fade.value > 0.01
    if (was === s.fade.value) return
    this.world.setLight(this.game.level.light, 'cloudy', s.fade.value)
    if (!this.demo) this.sound?.loop('rain', this.paused ? 0 : s.fade.value * 0.55)
  }

  /** Round sign above a workshop: price of the plot, what it can work with, or how far it is. */
  private updateBadge(s: Shop) {
    const g = this.game
    const w = g.shops[s]
    const b = this.badges[s]
    const { from, to, cost } = SHOPS[s]
    const plot = this.world.shops[s].plot.visible
    let key = ''
    if (!this.demo && !g.over) {
      if (plot) key = `plot|${g.coins >= cost}`
      else if (w.running >= 0) key = `run|${Math.floor((w.running / w.time) * 24)}`
      else if (w.built && g.store[from]) key = `go|${Math.min(g.batch(s), g.store[from])}`
    }
    b.sprite.visible = !!key
    if (!key) return
    const bounce = key[0] === 'g' || key === 'plot|true' ? Math.abs(Math.sin(this.clock * 3.2)) * 0.22 : 0
    b.sprite.position.y = (plot ? 2.6 : this.world.shops[s].badge.y) + bounce
    const d = this.camera.position.distanceTo(b.sprite.position)
    b.sprite.scale.setScalar(Math.max(1.35, d * 0.062))
    if (key === b.key) return
    b.key = key
    const c = b.cv.getContext('2d')!
    c.clearRect(0, 0, 192, 192)
    c.beginPath()
    c.arc(96, 96, 78, 0, Math.PI * 2)
    c.fillStyle = plot ? 'rgba(70,48,22,.93)' : key[0] === 'g' ? '#3f7a24' : 'rgba(30,26,18,.9)'
    c.fill()
    c.lineWidth = 11
    c.strokeStyle = 'rgba(255,255,255,.35)'
    c.stroke()
    if (key[0] === 'r') {
      c.beginPath()
      c.arc(96, 96, 78, -Math.PI / 2, -Math.PI / 2 + (w.running / w.time) * Math.PI * 2)
      c.strokeStyle = '#ffd04a'
      c.stroke()
    }
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = '#fff'
    const write = (t: string, size: number, y: number) => {
      c.font = `800 ${size}px system-ui, sans-serif`
      c.fillText(t, 96, y)
    }
    if (plot) {
      write('🔨', 58, 74)
      c.fillStyle = key === 'plot|true' ? '#ffe08a' : '#e9b7a3'
      write(String(cost), 44, 132)
    } else {
      write(GOODS[to].icon, 72, key[0] === 'g' ? 84 : 102)
      if (key[0] === 'g') write(`×${key.slice(3)}`, 38, 140)
    }
    b.sprite.material.map!.needsUpdate = true
  }

  // ---- animals -------------------------------------------------------------------

  private birds() {
    // Three kinds of feathers: the photographed brown hen, a pale one and a dark one.
    let src: THREE.MeshStandardMaterial | null = null
    this.assets.models.hen.scene.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined
      if (m?.map) src = m
    })
    const hen = src as THREE.MeshStandardMaterial | null
    if (hen) this.henMats = [hen, this.dye(hen, 'white'), this.dye(hen, 'dark')]
    const g = this.assets.models.rooster
    const cock = skinned(g, 0.82 / 11.94, this.world.weather)
    cock.root.position.set(-2.7, 0, FZ0 - 1.1)
    cock.root.rotation.y = 0.5
    this.scene.add(cock.root)
    const mixer = new THREE.AnimationMixer(cock.inner)
    const clip = (n: string) => THREE.AnimationClip.findByName(g.animations, n)!
    const idle = mixer.clipAction(clip('Idle1'))
    const crow = mixer.clipAction(clip('Screaming'))
    const peck = mixer.clipAction(clip('Pecking.001') ?? clip('Idle1'))
    idle.play()
    const act = (a: THREE.AnimationAction, times: number) => {
      if (a === idle) return
      a.reset().setLoop(THREE.LoopRepeat, times).fadeIn(0.2).play()
      idle.fadeOut(0.2)
    }
    let n = 0
    mixer.addEventListener('loop', (e) => {
      if (e.action !== idle || ++n % 4) return
      if (n % 24) act(peck, 2)
      else {
        act(crow, 1)
        if (!this.demo) this.sound?.play('crow', 0.3, -0.2)
      }
    })
    mixer.addEventListener('finished', () => idle.reset().fadeIn(0.3).play())
    this.rooster = { mixer, crow: () => act(crow, 1) }
  }

  private henView(): HenView {
    const g = this.assets.models.hen
    const size = HEN_SIZE * rnd(0.94, 1.06)
    const { root, inner } = skinned(g, size, this.world.weather, this.henMats[this.hens++ % this.henMats.length])
    const mixer = new THREE.AnimationMixer(inner)
    const act = (n: string) => mixer.clipAction(THREE.AnimationClip.findByName(g.animations, n)!)
    const moves = { Idle1: act('Idle1'), Walk: act('Walk'), Eating: act('Eating') }
    moves.Idle1.play()
    mixer.update(rnd(0, 3))
    this.scene.add(root)
    return { root, mixer, moves, now: 'Idle1', size }
  }
  private play(c: HenView, m: Move, rate = 1) {
    c.moves[m].timeScale = rate
    if (c.now === m) return
    c.moves[m].reset().fadeIn(0.18).play()
    c.moves[c.now].fadeOut(0.18)
    c.now = m
  }
  private animalView(a: Animal) {
    const bubble = this.textSprite('!', '#c2410c', '#fff')
    bubble.scale.set(0.8, 0.4, 1)
    bubble.visible = false
    this.scene.add(bubble)
    let v: AnimalView
    if (a.kind === 'hen') {
      const hen = this.henView()
      v = { root: hen.root, hen, size: hen.size, bubble, tall: 1.15 }
    } else {
      const size = SIZE[a.kind] * rnd(0.94, 1.05)
      const walker = new Walker(this.assets.models[a.kind], a.kind, size, this.world.weather)
      this.scene.add(walker.root)
      v = { root: walker.root, walker, size, bubble, tall: a.kind === 'cow' ? 2.1 : a.kind === 'pig' ? 1.35 : 1.6 }
    }
    this.animals.set(a.id, v)
    return v
  }
  private updateAnimals(dt: number) {
    const alive = new Set<number>()
    for (const a of this.game.animals) {
      alive.add(a.id)
      const v = this.animals.get(a.id) ?? this.animalView(a)
      v.root.position.set(a.x, a.y, a.z)
      v.root.rotation.y = a.yaw
      const lay = a.state === 'lay' ? Math.sin(Math.min(1, a.t / 1.1) * Math.PI) : 0
      if (v.hen) {
        const h = v.hen
        if (a.state === 'drop') this.play(h, 'Walk', 3)
        else if (a.state === 'eat') this.play(h, 'Eating', 1.5)
        else if (a.speed > 0.05) this.play(h, 'Walk', Math.max(1.2, a.speed * 3))
        else this.play(h, 'Idle1', lay ? 1.6 : 1)
        h.mixer.update(dt)
        v.root.scale.set(v.size * (1 + lay * 0.08), v.size * (1 - lay * 0.24), v.size * (1 + lay * 0.06))
      } else {
        const eating = a.state === 'eat'
        // Now and then an animal that is standing still nibbles at the lawn.
        const idle = a.speed < 0.05 && a.state === 'wander' && Math.sin(this.clock * 0.3 + a.id) > 0.2
        v.walker!.update(dt, a.speed, eating || idle ? 1 : 0, eating || idle ? 1 : 0)
        v.root.scale.set(v.size * (1 + lay * 0.03), v.size * (1 - lay * 0.05), v.size)
      }
      v.bubble.visible = a.hungry > 0 && a.state !== 'leave' && !this.demo
      if (v.bubble.visible) v.bubble.position.set(a.x, v.tall + Math.sin(this.clock * 5) * 0.05, a.z)
    }
    for (const [id, v] of this.animals) if (!alive.has(id)) {
      this.scene.remove(v.root, v.bubble)
      this.animals.delete(id)
    }
    for (const f of this.game.foxes) {
      const v = this.foxes.get(f.id) ?? this.foxView(f)
      v.w.root.position.set(f.x, f.y, f.z)
      v.w.root.rotation.y = f.yaw
      v.w.update(dt, f.speed, f.stun > 0 ? 0.8 : f.state === 'hunt' && f.kind !== 'fox' && f.speed < 0.05 ? 1 : 0.25)
      const caged = f.state === 'caged'
      v.ring.visible = f.state === 'hunt' || f.hen || !!f.loot || caged
      if (caged !== !!v.cage) {
        if (v.cage) this.scene.remove(v.cage)
        v.cage = caged ? makeCage(this.tech.mats) : null
        if (v.cage) {
          v.cage.scale.setScalar(f.kind === 'boar' ? 1.75 : f.kind === 'fox' ? 1.55 : 1.05)
          this.scene.add(v.cage)
        }
        ;(v.ring.material as THREE.MeshBasicMaterial).color.set(caged ? '#ffd45e' : '#ff6a3c')
      }
      // The cage shakes when the animal is about to get out.
      v.cage?.position.set(f.x + (f.t < 8 ? Math.sin(this.clock * 40) * 0.025 : 0), 0, f.z)
      if (f.loot && !v.loot) {
        v.loot = this.goodMesh(f.loot)
        v.loot.position.y = -0.35
        v.loot.scale.multiplyScalar(1 / v.w.root.scale.x)
        v.w.root.add(v.loot)
      } else if (!f.loot && v.loot) {
        v.w.root.remove(v.loot)
        v.loot = null
      }
      v.ring.scale.setScalar(1 + Math.sin(this.clock * 8) * 0.12)
      if (f.hen && !v.hen) v.hen = this.henView()
      if (!f.hen && v.hen) {
        this.scene.remove(v.hen.root)
        v.hen = null
      }
      if (v.hen) {
        v.hen.root.position.set(f.x + Math.sin(f.yaw) * 0.75, 0.2, f.z + Math.cos(f.yaw) * 0.75)
        v.hen.root.rotation.set(0, f.yaw + 1.5, 0.9)
        this.play(v.hen, 'Walk', 4)
        v.hen.mixer.update(dt)
      }
    }
    const d = this.game.dog
    if (d && this.dog) {
      this.dog.root.position.set(d.x, 0, d.z)
      this.dog.root.rotation.y = d.yaw
      this.dog.update(dt, d.speed, 0)
    }
  }
  private foxView(f: Fox) {
    const w = visitor(f.kind, this.assets, this.world.weather)
    // Rings and targets keep their size whatever the animal's scale.
    const s = 1 / w.root.scale.x
    const hit = new THREE.Mesh(new THREE.SphereGeometry(s, 8, 6), new THREE.MeshBasicMaterial({ visible: false }))
    hit.position.y = 0.4
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.72 * s, 0.84 * s, 40), new THREE.MeshBasicMaterial({ color: '#ff6a3c', transparent: true, opacity: 0.9, depthWrite: false, depthTest: false, toneMapped: false }))
    ring.rotation.x = -Math.PI / 2
    ring.position.y = 0.05
    w.root.add(hit, ring)
    this.scene.add(w.root)
    const v: FoxView = { w, hit, ring, hen: null, loot: null, cage: null }
    this.foxes.set(f.id, v)
    return v
  }

  // ---- goods ---------------------------------------------------------------------

  private eggGeo = new THREE.SphereGeometry(0.115, 20, 16).scale(1, 1.28, 1)
  private eggMats: THREE.Material[] = []
  private ringGeo = new THREE.RingGeometry(0.27, 0.33, 36)
  private hitGeo = new THREE.SphereGeometry(0.5, 8, 6)
  private goodGeo = new Map<Good, [THREE.BufferGeometry, THREE.Material][]>()

  private goodMesh(good: Good) {
    const g = new THREE.Group()
    if (good === 'egg') {
      if (!this.eggMats.length) this.eggMats = ['#e3b98f', '#f3e6d3', '#d9a77c'].map((color) => weather(new THREE.MeshStandardMaterial({ color, roughness: 0.42 }), this.world.weather))
      const e = new THREE.Mesh(this.eggGeo, this.eggMats[Math.floor(Math.random() * 3)])
      e.position.y = 0.13
      e.rotation.z = 1.15
      g.add(e)
      g.scale.setScalar(1.15)
    } else {
      let p = this.goodGeo.get(good)
      if (!p) {
        p = good === 'truffle' || good === 'pie' ? this.homemade(good) : parts(this.assets.models.factories, good, true).map(([geo, m]) => [geo, weather(m, this.world.weather)])
        this.goodGeo.set(good, p)
      }
      for (const [geo, m] of p) g.add(new THREE.Mesh(geo, m))
      g.scale.setScalar(1.25)
    }
    for (const c of g.children) c.castShadow = c.receiveShadow = true
    return g
  }
  /** Goods without a model of their own are shaped here. */
  private homemade(good: 'truffle' | 'pie'): [THREE.BufferGeometry, THREE.Material][] {
    const std = (color: string, roughness: number) => weather(new THREE.MeshStandardMaterial({ color, roughness }), this.world.weather)
    if (good === 'truffle') {
      // A few knobbly dark lumps.
      const lump = (r: number, x: number, z: number) => {
        const g = new THREE.SphereGeometry(r, 26, 20)
        const p = g.attributes.position
        const v = new THREE.Vector3()
        for (let i = 0; i < p.count; i++) {
          v.fromBufferAttribute(p, i).divideScalar(r)
          const k = 1 + 0.09 * Math.sin(v.x * 5 + x * 9) * Math.cos(v.z * 6) + 0.07 * Math.sin(v.x * 17 + v.y * 7) * Math.sin(v.z * 16 + v.y * 13)
          p.setXYZ(i, v.x * r * k + x, v.y * r * k * 0.82 + r * 0.78, v.z * r * k + z)
        }
        g.computeVertexNormals()
        return g
      }
      // One is cut in half to show the pale marbled inside.
      const cv = document.createElement('canvas')
      cv.width = cv.height = 128
      const c = cv.getContext('2d')!
      c.fillStyle = '#d9bd92'
      c.fillRect(0, 0, 128, 128)
      c.strokeStyle = '#7a5636'
      for (let i = 0; i < 26; i++) {
        c.lineWidth = 1.5 + (i % 4)
        c.beginPath()
        c.moveTo((i * 37) % 128, (i * 53) % 128)
        c.bezierCurveTo((i * 71) % 128, (i * 29) % 128, (i * 19) % 128, (i * 83) % 128, (i * 97) % 128, (i * 61) % 128)
        c.stroke()
      }
      const map = new THREE.CanvasTexture(cv)
      map.colorSpace = THREE.SRGBColorSpace
      const inside = weather(new THREE.MeshStandardMaterial({ map, roughness: 0.8 }), this.world.weather)
      const m = std('#2a211d', 0.85)
      const cut = (g: THREE.BufferGeometry) => g.rotateX(0.95).rotateY(0.3).translate(0.17, 0.13, 0.2)
      return [
        [lump(0.17, -0.06, -0.04), m], [lump(0.11, -0.2, 0.16), m],
        [cut(new THREE.SphereGeometry(0.16, 24, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2)), m],
        [cut(new THREE.CircleGeometry(0.16, 28).rotateX(-Math.PI / 2)), inside],
      ]
    }
    const crust = std('#c98a45', 0.7)
    const strip = (x: number, turn: number) => new THREE.TorusGeometry(Math.sqrt(0.3 * 0.3 - x * x), 0.022, 6, 20, Math.PI).scale(1, 0.34, 1.6).translate(0, 0.15, x).rotateY(turn)
    const rows = [-0.17, 0, 0.17].flatMap((x) => [strip(x, 0.4), strip(x, 0.4 + Math.PI / 2)])
    return [
      [new THREE.CylinderGeometry(0.33, 0.26, 0.15, 32).translate(0, 0.075, 0), std('#b9793a', 0.75)],
      [new THREE.TorusGeometry(0.315, 0.04, 8, 36).rotateX(Math.PI / 2).translate(0, 0.155, 0), crust],
      [new THREE.SphereGeometry(0.29, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.26, 1).translate(0, 0.15, 0), std('#5b3317', 0.45)],
      ...rows.map((g) => [g, crust] as [THREE.BufferGeometry, THREE.Material]),
    ]
  }
  private itemView(it: Item) {
    const mesh = new THREE.Group()
    const body = this.goodMesh(it.good)
    const ring = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color: '#ffd45e', transparent: true, opacity: 0.95, depthWrite: false, toneMapped: false }))
    ring.rotation.x = -Math.PI / 2
    // Above the grass, so it is easy to spot.
    ring.position.y = it.from === 'animal' ? 0.2 : 0.05
    body.position.y = it.from === 'animal' ? 0.1 : 0
    const hit = new THREE.Mesh(this.hitGeo, new THREE.MeshBasicMaterial({ visible: false }))
    hit.position.y = 0.2
    mesh.add(body, ring, hit)
    mesh.position.set(it.x, 0, it.z)
    mesh.rotation.y = rnd(0, 6)
    this.scene.add(mesh)
    this.items.set(it.id, { mesh, hit, ring, body, born: this.clock })
  }
  private updateItems() {
    for (const it of this.game.items) {
      const v = this.items.get(it.id)
      if (!v) continue
      const k = Math.min(1, (this.clock - v.born) * 3)
      v.mesh.scale.setScalar(Math.max(0.01, back(k)))
      v.ring.scale.setScalar(1 + Math.sin(this.clock * 4 + it.id) * 0.1)
      // About to spoil: blinks.
      v.body.visible = it.age < LIFE - 9 || Math.sin(this.clock * 11) > -0.3
    }
  }
  private flyToStore(it: Item) {
    const v = this.items.get(it.id)
    if (!v) return
    this.items.delete(it.id)
    v.ring.visible = false
    v.body.visible = true
    const from = v.mesh.position.clone()
    const high = 2 + from.distanceTo(STORE_DOOR) * 0.12
    this.addFx(v.mesh, 0.8, (k) => {
      v.mesh.position.lerpVectors(from, STORE_DOOR, inOut(k))
      v.mesh.position.y = STORE_DOOR.y * k + Math.sin(k * Math.PI) * high
      v.mesh.rotation.y = k * 7
    }, () => {
      this.updateStock()
      this.floatText(`+1 ${GOODS[it.good].icon}`, STORE_DOOR, '#ffffff')
    })
  }

  // ---- what happened in the rules engine -------------------------------------------

  private pan(x: number) {
    return THREE.MathUtils.clamp((x - this.controls.target.x) / 16, -1, 1)
  }
  private flush() {
    const list = this.game.events
    this.game.events = []
    for (const e of list) this.show(e)
    if (list.length && !this.demo) this.emit(true)
  }
  private voice(k: Kind, x: number, vol = 0.5) {
    if (this.demo) return
    if (k === 'hen') this.sound?.play((['cluck1', 'cluck2', 'cluck3'] as const)[Math.floor(Math.random() * 3)], vol * 0.7, this.pan(x), 1, 0.4)
    else this.sound?.play(k === 'cow' ? 'moo' : k === 'pig' ? 'pig' : 'baa', vol, this.pan(x), k === 'cow' ? 0.82 : 1, 1.2)
  }
  private show(e: FarmEvent) {
    const s = this.demo ? null : this.sound
    switch (e.type) {
      case 'water':
        this.bucketAnim = 1
        this.splash(new THREE.Vector3(e.cell.x, 0, e.cell.z))
        s?.play('splash2', 0.8, this.pan(e.cell.x))
        break
      case 'item': {
        this.itemView(e.item)
        const k = (Object.keys(ANIMALS) as Kind[]).find((q) => ANIMALS[q].gives === e.item.good)
        s?.play('pop', 0.5, this.pan(e.item.x))
        if (e.item.from === 'animal' && k) this.voice(k, e.item.x, 0.4)
        break
      }
      case 'gone': {
        const v = this.items.get(e.item.id)
        if (v) this.scene.remove(v.mesh)
        this.items.delete(e.item.id)
        break
      }
      case 'collect':
        this.flyToStore(e.item)
        s?.play('coin', 0.45, this.pan(e.item.x), e.byDog ? 0.8 : 1.15)
        break
      case 'buy':
        this.voice(e.animal.kind, e.animal.x, 0.7)
        break
      case 'land':
        this.dust(new THREE.Vector3(e.animal.x, 0, e.animal.z), e.animal.kind === 'hen' ? 7 : 12)
        break
      case 'hungry':
        this.voice(e.animal.kind, e.animal.x, 0.6)
        break
      case 'left':
        this.onToast(`A hungry ${ANIMALS[e.animal.kind].name} walked off! Water more grass 💧`)
        this.voice(e.animal.kind, e.animal.x, 0.8)
        break
      case 'build': {
        const v = this.world.shops[e.shop]
        v.plot.visible = false
        v.group.visible = true
        this.tech.equip(this.game)
        s?.play('hammer', 0.9, this.pan(v.badge.x))
        this.dust(new THREE.Vector3(v.badge.x, 0, v.badge.z), 18)
        this.fx.push({ obj: new THREE.Object3D(), t: 0, life: 0.9, update: (k) => v.group.scale.set(1, Math.max(0.02, back(k)), 1) })
        break
      }
      case 'work':
        s?.play('door', 0.5, this.pan(LAYOUT[e.shop].x))
        this.updateStock()
        break
      case 'made':
        s?.play('hammer', 0.25, this.pan(LAYOUT[e.shop].x), 1.4)
        this.dust(new THREE.Vector3(LAYOUT[e.shop].pad.x, 0, LAYOUT[e.shop].pad.z), 6)
        break
      case 'depart':
        s?.play('start', 0.6, 0.6)
        s?.play('drive', 0.4, 0.8, 0.8)
        this.updateStock()
        break
      case 'paid':
        this.coinBurst(TRUCK_HOME, Math.min(22, 6 + Math.round(e.coins / 25)))
        this.floatText(`+${e.coins} 🪙`, TRUCK_HOME)
        s?.play('coins', 0.8, 0.5)
        s?.play('horn', 0.12, 0.6)
        break
      case 'fox':
        this.onToast(`${WILD[e.fox.kind].icon} A ${WILD[e.fox.kind].name} ${WILD[e.fox.kind].does}! Tap it until it is caged.`)
        if (e.fox.kind === 'raven') s?.play('raven', 0.7, this.pan(e.fox.x))
        else if (e.fox.kind === 'boar') s?.play('pig', 0.8, this.pan(e.fox.x), 0.65)
        else s?.play('growl', e.fox.kind === 'fox' ? 0.7 : 0.25, this.pan(e.fox.x), e.fox.kind === 'fox' ? 1.3 : 2)
        break
      case 'foxhit':
        this.dust(new THREE.Vector3(e.fox.x, 0, e.fox.z), 5)
        s?.play('yelp', 0.5, this.pan(e.fox.x))
        break
      case 'foxaway':
        this.floatText('Shoo!', new THREE.Vector3(e.fox.x, 0.4, e.fox.z), '#ffffff')
        break
      case 'foxgrab':
        if (e.fox.loot) this.onToast(`🐦‍⬛ The raven took ${GOODS[e.fox.loot].icon}! Tap it to get it back.`)
        else {
          this.onToast('🦊 It has a hen! Tap the fox quickly to save her.')
          this.voice('hen', e.fox.x, 1)
        }
        break
      case 'foxdrop':
        this.floatText('Saved!', new THREE.Vector3(e.fox.x, 0.4, e.fox.z), '#c9f2a5')
        this.voice('hen', e.fox.x, 1)
        break
      case 'caged':
        this.dust(new THREE.Vector3(e.fox.x, 0, e.fox.z), 12)
        this.floatText('Caught!', new THREE.Vector3(e.fox.x, 0.6, e.fox.z), '#c9f2a5')
        s?.play('door', 0.8, this.pan(e.fox.x), 1.2)
        if (this.game.caught === 1) this.onToast('Caught! Tap the cage to carry it to the store, then sell it from the truck.')
        break
      case 'loose':
        this.onToast(`The ${WILD[e.fox.kind].name} got out of the cage and ran off.`)
        s?.play('door', 0.6, this.pan(e.fox.x), 0.8)
        break
      case 'penned': {
        const v = this.foxes.get(e.fox.id)
        this.foxes.delete(e.fox.id)
        if (!v) break
        // Animal and cage fly over together.
        const both = new THREE.Group()
        both.position.set(e.fox.x, 0, e.fox.z)
        v.ring.visible = false
        v.w.root.position.set(0, 0, 0)
        both.add(v.w.root)
        if (v.cage) {
          v.cage.position.set(0, 0, 0)
          both.add(v.cage)
        }
        const from = both.position.clone()
        this.addFx(both, 1, (k) => {
          both.position.lerpVectors(from, STORE_DOOR, inOut(k))
          both.position.y = Math.sin(k * Math.PI) * 3
          both.scale.setScalar(1 - k * 0.45)
        }, () => this.floatText(`+1 ${WILD[e.fox.kind].icon}`, STORE_DOOR, '#ffffff'))
        s?.play('coin', 0.5, this.pan(e.fox.x))
        break
      }
      case 'sprinkle':
        this.splash(new THREE.Vector3(e.cell.x, 0, e.cell.z), this.tech.headFor(e.cell.x, e.cell.z), 34)
        s?.play('splash1', 0.22, this.pan(e.cell.x), 1.3, 2)
        break
      case 'belt':
        this.tech.ride(e.shop, e.good, e.n, e.home, () => {
          if (e.home) this.floatText(`+${e.n} ${GOODS[e.good].icon}`, STORE_DOOR, '#ffffff')
        })
        this.updateStock()
        break
      case 'machine':
        this.equip()
        this.onToast(`${UPGRADES[e.machine].icon} ${UPGRADES[e.machine].name} at work until the end of the day.`)
        s?.play('start', 0.5)
        break
      case 'sold':
        this.dust(new THREE.Vector3(e.animal.x, 0, e.animal.z), 10)
        this.voice(e.animal.kind, e.animal.x, 0.6)
        break
      case 'foxgone': {
        const v = this.foxes.get(e.fox.id)
        if (v) this.scene.remove(v.w.root)
        if (v?.cage) this.scene.remove(v.cage)
        if (v?.hen) {
          this.scene.remove(v.hen.root)
          this.onToast('The fox got away with a hen.')
        }
        this.foxes.delete(e.fox.id)
        break
      }
      case 'order':
        this.onToast(`📜 ${e.order.who} would like ${e.order.wants.map(([g, n]) => `${n} ${GOODS[g].icon}`).join(' and ')}. Tap the store.`)
        s?.play('bell', 0.4, 0.5)
        break
      case 'orderdone':
        this.floatText(`+${e.order.pay} 🪙`, STORE_DOOR)
        this.coinBurst(STORE_DOOR, 10)
        this.updateStock()
        s?.play('coins', 0.7, 0.5)
        break
      case 'ordergone':
        this.onToast(`${e.order.who} could not wait any longer.`)
        break
      case 'rain':
        if (e.on) this.onToast('🌧️ Rain! The whole lawn grows by itself.')
        break
      case 'wanted':
        if (this.game.time > 1) this.onToast(`📈 The market now pays half as much again for ${GOODS[e.good].many} ${GOODS[e.good].icon}`)
        break
      case 'shelf':
        this.floatText('+15 📦', STORE_DOOR, '#ffffff')
        this.updateStock()
        s?.play('hammer', 0.7, 0.5)
        break
      case 'bark':
        s?.play('bark', 0.7, this.pan(this.game.dog?.x ?? 0))
        break
      case 'say':
        this.onToast(e.text)
        break
      case 'end':
        this.hover.visible = false
        this.onEnd(e.won)
    }
  }

  // ---- effects ---------------------------------------------------------------------

  private textSprite(text: string, bg: string | null, fg: string) {
    const cv = document.createElement('canvas')
    cv.width = 256
    cv.height = 128
    const c = cv.getContext('2d')!
    if (bg) {
      c.fillStyle = bg
      c.beginPath()
      c.arc(128, 64, 54, 0, Math.PI * 2)
      c.fill()
      c.strokeStyle = '#fff'
      c.lineWidth = 8
      c.stroke()
    }
    c.font = 'bold 66px "Baloo 2", system-ui, sans-serif'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    if (!bg) {
      c.lineWidth = 9
      c.strokeStyle = 'rgba(30,18,6,.7)'
      c.strokeText(text, 128, 70)
    }
    c.fillStyle = fg
    c.fillText(text, 128, 70)
    const tex = new THREE.CanvasTexture(cv)
    tex.colorSpace = THREE.SRGBColorSpace
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, toneMapped: false, fog: false }))
    sp.renderOrder = 10
    return sp
  }

  private floatText(text: string, at: THREE.Vector3, color = '#ffe08a') {
    const sp = this.textSprite(text, null, color)
    const y = at.y + 1
    sp.position.set(at.x, y, at.z)
    this.addFx(sp, 1.4, (k) => {
      sp.position.y = y + ease(k) * 1.3
      sp.material.opacity = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3
      sp.scale.set(1.7, 0.85, 1)
    })
  }

  private addFx(obj: THREE.Object3D, life: number, update: Fx['update'], done?: () => void) {
    this.scene.add(obj)
    this.fx.push({ obj, t: 0, life, update, done })
    update(0, 0)
  }

  /** One soft puff that grows, drifts with the wind and fades. */
  private puff(at: THREE.Vector3, color: string, o: { size: number; grow: number; life: number; alpha: number; v: THREE.Vector3 }) {
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.soft, color, transparent: true, depthWrite: false, opacity: 0, rotation: rnd(0, 6) }))
    m.position.copy(at)
    this.addFx(m, o.life, (k, dt) => {
      m.position.addScaledVector(o.v, dt)
      m.position.x += k * dt * 0.5
      m.scale.setScalar(o.size + o.grow * ease(k))
      m.material.opacity = o.alpha * Math.min(1, k * 6) * (1 - k)
    })
  }
  private dust(at: THREE.Vector3, n: number, color = '#b59468') {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rnd(0, 0.5)
      this.puff(at.clone().setY(0.12), color, { size: 0.2, grow: 0.75, life: rnd(0.7, 1.1), alpha: 0.55, v: new THREE.Vector3(Math.cos(a) * 0.7, rnd(0.15, 0.5), Math.sin(a) * 0.7) })
    }
  }

  private dropGeo = new THREE.SphereGeometry(0.045, 8, 6)
  private dropMat = new THREE.MeshStandardMaterial({ color: '#cfe8f2', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.75 })
  /** Water flies from the well in a stream and rains down on the lawn. */
  private splash(at: THREE.Vector3, from = WELL.clone().setY(1.3), n = 60) {
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(this.dropGeo, this.dropMat)
      const to = at.clone().add(new THREE.Vector3(rnd(-1.3, 1.3), 0, rnd(-1.3, 1.3)))
      const wait = i * 0.007 + rnd(0, 0.05)
      const life = 0.75 + wait
      const h = n < 60 ? rnd(0.9, 1.5) : rnd(2.4, 3.1)
      const s = rnd(0.6, 1.5)
      this.addFx(m, life, (k) => {
        const u = Math.max(0, (k * life - wait) / 0.75)
        m.visible = u > 0
        m.position.lerpVectors(from, to, u)
        m.position.y = from.y * (1 - u) + Math.sin(u * Math.PI) * h
        m.scale.set(s, s * 1.7, s)
      })
    }
  }

  private coinGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.03, 24)
  private coinMat = new THREE.MeshStandardMaterial({ color: '#e8b33a', metalness: 1, roughness: 0.28 })
  private coinBurst(at: THREE.Vector3, n: number) {
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(this.coinGeo, this.coinMat)
      m.castShadow = true
      const v = new THREE.Vector3(rnd(-1.2, 1.2), rnd(3.2, 5), rnd(-0.4, 1.4))
      m.position.copy(at).setY(1.2)
      const spin = rnd(6, 13)
      this.addFx(m, 1.25, (k, dt) => {
        v.y -= 8 * dt
        m.position.addScaledVector(v, dt)
        if (m.position.y < 0.1) {
          m.position.y = 0.1
          v.y *= -0.4
        }
        m.rotation.x += dt * spin
        m.rotation.z += dt * 3
        m.scale.setScalar(k < 0.75 ? 1 : Math.max(0.01, 1 - (k - 0.75) * 4))
      })
    }
  }

  // ---- input -------------------------------------------------------------------------

  private aim(e: PointerEvent): Target {
    const r = this.renderer.domElement.getBoundingClientRect()
    this.ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
    this.ray.setFromCamera(this.ptr, this.camera)
    const hit = (o: THREE.Object3D) => this.ray.intersectObject(o, false)[0]?.distance ?? Infinity
    for (const [id, v] of this.foxes) if (v.ring.visible && (hit(v.hit) < Infinity)) return { kind: 'fox', id }
    let best: Target = null
    let bd = Infinity
    for (const [id, v] of this.items) {
      // The nearest to the finger, not just the first.
      if (hit(v.hit) === Infinity) continue
      const d = this.ray.ray.distanceSqToPoint(v.mesh.position)
      if (d < bd) { bd = d; best = { kind: 'item', id } }
    }
    if (best) return best
    const p = new THREE.Vector3()
    const ground = this.ray.ray.intersectPlane(this.ground, p) ? p.distanceTo(this.ray.ray.origin) : Infinity
    // Signs first, since they hang in front of other buildings; then the nearest thing hit.
    const sign = (b: { sprite: THREE.Sprite }) => b.sprite.visible && this.ray.intersectObject(b.sprite, false).length > 0
    if (sign(this.storeBadge)) return { kind: 'store' }
    for (const s of SHOP_KEYS) if (sign(this.badges[s])) return { kind: 'shop', shop: s }
    let near = ground
    let what: Target = null
    const nearer = (box: THREE.Object3D, t: Target) => {
      const d = hit(box)
      if (d < near) { near = d; what = t }
    }
    for (const s of SHOP_KEYS) if (this.game.shops[s].built || this.world.shops[s].plot.visible) nearer(this.shopHit[s], { kind: 'shop', shop: s })
    nearer(this.truckHit, { kind: 'truck' })
    nearer(this.storeHit, { kind: 'store' })
    if (what) return what
    const c = Math.floor(p.x - FX0)
    const r2 = Math.floor(p.z - FZ0)
    if (ground < Infinity && c >= 0 && r2 >= 0 && c < FW && r2 < FH) return { kind: 'cell', i: r2 * FW + c }
    return null
  }

  private onMove = (e: PointerEvent) => {
    if (e.pointerType === 'touch' || this.demo || this.paused) return
    const t = e.buttons ? null : this.aim(e)
    this.renderer.domElement.style.cursor = t ? 'pointer' : 'grab'
    this.hover.visible = t?.kind === 'cell'
    if (t?.kind !== 'cell') return
    const c = this.game.cells[t.i]
    this.hover.position.set(c.x, 0.3, c.z)
    ;(this.hover.material as THREE.MeshBasicMaterial).color.set(this.game.water > 0 ? '#dff4ff' : '#ffb4a2')
  }
  private onLeave = () => {
    this.hover.visible = false
  }
  private onDown = (e: PointerEvent) => {
    this.glide = 0
    this.downAt = e.isPrimary ? { x: e.clientX, y: e.clientY } : null
  }
  private onUp = (e: PointerEvent) => {
    const d = this.downAt
    this.downAt = null
    if (!d || e.button || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8 || this.game.over || this.paused || this.demo) return
    const t = this.aim(e)
    const g = this.game
    if (t?.kind === 'fox') g.scare(t.id)
    else if (t?.kind === 'item') g.collect(t.id)
    else if (t?.kind === 'shop') {
      if (g.shops[t.shop].built) g.work(t.shop)
      else g.build(t.shop)
    } else if (t?.kind === 'truck') this.onMarket()
    else if (t?.kind === 'store') this.onStore()
    else if (t?.kind === 'cell') {
      if (g.thirst(t.i) < 0.6) this.onToast('There is plenty of grass here already 🌱')
      else g.pour(t.i)
    }
    this.flush()
  }

  // ---- loop ----------------------------------------------------------------------------

  private home(t: THREE.Vector3, p: THREE.Vector3) {
    const tall = this.camera.aspect < 0.8
    t.set(tall ? 0.2 : 0, 0.3, tall ? 0.6 : 1.1)
    p.copy(t).add(new THREE.Vector3(0.14, 0.62, 0.86).setLength(this.fit))
  }
  private resize(first = false) {
    const w = Math.max(1, this.host.clientWidth)
    const h = Math.max(1, this.host.clientHeight)
    this.renderer.setSize(w, h)
    const a = w / h
    this.camera.aspect = a
    this.camera.fov = a < 0.8 ? 46 : a < 1.2 ? 38 : 32
    this.camera.updateProjectionMatrix()
    // Far enough back for the working part of the farm to fill the width.
    const half = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2))
    this.fit = Math.max(a < 0.8 ? 7.7 / (half * a) : 15.4 / (half * a), 9.1 / half)
    this.controls.maxDistance = Math.max(38, this.fit * 1.25)
    if (!first) return
    this.home(this.controls.target, this.camera.position)
    this.controls.update()
  }

  private emit(force = false) {
    if (this.demo || (!force && this.clock - this.lastEmit < 0.2)) return
    this.lastEmit = this.clock
    this.onState(this.result())
  }
  result(): FarmState {
    const g = this.game
    return {
      coins: g.coins, earned: g.earned, water: g.water, maxWater: g.maxWater, store: { ...g.store }, used: g.used, capacity: g.capacity, truckSize: g.truckSize, trip: g.trip < 0 ? -1 : g.trip / g.tripTime,
      counts: Object.fromEntries(KINDS.map((k) => [k, g.count(k)])) as Record<Kind, number>,
      goods: g.goods, made: { ...g.made }, price: Object.fromEntries(GOOD_KEYS.map((k) => [k, g.price(k)])) as Record<Good, number>, wanted: g.wanted, wantedLeft: g.wantedLeft,
      orders: g.orders.map((o) => ({ ...o })), served: g.served, chased: g.chased, shelves: g.shelves, shelfPrice: g.shelfPrice, load: { ...g.load }, value: g.value, rain: g.rain > 0,
      shops: Object.fromEntries(SHOP_KEYS.map((k) => [k, g.shops[k].built ? (g.shops[k].running >= 0 ? 'busy' : 'idle') : g.level.build?.includes(k) ? 'plot' : 'none'])) as FarmState['shops'], hungry: g.animals.filter((a) => a.hungry > 0).length,
      progress: g.level.goals.map((_, i) => g.progress(i)), time: g.time, limit: g.limit, stars: g.stars, over: g.over, lost: g.lost, foxes: g.foxes.filter((f) => f.state === 'hunt' || f.hen || f.loot).map((f) => f.kind), caged: g.foxes.filter((f) => f.state === 'caged').length,
      cargo: { ...g.cargo }, pens: { ...g.pens }, worth: Object.fromEntries(BEASTS.map((b) => [b, g.worth(b)])) as Record<Beast, number>, caught: g.caught, up: { ...g.up }, hired: [...g.hired],
    }
  }

  /** The truck drives off to the right and comes back round from the left. */
  private updateTruck(dt: number) {
    const g = this.game
    if (g.trip < 0) {
      this.truck.visible = true
      this.truck.position.copy(TRUCK_HOME)
      this.truckBody.rotation.x = this.truckBody.position.y = 0
    } else {
      const was = this.truck.position.x
      const drive = Math.min(2.6, g.tripTime * 0.4)
      const k = g.trip
      const left = g.tripTime - k
      let x = 60
      if (k < drive) x = TRUCK_HOME.x + Math.pow(k / drive, 2) * 44
      else if (left < drive) x = TRUCK_HOME.x - Math.pow(left / drive, 2) * 56
      this.truck.visible = x < 55
      this.truck.position.x = x
      const v = this.truck.visible && Math.abs(x - was) < 6 ? Math.abs(x - was) : 0
      for (const w of this.wheels) w.rotation.x += v / 0.27
      this.truckBody.position.y = v > 0 ? Math.sin(k * 31) * 0.012 : 0
      this.truckBody.rotation.x = THREE.MathUtils.damp(this.truckBody.rotation.x, k < 1 ? -0.025 : left < 1 && left > 0.1 ? 0.03 : 0, 8, dt)
      if (v > 0.03 && this.frame % 2 === 0) this.puff(new THREE.Vector3(x - 1.4, 0.2, TRUCK_HOME.z + rnd(-0.6, 0.6)), '#c4a479', { size: 0.4, grow: 1.7, life: 1.4, alpha: 0.42, v: new THREE.Vector3(rnd(-0.5, 0.2), 0.5, rnd(-0.3, 0.3)) })
    }
    this.truckHit.position.copy(this.truck.position)
    this.truckHit.updateMatrixWorld()
  }

  /** Round the fields: along the road to the left, back past the wheat. */
  private updateTractor(dt: number) {
    const { x0, x1, z0, z1 } = LAYOUT.tractor
    const t = this.world.tractor
    const R = 3
    const w = x1 - x0 - 2 * R
    const h = z1 - z0 - 2 * R
    const arc = (Math.PI / 2) * R
    const lap = 2 * w + 2 * h + 4 * arc
    const v = 2.1
    this.tractorAt = (this.tractorAt + v * dt) % lap
    let s = this.tractorAt
    const at = (x: number, z: number, yaw: number) => {
      t.position.set(x, Math.sin(this.clock * 23) * 0.006, z)
      t.rotation.y = yaw
    }
    const corner = (cx: number, cz: number, a0: number, yaw: number) => {
      const a = s / R
      at(cx + Math.cos(a0 - a) * R, cz + Math.sin(a0 - a) * R, yaw + a)
    }
    // Four straights and four corners, one after the other.
    const way: [number, () => void][] = [
      [w, () => at(x1 - R - s, z0, -Math.PI / 2)], [arc, () => corner(x0 + R, z0 + R, -Math.PI / 2, -Math.PI / 2)],
      [h, () => at(x0, z0 + R + s, 0)], [arc, () => corner(x0 + R, z1 - R, Math.PI, 0)],
      [w, () => at(x0 + R + s, z1, Math.PI / 2)], [arc, () => corner(x1 - R, z1 - R, Math.PI / 2, Math.PI / 2)],
      [h, () => at(x1, z1 - R - s, Math.PI)], [arc, () => corner(x1 - R, z0 + R, 0, Math.PI)],
    ]
    for (const [len, go] of way) {
      if (s < len) {
        go()
        break
      }
      s -= len
    }
    for (const o of t.children) if (o.userData.r) o.rotation.x += (v * dt) / (o.userData.r as number)
    if (this.frame % 14 === 0) {
      const e = new THREE.Vector3(0.2, 2.05, 0.75).applyAxisAngle(new THREE.Vector3(0, 1, 0), t.rotation.y).add(t.position)
      this.puff(e, '#6f6a64', { size: 0.12, grow: 0.7, life: 1.3, alpha: 0.4, v: new THREE.Vector3(0.1, 0.8, 0) })
    }
    if (this.frame % 30 === 0 && !this.demo) this.sound?.loop('tractor', this.paused ? 0 : 0.16 * Math.max(0, 1 - t.position.distanceTo(this.controls.target) / 26))
  }

  private smokeAt = 0
  private updateShops(dt: number) {
    const smoke = this.clock - this.smokeAt > 0.42
    if (smoke) {
      this.smokeAt = this.clock
      this.puff(this.chimney.clone(), '#d6d3cd', { size: 0.25, grow: 1.6, life: 4.5, alpha: 0.35, v: new THREE.Vector3(0.28, 0.62, -0.05) })
    }
    for (const s of SHOP_KEYS) {
      const v = this.world.shops[s]
      const on = v.group.visible && (this.game.shops[s].running >= 0 || this.demo)
      // The windmill always turns a little; machines only while they work.
      this.spin[s] = THREE.MathUtils.damp(this.spin[s], on ? 1 : s === 'bakery' && v.group.visible ? 0.2 : 0, 1.6, dt)
      for (const p of v.spin) p.o.rotation[p.axis] += p.speed * this.spin[s] * dt
      if (on && smoke) this.puff(v.chimney.clone(), s === 'dairy' ? '#f2f2ee' : '#b9b3aa', { size: 0.22, grow: s === 'dairy' ? 1 : 1.9, life: s === 'dairy' ? 2 : 4, alpha: 0.5, v: new THREE.Vector3(0.3, 0.8, -0.05) })
      this.updateBadge(s)
      if (this.frame % 20 === 0) if (s !== 'kitchen') this.sound?.loop(s === 'bakery' ? 'mill' : s, on && !this.demo && !this.paused ? 0.22 : 0)
    }
  }
  /** Puts on the stand what is in the store. */
  private updateStock() {
    const st = this.game.store
    for (const g of GOOD_KEYS) for (const m of this.stock[g]) m.count = Math.min(6, st[g])
    const rows: Good[][] = [['egg', 'wool', 'milk', 'truffle'], ['cake', 'cloth', 'cheese', 'pie']]
    const key = GOOD_KEYS.map((g) => st[g]).join()
    if (key === this.signs.key) return
    this.signs.key = key
    const c = this.signs.cv.getContext('2d')!
    c.clearRect(0, 0, 1024, 256)
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = '800 74px system-ui, sans-serif'
    rows.forEach((r, y) => r.forEach((g, x) => {
      c.fillStyle = st[g] ? '#fff3d2' : 'rgba(214,190,140,.55)'
      c.beginPath()
      c.roundRect(x * 256 + 18, y * 128 + 14, 220, 100, 18)
      c.fill()
      c.fillStyle = '#3c2710'
      c.fillText(`${GOODS[g].icon} ${st[g]}`, x * 256 + 128, y * 128 + 68)
    }))
    this.signs.map.needsUpdate = true
  }

  private loop = (now: number) => {
    this.raf = requestAnimationFrame(this.loop)
    const real = Math.min(0.05, Math.max(0, (now - this.last) / 1000))
    this.adapt(now - this.last)
    this.last = now
    this.frame++
    if (!this.paused) {
      const g = this.game
      const dt = g.over ? real : real * (this.demo ? 1 : this.speed)
      this.clock += dt
      // Fast-forward in small steps, so nothing skips.
      const n = Math.ceil(dt / 0.05)
      for (let i = 0; i < n; i++) g.step(dt / n)
      if (this.demo) this.tend()
      this.flush()
      this.grass.update(g.cells)
      const wet = this.world.wet.image.data as Uint8Array
      g.cells.forEach((c, i) => {
        wet[i * 4] = Math.round(255 * Math.min(1, c.wet * 1.3))
        wet[i * 4 + 1] = Math.round(255 * Math.min(1, c.amount))
      })
      this.world.wet.needsUpdate = true
      this.updateAnimals(dt)
      this.updateItems()
      this.updateTruck(dt)
      this.updateTractor(real)
      this.updateShops(dt)
      this.tech.update(g, dt, this.clock)
      this.updateStoreBadge()
      this.updateRain(dt)
      this.world.update((now / 1000) % 5000)
      this.wild.update(real, this.clock)
      this.rooster.mixer.update(real)
      if (this.bucketAnim > 0) {
        this.bucketAnim = Math.max(0, this.bucketAnim - real * 1.1)
        this.hangBucket(Math.sin(this.bucketAnim * Math.PI))
      }
      for (let i = this.fx.length - 1; i >= 0; i--) {
        const f = this.fx[i]
        f.t += dt
        const k = Math.min(1, f.t / f.life)
        f.update(k, dt)
        if (k < 1) continue
        this.scene.remove(f.obj)
        f.done?.()
        if (f.obj instanceof THREE.Sprite) {
          if (f.obj.material.map !== this.soft) f.obj.material.map?.dispose()
          f.obj.material.dispose()
        }
        this.fx.splice(i, 1)
      }
    }
    if (this.demo) this.drift(now / 1000)
    else if (this.glide > 0) {
      this.glide = Math.max(0, this.glide - real / 1.6)
      const [t, p] = [new THREE.Vector3(), new THREE.Vector3()]
      this.home(t, p)
      const k = inOut(1 - this.glide)
      this.controls.target.lerpVectors(this.fromT, t, k)
      this.camera.position.lerpVectors(this.from, p, k)
    }
    this.controls.update()
    if (!this.demo) this.keepInside()
    // Shadows are the costly part: refresh them less often on weaker devices.
    this.renderer.shadowMap.needsUpdate = this.frame % (this.quality === 'high' ? 1 : 2) === 0 || this.frame < 3
    this.renderer.render(this.scene, this.camera)
    this.emit()
  }
  private chimney = new THREE.Vector3(1.5, 5.2, -0.55).applyMatrix4(place(LAYOUT.house.x, 0, LAYOUT.house.z, LAYOUT.house.ry))

  /** Looks after the farm while the menu is open. */
  private tend() {
    const g = this.game
    if (this.frame % 90 === 0) {
      const p = onLawn()
      const i = Math.floor(p.z - FZ0) * FW + Math.floor(p.x - FX0)
      if (g.thirst(i) > 1) {
        g.water = 5
        g.pour(i)
        g.events.length = 0
      }
    }
    for (const it of [...g.items]) if (it.age > 12) g.collect(it.id)
    if (g.used > 40) for (const k of Object.keys(g.store) as Good[]) g.store[k] = 0
  }
  private drift(t: number) {
    const a = Math.sin(t * 0.05) * 0.75
    const d = this.fit * (0.62 + 0.1 * Math.sin(t * 0.037))
    this.controls.target.set(Math.sin(t * 0.031) * 4, 0.8, -1)
    this.camera.position.set(this.controls.target.x + Math.sin(a) * d * 0.9, 1 + d * 0.36, -1 + Math.cos(a) * d * 0.9)
  }

  /** Moving the view stops at the edge of the farm, so there is always land to look at. */
  private keepInside() {
    const t = this.controls.target
    const x = THREE.MathUtils.clamp(t.x, -15, 13)
    const z = THREE.MathUtils.clamp(t.z, -10, 8)
    this.camera.position.x += x - t.x
    this.camera.position.z += z - t.z
    this.camera.position.y += 0.3 - t.y
    t.set(x, 0.3, z)
  }

  /** On "Auto", draw fewer pixels when the device cannot keep up. */
  private adapt(ms: number) {
    if (!this.auto || this.paused || ms > 1000) return
    this.slow.frames++
    this.slow.ms += ms
    if (this.slow.frames < 60) return
    const avg = this.slow.ms / this.slow.frames
    this.slow = { frames: 0, ms: 0 }
    if (avg > 30 && this.pixels > 0.7) {
      this.pixels = Math.max(0.7, this.pixels * 0.82)
      this.renderer.setPixelRatio(this.pixels)
    }
  }

  dispose() {
    this.dead = true
    cancelAnimationFrame(this.raf)
    this.ro.disconnect()
    this.controls.dispose()
    const el = this.renderer.domElement
    el.removeEventListener('pointermove', this.onMove)
    el.removeEventListener('pointerdown', this.onDown)
    el.removeEventListener('pointerup', this.onUp)
    el.removeEventListener('pointerleave', this.onLeave)
    this.scene.traverse((o) => {
      const mesh = o as THREE.Mesh
      mesh.geometry?.dispose()
      for (const m of [mesh.material].flat() as (THREE.MeshStandardMaterial | undefined)[]) {
        m?.map?.dispose()
        m?.normalMap?.dispose()
        m?.dispose()
      }
    })
    this.world?.sun.shadow.map?.dispose()
    this.assets?.hdr.dispose()
    if (this.assets) Object.values(this.assets.tex).forEach((t) => t.dispose())
    this.renderer.dispose()
    el.remove()
  }
}
