// The 3D Ludo table: board, glossy pawns, a rolling die, lights and camera controls.
// Knows nothing about the rules: Ludo.tsx tells it where tokens are and what to animate.
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { COLORS, SAFE, START, TRACK, baseCell, homeCell } from './engine'

type Cell = [number, number]
const toWorld = ([r, c]: Cell, y = 0) => new THREE.Vector3(c - 7, y, r - 7)
const DICE_SPOT: [number, number][] = [[-9.6, -5.2], [9.6, -5.2], [9.6, 5.2], [-9.6, 5.2]]

export interface LudoLook { table: 'wood' | 'felt' | 'space'; spin: boolean }

// ---- board texture ---------------------------------------------------------

function drawStar(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  ctx.beginPath()
  for (let i = 0; i < 10; i++) {
    const a = (Math.PI / 5) * i - Math.PI / 2
    const rr = i % 2 ? r * 0.45 : r
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr)
  }
  ctx.closePath()
  ctx.fillStyle = color
  ctx.fill()
}

function boardTexture(): THREE.CanvasTexture {
  const S = 100
  const cv = document.createElement('canvas')
  cv.width = cv.height = S * 15
  const ctx = cv.getContext('2d')!
  ctx.fillStyle = '#fffaf0'
  ctx.fillRect(0, 0, cv.width, cv.height)

  const cell = (r: number, c: number, fill: string) => {
    ctx.fillStyle = fill
    ctx.fillRect(c * S, r * S, S, S)
    ctx.strokeStyle = 'rgba(30,41,59,0.35)'
    ctx.lineWidth = 3
    ctx.strokeRect(c * S + 1.5, r * S + 1.5, S - 3, S - 3)
  }
  // Track
  TRACK.forEach(([r, c], i) => {
    const owner = START.indexOf(i)
    cell(r, c, owner >= 0 ? COLORS[owner].hex : '#ffffff')
    if (SAFE.has(i) && owner < 0) drawStar(ctx, c * S + S / 2, r * S + S / 2, S * 0.32, '#94a3b8')
    if (owner >= 0) drawStar(ctx, c * S + S / 2, r * S + S / 2, S * 0.3, 'rgba(255,255,255,0.85)')
  })
  // Home columns
  for (let p = 0; p < 4; p++) for (let k = 0; k < 5; k++) {
    const [r, c] = homeCell(p, k)
    cell(r, c, COLORS[p].hex)
  }
  // Bases
  const corners: Cell[] = [[0, 0], [0, 9], [9, 9], [9, 0]]
  corners.forEach(([r, c], p) => {
    const g = ctx.createLinearGradient(c * S, r * S, (c + 6) * S, (r + 6) * S)
    g.addColorStop(0, COLORS[p].hex)
    g.addColorStop(1, COLORS[p].dark)
    ctx.fillStyle = g
    ctx.fillRect(c * S, r * S, 6 * S, 6 * S)
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.roundRect((c + 0.8) * S, (r + 0.8) * S, 4.4 * S, 4.4 * S, S * 0.6)
    ctx.fill()
    for (let t = 0; t < 4; t++) {
      const [br, bc] = baseCell(p, t)
      ctx.beginPath()
      ctx.arc((bc + 0.5) * S, (br + 0.5) * S, S * 0.62, 0, Math.PI * 2)
      ctx.fillStyle = COLORS[p].hex
      ctx.fill()
      ctx.lineWidth = 6
      ctx.strokeStyle = COLORS[p].dark
      ctx.stroke()
    }
  })
  // Centre triangles
  const cx = 7.5 * S
  const tri = (pts: number[][], fill: string) => {
    ctx.beginPath()
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x * S, y * S) : ctx.moveTo(x * S, y * S)))
    ctx.closePath()
    ctx.fillStyle = fill
    ctx.fill()
  }
  tri([[6, 6], [6, 9], [7.5, 7.5]], COLORS[0].hex)
  tri([[6, 6], [9, 6], [7.5, 7.5]], COLORS[1].hex)
  tri([[9, 6], [9, 9], [7.5, 7.5]], COLORS[2].hex)
  tri([[6, 9], [9, 9], [7.5, 7.5]], COLORS[3].hex)
  drawStar(ctx, cx, cx, S * 0.55, 'rgba(255,255,255,0.9)')
  ctx.strokeStyle = '#1e293b'
  ctx.lineWidth = 10
  ctx.strokeRect(5, 5, cv.width - 10, cv.height - 10)

  const tex = new THREE.CanvasTexture(cv)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}

