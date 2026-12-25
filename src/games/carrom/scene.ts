// The 3D carrom table. Draws the board, discs and aiming guide; the physics lives in
// physics.ts and the rules in Carrom.tsx. Every frame it calls onFrame(dt) and then
// copies disc positions from the shared array.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { BASE_X, BASE_Y, POCKETS, POCKET_R, type Disc } from './physics'

const K = 7 // world units per board unit
const H = 0.14 // coin thickness

export type CarromView = 'player' | 'top' | 'opponent'
export interface CarromLook { board: 'maple' | 'teak' | 'candy' }

const BOARDS = {
  maple: { a: '#f6deb0', b: '#e9c58b', ink: '#7c2d12', red: '#dc2626', frame: ['#3b2412', '#1a0f06'] },
  teak: { a: '#d79a5b', b: '#b8743a', ink: '#3f1d0b', red: '#b91c1c', frame: ['#2a160a', '#120904'] },
  candy: { a: '#fbe7f3', b: '#e9d5ff', ink: '#6d28d9', red: '#ec4899', frame: ['#1d4ed8', '#1e1b4b'] },
}

function boardTexture(look: CarromLook) {
  const c = BOARDS[look.board]
  const S = 1400
  const cv = document.createElement('canvas')
  cv.width = cv.height = S
  const ctx = cv.getContext('2d')!
  const u = (v: number) => ((v + 1) / 2) * S // board unit → px
  const g = ctx.createRadialGradient(S / 2, S / 2, 50, S / 2, S / 2, S * 0.75)
  g.addColorStop(0, c.a)
  g.addColorStop(1, c.b)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, S, S)
  // Wood grain
  for (let i = 0; i < 160; i++) {
    ctx.strokeStyle = c.ink
    ctx.globalAlpha = 0.025 + Math.random() * 0.03
    ctx.lineWidth = 1 + Math.random() * 2
    ctx.beginPath()
    const y = Math.random() * S
    ctx.moveTo(0, y)
    for (let x = 0; x <= S; x += 40) ctx.lineTo(x, y + Math.sin(x / 90 + i) * 8)
    ctx.stroke()
  }
  ctx.globalAlpha = 1
  ctx.strokeStyle = c.ink
  ctx.lineWidth = 4
  // Baselines: two parallel lines with red circles at the ends, on all four sides.
  for (let side = 0; side < 4; side++) {
    ctx.save()
    ctx.translate(S / 2, S / 2)
    ctx.rotate((side * Math.PI) / 2)
    ctx.translate(-S / 2, -S / 2)
    const y1 = u(BASE_Y[0] - 0.056)
    const y2 = u(BASE_Y[0] + 0.056)
    ctx.beginPath()
    ctx.moveTo(u(-BASE_X), y1)
    ctx.lineTo(u(BASE_X), y1)
    ctx.moveTo(u(-BASE_X), y2)
    ctx.lineTo(u(BASE_X), y2)
    ctx.stroke()
    for (const x of [-BASE_X, BASE_X]) {
      ctx.beginPath()
      ctx.arc(u(x), u(BASE_Y[0]), (0.056 * S) / 2, 0, Math.PI * 2)
      ctx.fillStyle = c.red
      ctx.fill()
      ctx.stroke()
    }
    // Diagonal arrow towards the corner pocket
    ctx.beginPath()
    ctx.moveTo(u(0.36), u(0.36))
    ctx.lineTo(u(0.78), u(0.78))
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(u(0.4), u(0.4), 22, Math.PI * 0.75, Math.PI * 1.75, true)
    ctx.stroke()
    ctx.restore()
  }
  // Centre circles and star
  for (const [r, w] of [[0.17, 4], [0.045, 3]] as const) {
    ctx.lineWidth = w
    ctx.beginPath()
    ctx.arc(S / 2, S / 2, (r * S) / 2, 0, Math.PI * 2)
    ctx.stroke()
  }
  ctx.fillStyle = c.red
  ctx.globalAlpha = 0.85
  ctx.beginPath()
  for (let i = 0; i < 16; i++) {
    const a = (Math.PI / 8) * i
    const rr = i % 2 ? 0.035 * S : 0.075 * S
    ctx.lineTo(S / 2 + Math.cos(a) * rr, S / 2 + Math.sin(a) * rr)
  }
  ctx.closePath()
  ctx.fill()
  ctx.globalAlpha = 1
  // Pockets
  for (const [px, py] of POCKETS) {
    const pg = ctx.createRadialGradient(u(px), u(py), 2, u(px), u(py), (POCKET_R * S) / 2)
    pg.addColorStop(0, '#000')
    pg.addColorStop(0.8, '#111')
    pg.addColorStop(1, '#3b2a1a')
    ctx.fillStyle = pg
    ctx.beginPath()
    ctx.arc(u(px), u(py), (POCKET_R * S) / 2 + 3, 0, Math.PI * 2)
    ctx.fill()
  }
  const t = new THREE.CanvasTexture(cv)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

