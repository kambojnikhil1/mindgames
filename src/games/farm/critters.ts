// Moving animals. `Walker` moves legs, neck and tail bones itself; `Wildlife` is everything that only lives around the farm.
import * as THREE from 'three'
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js'
import type { Wild } from './data'
import { FH, FW, FX0, FZ0, LAYOUT, type Quality } from './layout'
import { landHeight, rng, weather, type Assets, type Gltf, type Weather } from './world'

/** A copy of a skinned model in its own group. */
export function skinned(g: Gltf, size: number, w: Weather, mat?: THREE.Material, shadow = true) {
  const inner = cloneSkinned(g.scene) as THREE.Group
  inner.traverse((o) => {
    const m = o as THREE.SkinnedMesh
    if (!m.isMesh) return
    m.castShadow = m.receiveShadow = shadow
    m.frustumCulled = false
    const own = m.material as THREE.MeshStandardMaterial
    if (mat && own.map) m.material = mat
    if (own.transparent) { own.transparent = false; own.alphaTest = 0.4 }
    weather(m.material as THREE.Material, w)
  })
  const root = new THREE.Group()
  root.scale.setScalar(size)
  root.add(inner)
  return { root, inner }
}

const LEGS = ['fl', 'fr', 'bl', 'br'] as const
const AT = { fl: 0, br: 0.08, fr: 0.5, bl: 0.58 } // when each foot steps, in parts of a stride
export interface Gait { stride: number; swing: number; graze: number; tail: number; run?: number }
export const GAITS = {
  sheep: { stride: 0.75, swing: 0.42, graze: 0.95, tail: 0 },
  cow: { stride: 1.35, swing: 0.34, graze: 0.95, tail: 0 },
  horse: { stride: 1.5, swing: 0.34, graze: 0.95, tail: 0 },
  pig: { stride: 0.6, swing: 0.36, graze: 0.45, tail: 0 },
  fox: { stride: 0.8, swing: 0.5, graze: 0.5, tail: 0.12, run: 1.5 },
  dog: { stride: 0.95, swing: 0.5, graze: 0.5, tail: 0.5, run: 1.8 },
} satisfies Record<string, Gait>

export class Walker {
  root: THREE.Group
  private bones = new Map<string, { o: THREE.Object3D; rest: THREE.Quaternion; y: number }>()
  private gait: Gait
  private phase = Math.random()
  private down = 0
  private t = Math.random() * 40
  private e = new THREE.Euler()
  private q = new THREE.Quaternion()
  private go = 0
  constructor(g: Gltf, kind: keyof typeof GAITS, size: number, w: Weather) {
    const { root, inner } = skinned(g, size, w)
    this.root = root
    this.gait = GAITS[kind]
    for (const n of ['body', 'neck', 'head', 'tail', ...LEGS.flatMap((l) => [`leg_${l}`, `shin_${l}`])]) {
      const o = inner.getObjectByName(n)
      if (o) this.bones.set(n, { o, rest: o.quaternion.clone(), y: o.position.y })
    }
  }
  private turn(n: string, x: number, y = 0, z = 0) {
    const b = this.bones.get(n)
    if (b) b.o.quaternion.copy(b.rest).multiply(this.q.setFromEuler(this.e.set(x, y, z)))
  }
  /** `speed` over the ground, `graze` 0..1 head down, `look` side to side. */
  update(dt: number, speed: number, graze: number, chew = 0) {
    this.t += dt
    const g = this.gait
    const size = this.root.scale.y
    const running = g.run && speed > g.run ? 1 : 0
    this.phase = (this.phase + (speed / (g.stride * size * (running ? 1.7 : 1))) * dt) % 1
    this.go = THREE.MathUtils.damp(this.go, Math.min(1, speed / 0.35), 9, dt)
    this.down = THREE.MathUtils.damp(this.down, graze, 3, dt)
    for (const l of LEGS) {
      // Running: front legs together, then back legs. Walking: one after another.
      const at = running ? (l[0] === 'f' ? 0 : 0.5) + (l[1] === 'l' ? 0 : 0.08) : AT[l]
      const a = (this.phase + at) * Math.PI * 2
      const swing = g.swing * (running ? 1.45 : 1) * this.go
      this.turn(`leg_${l}`, -Math.sin(a) * swing)
      // The knee bends while the foot is in the air, moving forward.
      this.turn(`shin_${l}`, Math.max(0, Math.cos(a)) * swing * (l[0] === 'f' ? 1.5 : 1.1))
    }
    const k = this.down
    const t = this.t
    this.turn('neck', k * g.graze + Math.sin(this.phase * Math.PI * 4) * 0.035 * this.go + Math.sin(t * 0.9) * 0.02, Math.sin(t * 0.37) * 0.16 * (1 - this.go))
    this.turn('head', k * g.graze * 0.3 + Math.max(0, Math.sin(t * 8)) * 0.09 * chew, Math.sin(t * 0.37 + 0.5) * 0.14 * (1 - k))
    const flick = Math.max(0, Math.sin(t * 0.8)) * Math.sin(t * 5.2)
    this.turn('tail', g.tail + (running ? 0.25 : 0), 0, g.tail ? Math.sin(t * (g === GAITS.dog ? 9 : 3)) * 0.22 : flick * 0.32)
    const body = this.bones.get('body')
    if (body) body.o.position.y = body.y + (running ? Math.abs(Math.sin(this.phase * Math.PI * 2)) * 0.09 : Math.abs(Math.sin(this.phase * Math.PI * 4)) * 0.014) * this.go
  }
}