function woodTexture(base: string, grain: string) {
  const cv = document.createElement('canvas')
  cv.width = cv.height = 512
  const ctx = cv.getContext('2d')!
  ctx.fillStyle = base
  ctx.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 90; i++) {
    ctx.strokeStyle = grain
    ctx.globalAlpha = 0.08 + Math.random() * 0.12
    ctx.lineWidth = 1 + Math.random() * 3
    ctx.beginPath()
    const y = Math.random() * 512
    ctx.moveTo(0, y)
    for (let x = 0; x <= 512; x += 32) ctx.lineTo(x, y + Math.sin(x / 60 + i) * 6)
    ctx.stroke()
  }
  const t = new THREE.CanvasTexture(cv)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  return t
}

function pipTexture(n: number) {
  const cv = document.createElement('canvas')
  cv.width = cv.height = 256
  const ctx = cv.getContext('2d')!
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, 256, 256)
  const spots: Record<number, number[][]> = {
    1: [[0.5, 0.5]],
    2: [[0.25, 0.25], [0.75, 0.75]],
    3: [[0.25, 0.25], [0.5, 0.5], [0.75, 0.75]],
    4: [[0.27, 0.27], [0.73, 0.27], [0.27, 0.73], [0.73, 0.73]],
    5: [[0.27, 0.27], [0.73, 0.27], [0.5, 0.5], [0.27, 0.73], [0.73, 0.73]],
    6: [[0.27, 0.24], [0.73, 0.24], [0.27, 0.5], [0.73, 0.5], [0.27, 0.76], [0.73, 0.76]],
  }
  for (const [x, y] of spots[n]) {
    const g = ctx.createRadialGradient(x * 256 - 6, y * 256 - 6, 2, x * 256, y * 256, n === 1 ? 40 : 26)
    g.addColorStop(0, n === 1 ? '#f87171' : '#475569')
    g.addColorStop(1, n === 1 ? '#b91c1c' : '#0f172a')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(x * 256, y * 256, n === 1 ? 38 : 24, 0, Math.PI * 2)
    ctx.fill()
  }
  const t = new THREE.CanvasTexture(cv)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

// Face order of BoxGeometry: +x, -x, +y, -y, +z, -z. Opposite faces sum to 7.
const FACE_VALUES = [3, 4, 1, 6, 2, 5]
function faceUp(v: number) {
  const e = new THREE.Euler()
  if (v === 6) e.set(Math.PI, 0, 0)
  else if (v === 2) e.set(-Math.PI / 2, 0, 0)
  else if (v === 5) e.set(Math.PI / 2, 0, 0)
  else if (v === 3) e.set(0, 0, Math.PI / 2)
  else if (v === 4) e.set(0, 0, -Math.PI / 2)
  return new THREE.Quaternion().setFromEuler(e)
}

function pawnGeometry() {
  const pts = [
    [0, 0], [0.36, 0], [0.38, 0.05], [0.33, 0.12], [0.2, 0.2], [0.15, 0.36], [0.13, 0.5], [0.2, 0.56], [0.12, 0.6],
    [0.19, 0.68], [0.22, 0.78], [0.19, 0.88], [0.1, 0.95], [0, 0.97],
  ].map(([x, y]) => new THREE.Vector2(x, y))
  const g = new THREE.LatheGeometry(pts, 40)
  g.computeVertexNormals()
  return g
}

// ---- tweens ----------------------------------------------------------------

interface Tween { start: number; dur: number; step: (k: number) => void; done: () => void }
const ease = (k: number) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2)

// ---- scene -----------------------------------------------------------------

export class LudoScene {
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera: THREE.PerspectiveCamera
  private controls: OrbitControls
  private tokens: THREE.Group[][] = []
  private rings: THREE.Mesh[][] = []
  private dice: THREE.Mesh
  private tweens: Tween[] = []
  private movable = new Set<string>()
  private raf = 0
  private ro: ResizeObserver
  private ray = new THREE.Raycaster()
  private table: THREE.Mesh
  private disposables: { dispose: () => void }[] = []
  private hover: string | null = null
  onTokenClick: (p: number, t: number) => void = () => undefined
  onDiceClick: () => void = () => undefined

  private host: HTMLElement