function coinTop(fill: string, ring: string, star = false) {
  const cv = document.createElement('canvas')
  cv.width = cv.height = 256
  const ctx = cv.getContext('2d')!
  const g = ctx.createRadialGradient(100, 90, 10, 128, 128, 140)
  g.addColorStop(0, fill)
  g.addColorStop(1, ring)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 256, 256)
  ctx.strokeStyle = ring
  for (const r of [112, 86, 40]) {
    ctx.lineWidth = r === 40 ? 6 : 5
    ctx.globalAlpha = 0.55
    ctx.beginPath()
    ctx.arc(128, 128, r, 0, Math.PI * 2)
    ctx.stroke()
  }
  if (star) {
    ctx.globalAlpha = 0.9
    ctx.fillStyle = '#2563eb'
    ctx.beginPath()
    for (let i = 0; i < 10; i++) {
      const a = (Math.PI / 5) * i - Math.PI / 2
      const rr = i % 2 ? 30 : 72
      ctx.lineTo(128 + Math.cos(a) * rr, 128 + Math.sin(a) * rr)
    }
    ctx.closePath()
    ctx.fill()
  }
  const t = new THREE.CanvasTexture(cv)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

const COIN_LOOK: Record<string, [string, string, boolean]> = {
  white: ['#fffaf0', '#d8c7a0', false],
  black: ['#4b4b4b', '#0b0b0b', false],
  queen: ['#ff6b6b', '#9f1239', false],
  striker: ['#ffffff', '#93c5fd', true],
}

