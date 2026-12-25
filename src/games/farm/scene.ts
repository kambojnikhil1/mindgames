// "Mind your Farm": runs the farm simulation and draws it. Water from the well grows grass,
// hens eat grass and lay eggs, eggs go to the store, the truck sells them.
// The land, village and weather are in world.ts, positions in layout.ts.
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { FH, FW, FX0, FZ0, LAYOUT, type Quality } from './layout'
import { buildWorld, loadAssets, parts, place, plantCards, plantDepth, plantMaterial, rng, weather, type Assets, type Gltf, type World } from './world'

export interface FarmState { coins: number; stored: number; water: number; maxWater: number; chickens: number; hungry: number; selling: boolean; goal: number; time: number; won: boolean }

const EGG_PRICE = 10
const CHICKEN_PRICE = 30
const HEN_SIZE = 0.84 / 12.65 // the hen model is 12.65 units tall
const TUFTS = 22 // grass tufts per field square
const WELL = new THREE.Vector3(LAYOUT.well.x, 0, LAYOUT.well.z)
const STORE_DOOR = new THREE.Vector3(LAYOUT.store.x - 0.5, 0.75, LAYOUT.store.z + 1.1)
const TRUCK_HOME = new THREE.Vector3(LAYOUT.truck.x, 0, LAYOUT.truck.z)

const rnd = (a: number, b: number) => a + Math.random() * (b - a)
const ease = (t: number) => 1 - Math.pow(1 - t, 3)
const inOut = (t: number) => t * t * (3 - 2 * t)
const back = (t: number) => {
  const c = 1.9
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2)
}

