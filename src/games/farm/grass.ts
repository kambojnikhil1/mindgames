// Real grass: every blade is its own thin curved leaf, thousands of them, lit and moved by the wind.
import * as THREE from 'three'
import { FH, FW, FX0, FZ0, type Quality } from './layout'
import { place, rng, weather, type Weather } from './world'

/** A handful of blades growing from one spot. Height is about 1, so instances set the real size. */
export function bladeClump(blades: number, seed: number, spread: number, width: number, bend: number) {
  const r = rng(seed)
  const pos: number[] = []
  const nrm: number[] = []
  const uv: number[] = []
  const idx: number[] = []
  for (let b = 0; b < blades; b++) {
    const a = r(0, 6.283)
    const d = Math.sqrt(r()) * spread
    const [ox, oz] = [Math.cos(a) * d, Math.sin(a) * d]
    // Blades lean outwards from the clump, each its own way.
    const dir = a + r(-1.1, 1.1)
    const [dx, dz] = [Math.cos(dir), Math.sin(dir)]
    const turn = dir + Math.PI / 2 + r(-0.6, 0.6)
    const [sx, sz] = [Math.cos(turn), Math.sin(turn)]
    const h = r(0.55, 1)
    const lean = r(0.12, bend)
    const w = width * r(0.75, 1.25)
    const tone = r(0, 1)
    const at = pos.length / 3
    for (const [t, k] of [[0, 1], [0.5, 0.82], [1, 0]]) {
      const out = lean * t * t
      const y = h * t * (1 - 0.28 * lean * t)
      const [cx, cz] = [ox + dx * out * h, oz + dz * out * h]
      const n = new THREE.Vector3(-dx * 0.3 + sz * 0.22, 1, -dz * 0.3 - sx * 0.22).normalize()
      for (const s of k ? [-1, 1] : [0]) {
        pos.push(cx + sx * s * w * k, y, cz + sz * s * w * k)
        nrm.push(n.x + s * sx * 0.35, n.y, n.z + s * sz * 0.35)
        uv.push(tone, t)
      }
    }
    idx.push(at, at + 1, at + 3, at, at + 3, at + 2, at + 2, at + 3, at + 4)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  return g
}

/** Shared by the blades and the ground under them, so both change colour together. */
export const TURF = /* glsl */ `
  // Patches of lush, plain and sun-dried grass.
  vec3 turfColor(vec2 p) {
    float big = fNoise(p * 0.11 + 3.7), mid = fNoise(p * 0.47), fine = fNoise(p * 2.3);
    vec3 c = mix(vec3(0.068, 0.122, 0.018), vec3(0.135, 0.178, 0.03), smoothstep(0.25, 0.8, big * 0.65 + mid * 0.35));
    c = mix(c, vec3(0.235, 0.2, 0.075), smoothstep(0.6, 0.92, mid * 0.6 + fine * 0.4) * 0.55);
    return c * (0.86 + 0.28 * fine); }`

/** `field`: the lawn's own grass, whose colour follows how fresh it is. */
export function bladeMaterial(w: Weather, field?: THREE.Texture) {
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.82 })
  return weather(m, w, {
    wind: 'blade', leafy: true, key: `blade${field ? 'f' : ''}`,
    extra: (s) => {
      if (field) s.uniforms.uWet = { value: field }
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vBlade; varying vec2 vRoot;').replace('#include <begin_vertex>', `#include <begin_vertex>
        vBlade = uv; vRoot = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xz;`)
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vBlade; varying vec2 vRoot;\n${field ? 'uniform sampler2D uWet;' : ''}`)
        .replace('#include <map_fragment>', /* glsl */ `
          vec3 turf = turfColor(vRoot);
          ${field ? `vec2 fuv = (vRoot - vec2(${FX0.toFixed(1)}, ${FZ0.toFixed(1)})) / vec2(${FW.toFixed(1)}, ${FH.toFixed(1)});
          float fresh = smoothstep(0.1, 0.75, texture2D(uWet, fuv).g);
          turf = mix(turf * vec3(1.25, 1.02, 1.0), vec3(0.06, 0.142, 0.014) * (0.75 + 0.5 * fNoise(vRoot * 1.3)), fresh);` : ''}
          float t = vBlade.y;
          vec3 blade = turf * mix(0.26, 1.35, t) * (0.66 + 0.68 * vBlade.x);
          blade = mix(blade, vec3(0.42, 0.36, 0.17), step(0.93, vBlade.x) * 0.7);   // a dry blade here and there
          blade += vec3(0.035, 0.03, 0.0) * smoothstep(0.7, 1.0, t);
          diffuseColor.rgb *= blade;`)
      s.fragmentShader = s.fragmentShader.replace('void main() {', `${TURF}\nvoid main() {`)
    },
  }) as THREE.MeshStandardMaterial
}

