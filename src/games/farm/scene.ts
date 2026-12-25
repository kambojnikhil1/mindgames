// "Mind your Farm" demo level: a hand-built low-poly 3D farm (no downloaded models).
// The scene also runs the little farm simulation: water from the well grows grass,
// chickens eat grass and lay eggs, eggs go to the store, the truck sells them.
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

export interface FarmState { coins: number; stored: number; water: number; maxWater: number; chickens: number; hungry: number; selling: boolean; goal: number; time: number; won: boolean }

// Field grid (cells of 1 unit) — chickens live here.
const FX0 = -6
const FZ0 = -2
const FW = 9
const FH = 6
const GROUND = 0.25
const EGG_PRICE = 10
const CHICKEN_PRICE = 30
const WELL = new THREE.Vector3(5.6, GROUND, -1.2)
const STORE = new THREE.Vector3(8.4, GROUND, 0.6)
const STORE_DOOR = new THREE.Vector3(7.9, GROUND, 2.1)
const TRUCK_HOME = new THREE.Vector3(9.6, GROUND, 4.4)

const rnd = (a: number, b: number) => a + Math.random() * (b - a)
const ease = (t: number) => 1 - Math.pow(1 - t, 3)
const back = (t: number) => {
  const c = 1.9
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2)
}

interface Cell { x: number; z: number; amount: number; target: number; blades: number[] }
interface Chicken {
  root: THREE.Group
  body: THREE.Group
  head: THREE.Group
  wings: THREE.Mesh[]
  legs: THREE.Mesh[]
  bubble: THREE.Sprite
  pos: THREE.Vector3
  yaw: number
  target: THREE.Vector3 | null
  cell: Cell | null
  state: 'wander' | 'seek' | 'eat' | 'lay' | 'drop' | 'idle'
  t: number
  food: number
  egg: number
  phase: number
  dropV: number
}
interface Egg { mesh: THREE.Group; hit: THREE.Mesh; born: number; fly: number; from: THREE.Vector3 }
interface Fx { obj: THREE.Object3D; t: number; life: number; update: (k: number, dt: number) => void }

export class FarmScene {
  onState: (s: FarmState) => void = () => {}
  onToast: (t: string) => void = () => {}

  private host: HTMLElement
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera: THREE.PerspectiveCamera
  private controls: OrbitControls
  private ro: ResizeObserver
  private raf = 0
  private clock = new THREE.Clock()
  private time = 0
  private mats = new Map<string, THREE.MeshStandardMaterial>()