  constructor(host: HTMLElement, look: LudoLook) {
    this.host = host
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    host.appendChild(this.renderer.domElement)
    this.renderer.domElement.style.display = 'block'
    this.renderer.domElement.style.touchAction = 'none'

    this.camera = new THREE.PerspectiveCamera(38, 1, 0.1, 200)
    this.camera.position.set(0, 21, 17)
    this.controls = new OrbitControls(this.camera, this.renderer.domElement)
    this.controls.target.set(0, 0, 0.6)
    this.controls.enableDamping = true
    this.controls.enablePan = false
    this.controls.minDistance = 14
    this.controls.maxDistance = 42
    this.controls.maxPolarAngle = 1.2
    this.controls.autoRotate = look.spin
    this.controls.autoRotateSpeed = 0.4

    // Lights
    this.scene.add(new THREE.HemisphereLight(0xfff4e0, 0x334155, 1.3))
    const sun = new THREE.DirectionalLight(0xffffff, 2.4)
    sun.position.set(-8, 20, 10)
    sun.castShadow = true
    sun.shadow.mapSize.set(2048, 2048)
    const sc = sun.shadow.camera
    sc.left = sc.bottom = -14
    sc.right = sc.top = 14
    sun.shadow.bias = -0.0005
    this.scene.add(sun)
    const rim = new THREE.PointLight(0xa78bfa, 30, 40)
    rim.position.set(10, 6, -10)
    this.scene.add(rim)

    // Table
    const tableMat = new THREE.MeshStandardMaterial({ roughness: 0.85 })
    this.table = new THREE.Mesh(new THREE.CircleGeometry(30, 64), tableMat)
    this.table.rotation.x = -Math.PI / 2
    this.table.position.y = -0.62
    this.table.receiveShadow = true
    this.scene.add(this.table)
    this.setLook(look)

    // Board: a thick slab with the printed top and a wooden frame.
    const top = boardTexture()
    const frameTex = woodTexture('#7c4a21', '#2b1606')
    const side = new THREE.MeshStandardMaterial({ map: frameTex, roughness: 0.6 })
    const board = new THREE.Mesh(new THREE.BoxGeometry(15, 0.5, 15), [side, side, new THREE.MeshStandardMaterial({ map: top, roughness: 0.55 }), side, side, side])
    board.position.y = -0.25
    board.receiveShadow = true
    board.castShadow = true
    this.scene.add(board)
    const frame = new THREE.Mesh(new RoundedBoxGeometry(16.2, 0.62, 16.2, 4, 0.18), new THREE.MeshStandardMaterial({ map: frameTex, roughness: 0.45, metalness: 0.05 }))
    frame.position.y = -0.33
    frame.castShadow = frame.receiveShadow = true
    this.scene.add(frame)
    this.disposables.push(top, frameTex, board.geometry, frame.geometry)

    // Tokens
    const pawn = pawnGeometry()
    const ringGeo = new THREE.TorusGeometry(0.44, 0.06, 12, 40)
    this.disposables.push(pawn, ringGeo)
    for (let p = 0; p < 4; p++) {
      const mat = new THREE.MeshPhysicalMaterial({ color: COLORS[p].hex, roughness: 0.22, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.12, emissive: COLORS[p].hex, emissiveIntensity: 0 })
      this.tokens.push([])
      this.rings.push([])
      for (let t = 0; t < 4; t++) {
        const g = new THREE.Group()
        const m = new THREE.Mesh(pawn, mat.clone())
        m.castShadow = true
        m.scale.setScalar(1.05)
        m.userData = { p, t }
        g.add(m)
        const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.9 }))
        ring.rotation.x = -Math.PI / 2
        ring.position.y = 0.03
        ring.visible = false
        g.add(ring)
        g.position.copy(toWorld(baseCell(p, t)))
        g.visible = false
        this.scene.add(g)
        this.tokens[p].push(g)
        this.rings[p].push(ring)
      }
    }

    // Die
    const mats = FACE_VALUES.map((v) => new THREE.MeshStandardMaterial({ map: pipTexture(v), roughness: 0.35 }))
    this.dice = new THREE.Mesh(new RoundedBoxGeometry(1.15, 1.15, 1.15, 5, 0.16), mats)
    this.dice.castShadow = true
    this.dice.position.set(-9.6, -0.62 + 0.575, -5.2)
    this.dice.userData = { dice: true }
    this.scene.add(this.dice)
    this.disposables.push(this.dice.geometry, ...mats.map((m) => m.map!), ...mats)

    // Input
    const el = this.renderer.domElement
    let downAt: { x: number; y: number } | null = null
    el.addEventListener('pointerdown', (e) => (downAt = { x: e.clientX, y: e.clientY }))
    el.addEventListener('pointerup', (e) => {
      if (!downAt || Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 6) return
      const hit = this.pick(e)
      if (hit === 'dice') this.onDiceClick()
      else if (hit) this.onTokenClick(hit.p, hit.t)
    })
    el.addEventListener('pointermove', (e) => {
      const hit = this.pick(e)
      const key = hit && hit !== 'dice' ? `${hit.p}-${hit.t}` : hit
      this.hover = key && (key === 'dice' || this.movable.has(key)) ? key : null
      el.style.cursor = this.hover ? 'pointer' : 'grab'
    })

    this.ro = new ResizeObserver(() => this.resize())
    this.ro.observe(host)
    this.resize()
    const loop = (now: number) => {
      this.raf = requestAnimationFrame(loop)
      this.tick(now)
    }
    this.raf = requestAnimationFrame(loop)
  }

  setLook(look: LudoLook) {
    const m = this.table.material as THREE.MeshStandardMaterial
    m.map?.dispose()
    if (look.table === 'wood') {
      m.map = woodTexture('#b07a45', '#5b3412')
      m.map.repeat.set(6, 6)
      m.color.set('#ffffff')
      this.scene.background = null
    } else if (look.table === 'felt') {
      m.map = null
      m.color.set('#166534')
    } else {
      m.map = null
      m.color.set('#1e1b4b')
    }
    m.needsUpdate = true
    this.controls.autoRotate = look.spin
  }

  private pick(e: PointerEvent): { p: number; t: number } | 'dice' | null {
    const r = this.renderer.domElement.getBoundingClientRect()
    const v = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
    this.ray.setFromCamera(v, this.camera)
    const objs: THREE.Object3D[] = [this.dice]
    for (const row of this.tokens) for (const g of row) if (g.visible) objs.push(g.children[0])
    const hit = this.ray.intersectObjects(objs, false)[0]
    if (!hit) return null
    if (hit.object.userData.dice) return 'dice'
    return hit.object.userData as { p: number; t: number }
  }

  private resize() {
    const w = this.host.clientWidth
    const h = this.host.clientHeight
    if (!w || !h) return
    this.renderer.setSize(w, h)
    this.camera.aspect = w / h
    // Keep the whole table in view on narrow screens.
    this.camera.fov = w / h < 1 ? 52 : 38
    this.camera.updateProjectionMatrix()
  }

  private tick(now: number) {
    for (const tw of this.tweens.slice()) {
      const k = Math.min(1, (now - tw.start) / tw.dur)
      tw.step(k)
      if (k >= 1) {
        this.tweens.splice(this.tweens.indexOf(tw), 1)
        tw.done()
      }
    }
    // Movable tokens bob and glow.
    const s = now / 1000
    for (let p = 0; p < 4; p++)
      for (let t = 0; t < 4; t++) {
        const on = this.movable.has(`${p}-${t}`)
        const mesh = this.tokens[p][t].children[0] as THREE.Mesh
        const mat = mesh.material as THREE.MeshPhysicalMaterial
        mat.emissiveIntensity = on ? 0.25 + Math.sin(s * 6) * 0.2 : 0
        mesh.position.y = on ? Math.abs(Math.sin(s * 4 + t)) * 0.25 : 0
        mesh.scale.setScalar(this.hover === `${p}-${t}` ? 1.25 : 1.05)
        this.rings[p][t].visible = on
        if (on) this.rings[p][t].scale.setScalar(1 + Math.sin(s * 6) * 0.12)
      }
    if (this.hover === 'dice' && !this.tweens.length) this.dice.rotation.y += 0.02
    this.controls.update()
    this.renderer.render(this.scene, this.camera)
  }

  private tween(dur: number, step: (k: number) => void) {
    return new Promise<void>((resolve) => this.tweens.push({ start: performance.now(), dur, step, done: resolve }))
  }

  /** Place every token where the game state says, spreading out tokens that share a square. */
  layout(cells: (Cell | null)[][], animate = false) {
    const groups = new Map<string, { p: number; t: number }[]>()
    cells.forEach((row, p) => row.forEach((c, t) => {
      if (!c) return
      const k = `${c[0].toFixed(2)},${c[1].toFixed(2)}`
      groups.set(k, [...(groups.get(k) ?? []), { p, t }])
    }))
    const jobs: Promise<void>[] = []
    cells.forEach((row, p) => row.forEach((c, t) => {
      const g = this.tokens[p][t]
      g.visible = !!c
      if (!c) return
      const mates = groups.get(`${c[0].toFixed(2)},${c[1].toFixed(2)}`)!
      const i = mates.findIndex((m) => m.p === p && m.t === t)
      const n = mates.length
      const off = n > 1 ? new THREE.Vector3(Math.cos((i / n) * Math.PI * 2) * 0.24, 0, Math.sin((i / n) * Math.PI * 2) * 0.24) : new THREE.Vector3()
      const target = toWorld(c).add(off)
      const scale = n > 1 ? 0.72 : 1
      if (animate && g.position.distanceTo(target) > 0.01) {
        const from = g.position.clone()
        const s0 = g.scale.x
        jobs.push(this.tween(260, (k) => {
          g.position.lerpVectors(from, target, ease(k))
          g.scale.setScalar(s0 + (scale - s0) * k)
        }))
      } else {
        g.position.copy(target)
        g.scale.setScalar(scale)
      }
    }))
    return Promise.all(jobs)
  }

  setMovable(list: { p: number; t: number }[]) {
    this.movable = new Set(list.map((m) => `${m.p}-${m.t}`))
  }

  /** Hop a token square by square. */
  async hop(p: number, t: number, path: Cell[], speed = 1) {
    const g = this.tokens[p][t]
    g.scale.setScalar(1)
    for (const c of path) {
      const from = g.position.clone()
      const to = toWorld(c)
      await this.tween(170 / speed, (k) => {
        g.position.lerpVectors(from, to, k)
        g.position.y = Math.sin(k * Math.PI) * 0.7
      })
    }
  }

  /** A captured token flies back to its base. */
  async sendHome(p: number, t: number, to: Cell) {
    const g = this.tokens[p][t]
    const from = g.position.clone()
    const end = toWorld(to)
    await this.tween(650, (k) => {
      g.position.lerpVectors(from, end, ease(k))
      g.position.y = Math.sin(k * Math.PI) * 4
      g.rotation.z = k * Math.PI * 4
    })
    g.rotation.z = 0
  }

  /** Throw the die beside the player whose turn it is; resolves when it shows `value`. */
  async roll(value: number, player: number) {
    const [x, z] = DICE_SPOT[player]
    const restY = -0.62 + 0.575
    const end = new THREE.Vector3(x, restY, z)
    const start = new THREE.Vector3(x * 0.55, restY + 4, z * 0.3)
    const q0 = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6))
    const yaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.random() * Math.PI * 2)
    const q1 = yaw.multiply(faceUp(value))
    const spin = new THREE.Vector3(Math.random() - 0.5, 1, Math.random() - 0.5).normalize()
    await this.tween(900, (k) => {
      const e = 1 - Math.pow(1 - k, 3)
      this.dice.position.lerpVectors(start, end, e)
      // Bounce twice as it lands.
      this.dice.position.y = restY + Math.abs(Math.cos(k * Math.PI * 2.5)) * 3.5 * (1 - k) * (1 - k)
      const tumble = new THREE.Quaternion().setFromAxisAngle(spin, (1 - e) * Math.PI * 6)
      this.dice.quaternion.slerpQuaternions(q0, q1, e).premultiply(tumble)
    })
    this.dice.quaternion.copy(q1)
  }

  /** Turn the view so a player's base is at the near-left corner (the classic seat). */
  faceSeat(p: number) {
    const [dx, dz] = [[-1, 0], [0, -1], [1, 0], [0, 1]][p]
    const d = 17
    this.camera.position.set(dx * d, 21, dz * d)
    this.controls.target.set(0, 0, 0)
    this.controls.update()
  }

  resetView() {
    this.faceSeat(3)
  }

  dispose() {
    cancelAnimationFrame(this.raf)
    this.ro.disconnect()
    this.controls.dispose()
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh
      if (m.material) (Array.isArray(m.material) ? m.material : [m.material]).forEach((x) => x.dispose())
    })
    this.disposables.forEach((d) => d.dispose())
    this.renderer.dispose()
    this.renderer.domElement.remove()
  }
}