/** The raven has no skeleton: its wings beat a few times, then glide. */
function ravenWings(a: Assets, w: Weather) {
  a.models.raven.scene.traverse((o) => {
    if (!(o as THREE.Mesh).isMesh) return
    weather((o as THREE.Mesh).material as THREE.Material, w, { key: 'raven', extra: (s) => {
      s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        float beat = uTime * 7.0 + modelMatrix[3].x * 0.6;
        float far = max(0.0, abs(position.x) - 0.09);
        transformed.y += far * (0.16 + sin(beat - far * 1.4) * 0.5 * smoothstep(-0.3, 0.5, sin(uTime * 0.8 + modelMatrix[3].x * 0.1)));`)
    } })
  })
}

/** A wild animal that comes onto the farm. */
export interface Visitor { root: THREE.Group; update: (dt: number, speed: number, eating: number) => void }
export function visitor(kind: Wild, a: Assets, w: Weather): Visitor {
  if (kind === 'fox' || kind === 'boar') {
    const v = new Walker(a.models[kind === 'fox' ? 'fox' : 'pig'], kind === 'fox' ? 'fox' : 'pig', kind === 'fox' ? 1.15 : 1.18, w)
    // A boar is a dark, rough cousin of the pig.
    if (kind === 'boar') v.root.traverse((o) => {
      const m = o as THREE.Mesh
      if (!m.isMesh) return
      const own = (m.material as THREE.MeshStandardMaterial).clone()
      own.color.set('#4b3a2c')
      own.roughness = 1
      m.material = weather(own, w)
    })
    return { root: v.root, update: (dt, speed, eating) => v.update(dt, speed, eating, eating > 0.6 ? 1 : 0) }
  }
  if (kind === 'raven') {
    const { root, inner } = skinned(a.models.raven, 0.5, w)
    inner.rotation.y = Math.PI
    ravenWings(a, w)
    return { root, update: () => {} }
  }
  const { root, inner } = skinned(a.models.rabbit, 1.5, w)
  const mixer = new THREE.AnimationMixer(inner)
  const sit = mixer.clipAction(pick(a.models.rabbit, 'Sitting.000'))
  const run = mixer.clipAction(pick(a.models.rabbit, 'Running'))
  sit.play()
  let going = false
  return { root, update: (dt, speed) => {
    if (speed > 0.05 !== going) {
      going = !going
      ;(going ? run : sit).reset().fadeIn(0.15).play()
      ;(going ? sit : run).fadeOut(0.15)
    }
    mixer.update(dt)
  } }
}

interface Roamer { w: Walker; x: number; z: number; yaw: number; tx: number; tz: number; wait: number; graze: number; speed: number; box: [number, number, number, number] }
interface Rabbit { root: THREE.Group; mixer: THREE.AnimationMixer; sit: THREE.AnimationAction; hop: THREE.AnimationAction; x: number; z: number; home: [number, number]; yaw: number; next: number; hopping: number }
interface Flyer { root: THREE.Group; mixer?: THREE.AnimationMixer; r: number; h: number; a: number; v: number; cx: number; cz: number; kind: 'raven' | 'butterfly' }

const pick = (g: Gltf, n: string) => THREE.AnimationClip.findByName(g.animations, n) ?? g.animations[0]

export class Wildlife {
  private group = new THREE.Group()
  private roamers: Roamer[] = []
  private rabbits: Rabbit[] = []
  private flyers: Flyer[] = []
  private deer: THREE.AnimationMixer[] = []
  /** Something called out: which animal, and where. */
  onCall: (n: 'pig' | 'whinny' | 'raven', x: number) => void = () => {}
  private call = 8

  constructor(scene: THREE.Object3D, a: Assets, w: Weather, q: Quality) {
    scene.add(this.group)
    const r = rng(9)
    const roam = (kind: 'horse' | 'pig', size: number, x: number, z: number, speed: number, box: Roamer['box']) => {
      const walker = new Walker(a.models[kind], kind, size, w)
      this.group.add(walker.root)
      this.roamers.push({ w: walker, x, z, yaw: r(0, 6), tx: x, tz: z, wait: r(0, 6), graze: 1, speed, box })
    }
    roam('horse', 1.06, -21, 0.5, 0, [-23.6, -18.4, -2.6, 5])
    for (let i = 0; i < (q === 'low' ? 2 : 3); i++) roam('pig', [1, 0.92, 0.6][i], -19 + i, 3 - i * 1.6, 0.45, [-23.8, -17.8, -2.6, 5.4])
    // Deer at the edge of the wood.
    const herd = LAYOUT.deer
    for (const [kind, x, z, ry] of q === 'low' ? herd.slice(0, 2) : herd) {
      const { root, inner } = skinned(a.models[kind], 1, w)
      // The doe's skin photo is very red: bring it to a natural brown.
      if (kind === 'doe') inner.traverse((o) => ((o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined)?.color.setRGB(0.52, 0.8, 0.72))
      root.position.set(x, landHeight(x, z), z)
      root.rotation.y = ry
      this.group.add(root)
      const mixer = new THREE.AnimationMixer(inner)
      const acts = ['Eat.001', 'LookAround.000', 'Eat.001', 'Idle.000'].map((n) => mixer.clipAction(pick(a.models[kind], n)))
      let i = Math.floor(r(0, 4))
      acts[i].play()
      mixer.addEventListener('loop', () => {
        const was = acts[i]
        i = (i + 1) % acts.length
        if (acts[i] === was) return
        acts[i].reset().fadeIn(0.5).play()
        was.fadeOut(0.5)
      })
      mixer.update(r(0, 4))
      this.deer.push(mixer)
    }
    for (const [x, z] of ([[-14.9, 6], [14.9, -10.2], [4.4, -13], [13.4, 5.4]] as [number, number][]).slice(0, q === 'low' ? 2 : 4)) {
      const { root, inner } = skinned(a.models.rabbit, 1, w)
      this.group.add(root)
      const mixer = new THREE.AnimationMixer(inner)
      const sit = mixer.clipAction(pick(a.models.rabbit, 'Sitting.000'))
      const hop = mixer.clipAction(pick(a.models.rabbit, 'Jump'))
      sit.play()
      mixer.update(r(0, 5))
      this.rabbits.push({ root, mixer, sit, hop, x, z, home: [x, z], yaw: r(0, 6), next: r(2, 9), hopping: 0 })
    }
    const fly = (kind: 'raven' | 'butterfly', o: Omit<Flyer, 'root' | 'mixer' | 'kind'>, size: number) => {
      const { root, inner } = skinned(a.models[kind], size, w, undefined, kind === 'raven')
      if (kind === 'raven') inner.rotation.y = Math.PI
      this.group.add(root)
      let mixer: THREE.AnimationMixer | undefined
      if (kind === 'butterfly') {
        mixer = new THREE.AnimationMixer(inner)
        mixer.clipAction(a.models[kind].animations[0]).play()
        mixer.update(r(0, 2))
      }
      this.flyers.push({ root, mixer, kind, ...o })
    }
    for (let i = 0; i < (q === 'low' ? 2 : 5); i++) fly('raven', { r: r(9, 17), h: r(8.5, 13), a: r(0, 6), v: r(2.4, 3.4), cx: r(-5, 5), cz: r(-14, -6) }, 0.36)
    ravenWings(a, w)
    for (let i = 0; i < (q === 'low' ? 2 : 6); i++) fly('butterfly', { r: r(1, 2.6), h: r(0.7, 1.3), a: r(0, 6), v: r(0.6, 1), cx: r(-9, 9), cz: r(-5, 6) }, 0.75)
  }

  update(dt: number, time: number) {
    for (const o of this.roamers) {
      o.wait -= dt
      const d = Math.hypot(o.tx - o.x, o.tz - o.z)
      let speed = 0
      if (o.speed && d > 0.1) {
        const off = Math.atan2(o.tx - o.x, o.tz - o.z) - o.yaw
        const turn = Math.atan2(Math.sin(off), Math.cos(off))
        o.yaw += Math.max(-1.6 * dt, Math.min(1.6 * dt, turn))
        speed = o.speed * Math.max(0.1, Math.cos(turn))
        o.x += Math.sin(o.yaw) * speed * dt
        o.z += Math.cos(o.yaw) * speed * dt
        if (o.wait < -14) {
          o.tx = o.x
          o.tz = o.z
        }
      }
      if (o.wait < 0 && d < 0.4) {
        o.wait = 5 + Math.random() * 9
        o.graze = Math.random() < 0.7 ? 1 : 0
        o.tx = o.box[0] + Math.random() * (o.box[1] - o.box[0])
        o.tz = o.box[2] + Math.random() * (o.box[3] - o.box[2])
      }
      o.w.root.position.set(o.x, 0, o.z)
      o.w.root.rotation.y = o.yaw
      o.w.update(dt, speed, speed > 0.05 ? 0.1 : o.graze, o.graze)
    }
    for (const b of this.rabbits) {
      b.next -= dt
      if (b.hopping > 0) {
        b.hopping -= dt
        const v = 1.1 * dt
        b.x += Math.sin(b.yaw) * v
        b.z += Math.cos(b.yaw) * v
        if (b.hopping <= 0) { b.sit.reset().fadeIn(0.2).play(); b.hop.fadeOut(0.2); b.next = 3 + Math.random() * 9 }
      } else if (b.next < 0) {
        // Never far from home.
        const back = Math.hypot(b.x - b.home[0], b.z - b.home[1]) > 0.9
        b.yaw = back ? Math.atan2(b.home[0] - b.x, b.home[1] - b.z) : Math.random() * 6.28
        b.hopping = 1
        b.hop.reset().fadeIn(0.15).play()
        b.sit.fadeOut(0.15)
      }
      b.mixer.update(dt)
      b.root.position.set(b.x, 0, b.z)
      b.root.rotation.y = b.yaw
    }
    for (const m of this.deer) m.update(dt)
    for (const f of this.flyers) {
      f.a += (f.v / f.r) * dt
      const flutter = f.kind === 'butterfly'
      const r = f.r * (1 + 0.3 * Math.sin(f.a * 2.3 + f.h))
      const x = f.cx + Math.cos(f.a) * r * (flutter ? 1 : 1.5) + (flutter ? Math.sin(time * 1.7 + f.h * 9) * 0.35 : 0)
      const z = f.cz + Math.sin(f.a) * r + (flutter ? Math.cos(time * 1.3 + f.h * 5) * 0.35 : 0)
      const old = f.root.position
      const yaw = Math.atan2(x - old.x, z - old.z)
      f.root.rotation.set(0, yaw, flutter ? 0 : 0.28)
      f.root.position.set(x, f.h + Math.sin(time * (flutter ? 2.6 : 0.5) + f.h * 3) * (flutter ? 0.22 : 0.8), z)
      f.mixer?.update(dt * (flutter ? 1 : 0.8))
    }
    this.call -= dt
    if (this.call < 0) {
      this.call = 9 + Math.random() * 14
      const n = (['pig', 'raven', 'whinny', 'pig'] as const)[Math.floor(Math.random() * 4)]
      this.onCall(n, n === 'raven' ? 0 : -0.7)
    }
  }
}

/** Somewhere on the lawn. */
export const onLawn = () => new THREE.Vector3(FX0 + 1 + Math.random() * (FW - 2), 0, FZ0 + 1 + Math.random() * (FH - 2))