export class CarromScene {
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200)
  private meshes = new Map<string, THREE.Mesh>()
  private surface: THREE.Mesh
  private frameMat: THREE.MeshStandardMaterial[] = []
  private aim: THREE.Mesh
  private guide: THREE.Line
  private ghost: THREE.Mesh
  private raf = 0
  private last = 0
  private ro: ResizeObserver
  private ray = new THREE.Raycaster()
  private plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
  private camGoal = new THREE.Vector3()
  private disposables: { dispose: () => void }[] = []
  private host: HTMLElement
  discs: Disc[] = []
  onFrame: (dt: number) => void = () => undefined

  constructor(host: HTMLElement, look: CarromLook) {
    this.host = host
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.domElement.style.display = 'block'
    this.renderer.domElement.style.touchAction = 'none'
    host.appendChild(this.renderer.domElement)

    this.scene.add(new THREE.HemisphereLight(0xfff7e6, 0x3b2f2f, 1.2))
    const lamp = new THREE.SpotLight(0xffffff, 900, 60, 0.75, 0.45, 1.6)
    lamp.position.set(0, 22, 2)
    lamp.castShadow = true
    lamp.shadow.mapSize.set(2048, 2048)
    lamp.shadow.bias = -0.0004
    this.scene.add(lamp, lamp.target)
    const fill = new THREE.DirectionalLight(0xc4b5fd, 0.6)
    fill.position.set(-10, 8, -8)
    this.scene.add(fill)

    // Floor
    const floor = new THREE.Mesh(new THREE.CircleGeometry(40, 48), new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.9 }))
    floor.rotation.x = -Math.PI / 2
    floor.position.y = -1.3
    floor.receiveShadow = true
    this.scene.add(floor)

    // Playing surface
    this.surface = new THREE.Mesh(new THREE.BoxGeometry(2 * K, 0.4, 2 * K), new THREE.MeshStandardMaterial({ roughness: 0.38, metalness: 0.02 }))
    this.surface.position.y = -0.2
    this.surface.receiveShadow = true
    this.scene.add(this.surface)
    // Frame: four rounded rails
    const railGeo = new RoundedBoxGeometry(2 * K + 2.4, 0.55, 1.2, 4, 0.2)
    for (let i = 0; i < 4; i++) {
      const mat = new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.1 })
      this.frameMat.push(mat)
      const rail = new THREE.Mesh(railGeo, mat)
      rail.castShadow = rail.receiveShadow = true
      const a = (i * Math.PI) / 2
      rail.position.set(Math.sin(a) * (K + 0.6), 0.05, Math.cos(a) * (K + 0.6))
      rail.rotation.y = a
      this.scene.add(rail)
    }
    // Pocket holes with a little depth
    const holeGeo = new THREE.CylinderGeometry(POCKET_R * K, POCKET_R * K * 0.85, 0.5, 32, 1, true)
    const holeMat = new THREE.MeshBasicMaterial({ color: 0x050505, side: THREE.BackSide })
    for (const [px, py] of POCKETS) {
      const hole = new THREE.Mesh(holeGeo, holeMat)
      hole.position.set(px * K, -0.24, py * K)
      this.scene.add(hole)
    }
    this.disposables.push(railGeo, holeGeo, floor.geometry)
    this.setLook(look)

    // Aim arrow, guide line and ghost striker
    this.aim = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.14), new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.85, depthWrite: false }))
    this.aim.rotation.x = -Math.PI / 2
    this.aim.position.y = H + 0.02
    this.aim.visible = false
    this.scene.add(this.aim)
    const gGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(1, 0, 0)])
    this.guide = new THREE.Line(gGeo, new THREE.LineDashedMaterial({ color: 0xffffff, dashSize: 0.18, gapSize: 0.12, transparent: true, opacity: 0.8 }))
    this.guide.visible = false
    this.scene.add(this.guide)
    this.ghost = new THREE.Mesh(new THREE.RingGeometry(0.33, 0.4, 32), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, depthWrite: false }))
    this.ghost.rotation.x = -Math.PI / 2
    this.ghost.visible = false
    this.scene.add(this.ghost)

    this.setView('player', true)
    this.ro = new ResizeObserver(() => this.resize())
    this.ro.observe(host)
    this.resize()
    const loop = (now: number) => {
      this.raf = requestAnimationFrame(loop)
      const dt = Math.min(0.1, (now - (this.last || now)) / 1000)
      this.last = now
      this.onFrame(dt)
      this.sync(now)
      this.camera.position.lerp(this.camGoal, 0.08)
      this.camera.lookAt(0, 0, 0)
      this.renderer.render(this.scene, this.camera)
    }
    this.raf = requestAnimationFrame(loop)
  }

  get canvas() {
    return this.renderer.domElement
  }

  setLook(look: CarromLook) {
    const m = this.surface.material as THREE.MeshStandardMaterial
    m.map?.dispose()
    m.map = boardTexture(look)
    m.needsUpdate = true
    const [a] = BOARDS[look.board].frame
    for (const f of this.frameMat) f.color.set(a)
  }

  setView(v: CarromView, snap = false) {
    if (v === 'top') this.camGoal.set(0, 27, 0.01)
    else this.camGoal.set(0, 17, v === 'player' ? 14.5 : -14.5)
    if (snap) this.camera.position.copy(this.camGoal)
  }

  private resize() {
    const w = this.host.clientWidth
    const h = this.host.clientHeight
    if (!w || !h) return
    this.renderer.setSize(w, h)
    this.camera.aspect = w / h
    this.camera.fov = w / h < 1 ? 56 : 40
    this.camera.updateProjectionMatrix()
  }

  private meshFor(d: Disc) {
    let m = this.meshes.get(d.id)
    if (m) return m
    const [fill, ring, star] = COIN_LOOK[d.kind]
    const top = coinTop(fill, ring, star)
    const side = new THREE.MeshPhysicalMaterial({ color: d.kind === 'black' ? '#1f1f1f' : d.kind === 'queen' ? '#be123c' : d.kind === 'striker' ? '#e0f2fe' : '#efe3c4', roughness: 0.3, clearcoat: 0.8 })
    const face = new THREE.MeshPhysicalMaterial({ map: top, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.1 })
    const h = d.kind === 'striker' ? H * 1.15 : H
    m = new THREE.Mesh(new THREE.CylinderGeometry(d.r * K, d.r * K, h, 40), [side, face, face])
    m.castShadow = true
    m.receiveShadow = true
    m.userData.h = h
    this.disposables.push(m.geometry, top)
    this.scene.add(m)
    this.meshes.set(d.id, m)
    return m
  }

  /** Copy positions from the discs; pocketed discs sink into their pocket. */
  private sync(now: number) {
    for (const d of this.discs) {
      const m = this.meshFor(d)
      const h = m.userData.h as number
      if (!d.pocketed) {
        m.visible = true
        m.userData.sink = 0
        m.position.set(d.x * K, h / 2, d.y * K)
        m.scale.setScalar(1)
        // Roll a little for life.
        m.rotation.y += Math.hypot(d.vx, d.vy) * 0.05
        continue
      }
      if (!m.visible) continue
      if (!m.userData.sink) m.userData.sink = now
      const k = Math.min(1, (now - m.userData.sink) / 380)
      const [px, py] = POCKETS[d.pocket ?? 0]
      m.position.x += (px * K - m.position.x) * 0.25
      m.position.z += (py * K - m.position.z) * 0.25
      m.position.y = h / 2 - k * 0.6
      m.scale.setScalar(1 - k * 0.4)
      if (k >= 1) m.visible = false
    }
  }

  /** Where on the board (board units) a pointer is. */
  boardPoint(e: { clientX: number; clientY: number }): { x: number; y: number } | null {
    const r = this.renderer.domElement.getBoundingClientRect()
    this.ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), this.camera)
    const p = new THREE.Vector3()
    if (!this.ray.ray.intersectPlane(this.plane, p)) return null
    return { x: p.x / K, y: p.z / K }
  }

  /** Show the aiming arrow (power 0..1) and the path to the first thing the striker would hit. */
  setAim(a: { x: number; y: number; ang: number; power: number } | null) {
    this.aim.visible = this.guide.visible = this.ghost.visible = !!a && a.power > 0.02
    if (!a || a.power <= 0.02) return
    const len = 0.6 + a.power * 3.2
    const dx = Math.cos(a.ang)
    const dy = Math.sin(a.ang)
    this.aim.scale.set(len, 1, 1)
    this.aim.position.set((a.x + (dx * len) / K / 2) * K, H + 0.02, (a.y + (dy * len) / K / 2) * K)
    this.aim.rotation.set(-Math.PI / 2, 0, -a.ang)
    ;(this.aim.material as THREE.MeshBasicMaterial).color.setHSL(0.33 - a.power * 0.33, 0.85, 0.5)
    // March along the ray to the first disc or cushion.
    const sr = this.discs.find((d) => d.kind === 'striker')?.r ?? 0.056
    let t = 0
    let hit = false
    for (; t < 3; t += 0.004) {
      const x = a.x + dx * t
      const y = a.y + dy * t
      if (Math.abs(x) > 1 - sr || Math.abs(y) > 1 - sr) break
      if (this.discs.some((d) => d.kind !== 'striker' && !d.pocketed && Math.hypot(d.x - x, d.y - y) < d.r + sr)) {
        hit = true
        break
      }
    }
    const end = new THREE.Vector3((a.x + dx * t) * K, H + 0.03, (a.y + dy * t) * K)
    this.guide.geometry.setFromPoints([new THREE.Vector3(a.x * K, H + 0.03, a.y * K), end])
    this.guide.computeLineDistances()
    this.ghost.position.copy(end)
    this.ghost.visible = hit
  }

  dispose() {
    cancelAnimationFrame(this.raf)
    this.ro.disconnect()
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh
      if (m.material) (Array.isArray(m.material) ? m.material : [m.material]).forEach((x) => {
        ;(x as THREE.MeshStandardMaterial).map?.dispose()
        x.dispose()
      })
      if (m.geometry) m.geometry.dispose()
    })
    this.disposables.forEach((d) => d.dispose())
    this.renderer.dispose()
    this.renderer.domElement.remove()
  }
}