  private cells: Cell[] = []
  private blades!: THREE.InstancedMesh
  private bladeBase: { x: number; z: number; rot: number; h: number; lean: number }[] = []
  private chickens: Chicken[] = []
  private eggs: Egg[] = []
  private fx: Fx[] = []
  private clouds: THREE.Group[] = []
  private trees: THREE.Group[] = []
  private windmill!: THREE.Group
  private bucket!: THREE.Group
  private truck!: THREE.Group
  private wheels: THREE.Mesh[] = []
  private hover!: THREE.Mesh
  private storeCrates: THREE.Mesh[] = []
  private ray = new THREE.Raycaster()
  private ptr = new THREE.Vector2()
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -GROUND)
  private downAt: { x: number; y: number } | null = null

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
  private lastEmit = 0
  /** Test hook: ?speed=4 fast-forwards the farm. */
  private speed = Math.min(8, Math.max(1, Number(new URLSearchParams(location.search).get('speed')) || 1))

  constructor(host: HTMLElement) {
    this.host = host
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio))
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.05
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    host.appendChild(this.renderer.domElement)
    this.renderer.domElement.style.touchAction = 'none'

    this.camera = new THREE.PerspectiveCamera(34, 1, 0.5, 200)
    this.camera.position.set(0.5, 25, 29.5)
    this.controls = new OrbitControls(this.camera, this.renderer.domElement)
    this.controls.target.set(0, -0.5, 0.6)
    this.controls.enableDamping = true
    this.controls.enablePan = false
    this.controls.minDistance = 14
    this.controls.maxDistance = 46
    this.controls.minPolarAngle = 0.45
    this.controls.maxPolarAngle = 1.12
    this.controls.minAzimuthAngle = -0.75
    this.controls.maxAzimuthAngle = 0.75

    this.lights()
    this.island()
    this.field()
    this.barn()
    this.well()
    this.store()
    this.makeTruck()
    this.nature()
    for (let i = 0; i < 3; i++) this.addChicken(new THREE.Vector3(FX0 + 2 + i * 2.2, GROUND, FZ0 + 3), false)
    // A little grass to start with.
    for (const i of [11, 12, 21, 30, 31, 40]) this.cells[i].target = 1

    const el = this.renderer.domElement
    el.addEventListener('pointermove', this.onMove)
    el.addEventListener('pointerdown', this.onDown)
    el.addEventListener('pointerup', this.onUp)
    el.addEventListener('pointerleave', () => (this.hover.visible = false))
    this.ro = new ResizeObserver(() => this.resize())
    this.ro.observe(host)
    this.resize()
    this.loop()
  }

  // ---- materials & shapes -------------------------------------------------------

  private mat(color: string, o: { rough?: number; flat?: boolean; metal?: number; emissive?: string } = {}) {
    const k = `${color}|${o.rough ?? 0.8}|${o.flat ?? false}|${o.metal ?? 0}|${o.emissive ?? ''}`
    let m = this.mats.get(k)
    if (!m) {
      m = new THREE.MeshStandardMaterial({ color, roughness: o.rough ?? 0.8, flatShading: o.flat ?? false, metalness: o.metal ?? 0, emissive: o.emissive ?? '#000000' })
      this.mats.set(k, m)
    }
    return m
  }

  private mesh(geo: THREE.BufferGeometry, color: string, o?: Parameters<FarmScene['mat']>[1]) {
    const m = new THREE.Mesh(geo, this.mat(color, o))
    m.castShadow = true
    m.receiveShadow = true
    return m
  }

  private box(w: number, h: number, d: number, color: string, r = 0.06) {
    return this.mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2, h / 2, d / 2)), color)
  }

  private at<T extends THREE.Object3D>(o: T, x: number, y: number, z: number, parent: THREE.Object3D = this.scene) {
    o.position.set(x, y, z)
    parent.add(o)
    return o
  }

  // ---- world --------------------------------------------------------------------

  private lights() {
    this.scene.add(new THREE.HemisphereLight('#dff3ff', '#6b8f3a', 1.25))
    const sun = new THREE.DirectionalLight('#fff1d6', 2.6)
    sun.position.set(-10, 22, 12)
    sun.castShadow = true
    sun.shadow.mapSize.set(2048, 2048)
    const c = sun.shadow.camera
    c.left = -18
    c.right = 18
    c.top = 14
    c.bottom = -14
    c.near = 1
    c.far = 60
    sun.shadow.bias = -0.0004
    sun.shadow.normalBias = 0.03
    sun.shadow.radius = 4
    this.scene.add(sun)
    const fill = new THREE.DirectionalLight('#bcd7ff', 0.5)
    fill.position.set(12, 8, -6)
    this.scene.add(fill)
  }

  private island() {
    // A floating diorama: grass slab on layered soil and rock.
    const grass = this.mesh(new RoundedBoxGeometry(27, 0.6, 19, 4, 0.28), '#7cc242')
    this.at(grass, 0, GROUND - 0.3, 0.5)
    const soil = this.mesh(new RoundedBoxGeometry(26.4, 1.4, 18.4, 3, 0.4), '#8b5a2b', { flat: true })
    this.at(soil, 0, -0.75, 0.5)
    const rock = this.mesh(new RoundedBoxGeometry(25.2, 1.6, 17.2, 3, 0.5), '#6b4423', { flat: true })
    this.at(rock, 0, -2.1, 0.5)
    // Darker grass patches for variety.
    for (let i = 0; i < 26; i++) {
      const p = this.mesh(new THREE.CircleGeometry(rnd(0.8, 2.2), 18), i % 2 ? '#6fb43a' : '#8ccd4f')
      p.rotation.x = -Math.PI / 2
      const x = rnd(-12.5, 12.5)
      const z = rnd(-8, 9)
      if (x > FX0 - 1 && x < FX0 + FW + 1 && z > FZ0 - 1 && z < FZ0 + FH + 1) continue
      this.at(p, x, GROUND + 0.005, z)
      p.castShadow = false
    }
    // Sandy path from the field gate to the store and the road out.
    const stoneGeo = new THREE.CylinderGeometry(0.32, 0.36, 0.08, 7)
    const pts = [
      [3.6, 3.6], [4.4, 3.3], [5.2, 3], [6, 2.8], [6.8, 2.6], [7.5, 2.5],
    ]
    for (const [x, z] of pts) this.at(this.mesh(stoneGeo, '#e7d3a1'), x + rnd(-0.1, 0.1), GROUND + 0.02, z + rnd(-0.1, 0.1)).rotation.y = rnd(0, 3)
    // Road for the truck.
    const road = this.mesh(new RoundedBoxGeometry(5.4, 0.06, 1.6, 2, 0.03), '#d6b98a')
    this.at(road, 11, GROUND + 0.01, TRUCK_HOME.z)
  }

  private field() {
    const soil = this.mesh(new RoundedBoxGeometry(FW + 0.3, 0.14, FH + 0.3, 2, 0.06), '#9a6a3a')
    this.at(soil, FX0 + FW / 2, GROUND, FZ0 + FH / 2)
    for (let r = 0; r < FH; r++) {
      const furrow = this.mesh(new THREE.BoxGeometry(FW, 0.02, 0.08), '#7d5228')
      this.at(furrow, FX0 + FW / 2, GROUND + 0.075, FZ0 + r + 0.5)
      furrow.castShadow = false
    }
    // Fence.
    const post = new THREE.CylinderGeometry(0.07, 0.08, 0.8, 6)
    const x0 = FX0 - 0.35
    const x1 = FX0 + FW + 0.35
    const z0 = FZ0 - 0.35
    const z1 = FZ0 + FH + 0.35
    const addRail = (ax: number, az: number, bx: number, bz: number) => {
      const len = Math.hypot(bx - ax, bz - az)
      for (const y of [0.32, 0.62]) {
        const rail = this.box(len, 0.08, 0.06, '#f5ead6', 0.02)
        rail.position.set((ax + bx) / 2, GROUND + y, (az + bz) / 2)
        rail.rotation.y = -Math.atan2(bz - az, bx - ax)
        this.scene.add(rail)
      }
      const n = Math.round(len / 1.1)
      for (let i = 0; i <= n; i++) this.at(this.mesh(post, '#efe2c8'), ax + ((bx - ax) * i) / n, GROUND + 0.4, az + ((bz - az) * i) / n)
    }
    addRail(x0, z0, x1, z0)
    addRail(x0, z0, x0, z1)
    addRail(x1, z0, x1, z1 - 1.6) // gate gap at the front-right corner
    addRail(x0, z1, x1 - 1.6, z1)

    // Grass blades (instanced) for every cell.
    for (let r = 0; r < FH; r++)
      for (let c = 0; c < FW; c++) this.cells.push({ x: FX0 + c + 0.5, z: FZ0 + r + 0.5, amount: 0, target: 0, blades: [] })
    const per = 16
    const geo = new THREE.ConeGeometry(0.09, 0.7, 4)
    geo.translate(0, 0.35, 0)
    this.blades = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.7, flatShading: true }), this.cells.length * per)
    this.blades.castShadow = true
    const col = new THREE.Color()
    for (const cell of this.cells)
      for (let i = 0; i < per; i++) {
        const id = this.bladeBase.length
        cell.blades.push(id)
        this.bladeBase.push({ x: cell.x + rnd(-0.38, 0.38), z: cell.z + rnd(-0.38, 0.38), rot: rnd(0, 6.28), h: rnd(0.7, 1.25), lean: rnd(-0.25, 0.25) })
        col.setHSL(rnd(0.24, 0.31), rnd(0.55, 0.75), rnd(0.36, 0.5))
        this.blades.setColorAt(id, col)
      }
    this.scene.add(this.blades)

    this.hover = new THREE.Mesh(new THREE.RingGeometry(0.36, 0.48, 28), new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.9 }))
    this.hover.rotation.x = -Math.PI / 2
    this.hover.visible = false
    this.scene.add(this.hover)
  }

  private barn() {
    const g = new THREE.Group()
    this.at(g, -9.6, GROUND, -5.2)
    g.rotation.y = 0.25
    this.at(this.box(4.4, 2.6, 3.6, '#d94a3a', 0.08), 0, 1.3, 0, g)
    // Gable roof (prism).
    const shape = new THREE.Shape()
    shape.moveTo(-2.55, 0)
    shape.lineTo(0, 1.7)
    shape.lineTo(2.55, 0)
    shape.lineTo(-2.55, 0)
    const roof = this.mesh(new THREE.ExtrudeGeometry(shape, { depth: 4.1, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2 }), '#7a2e22')
    this.at(roof, 0, 2.6, -2.05, g)
    const gable = new THREE.Shape()
    gable.moveTo(-2.2, 0)
    gable.lineTo(0, 1.45)
    gable.lineTo(2.2, 0)
    const front = this.mesh(new THREE.ShapeGeometry(gable), '#d94a3a')
    this.at(front, 0, 2.6, 1.81, g)
    // White trim and the X door.
    for (const x of [-2.2, 2.2]) this.at(this.box(0.14, 2.6, 0.14, '#fff7ed', 0.03), x, 1.3, 1.8, g)
    this.at(this.box(4.5, 0.14, 0.14, '#fff7ed', 0.03), 0, 2.62, 1.8, g)
    const door = new THREE.Group()
    this.at(door, 0, 1, 1.84, g)
    this.at(this.box(1.7, 2, 0.08, '#b83a2c', 0.03), 0, 0, 0, door)
    for (const s of [-1, 1]) {
      const bar = this.box(2.4, 0.12, 0.05, '#fff7ed', 0.02)
      bar.rotation.z = s * 0.86
      this.at(bar, 0, 0, 0.05, door)
    }
    this.at(this.box(1.9, 0.12, 0.06, '#fff7ed', 0.02), 0, 1.02, 0.05, door)
    // Hay loft window with hay.
    this.at(this.box(0.9, 0.7, 0.06, '#3a1f12', 0.03), 0, 3.15, 1.83, g)
    this.at(this.box(0.7, 0.3, 0.1, '#f4c95d', 0.06), 0, 2.95, 1.86, g)
    // Hay bales.
    for (const [x, z, r] of [[2.9, 1.6, 0.2], [3.2, 0.4, -0.3], [3.05, 1, 0.1]] as const) {
      const bale = this.mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.8, 14), '#e9b949')
      bale.rotation.set(Math.PI / 2, 0, r)
      this.at(bale, x, 0.45, z, g)
    }
    // Windmill beside the barn.
    const wm = new THREE.Group()
    this.at(wm, -12, GROUND, -1.2)
    this.at(this.mesh(new THREE.CylinderGeometry(0.35, 0.75, 4.6, 8), '#f1e4cc', { flat: true }), 0, 2.3, 0, wm)
    this.at(this.mesh(new THREE.ConeGeometry(0.6, 0.9, 8), '#7a2e22', { flat: true }), 0, 5, 0, wm)
    this.windmill = new THREE.Group()
    this.at(this.windmill, 0, 4.3, 0.55, wm)
    this.at(this.mesh(new THREE.SphereGeometry(0.16, 12, 10), '#5b3a1e'), 0, 0, 0, this.windmill)
    for (let i = 0; i < 4; i++) {
      const arm = new THREE.Group()
      arm.rotation.z = (i * Math.PI) / 2
      this.windmill.add(arm)
      this.at(this.box(0.08, 1.9, 0.05, '#5b3a1e', 0.02), 0, 0.95, 0, arm)
      this.at(this.box(0.42, 1.4, 0.03, '#fffaf0', 0.02), 0.24, 1.15, 0, arm)
    }
    wm.rotation.y = 0.5
  }

  private well() {
    const g = new THREE.Group()
    this.at(g, WELL.x, GROUND, WELL.z)
    const stone = new RoundedBoxGeometry(0.42, 0.34, 0.3, 2, 0.06)
    for (let row = 0; row < 2; row++)
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 + row * 0.26
        const s = this.mesh(stone, row ? '#a8a29e' : '#c4bdb6')
        s.position.set(Math.cos(a) * 0.82, 0.18 + row * 0.33, Math.sin(a) * 0.82)
        s.rotation.y = -a + Math.PI / 2
        g.add(s)
      }
    const water = new THREE.Mesh(new THREE.CircleGeometry(0.7, 24), new THREE.MeshStandardMaterial({ color: '#38bdf8', roughness: 0.1, metalness: 0.2, emissive: '#0c4a6e', emissiveIntensity: 0.25 }))
    water.rotation.x = -Math.PI / 2
    this.at(water, 0, 0.42, 0, g)
    for (const x of [-0.85, 0.85]) this.at(this.box(0.14, 1.9, 0.14, '#8b5a2b', 0.03), x, 0.95, 0, g)
    const roof = new THREE.Shape()
    roof.moveTo(-1.25, 0)
    roof.lineTo(0, 0.75)
    roof.lineTo(1.25, 0)
    const r = this.mesh(new THREE.ExtrudeGeometry(roof, { depth: 1.1, bevelEnabled: false }), '#b45309', { flat: true })
    this.at(r, 0, 1.85, -0.55, g)
    const axle = this.mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.8, 8), '#5b3a1e')
    axle.rotation.z = Math.PI / 2
    this.at(axle, 0, 1.6, 0, g)
    this.bucket = new THREE.Group()
    this.at(this.bucket, 0, 1.0, 0, g)
    this.at(this.mesh(new THREE.CylinderGeometry(0.2, 0.16, 0.3, 12), '#9ca3af', { metal: 0.4, rough: 0.4 }), 0, 0, 0, this.bucket)
    this.at(this.mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.6, 4), '#d6c3a5'), 0, 0.45, 0, this.bucket)
  }

  private store() {
    const g = new THREE.Group()
    this.at(g, STORE.x, GROUND, STORE.z)
    g.rotation.y = -0.3
    this.at(this.box(3, 2, 2.4, '#e8b26a', 0.08), 0, 1, 0, g)
    for (let i = 0; i < 6; i++) this.at(this.box(3.02, 0.04, 2.42, '#c98c45', 0.01), 0, 0.3 + i * 0.3, 0, g)
    const roof = this.box(3.5, 0.24, 2.9, '#2f7d6d', 0.08)
    roof.rotation.x = -0.12
    this.at(roof, 0, 2.15, 0, g)
    this.at(this.box(1, 1.3, 0.08, '#7c4a1f', 0.03), -0.5, 0.65, 1.22, g)
    // Sign.
    const cv = document.createElement('canvas')
    cv.width = 256
    cv.height = 96
    const ctx = cv.getContext('2d')!
    ctx.fillStyle = '#fff7ed'
    ctx.fillRect(0, 0, 256, 96)
    ctx.fillStyle = '#b45309'
    ctx.font = 'bold 54px "Baloo 2", system-ui, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('EGGS 🥚', 128, 52)
    const tex = new THREE.CanvasTexture(cv)
    tex.colorSpace = THREE.SRGBColorSpace
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.52), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }))
    this.at(sign, 0.7, 1.55, 1.25, g)
    // Crates out front fill up as eggs come in.
    for (let i = 0; i < 6; i++) {
      const crate = this.box(0.5, 0.36, 0.5, '#c98c45', 0.04)
      crate.visible = false
      this.at(crate, 0.4 + (i % 3) * 0.55, 0.18 + Math.floor(i / 3) * 0.38, 1.7, g)
      this.storeCrates.push(crate)
    }
  }

  private makeTruck() {
    const t = new THREE.Group()
    this.at(t, TRUCK_HOME.x, TRUCK_HOME.y, TRUCK_HOME.z)
    const body = new THREE.Group()
    this.at(body, 0, 0.45, 0, t)
    this.at(this.box(1.1, 0.75, 1.2, '#2563eb', 0.14), 0.75, 0.42, 0, body)
    this.at(this.box(0.55, 0.38, 1.05, '#bae6fd', 0.06), 0.95, 0.62, 0, body).material = new THREE.MeshStandardMaterial({ color: '#bae6fd', roughness: 0.15, metalness: 0.3 })
    this.at(this.box(1.6, 0.3, 1.25, '#1d4ed8', 0.06), -0.6, 0.15, 0, body)
    for (const z of [-0.6, 0.6]) this.at(this.box(1.6, 0.3, 0.06, '#f59e0b', 0.02), -0.6, 0.42, z, body)
    this.at(this.box(0.06, 0.3, 1.25, '#f59e0b', 0.02), -1.38, 0.42, 0, body)
    // Egg cartons in the back.
    for (let i = 0; i < 3; i++) this.at(this.box(0.4, 0.2, 0.9, '#fef3c7', 0.05), -1.1 + i * 0.45, 0.4, 0, body)
    this.at(this.mesh(new THREE.SphereGeometry(0.07, 8, 8), '#fde68a', { emissive: '#f59e0b' }), 1.32, 0.35, 0.4, body)
    this.at(this.mesh(new THREE.SphereGeometry(0.07, 8, 8), '#fde68a', { emissive: '#f59e0b' }), 1.32, 0.35, -0.4, body)
    const wheel = new THREE.CylinderGeometry(0.26, 0.26, 0.2, 16)
    for (const [x, z] of [[0.75, 0.62], [0.75, -0.62], [-0.85, 0.62], [-0.85, -0.62]]) {
      const w = this.mesh(wheel, '#1f2937')
      w.rotation.x = Math.PI / 2
      this.at(w, x, 0.26, z, t)
      const hub = this.mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.22, 10), '#e5e7eb', { metal: 0.6, rough: 0.3 })
      w.add(hub)
      this.wheels.push(w)
    }
    t.rotation.y = 0
    this.truck = t
  }

  private tree(x: number, z: number, s = 1, kind: 'round' | 'pine' | 'fruit' = 'round') {
    const g = new THREE.Group()
    this.at(g, x, GROUND, z)
    g.scale.setScalar(s)
    this.at(this.mesh(new THREE.CylinderGeometry(0.16, 0.24, 1.3, 7), '#7c4a1f', { flat: true }), 0, 0.65, 0, g)
    if (kind === 'pine') {
      for (let i = 0; i < 3; i++) this.at(this.mesh(new THREE.ConeGeometry(1.1 - i * 0.28, 1.2, 8), i % 2 ? '#2f7d32' : '#3a9140', { flat: true }), 0, 1.4 + i * 0.6, 0, g)
    } else {
      const greens = ['#4caf50', '#5cb85c', '#43a047']
      for (const [px, py, pz, r] of [[0, 2, 0, 0.95], [0.55, 1.7, 0.2, 0.7], [-0.5, 1.75, -0.15, 0.72], [0.1, 2.55, 0.1, 0.62]]) {
        const puff = this.mesh(new THREE.IcosahedronGeometry(r, 1), greens[Math.floor(Math.random() * 3)], { flat: true })
        this.at(puff, px, py, pz, g)
      }
      if (kind === 'fruit')
        for (let i = 0; i < 7; i++) {
          const a = rnd(0, 6.28)
          const y = rnd(1.5, 2.6)
          this.at(this.mesh(new THREE.SphereGeometry(0.11, 8, 6), '#ef4444', { rough: 0.4 }), Math.cos(a) * 0.85, y, Math.sin(a) * 0.85, g)
        }
    }
    g.rotation.y = rnd(0, 6)
    this.trees.push(g)
  }

  private nature() {
    const spots: [number, number, number, 'round' | 'pine' | 'fruit'][] = [
      [-12, -7, 1.1, 'pine'], [-6.5, -7.4, 1, 'round'], [-3.5, -7.6, 0.9, 'pine'], [0, -7.2, 1.15, 'fruit'], [3.5, -7.4, 1, 'round'],
      [7.5, -6.6, 1.2, 'pine'], [11.5, -6.5, 1, 'round'], [12, -2.5, 0.9, 'fruit'], [-12.4, 4.5, 1.05, 'round'], [-12, 8.2, 0.9, 'pine'],
      [-8.5, 8.4, 0.85, 'fruit'], [1.5, 8.6, 0.8, 'round'], [12.2, 8.4, 0.95, 'pine'],
    ]
    for (const [x, z, s, k] of spots) this.tree(x, z, s, k)
    // Bushes, rocks, flowers and grass tufts.
    for (let i = 0; i < 14; i++) {
      const x = rnd(-12.5, 12.5)
      const z = rnd(-8, 9)
      if (this.busy(x, z)) continue
      this.at(this.mesh(new THREE.IcosahedronGeometry(rnd(0.35, 0.6), 1), i % 3 ? '#4f9d3a' : '#66bb44', { flat: true }), x, GROUND + 0.25, z).scale.y = 0.75
    }
    for (let i = 0; i < 10; i++) {
      const x = rnd(-12.5, 12.5)
      const z = rnd(-8, 9)
      if (this.busy(x, z)) continue
      const r = this.mesh(new THREE.DodecahedronGeometry(rnd(0.2, 0.45), 0), '#9ca3af', { flat: true })
      r.rotation.set(rnd(0, 3), rnd(0, 3), 0)
      this.at(r, x, GROUND + 0.1, z)
    }
    const flowerGeo = new THREE.SphereGeometry(0.08, 6, 5)
    const flowers = new THREE.InstancedMesh(flowerGeo, new THREE.MeshStandardMaterial({ roughness: 0.5 }), 160)
    const tuftGeo = new THREE.ConeGeometry(0.05, 0.32, 3)
    const tufts = new THREE.InstancedMesh(tuftGeo, new THREE.MeshStandardMaterial({ color: '#5fa832', flatShading: true }), 600)
    const m = new THREE.Matrix4()
    const colors = ['#f472b6', '#facc15', '#ffffff', '#a78bfa', '#fb923c', '#f87171']
    let fi = 0
    let ti = 0
    for (let n = 0; n < 2000 && (fi < 160 || ti < 600); n++) {
      const x = rnd(-13, 13)
      const z = rnd(-8.6, 9.6)
      if (this.busy(x, z)) continue
      if (fi < 160 && Math.random() < 0.3) {
        m.makeTranslation(x, GROUND + 0.1, z)
        flowers.setMatrixAt(fi, m)
        flowers.setColorAt(fi++, new THREE.Color(colors[fi % colors.length]))
      } else if (ti < 600) {
        m.compose(new THREE.Vector3(x, GROUND + 0.14, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd(-0.3, 0.3), 0, rnd(-0.3, 0.3))), new THREE.Vector3(1, rnd(0.6, 1.3), 1))
        tufts.setMatrixAt(ti++, m)
      }
    }
    flowers.count = fi
    tufts.count = ti
    this.scene.add(flowers, tufts)
    // Clouds.
    for (let i = 0; i < 5; i++) {
      const c = new THREE.Group()
      const n = 3 + Math.floor(Math.random() * 3)
      for (let k = 0; k < n; k++) {
        const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(rnd(0.7, 1.2), 1), new THREE.MeshStandardMaterial({ color: '#ffffff', flatShading: true, roughness: 1, transparent: true, opacity: 0.95 }))
        puff.position.set(k * 0.9 - n * 0.45, rnd(-0.2, 0.3), rnd(-0.4, 0.4))
        c.add(puff)
      }
      c.position.set(rnd(-26, 26), rnd(0, 2.5), rnd(-24, -19))
      c.userData.speed = rnd(0.3, 0.7)
      this.scene.add(c)
      this.clouds.push(c)
    }
  }

  /** Is this spot taken by the field, a building or the path? */
  private busy(x: number, z: number) {
    if (x > FX0 - 0.8 && x < FX0 + FW + 0.8 && z > FZ0 - 0.8 && z < FZ0 + FH + 0.8) return true
    if (Math.hypot(x + 9.6, z + 5.2) < 3.6 || Math.hypot(x + 12, z + 1.2) < 1.2) return true
    if (Math.hypot(x - WELL.x, z - WELL.z) < 1.4) return true
    if (Math.hypot(x - STORE.x, z - STORE.z) < 2.6 || (x > 8 && z > 3.2 && z < 5.6)) return true
    if (x > 3 && x < 8 && z > 2 && z < 4.2) return true
    return false
  }

  // ---- chickens --------------------------------------------------------------

  private chickenModel() {
    const root = new THREE.Group()
    const body = new THREE.Group()
    root.add(body)
    const white = '#fffdf7'
    const b = this.mesh(new THREE.SphereGeometry(0.3, 18, 14), white, { rough: 0.9 })
    b.scale.set(0.95, 0.85, 1.15)
    this.at(b, 0, 0.42, 0, body)
    const tail = this.mesh(new THREE.ConeGeometry(0.16, 0.32, 8), white)
    tail.rotation.x = -0.9
    this.at(tail, 0, 0.6, -0.3, body)
    const wings = [-1, 1].map((s) => {
      const w = this.mesh(new THREE.SphereGeometry(0.17, 12, 10), '#f3ead8')
      w.scale.set(0.35, 0.7, 1.1)
      this.at(w, s * 0.27, 0.44, -0.02, body)
      return w
    })
    const head = new THREE.Group()
    this.at(head, 0, 0.62, 0.22, body)
    this.at(this.mesh(new THREE.SphereGeometry(0.16, 16, 12), white), 0, 0.12, 0.06, head)
    for (const [y, z, r] of [[0.3, 0.02, 0.055], [0.31, 0.09, 0.06], [0.28, 0.15, 0.05]]) this.at(this.mesh(new THREE.SphereGeometry(r, 8, 6), '#ef4444', { rough: 0.5 }), 0, y, z, head)
    const beak = this.mesh(new THREE.ConeGeometry(0.05, 0.13, 6), '#f59e0b', { rough: 0.5 })
    beak.rotation.x = Math.PI / 2
    this.at(beak, 0, 0.1, 0.25, head)
    this.at(this.mesh(new THREE.SphereGeometry(0.035, 8, 6), '#ef4444'), 0, 0.02, 0.2, head)
    for (const s of [-1, 1]) this.at(this.mesh(new THREE.SphereGeometry(0.025, 8, 6), '#111827', { rough: 0.2 }), s * 0.11, 0.16, 0.16, head)
    const legs = [-1, 1].map((s) => {
      const leg = this.mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.2, 5), '#f59e0b')
      leg.geometry.translate(0, -0.1, 0)
      this.at(leg, s * 0.1, 0.2, 0.02, root)
      const foot = this.mesh(new THREE.BoxGeometry(0.08, 0.02, 0.1), '#f59e0b')
      this.at(foot, 0, -0.2, 0.03, leg)
      return leg
    })
    const bubble = this.textSprite('!', '#ef4444', '#fff')
    bubble.scale.set(0.45, 0.45, 1)
    bubble.position.set(0, 1.25, 0)
    bubble.visible = false
    root.add(bubble)
    return { root, body, head, wings, legs, bubble }
  }

  private addChicken(at: THREE.Vector3, drop: boolean) {
    const m = this.chickenModel()
    m.root.scale.setScalar(1.35)
    const c: Chicken = { ...m, pos: at.clone(), yaw: rnd(0, 6.28), target: null, cell: null, state: drop ? 'drop' : 'wander', t: 0, food: 0.7, egg: rnd(0, 0.4), phase: rnd(0, 6), dropV: 0 }
    if (drop) c.pos.y = 9
    m.root.position.copy(c.pos)
    this.scene.add(m.root)
    this.chickens.push(c)
  }

  private randomFieldPoint() {
    return new THREE.Vector3(rnd(FX0 + 0.5, FX0 + FW - 0.5), GROUND, rnd(FZ0 + 0.5, FZ0 + FH - 0.5))
  }

  private nearestGrass(p: THREE.Vector3) {
    let best: Cell | null = null
    let bd = Infinity
    for (const cell of this.cells) {
      if (cell.amount < 0.25) continue
      if (this.chickens.some((o) => o.cell === cell)) continue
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
    let moving = false
    if (c.state === 'drop') {
      c.dropV -= 22 * dt
      c.pos.y += c.dropV * dt
      if (c.pos.y <= GROUND) {
        c.pos.y = GROUND
        if (c.dropV < -4) {
          c.dropV = -c.dropV * 0.35
          this.dust(c.pos, 8)
        } else {
          c.dropV = 0
          c.state = 'wander'
        }
      }
    } else {
      c.food = Math.max(0, c.food - dt * 0.05)
      const hungry = c.food <= 0.001
      c.bubble.visible = hungry
      if (hungry) c.bubble.position.y = 1.25 + Math.sin(this.time * 6) * 0.06
      if (!hungry && c.food > 0.25) c.egg += dt * 0.075
      if (c.egg >= 1 && c.state !== 'eat') {
        c.state = 'lay'
        c.t = 0
        c.egg = 0
      }
      if (c.state === 'lay') {
        const k = c.t / 0.9
        c.wings.forEach((w, i) => (w.rotation.z = (i ? -1 : 1) * Math.abs(Math.sin(c.t * 22)) * 0.9))
        c.body.scale.set(1 + Math.sin(k * Math.PI) * 0.15, 1 - Math.sin(k * Math.PI) * 0.15, 1 + Math.sin(k * Math.PI) * 0.1)
        if (k >= 1) {
          c.wings.forEach((w) => (w.rotation.z = 0))
          c.body.scale.set(1, 1, 1)
          const back = new THREE.Vector3(-Math.sin(c.yaw) * 0.45, 0, -Math.cos(c.yaw) * 0.45)
          this.layEgg(c.pos.clone().add(back))
          c.state = 'wander'
          c.target = null
        }
      } else if (c.state === 'eat' && c.cell) {
        const eat = Math.min(c.cell.amount, dt * 0.32)
        c.cell.amount -= eat
        c.cell.target = c.cell.amount
        c.food = Math.min(1, c.food + eat * 1.8)
        c.head.rotation.x = 0.7 + Math.abs(Math.sin(c.t * 9)) * 0.6
        if (c.food >= 1 || c.cell.amount < 0.05) {
          c.cell = null
          c.state = 'wander'
          c.target = null
          c.head.rotation.x = 0
        }
      } else {
        if (c.food < 0.6 && c.state !== 'seek') {
          const g = this.nearestGrass(c.pos)
          if (g) {
            c.cell = g
            c.state = 'seek'
            c.target = new THREE.Vector3(g.x + rnd(-0.2, 0.2), GROUND, g.z + rnd(-0.2, 0.2))
          }
        }
        if (c.state === 'seek' && c.cell && c.cell.amount < 0.1) {
          c.cell = null
          c.state = 'wander'
          c.target = null
        }
        if (!c.target) {
          if (c.t > rnd(1, 3)) {
            c.target = this.randomFieldPoint()
            c.t = 0
          }
          c.head.rotation.x = Math.max(0, Math.sin(this.time * 2 + c.phase) * 0.3)
        } else {
          const d = new THREE.Vector3().subVectors(c.target, c.pos)
          d.y = 0
          const dist = d.length()
          if (dist < 0.08) {
            c.target = null
            c.t = 0
            if (c.state === 'seek' && c.cell) c.state = 'eat'
          } else {
            const speed = (c.state === 'seek' ? 1.4 : 0.9) * (hungry ? 1.25 : 1)
            d.normalize()
            const want = Math.atan2(d.x, d.z)
            let dy = want - c.yaw
            dy = Math.atan2(Math.sin(dy), Math.cos(dy))
            c.yaw += dy * Math.min(1, dt * 8)
            c.pos.addScaledVector(d, Math.min(dist, speed * dt))
            moving = true
          }
        }
      }
    }
    // Walk cycle.
    const w = moving ? Math.sin(this.time * 14 + c.phase) : 0
    c.legs[0].rotation.x = w * 0.6
    c.legs[1].rotation.x = -w * 0.6
    c.body.position.y = moving ? Math.abs(w) * 0.05 : 0
    c.body.rotation.z = moving ? w * 0.06 : 0
    if (moving) c.head.position.z = 0.22 + Math.sin(this.time * 14 + c.phase) * 0.04
    c.root.position.copy(c.pos)
    c.root.rotation.y = c.yaw
  }

  // ---- eggs and effects ---------------------------------------------------------

  private eggGeo = new THREE.SphereGeometry(0.19, 18, 14)
  private layEgg(p: THREE.Vector3) {
    const g = new THREE.Group()
    const e = this.mesh(this.eggGeo, '#fff3d6', { rough: 0.35 })
    e.scale.set(1, 1.3, 1)
    e.position.y = 0.25
    g.add(e)
    const glow = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.4, 28), new THREE.MeshBasicMaterial({ color: '#fde047', transparent: true, opacity: 0.85 }))
    glow.rotation.x = -Math.PI / 2
    glow.position.y = 0.02
    g.add(glow)
    const hit = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), new THREE.MeshBasicMaterial({ visible: false }))
    hit.position.y = 0.2
    g.add(hit)
    g.position.copy(p)
    g.position.y = GROUND
    this.scene.add(g)
    this.eggs.push({ mesh: g, hit, born: this.time, fly: -1, from: new THREE.Vector3() })
    this.sparkle(p, '#fde047', 6)
  }

  private textSprite(text: string, bg: string | null, fg: string) {
    const cv = document.createElement('canvas')
    cv.width = 256
    cv.height = 128
    const ctx = cv.getContext('2d')!
    if (bg) {
      ctx.fillStyle = bg
      ctx.beginPath()
      ctx.arc(128, 64, 56, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = '#fff'
      ctx.lineWidth = 8
      ctx.stroke()
    }
    ctx.font = 'bold 64px "Baloo 2", system-ui, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    if (!bg) {
      ctx.lineWidth = 10
      ctx.strokeStyle = 'rgba(0,0,0,0.55)'
      ctx.strokeText(text, 128, 68)
    }
    ctx.fillStyle = fg
    ctx.fillText(text, 128, 68)
    const tex = new THREE.CanvasTexture(cv)
    tex.colorSpace = THREE.SRGBColorSpace
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }))
    sp.renderOrder = 10
    return sp
  }

  private floatText(text: string, at: THREE.Vector3, color = '#fde047') {
    const sp = this.textSprite(text, null, color)
    sp.scale.set(1.6, 0.8, 1)
    sp.position.copy(at).add(new THREE.Vector3(0, 1, 0))
    this.scene.add(sp)
    const y0 = sp.position.y
    this.fx.push({ obj: sp, t: 0, life: 1.3, update: (k) => {
      sp.position.y = y0 + ease(k) * 1.4
      ;(sp.material as THREE.SpriteMaterial).opacity = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3
      const s = 1 + back(Math.min(1, k * 4)) * 0.2
      sp.scale.set(1.6 * s, 0.8 * s, 1)
    } })
  }

  private puffGeo = new THREE.IcosahedronGeometry(0.15, 0)
  private dust(at: THREE.Vector3, n: number, color = '#e7d3a1') {
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(this.puffGeo, new THREE.MeshStandardMaterial({ color, transparent: true, flatShading: true }))
      const a = (i / n) * Math.PI * 2
      const v = new THREE.Vector3(Math.cos(a), rnd(0.4, 1), Math.sin(a)).multiplyScalar(rnd(0.8, 1.6))
      m.position.copy(at).setY(GROUND + 0.1)
      this.scene.add(m)
      this.fx.push({ obj: m, t: 0, life: 0.7, update: (k, dt) => {
        m.position.addScaledVector(v, dt * (1 - k))
        m.scale.setScalar(1 + k * 2)
        ;(m.material as THREE.MeshStandardMaterial).opacity = 1 - k
      } })
    }
  }

  private sparkle(at: THREE.Vector3, color: string, n: number) {
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.07), new THREE.MeshBasicMaterial({ color, transparent: true }))
      const v = new THREE.Vector3(rnd(-1, 1), rnd(1.5, 3), rnd(-1, 1))
      m.position.copy(at).setY(GROUND + 0.3)
      this.scene.add(m)
      this.fx.push({ obj: m, t: 0, life: 0.9, update: (k, dt) => {
        v.y -= 6 * dt
        m.position.addScaledVector(v, dt)
        m.rotation.y += dt * 8
        ;(m.material as THREE.MeshBasicMaterial).opacity = 1 - k
      } })
    }
  }

  private splash(at: THREE.Vector3) {
    // Water drops fly from the well to the cell.
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshStandardMaterial({ color: '#38bdf8', roughness: 0.1, transparent: true }))
      const from = WELL.clone().setY(GROUND + 1.2)
      const to = at.clone().add(new THREE.Vector3(rnd(-0.3, 0.3), 0.1, rnd(-0.3, 0.3)))
      this.scene.add(m)
      const delay = i * 0.04
      this.fx.push({ obj: m, t: 0, life: 0.75 + delay, update: (k0) => {
        const k = Math.max(0, (k0 * (0.75 + delay) - delay) / 0.75)
        m.position.lerpVectors(from, to, k)
        m.position.y += Math.sin(k * Math.PI) * 2.4
        ;(m.material as THREE.MeshStandardMaterial).opacity = k >= 1 ? 0 : 1
      } })
    }
  }

  private coinBurst(at: THREE.Vector3, n: number) {
    const geo = new THREE.CylinderGeometry(0.16, 0.16, 0.04, 16)
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#fbbf24', metalness: 0.8, roughness: 0.25, emissive: '#78350f', emissiveIntensity: 0.3, transparent: true }))
      m.rotation.x = Math.PI / 2
      const v = new THREE.Vector3(rnd(-1.2, 1.2), rnd(3, 5), rnd(-1.2, 1.2))
      m.position.copy(at).setY(GROUND + 1)
      this.scene.add(m)
      this.fx.push({ obj: m, t: 0, life: 1.2, update: (k, dt) => {
        v.y -= 7 * dt
        m.position.addScaledVector(v, dt)
        m.rotation.z += dt * 12
        ;(m.material as THREE.MeshStandardMaterial).opacity = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3
      } })
    }
  }

  // ---- actions -------------------------------------------------------------------

  buyChicken() {
    if (this.won) return
    if (this.coins < CHICKEN_PRICE) return this.onToast(`A chicken costs 🪙${CHICKEN_PRICE}. Sell some eggs first!`)
    this.coins -= CHICKEN_PRICE
    this.addChicken(this.randomFieldPoint(), true)
    this.emit(true)
  }

  sell() {
    if (this.selling >= 0) return
    if (!this.stored) return this.onToast('No eggs in the store yet. Tap eggs to collect them.')
    this.sellCount = this.stored
    this.stored = 0
    this.selling = 0
    this.updateCrates()
    this.emit(true)
  }

  private updateCrates() {
    this.storeCrates.forEach((c, i) => {
      const show = i < Math.ceil(this.stored / 2)
      if (show && !c.visible) {
        c.visible = true
        c.scale.setScalar(0.01)
        this.fx.push({ obj: new THREE.Object3D(), t: 0, life: 0.4, update: (k) => c.scale.setScalar(Math.max(0.01, back(k))) })
      } else if (!show) c.visible = false
    })
  }

  private water1(cell: Cell) {
    if (this.water <= 0) {
      this.onToast('The well is empty. It refills in a moment 💧')
      return
    }
    this.water--
    this.bucketAnim = 1
    this.splash(new THREE.Vector3(cell.x, GROUND, cell.z))
    window.setTimeout(() => {
      cell.target = 1
      this.sparkle(new THREE.Vector3(cell.x, GROUND, cell.z), '#86efac', 5)
    }, 700)
    this.emit(true)
  }

  // ---- input ---------------------------------------------------------------------

  private setPtr(e: PointerEvent) {
    const r = this.renderer.domElement.getBoundingClientRect()
    this.ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
    this.ray.setFromCamera(this.ptr, this.camera)
  }

  private cellAt(): Cell | null {
    const p = new THREE.Vector3()
    if (!this.ray.ray.intersectPlane(this.groundPlane, p)) return null
    const c = Math.floor(p.x - FX0)
    const r = Math.floor(p.z - FZ0)
    if (c < 0 || r < 0 || c >= FW || r >= FH) return null
    return this.cells[r * FW + c]
  }

  private onMove = (e: PointerEvent) => {
    this.setPtr(e)
    const egg = this.eggs.some((x) => x.fly < 0 && this.ray.intersectObject(x.hit).length)
    const cell = egg ? null : this.cellAt()
    this.renderer.domElement.style.cursor = egg ? 'pointer' : cell ? 'crosshair' : 'grab'
    this.hover.visible = !!cell
    if (cell) {
      this.hover.position.set(cell.x, GROUND + 0.09, cell.z)
      ;(this.hover.material as THREE.MeshBasicMaterial).color.set(this.water > 0 ? '#38bdf8' : '#f87171')
    }
  }

  private onDown = (e: PointerEvent) => {
    this.downAt = { x: e.clientX, y: e.clientY }
  }

  private onUp = (e: PointerEvent) => {
    if (!this.downAt || Math.hypot(e.clientX - this.downAt.x, e.clientY - this.downAt.y) > 8) return
    this.downAt = null
    if (this.won) return
    this.setPtr(e)
    const hit = this.eggs.find((x) => x.fly < 0 && this.ray.intersectObject(x.hit).length)
    if (hit) {
      hit.fly = 0
      hit.from.copy(hit.mesh.position)
      hit.mesh.children[1].visible = false
      return
    }
    const cell = this.cellAt()
    if (cell) {
      if (cell.target > 0.6) this.onToast('There is grass here already 🌱')
      else this.water1(cell)
    }
  }

  // ---- loop ----------------------------------------------------------------------

  private resize() {
    const w = this.host.clientWidth
    const h = this.host.clientHeight
    this.renderer.setSize(w, h)
    this.camera.aspect = w / Math.max(1, h)
    // Pull back on narrow screens so the whole island fits.
    // Narrow screens: widen the lens and step back so the whole island fits.
    const a = w / Math.max(1, h)
    this.camera.fov = a < 1 ? 42 : 34
    this.camera.updateProjectionMatrix()
    const f = Math.min(1.65, Math.max(1, 1.45 / a))
    const off = new THREE.Vector3(0.5, 25.5, 28.9).multiplyScalar(f)
    this.camera.position.copy(this.controls.target).add(off)
    this.controls.maxDistance = 46 * f
  }

  private emit(force = false) {
    if (!force && this.time - this.lastEmit < 0.25) return
    this.lastEmit = this.time
    this.onState({
      coins: this.coins,
      stored: this.stored,
      water: this.water,
      maxWater: this.maxWater,
      chickens: this.chickens.length,
      hungry: this.chickens.filter((c) => c.bubble.visible).length,
      selling: this.selling >= 0,
      goal: this.goal,
      time: this.time,
      won: this.won,
    })
  }

  private loop = () => {
    this.raf = requestAnimationFrame(this.loop)
    const dt = Math.min(0.05, this.clock.getDelta()) * this.speed
    this.time += dt
    const t = this.time

    // Grass grows towards its target and sways.
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const e = new THREE.Euler()
    const s = new THREE.Vector3()
    const p = new THREE.Vector3()
    for (const cell of this.cells) {
      cell.amount += (cell.target - cell.amount) * Math.min(1, dt * (cell.target > cell.amount ? 2.2 : 8))
      for (const id of cell.blades) {
        const b = this.bladeBase[id]
        const h = cell.amount * b.h
        e.set(b.lean + Math.sin(t * 2.2 + b.x * 1.3 + b.z) * 0.12, b.rot, Math.cos(t * 1.7 + b.z) * 0.1)
        q.setFromEuler(e)
        s.set(1, Math.max(0.001, h), 1)
        p.set(b.x, GROUND + 0.07, b.z)
        m.compose(p, q, h < 0.02 ? s.set(0.001, 0.001, 0.001) : s)
        this.blades.setMatrixAt(id, m)
      }
    }
    this.blades.instanceMatrix.needsUpdate = true

    for (const c of this.chickens) this.updateChicken(c, dt)

    // Eggs: bob, and fly to the store when collected.
    for (let i = this.eggs.length - 1; i >= 0; i--) {
      const egg = this.eggs[i]
      const age = t - egg.born
      if (egg.fly < 0) {
        const pop = Math.min(1, age * 3)
        egg.mesh.scale.setScalar(back(pop))
        egg.mesh.children[0].rotation.z = Math.sin(t * 4 + i) * 0.12
        const ring = egg.mesh.children[1] as THREE.Mesh
        ring.scale.setScalar(1 + Math.sin(t * 5) * 0.12)
      } else {
        egg.fly += dt / 0.8
        const k = Math.min(1, egg.fly)
        egg.mesh.position.lerpVectors(egg.from, STORE_DOOR, ease(k))
        egg.mesh.position.y = GROUND + Math.sin(k * Math.PI) * 3
        egg.mesh.rotation.z += dt * 10
        egg.mesh.scale.setScalar(1 - k * 0.5)
        if (k >= 1) {
          this.scene.remove(egg.mesh)
          this.eggs.splice(i, 1)
          this.stored++
          this.updateCrates()
          this.floatText('+1 🥚', STORE_DOOR, '#ffffff')
          this.emit(true)
        }
      }
    }

    // Truck trip: drive out along the road, vanish, come back with coins.
    if (this.selling >= 0) {
      this.selling += dt
      const k = this.selling
      const out = 5.5
      let x = TRUCK_HOME.x
      if (k < 1.6) x = TRUCK_HOME.x + ease(k / 1.6) * out
      else if (k < 3.2) x = TRUCK_HOME.x + out
      else if (k < 4.8) x = TRUCK_HOME.x + out - ease((k - 3.2) / 1.6) * out
      this.truck.position.x = x
      const away = k > 1.3 && k < 3.5
      this.truck.visible = !away
      this.truck.children[0].position.y = 0.45 + Math.abs(Math.sin(k * 18)) * 0.04
      this.wheels.forEach((w) => (w.rotation.y += dt * (k < 4.8 ? 10 : 0)))
      if (k > 1.6 && k < 1.6 + dt) this.dust(this.truck.position, 6)
      if (k >= 4.8) {
        this.selling = -1
        this.truck.visible = true
        this.truck.position.copy(TRUCK_HOME)
        const gain = this.sellCount * EGG_PRICE
        this.coins += gain
        this.coinBurst(TRUCK_HOME, Math.min(14, 4 + this.sellCount))
        this.floatText(`+${gain} 🪙`, TRUCK_HOME)
        if (this.coins >= this.goal && !this.won) this.won = true
        this.emit(true)
      }
    }

    // Well refills slowly; bucket dips when used.
    if (this.water < this.maxWater) {
      this.refill += dt
      if (this.refill > 2.5) {
        this.refill = 0
        this.water++
        this.emit(true)
      }
    }
    if (this.bucketAnim > 0) {
      this.bucketAnim = Math.max(0, this.bucketAnim - dt * 1.6)
      this.bucket.position.y = 1.0 - Math.sin(this.bucketAnim * Math.PI) * 0.6
    }

    // Ambient life.
    this.windmill.rotation.z -= dt * 1.2
    for (const c of this.clouds) {
      c.position.x += dt * c.userData.speed
      if (c.position.x > 24) c.position.x = -24
    }
    this.trees.forEach((g, i) => (g.rotation.z = Math.sin(t * 1.3 + i) * 0.015))
    for (let i = this.fx.length - 1; i >= 0; i--) {
      const f = this.fx[i]
      f.t += dt
      const k = Math.min(1, f.t / f.life)
      f.update(k, dt)
      if (k >= 1) {
        this.scene.remove(f.obj)
        this.fx.splice(i, 1)
      }
    }

    this.controls.update()
    this.renderer.render(this.scene, this.camera)
    this.emit()
  }

  dispose() {
    cancelAnimationFrame(this.raf)
    this.ro.disconnect()
    this.controls.dispose()
    const el = this.renderer.domElement
    el.removeEventListener('pointermove', this.onMove)
    el.removeEventListener('pointerdown', this.onDown)
    el.removeEventListener('pointerup', this.onUp)
    this.scene.traverse((o) => {
      const mesh = o as THREE.Mesh
      mesh.geometry?.dispose()
      const mat = mesh.material as THREE.Material | THREE.Material[] | undefined
      ;(Array.isArray(mat) ? mat : mat ? [mat] : []).forEach((x) => {
        ;(x as THREE.MeshStandardMaterial).map?.dispose()
        x.dispose()
      })
    })
    this.renderer.dispose()
    el.remove()
  }
}