/** Grass over the farmyard and the meadow around it, thinner with distance and never on paths or under buildings. */
export function lawn(scene: THREE.Object3D, w: Weather, q: Quality, at: (x: number, z: number, ch: number) => number, height: (x: number, z: number) => number) {
  const r = rng(23)
  const [count, blades, width] = { high: [46000, 9, 0.042], medium: [18000, 8, 0.062], low: [8500, 6, 0.12] }[q]
  const kinds = 3
  const lists: THREE.Matrix4[][] = Array.from({ length: kinds }, () => [])
  const reach = q === 'low' ? 24 : 36
  const edge = (x: number, z: number) => {
    // Tufts are left long along the lawn's fence, where nothing grazes or mows.
    const dx = Math.max(FX0 - 0.45 - x, x - FX0 - FW - 0.45)
    const dz = Math.max(FZ0 - 0.45 - z, z - FZ0 - FH - 0.45)
    return Math.abs(Math.max(dx, dz)) < 0.16
  }
  for (let i = 0, tries = 0; i < count && tries < count * 3; tries++) {
    const d = Math.pow(r(), 0.62) * reach
    const a = r(0, 6.283)
    const [x, z] = [Math.cos(a) * d * 1.12, Math.sin(a) * d * 0.86 - 1.5]
    if (x > FX0 - 0.25 && x < FX0 + FW + 0.25 && z > FZ0 - 0.25 && z < FZ0 + FH + 0.25) continue
    const dirt = at(x, z, 0)
    if (dirt > 0.42 || at(x, z, 1) > 0.1 || at(x, z, 2) > 0.8 || r() < dirt * 1.6) continue
    const long = edge(x, z) ? 1.75 : 1
    const h = r(0.13, 0.25) * (1 - dirt * 0.9) * long * (d > 17 ? 1.35 : 1)
    const m = place(x, height(x, z) - 0.01, z, r(0, 6.283), 1)
    const s = r(0.22, 0.32) * (q === 'low' ? 1.7 : q === 'medium' ? 1.25 : 1)
    m.scale(new THREE.Vector3(s, h, s))
    lists[i % kinds].push(m)
    i++
  }
  const mat = bladeMaterial(w)
  lists.forEach((list, k) => {
    const mesh = new THREE.InstancedMesh(bladeClump(blades, 7 + k, 0.5, width, 0.95), mat, list.length)
    list.forEach((m, i) => mesh.setMatrixAt(i, m))
    mesh.receiveShadow = true
    mesh.computeBoundingSphere()
    scene.add(mesh)
  })
}

/** The lawn inside the fence. Each square's blades rise when it is watered and go down as it is eaten. */
export class FieldGrass {
  mesh: THREE.InstancedMesh
  private per: number
  private base: { x: number; z: number; q: THREE.Quaternion; s: number; h: number }[] = []
  private drawn: Float32Array
  constructor(scene: THREE.Object3D, w: Weather, q: Quality, wet: THREE.Texture) {
    this.per = { high: 46, medium: 26, low: 13 }[q]
    const r = rng(5)
    const cells = FW * FH
    this.mesh = new THREE.InstancedMesh(bladeClump({ high: 13, medium: 11, low: 8 }[q], 3, 0.55, { high: 0.036, medium: 0.05, low: 0.085 }[q], 0.85), bladeMaterial(w, wet), cells * this.per)
    const up = new THREE.Vector3(0, 1, 0)
    for (let z = 0; z < FH; z++) for (let x = 0; x < FW; x++) for (let i = 0; i < this.per; i++)
      this.base.push({ x: FX0 + x + r(-0.06, 1.06), z: FZ0 + z + r(-0.06, 1.06), q: new THREE.Quaternion().setFromAxisAngle(up, r(0, 6.283)), s: r(0.24, 0.36) * { high: 1, medium: 1.25, low: 1.7 }[q], h: r(0.75, 1.2) })
    this.mesh.receiveShadow = true
    this.mesh.castShadow = false
    this.mesh.frustumCulled = false
    this.drawn = new Float32Array(cells).fill(-1)
    scene.add(this.mesh)
  }
  private m = new THREE.Matrix4()
  private p = new THREE.Vector3()
  private v = new THREE.Vector3()
  update(cells: { amount: number }[]) {
    let changed = false
    cells.forEach((c, i) => {
      if (Math.abs(c.amount - this.drawn[i]) < 0.012) return
      this.drawn[i] = c.amount
      changed = true
      for (let k = 0; k < this.per; k++) {
        const b = this.base[i * this.per + k]
        // Grazed grass is short stubble with gaps; blades come up one after another.
        const g = THREE.MathUtils.clamp(c.amount * 1.6 - (k / this.per) * 0.6, 0, 1)
        const stub = k % 3 ? 0.045 : 0.075
        const h = (stub + g * 0.33) * b.h
        const s = b.s * (0.8 + 0.35 * g)
        this.m.compose(this.p.set(b.x, 0, b.z), b.q, this.v.set(s, h, s))
        this.mesh.setMatrixAt(i * this.per + k, this.m)
      }
    })
    if (changed) this.mesh.instanceMatrix.needsUpdate = true
  }
}