interface Cell { x: number; z: number; amount: number; target: number; wet: number; drawn: number; first: number }
type Move = 'Idle1' | 'Walk' | 'Eating'
interface Chicken {
  root: THREE.Group
  mixer: THREE.AnimationMixer
  moves: Record<Move, THREE.AnimationAction>
  now: Move
  bubble: THREE.Sprite
  pos: THREE.Vector3
  yaw: number
  target: THREE.Vector3 | null
  cell: Cell | null
  state: 'wander' | 'seek' | 'eat' | 'lay' | 'drop'
  t: number
  wait: number
  food: number
  egg: number
  dropV: number
  size: number
}
interface Egg { mesh: THREE.Group; hit: THREE.Mesh; ring: THREE.Mesh; born: number; fly: number; from: THREE.Vector3 }
interface Fx { obj: THREE.Object3D; t: number; life: number; update: (k: number, dt: number) => void }
interface Grazer { bones: Partial<Record<'neck' | 'head' | 'tail', THREE.Object3D>>; phase: number; down: number }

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
  private time = 0
  private frame = 0
  private pixels = 1
  private slow = { frames: 0, ms: 0 }
  private dead = false
  private paused = false

  private assets!: Assets
  private world!: World
  private cells: Cell[] = []
  private tufts!: THREE.InstancedMesh
  private tuftBase: { x: number; z: number; rot: number; s: number; tall: number }[] = []
  private chickens: Chicken[] = []
  private henMats: THREE.MeshStandardMaterial[] = []
  private rooster: { mixer: THREE.AnimationMixer } | null = null
  private grazers: Grazer[] = []
  private eggs: Egg[] = []
  private fx: Fx[] = []
  private bucket!: THREE.Group
  private rope!: THREE.Mesh
  private truck!: THREE.Group
  private truckBody = new THREE.Group()
  private wheels: THREE.Object3D[] = []
  private hover!: THREE.Mesh
  private crates: THREE.Object3D[] = []
  private soft!: THREE.Texture
  private ray = new THREE.Raycaster()
  private ptr = new THREE.Vector2()
  private ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
  private downAt: { x: number; y: number } | null = null
  private timers = new Set<number>()

  private coins = 40
  private stored = 0
  private water = 5
  private readonly maxWater = 5
  private refill = 0
  private bucketAnim = 0
  private selling = -1
  private sellCount = 0
  private goal = 250
  private won = false
  private lastEmit = -1
  /** Test hook: ?speed=4 fast-forwards the farm. */
  private speed = Math.min(8, Math.max(1, Number(new URLSearchParams(location.search).get('speed')) || 1))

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
    this.renderer.toneMappingExposure = 0.82
    host.appendChild(this.renderer.domElement)
    this.renderer.domElement.style.touchAction = 'none'

    this.controls = new OrbitControls(this.camera, this.renderer.domElement)
    this.controls.enableDamping = true
    this.controls.dampingFactor = 0.08
    this.controls.screenSpacePanning = false
    this.controls.zoomToCursor = false
    this.controls.minDistance = 9
    this.controls.minPolarAngle = 0.35
    this.controls.maxPolarAngle = 1.4
    this.controls.minAzimuthAngle = -1.05
    this.controls.maxAzimuthAngle = 1.05
    this.controls.enabled = false
    this.ro = new ResizeObserver(() => this.resize())
  }

  /** Downloads the models, builds the farm and starts it. */
  async load(onProgress: (p: number) => void) {
    const a = await loadAssets(onProgress)
    if (this.dead) return
    this.assets = a
    this.world = buildWorld(a, this.scene, this.quality)
    this.softSprite()
    this.field()
    this.wellBucket()
    this.storeCrates()
    this.makeTruck()
    this.animals()
    for (let i = 0; i < 3; i++) this.addChicken(new THREE.Vector3(FX0 + 2.4 + i * 2.1, 0, FZ0 + 2.4 + (i % 2) * 1.3), false)
    for (const i of [11, 12, 21, 30, 31, 40]) Object.assign(this.cells[i], { target: 1, wet: 1, amount: 0.9 })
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
    this.controls.enabled = true
    this.last = performance.now()
    this.raf = requestAnimationFrame(this.loop)
    this.emit(true)
  }

  setPaused(p: boolean) {
    this.paused = p
  }

  zoom(f: number) {
    const off = this.camera.position.clone().sub(this.controls.target)
    off.setLength(THREE.MathUtils.clamp(off.length() * f, this.controls.minDistance, this.controls.maxDistance))
    this.camera.position.copy(this.controls.target).add(off)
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

  private field() {
    const r = rng(5)
    for (let z = 0; z < FH; z++)
      for (let x = 0; x < FW; x++) this.cells.push({ x: FX0 + x + 0.5, z: FZ0 + z + 0.5, amount: 0, target: 0, wet: 0, drawn: -1, first: (z * FW + x) * TUFTS })
    const tuft = this.assets.tex.tuft
    this.tufts = new THREE.InstancedMesh(plantCards(0.5, 0.44, 3, 0.42), plantMaterial(tuft, this.world.weather), this.cells.length * TUFTS)
    this.tufts.customDepthMaterial = plantDepth(tuft, this.world.weather)
    this.tufts.castShadow = this.quality !== 'low'
    this.tufts.receiveShadow = true
    this.tufts.frustumCulled = false
    const c = new THREE.Color()
    for (const cell of this.cells)
      for (let i = 0; i < TUFTS; i++) {
        this.tuftBase.push({ x: cell.x + r(-0.47, 0.47), z: cell.z + r(-0.47, 0.47), rot: r(0, 6.28), s: r(0.75, 1.1), tall: r(0.75, 1.15) })
        this.tufts.setColorAt(this.tuftBase.length - 1, c.setHSL(r(0.21, 0.28), r(0.5, 0.7), r(0.4, 0.54)))
      }
    this.scene.add(this.tufts)
    this.hover = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.46, 40), new THREE.MeshBasicMaterial({ color: '#dff4ff', transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false }))
    this.hover.rotation.x = -Math.PI / 2
    this.hover.position.y = 0.05
    this.hover.visible = false
    this.scene.add(this.hover)
  }

  private growField(dt: number) {
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const up = new THREE.Vector3(0, 1, 0)
    const p = new THREE.Vector3()
    const s = new THREE.Vector3()
    const wet = this.world.wet.image.data as Uint8Array
    let changed = false
    this.cells.forEach((cell, i) => {
      cell.amount += (cell.target - cell.amount) * Math.min(1, dt * (cell.target > cell.amount ? 1.3 : 8))
      cell.wet = Math.max(0, cell.wet - dt * 0.03)
      wet[i * 4] = Math.round(255 * Math.min(1, cell.wet * 1.4))
      if (Math.abs(cell.amount - cell.drawn) < 0.004) return
      cell.drawn = cell.amount
      changed = true
      for (let k = 0; k < TUFTS; k++) {
        const b = this.tuftBase[cell.first + k]
        // Tufts come up one after another rather than all at once.
        const g = THREE.MathUtils.clamp(cell.amount * 1.7 - (k / TUFTS) * 0.7, 0, 1)
        m.compose(p.set(b.x, 0, b.z), q.setFromAxisAngle(up, b.rot), g < 0.02 ? s.setScalar(0) : s.set(b.s * (0.55 + 0.45 * g), b.s * b.tall * g, b.s * (0.55 + 0.45 * g)))
        this.tufts.setMatrixAt(cell.first + k, m)
      }
    })
    if (changed) this.tufts.instanceMatrix.needsUpdate = true
    this.world.wet.needsUpdate = true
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

  private storeCrates() {
    const { x, z, ry } = LAYOUT.store
    const g = new THREE.Group()
    g.applyMatrix4(place(x, 0, z, ry))
    this.scene.add(g)
    const egg = new THREE.SphereGeometry(0.052, 10, 8).scale(1, 1.25, 1)
    const shell = weather(new THREE.MeshStandardMaterial({ color: '#e9cda6', roughness: 0.5 }), this.world.weather)
    // Baskets on the counter first, then crates in front.
    const spots: [number, number, number, boolean][] = [[-1.05, 0.67, -1.12, true], [-0.6, 0.67, -1.16, true], [-0.12, 0.67, -1.12, true], [0.75, 0.21, -1.5, false], [1.25, 0.21, -1.3, false], [0.98, 0.52, -1.4, false]]
    for (const [px, py, pz, basket] of spots) {
      const one = new THREE.Group()
      one.add(this.prop(basket ? 'wicker_basket_01' : 'wooden_crate_01', basket ? 1.25 : 1.2))
      if (basket) for (let i = 0; i < 7; i++) {
        const e = new THREE.Mesh(egg, shell)
        e.position.set(Math.cos(i * 1.05) * (i ? 0.1 : 0), 0.09 + (i ? 0 : 0.035), Math.sin(i * 1.05) * (i ? 0.075 : 0))
        e.rotation.set(1.2, i, 0.4)
        e.castShadow = true
        one.add(e)
      }
      one.position.set(px, py, -pz) // the store faces the player
      one.rotation.y = rnd(-0.25, 0.25)
      one.visible = false
      g.add(one)
      this.crates.push(one)
    }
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

  private skinned(g: Gltf, size: number, mat?: THREE.Material) {
    const inner = cloneSkinned(g.scene) as THREE.Group
    inner.traverse((o) => {
      const m = o as THREE.SkinnedMesh
      if (!m.isMesh) return
      m.castShadow = m.receiveShadow = true
      m.frustumCulled = false
      const own = m.material as THREE.MeshStandardMaterial
      if (mat && own.map) m.material = mat
      weather(m.material as THREE.Material, this.world.weather)
    })
    const root = new THREE.Group()
    root.scale.setScalar(size)
    root.add(inner)
    return { root, inner }
  }

  private animals() {
    // Three kinds of feathers: the photographed brown hen, a pale one and a dark one.
    let src: THREE.MeshStandardMaterial | null = null
    this.assets.models.hen.scene.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined
      if (m?.map) src = m
    })
    const hen = src as THREE.MeshStandardMaterial | null
    if (hen) this.henMats = [hen, this.dye(hen, 'white'), this.dye(hen, 'dark')]

    // The rooster looks out from the straw by the barn.
    const cock = this.skinned(this.assets.models.rooster, 0.82 / 11.94)
    cock.root.position.set(-5.5, 0, -3.5)
    cock.root.rotation.y = 0.5
    this.scene.add(cock.root)
    const mixer = new THREE.AnimationMixer(cock.inner)
    const clip = (n: string) => THREE.AnimationClip.findByName(this.assets.models.rooster.animations, n)!
    const idle = mixer.clipAction(clip('Idle1'))
    const crow = mixer.clipAction(clip('Screaming')).setLoop(THREE.LoopRepeat, 1)
    const peck = mixer.clipAction(clip('Pecking.001') ?? clip('Idle1'))
    idle.play()
    const turn = [crow, peck, peck, crow, peck]
    let n = 0
    mixer.addEventListener('loop', (e) => {
      if (e.action !== idle || ++n % 4) return
      const next = turn[(n / 4) % turn.length]
      if (next === idle) return
      next.reset().setLoop(THREE.LoopRepeat, next === peck ? 2 : 1).fadeIn(0.2).play()
      idle.fadeOut(0.2)
    })
    mixer.addEventListener('finished', () => idle.reset().fadeIn(0.3).play())
    this.rooster = { mixer }

    // Cows and a horse in the paddock.
    const graze: ['cow' | 'horse', number, number, number, number, number][] = [
      ['cow', -9.4, 0.9, 0.95, 1.06, 1], ['cow', -11.6, 3.4, 2.3, 1, 0], ['horse', -11.9, -0.7, -0.45, 1.08, 0], ['cow', -8.3, 3.7, -1.3, 0.72, 1],
    ]
    for (const [kind, x, z, ry, s, down] of graze) {
      const a = this.skinned(this.assets.models[kind], s)
      a.root.position.set(x, 0, z)
      a.root.rotation.y = ry
      this.scene.add(a.root)
      const bones: Grazer['bones'] = {}
      for (const b of ['neck', 'head', 'tail'] as const) bones[b] = a.inner.getObjectByName(b)
      for (const b of Object.values(bones)) b.userData.rest = b.quaternion.clone()
      this.grazers.push({ bones, phase: rnd(0, 40), down })
    }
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

  // ---- hens ----------------------------------------------------------------------

  private addChicken(at: THREE.Vector3, drop: boolean) {
    const size = HEN_SIZE * rnd(0.94, 1.06)
    const { root, inner } = this.skinned(this.assets.models.hen, size, this.henMats[this.chickens.length % this.henMats.length])
    const mixer = new THREE.AnimationMixer(inner)
    const act = (n: string) => mixer.clipAction(THREE.AnimationClip.findByName(this.assets.models.hen.animations, n)!)
    const moves = { Idle1: act('Idle1'), Walk: act('Walk'), Eating: act('Eating') }
    moves.Idle1.play()
    mixer.update(rnd(0, 3))
    const bubble = this.textSprite('!', '#c2410c', '#fff')
    bubble.scale.set(0.7, 0.35, 1)
    bubble.visible = false
    this.scene.add(root, bubble)
    const c: Chicken = { root, mixer, moves, now: 'Idle1', bubble, pos: at.clone(), yaw: rnd(-1.4, 1.4), target: null, cell: null, state: drop ? 'drop' : 'wander', t: 0, wait: rnd(0.5, 2), food: 0.7, egg: rnd(0, 0.4), dropV: 0, size }
    if (drop) c.pos.y = 6
    root.position.copy(c.pos)
    root.rotation.y = c.yaw
    this.chickens.push(c)
  }

  private play(c: Chicken, m: Move, rate = 1) {
    c.moves[m].timeScale = rate
    if (c.now === m) return
    c.moves[m].reset().fadeIn(0.18).play()
    c.moves[c.now].fadeOut(0.18)
    c.now = m
  }

  private randomFieldPoint() {
    return new THREE.Vector3(rnd(FX0 + 0.5, FX0 + FW - 0.5), 0, rnd(FZ0 + 0.5, FZ0 + FH - 0.5))
  }

  private nearestGrass(p: THREE.Vector3) {
    let best: Cell | null = null
    let bd = Infinity
    for (const cell of this.cells) {
      if (cell.amount < 0.25 || this.chickens.some((o) => o.cell === cell)) continue
      const d = Math.hypot(cell.x - p.x, cell.z - p.z)
      if (d < bd) {
        bd = d
        best = cell
      }
    }
    return best
  }

  private updateChicken(c: Chicken, dt: number) {
    c.t += dt
    c.root.scale.setScalar(c.size)
    if (c.state === 'drop') {
      // Flutters down into the field.
      this.play(c, 'Walk', 3)
      c.dropV = Math.max(-5, c.dropV - 12 * dt)
      c.pos.y += c.dropV * dt
      if (c.pos.y <= 0) {
        c.pos.y = 0
        c.state = 'wander'
        this.dust(c.pos, 7)
      }
    } else {
      c.food = Math.max(0, c.food - dt * 0.05)
      const hungry = c.food <= 0.001
      c.bubble.visible = hungry
      if (!hungry && c.food > 0.25) c.egg += dt * 0.075
      if (c.egg >= 1 && c.state !== 'eat' && c.state !== 'lay') {
        c.state = 'lay'
        c.t = 0
      }
      if (c.state === 'lay') {
        const k = Math.min(1, c.t / 1.1)
        this.play(c, 'Idle1', 1.6)
        const s = Math.sin(k * Math.PI)
        c.root.scale.set(c.size * (1 + s * 0.08), c.size * (1 - s * 0.24), c.size * (1 + s * 0.06))
        if (k >= 1) {
          c.egg = 0
          this.layEgg(c.pos.clone().add(new THREE.Vector3(-Math.sin(c.yaw) * 0.42, 0, -Math.cos(c.yaw) * 0.42)))
          c.state = 'wander'
          c.target = null
          c.cell = null
        }
      } else if (c.state === 'eat' && c.cell) {
        this.play(c, 'Eating', 1.5)
        const eat = Math.min(c.cell.amount, dt * 0.32)
        c.cell.amount -= eat
        c.cell.target = c.cell.amount
        c.food = Math.min(1, c.food + eat * 1.8)
        if (c.food >= 1 || c.cell.amount < 0.05) {
          c.cell.target = Math.min(c.cell.target, c.cell.amount < 0.05 ? 0 : 1)
          c.cell = null
          c.state = 'wander'
          c.target = null
          c.t = 0
        }
      } else {
        if (c.food < 0.6 && c.state !== 'seek') {
          const g = this.nearestGrass(c.pos)
          if (g) {
            c.cell = g
            c.state = 'seek'
            c.target = new THREE.Vector3(g.x + rnd(-0.2, 0.2), 0, g.z + rnd(-0.2, 0.2))
          }
        }
        if (c.state === 'seek' && c.cell && c.cell.amount < 0.1) {
          c.cell = null
          c.state = 'wander'
          c.target = null
        }
        if (!c.target) {
          this.play(c, 'Idle1')
          if (c.t > c.wait) {
            c.target = this.randomFieldPoint()
            c.wait = rnd(1.5, 4)
          }
        } else {
          const d = new THREE.Vector3().subVectors(c.target, c.pos).setY(0)
          const dist = d.length()
          if (dist < 0.08) {
            c.target = null
            c.t = 0
            if (c.state === 'seek' && c.cell) c.state = 'eat'
          } else {
            const speed = (c.state === 'seek' ? 1.25 : 0.7) * (hungry ? 1.2 : 1)
            this.play(c, 'Walk', speed * 3)
            d.normalize()
            const dy = Math.atan2(d.x, d.z) - c.yaw
            c.yaw += Math.atan2(Math.sin(dy), Math.cos(dy)) * Math.min(1, dt * 7)
            // Slow down while turning, as real birds do.
            c.pos.addScaledVector(d, Math.min(dist, speed * dt * Math.max(0.25, Math.cos(dy))))
          }
        }
      }
      // Keep a little room between hens.
      for (const o of this.chickens) {
        if (o === c || o.state === 'drop') continue
        const dx = c.pos.x - o.pos.x
        const dz = c.pos.z - o.pos.z
        const l = Math.hypot(dx, dz)
        if (l > 0.001 && l < 0.5) {
          c.pos.x += (dx / l) * dt * 0.5
          c.pos.z += (dz / l) * dt * 0.5
        }
      }
    }
    c.mixer.update(dt)
    c.root.position.copy(c.pos)
    c.root.rotation.y = c.yaw
    c.bubble.position.set(c.pos.x, 1.15 + Math.sin(this.time * 5) * 0.04, c.pos.z)
  }

  private updateGrazers(dt: number) {
    const e = new THREE.Euler()
    const q = new THREE.Quaternion()
    const turn = (b: THREE.Object3D | undefined, x: number, y: number, z: number) => {
      if (b) b.quaternion.copy(b.userData.rest as THREE.Quaternion).multiply(q.setFromEuler(e.set(x, y, z)))
    }
    for (const g of this.grazers) {
      g.phase += dt
      const t = g.phase
      // Mostly head down eating, now and then looking up and around.
      const want = Math.sin(t * 0.21) + Math.sin(t * 0.13 + 1) * 0.6 > (g.down ? -0.4 : 0.7) ? 1 : 0
      g.bones.neck!.userData.k = THREE.MathUtils.damp((g.bones.neck!.userData.k as number) ?? g.down, want, 1.1, dt)
      const k = inOut(THREE.MathUtils.clamp(g.bones.neck!.userData.k as number, 0, 1))
      turn(g.bones.neck, k * 0.72 + Math.sin(t * 0.9) * 0.02, Math.sin(t * 0.37) * 0.14, 0)
      turn(g.bones.head, k * 0.25 + Math.max(0, Math.sin(t * 5)) * 0.045 * k, Math.sin(t * 0.37 + 0.5) * 0.12 * (1 - k), 0)
      const flick = Math.max(0, Math.sin(t * 0.8)) * Math.sin(t * 5.2)
      turn(g.bones.tail, 0.05, 0, flick * 0.32)
    }
  }

  // ---- eggs and effects ------------------------------------------------------------

  private eggGeo = new THREE.SphereGeometry(0.115, 20, 16).scale(1, 1.28, 1)
  private eggMats: THREE.Material[] = []
  private ringGeo = new THREE.RingGeometry(0.21, 0.27, 36)
  private hitGeo = new THREE.SphereGeometry(0.42, 8, 6)

  private layEgg(p: THREE.Vector3) {
    if (!this.eggMats.length) this.eggMats = ['#e3b98f', '#f3e6d3', '#d9a77c'].map((color) => weather(new THREE.MeshStandardMaterial({ color, roughness: 0.42 }), this.world.weather))
    const g = new THREE.Group()
    const e = new THREE.Mesh(this.eggGeo, this.eggMats[Math.floor(Math.random() * 3)])
    e.position.y = 0.11
    e.rotation.z = 1.15
    e.castShadow = e.receiveShadow = true
    const ring = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color: '#ffd45e', transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false }))
    ring.rotation.x = -Math.PI / 2
    ring.position.y = 0.05
    const hit = new THREE.Mesh(this.hitGeo, new THREE.MeshBasicMaterial({ visible: false }))
    hit.position.y = 0.15
    g.add(e, ring, hit)
    p.x = THREE.MathUtils.clamp(p.x, FX0 + 0.3, FX0 + FW - 0.3)
    p.z = THREE.MathUtils.clamp(p.z, FZ0 + 0.3, FZ0 + FH - 0.3)
    g.position.copy(p)
    g.rotation.y = rnd(0, 6)
    this.scene.add(g)
    this.eggs.push({ mesh: g, hit, ring, born: this.time, fly: -1, from: new THREE.Vector3() })
  }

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

  private addFx(obj: THREE.Object3D, life: number, update: Fx['update']) {
    this.scene.add(obj)
    this.fx.push({ obj, t: 0, life, update })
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
  /** Water flies from the well in a stream and rains down on the square. */
  private splash(at: THREE.Vector3) {
    const from = WELL.clone().setY(1.3)
    for (let i = 0; i < 34; i++) {
      const m = new THREE.Mesh(this.dropGeo, this.dropMat)
      const to = at.clone().add(new THREE.Vector3(rnd(-0.45, 0.45), 0, rnd(-0.45, 0.45)))
      const wait = i * 0.012 + rnd(0, 0.05)
      const life = 0.75 + wait
      const h = rnd(2, 2.5)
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

  // ---- actions -----------------------------------------------------------------------

  buyChicken() {
    if (this.won || !this.world) return
    if (this.coins < CHICKEN_PRICE) return this.onToast(`A hen costs 🪙${CHICKEN_PRICE}. Sell some eggs first!`)
    this.coins -= CHICKEN_PRICE
    this.addChicken(this.randomFieldPoint(), true)
    this.emit(true)
  }

  sell() {
    if (this.selling >= 0 || !this.world) return
    if (!this.stored) return this.onToast('No eggs in the store yet. Tap eggs to collect them.')
    this.sellCount = this.stored
    this.stored = 0
    this.selling = 0
    this.updateCrates()
    this.emit(true)
  }

  private updateCrates() {
    this.crates.forEach((c, i) => {
      const show = i < Math.ceil(this.stored / 2)
      if (show && !c.visible) {
        c.visible = true
        this.fx.push({ obj: new THREE.Object3D(), t: 0, life: 0.4, update: (k) => c.scale.setScalar(Math.max(0.01, back(k))) })
      } else if (!show) c.visible = false
    })
  }

  private waterCell(cell: Cell) {
    if (this.water <= 0) return this.onToast('The well is empty. It refills in a moment 💧')
    this.water--
    this.bucketAnim = 1
    this.splash(new THREE.Vector3(cell.x, 0, cell.z))
    cell.target = 0.61 // booked, so a second tap does not waste water
    const id = window.setTimeout(() => {
      this.timers.delete(id)
      cell.target = 1
      cell.wet = 1
    }, 750 / this.speed)
    this.timers.add(id)
    this.emit(true)
  }

  // ---- input -------------------------------------------------------------------------

  private aim(e: PointerEvent) {
    const r = this.renderer.domElement.getBoundingClientRect()
    this.ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
    this.ray.setFromCamera(this.ptr, this.camera)
    const egg = this.eggs.find((x) => x.fly < 0 && this.ray.intersectObject(x.hit).length) ?? null
    let cell: Cell | null = null
    const p = new THREE.Vector3()
    if (!egg && this.ray.ray.intersectPlane(this.ground, p)) {
      const c = Math.floor(p.x - FX0)
      const r2 = Math.floor(p.z - FZ0)
      if (c >= 0 && r2 >= 0 && c < FW && r2 < FH) cell = this.cells[r2 * FW + c]
    }
    return { egg, cell }
  }

  private onMove = (e: PointerEvent) => {
    if (e.pointerType === 'touch') return
    const { egg, cell } = this.aim(e)
    this.renderer.domElement.style.cursor = egg || cell ? 'pointer' : 'grab'
    this.hover.visible = !!cell && !e.buttons
    if (cell) {
      this.hover.position.set(cell.x, 0.05, cell.z)
      ;(this.hover.material as THREE.MeshBasicMaterial).color.set(this.water > 0 ? '#dff4ff' : '#ffb4a2')
    }
  }
  private onLeave = () => {
    this.hover.visible = false
  }
  private onDown = (e: PointerEvent) => {
    this.downAt = e.isPrimary ? { x: e.clientX, y: e.clientY } : null
  }
  private onUp = (e: PointerEvent) => {
    const d = this.downAt
    this.downAt = null
    if (!d || e.button || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8 || this.won || this.paused) return
    const { egg, cell } = this.aim(e)
    if (egg) {
      egg.fly = 0
      egg.from.copy(egg.mesh.position)
      egg.ring.visible = false
    } else if (cell) {
      if (cell.target > 0.6) this.onToast('There is grass here already 🌱')
      else this.waterCell(cell)
    }
  }

  // ---- loop ----------------------------------------------------------------------------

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
    const fit = Math.max(a < 0.8 ? 6.2 / (half * a) : 12.6 / (half * a), 7.4 / half)
    this.controls.maxDistance = Math.max(34, fit * 1.25)
    if (!first) return
    this.controls.target.set(a < 0.8 ? 0.6 : 1.2, 0.3, a < 0.8 ? 1 : 0.9)
    this.camera.position.copy(this.controls.target).add(new THREE.Vector3(0.26, 0.62, 0.86).setLength(Math.min(fit, this.controls.maxDistance)))
    this.controls.update()
  }

  private emit(force = false) {
    if (!force && this.time - this.lastEmit < 0.25) return
    this.lastEmit = this.time
    this.onState({
      coins: this.coins, stored: this.stored, water: this.water, maxWater: this.maxWater, chickens: this.chickens.length,
      hungry: this.chickens.filter((c) => c.bubble.visible).length, selling: this.selling >= 0, goal: this.goal, time: this.time, won: this.won,
    })
  }

  private updateEggs(dt: number) {
    for (let i = this.eggs.length - 1; i >= 0; i--) {
      const egg = this.eggs[i]
      if (egg.fly < 0) {
        egg.mesh.scale.setScalar(Math.max(0.01, back(Math.min(1, (this.time - egg.born) * 3))))
        egg.ring.scale.setScalar(1 + Math.sin(this.time * 4 + i) * 0.1)
        continue
      }
      egg.fly += dt / 0.8
      const k = Math.min(1, egg.fly)
      egg.mesh.position.lerpVectors(egg.from, STORE_DOOR, inOut(k))
      egg.mesh.position.y = STORE_DOOR.y * k + Math.sin(k * Math.PI) * 2.6
      egg.mesh.rotation.x += dt * 7
      if (k < 1) continue
      this.scene.remove(egg.mesh)
      this.eggs.splice(i, 1)
      this.stored++
      this.updateCrates()
      this.floatText('+1 🥚', STORE_DOOR, '#ffffff')
      this.emit(true)
    }
  }

  /** The truck drives off to the right and comes back round from the left. */
  private updateTruck(dt: number) {
    if (this.selling < 0) return
    const was = this.truck.position.x
    this.selling += dt
    const k = this.selling
    const far = 46
    let x = TRUCK_HOME.x
    if (k < 2.1) x += Math.pow(k / 2.1, 2) * far
    else if (k < 2.7) x = -44
    else if (k < 4.8) x = -44 + (1 - Math.pow(1 - (k - 2.7) / 2.1, 2)) * (44 + TRUCK_HOME.x)
    this.truck.visible = k < 2.1 || k > 2.7
    const v = Math.max(0, x - was)
    this.truck.position.x = x
    for (const w of this.wheels) w.rotation.x += v / 0.27
    this.truckBody.position.y = v > 0 ? Math.sin(k * 31) * 0.012 : 0
    this.truckBody.rotation.x = THREE.MathUtils.damp(this.truckBody.rotation.x, k < 1 ? -0.025 : k > 3.8 && k < 4.7 ? 0.03 : 0, 8, dt)
    if (v > 0.03 && this.frame % 2 === 0) this.puff(new THREE.Vector3(x - 1.4, 0.2, TRUCK_HOME.z + rnd(-0.6, 0.6)), '#c4a479', { size: 0.4, grow: 1.7, life: 1.4, alpha: 0.42, v: new THREE.Vector3(rnd(-0.5, 0.2), 0.5, rnd(-0.3, 0.3)) })
    if (k < 4.8) return
    this.selling = -1
    this.truck.visible = true
    this.truck.position.copy(TRUCK_HOME)
    this.truckBody.rotation.x = this.truckBody.position.y = 0
    const gain = this.sellCount * EGG_PRICE
    this.coins += gain
    this.coinBurst(TRUCK_HOME, Math.min(16, 5 + this.sellCount))
    this.floatText(`+${gain} 🪙`, TRUCK_HOME)
    if (this.coins >= this.goal) this.won = true
    this.emit(true)
  }

  private step(dt: number) {
    this.time += dt
    this.growField(dt)
    for (const c of this.chickens) this.updateChicken(c, dt)
    this.updateEggs(dt)
    this.updateTruck(dt)
    if (this.water < this.maxWater) {
      this.refill += dt
      if (this.refill > 2.5) {
        this.refill = 0
        this.water++
        this.emit(true)
      }
    }
  }

  private smokeAt = 0
  private loop = (now: number) => {
    this.raf = requestAnimationFrame(this.loop)
    const real = Math.min(0.05, Math.max(0, (now - this.last) / 1000))
    this.adapt(now - this.last)
    this.last = now
    this.frame++
    if (!this.paused) {
      const dt = real * this.speed
      // Fast-forward in small steps, so nothing skips.
      const n = Math.ceil(dt / 0.05)
      if (!this.won) for (let i = 0; i < n; i++) this.step(dt / n)
      this.world.update((now / 1000) % 5000)
      this.updateGrazers(real)
      this.rooster?.mixer.update(real)
      if (this.bucketAnim > 0) {
        this.bucketAnim = Math.max(0, this.bucketAnim - real * 1.1)
        this.hangBucket(Math.sin(this.bucketAnim * Math.PI))
      }
      if (now - this.smokeAt > 420) {
        this.smokeAt = now
        this.puff(this.chimney.clone(), '#d6d3cd', { size: 0.25, grow: 1.6, life: 4.5, alpha: 0.4, v: new THREE.Vector3(0.28, 0.62, -0.05) })
      }
      for (let i = this.fx.length - 1; i >= 0; i--) {
        const f = this.fx[i]
        f.t += dt
        const k = Math.min(1, f.t / f.life)
        f.update(k, dt)
        if (k < 1) continue
        this.scene.remove(f.obj)
        if (f.obj instanceof THREE.Sprite) {
          if (f.obj.material.map !== this.soft) f.obj.material.map?.dispose()
          f.obj.material.dispose()
        }
        this.fx.splice(i, 1)
      }
    }
    this.controls.update()
    this.keepInside()
    // Shadows are the costly part: refresh them less often on weaker devices.
    this.renderer.shadowMap.needsUpdate = this.frame % (this.quality === 'high' ? 1 : 2) === 0 || this.frame < 3
    this.renderer.render(this.scene, this.camera)
    this.emit()
  }
  private chimney = new THREE.Vector3(1.5, 5.2, -0.55).applyMatrix4(place(LAYOUT.house.x, 0, LAYOUT.house.z, LAYOUT.house.ry))

  /** Moving the view stops at the edge of the farm, so there is always land to look at. */
  private keepInside() {
    const t = this.controls.target
    const x = THREE.MathUtils.clamp(t.x, -10, 10)
    const z = THREE.MathUtils.clamp(t.z, -8, 6)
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
    this.timers.forEach((t) => window.clearTimeout(t))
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
