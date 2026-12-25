// The farm's surroundings: models, ground, grass, trees, village, light and weather.
// The models in public/farm are built by scripts/farm-assets (see the README there).
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Light, Shop } from './data'
import { lawn, TURF } from './grass'
import { FH, FW, FX0, FZ0, LAYOUT, type Quality } from './layout'

const base = `${import.meta.env.BASE_URL}farm/`
const MODELS = ['buildings', 'trees', 'props', 'truck', 'factories', 'hen', 'rooster', 'cow', 'horse', 'sheep', 'pig', 'fox', 'dog', 'doe', 'stag', 'rabbit', 'raven', 'butterfly'] as const
const TEXTURES = ['grass', 'grass_n', 'soil', 'soil_n', 'path', 'leaf', 'tuft', 'dandelion', 'flower', 'sky'] as const
type Model = (typeof MODELS)[number]
type Tex = (typeof TEXTURES)[number]

export interface Gltf { scene: THREE.Group; animations: THREE.AnimationClip[] }
export interface Assets { models: Record<Model, Gltf>; tex: Record<Tex, THREE.Texture>; hdr: THREE.DataTexture }

/** Small repeatable random numbers, so the farm looks the same every time. */
export function rng(seed: number) {
  let s = seed
  return (a = 0, b = 1) => {
    s = (s * 1664525 + 1013904223) >>> 0
    return a + (s / 4294967296) * (b - a)
  }
}
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

export async function loadAssets(onProgress: (p: number) => void): Promise<Assets> {
  const total = MODELS.length + TEXTURES.length + 1
  let done = 0
  const tick = <T,>(v: T) => {
    onProgress((++done / total) * 0.9)
    return v
  }
  const gl = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const tl = new THREE.TextureLoader()
  const [models, tex, hdr] = await Promise.all([
    Promise.all(MODELS.map((m) => gl.loadAsync(`${base}${m}.glb`).then(tick))),
    Promise.all(TEXTURES.map((t) => tl.loadAsync(`${base}${t}.webp`).then(tick))),
    new HDRLoader().loadAsync(`${base}sky.hdr`).then(tick),
  ])
  const out = {
    models: Object.fromEntries(MODELS.map((m, i) => [m, models[i]])),
    tex: Object.fromEntries(TEXTURES.map((t, i) => [t, tex[i]])),
    hdr,
  } as unknown as Assets
  // The workshops use the same photos as the other buildings: share them.
  const known = new Map<string, THREE.Material>()
  const each = (g: Gltf, f: (m: THREE.Mesh) => void) => g.scene.traverse((o) => (o as THREE.Mesh).isMesh && f(o as THREE.Mesh))
  each(out.models.buildings, (m) => known.set((m.material as THREE.Material).name, m.material as THREE.Material))
  each(out.models.factories, (m) => {
    const same = known.get((m.material as THREE.Material).name)
    if (same) m.material = same
    // Rounded metal, barrels and spools: smooth across the facets, sharp at real edges.
    const name = (m.material as THREE.Material).name
    if (/chrome|copper|thread|yarn|wool|cask|cloth|cream|milk/.test(name)) m.geometry = toCreasedNormals(m.geometry, 0.75)
    if (/chrome|copper/.test(name)) (m.material as THREE.MeshStandardMaterial).envMapIntensity = 1.8
  })
  for (const t of TEXTURES) {
    const x = out.tex[t]
    x.flipY = t !== 'leaf' // glTF pictures are stored the other way up
    if (!t.endsWith('_n')) x.colorSpace = THREE.SRGBColorSpace
    if (/grass|soil|path/.test(t)) x.wrapS = x.wrapT = THREE.RepeatWrapping
  }
  return out
}

// ---- shared weather in every material -----------------------------------------------

const NOISE = /* glsl */ `
  uniform float uTime; uniform vec3 uSunDir;
  float fHash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float fNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(fHash(i), fHash(i + vec2(1, 0)), f.x), mix(fHash(i + vec2(0, 1)), fHash(i + vec2(1, 1)), f.x), f.y); }
  // Shadows of the clouds, sliding over the land with the wind.
  float cloudShade(vec3 w) { vec2 p = (w.xz - uSunDir.xz / uSunDir.y * w.y) * 0.045 + vec2(-uTime * 0.035, uTime * 0.012);
    return 1.0 - 0.62 * smoothstep(0.52, 0.72, fNoise(p) * 0.68 + fNoise(p * 2.3) * 0.32); }`
const WIND = /* glsl */ `
  // Gusts travel across the farm; everything in one place bends the same way.
  vec3 windPush(vec3 w, float bend) { float g = fNoise(w.xz * 0.16 + vec2(-uTime * 0.85, uTime * 0.2));
    float f = sin(uTime * 3.1 + w.x * 1.7 + w.z * 1.1) * 0.35 + sin(uTime * 6.3 + w.z * 3.0) * 0.12;
    float a = bend * (0.25 + g * 1.5 + f * (0.4 + g)); return vec3(a, -abs(a) * 0.25, a * 0.35); }`

export interface Weather { time: { value: number }; sun: { value: THREE.Vector3 } }

/** Adds cloud shadows, and optionally wind, to a standard material. `extra` can patch the shader further. */
export function weather(mat: THREE.Material, w: Weather, o: { wind?: 'grass' | 'tree' | 'blade'; leafy?: boolean; key?: string; extra?: (s: THREE.WebGLProgramParametersWithUniforms) => void } = {}) {
  mat.onBeforeCompile = (s) => {
    s.uniforms.uTime = w.time
    s.uniforms.uSunDir = w.sun
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vFarm;\n${NOISE}\n${WIND}`).replace('#include <project_vertex>', /* glsl */ `
      vec4 farmW = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        farmW = instanceMatrix * farmW;
      #endif
      farmW = modelMatrix * farmW;
      ${o.wind ? WINDY[o.wind] : ''}
      vFarm = farmW.xyz;
      vec4 mvPosition = viewMatrix * farmW;
      gl_Position = projectionMatrix * mvPosition;`)
    if (o.wind) s.vertexShader = s.vertexShader.replace('#include <worldpos_vertex>', '#if defined( USE_ENVMAP ) || defined( USE_SHADOWMAP ) || defined( USE_TRANSMISSION )\n vec4 worldPosition = farmW;\n#endif')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vFarm;\n${NOISE}`)
      .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight );\n directLight.color *= cloudShade(vFarm);'))
    if (o.leafy) s.fragmentShader = s.fragmentShader
      // Leaves are thin: light them the same from both sides and let some sun through.
      .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'))
      .replace('#include <alphatest_fragment>', 'diffuseColor.a *= 1.35;\n#include <alphatest_fragment>')
      .replace('#include <opaque_fragment>', `{ float through = pow(max(dot(normalize(vFarm - cameraPosition), uSunDir), 0.0), 3.0) * 0.4 + 0.05;
        outgoingLight += diffuseColor.rgb * vec3(1.0, 0.95, 0.5) * through * cloudShade(vFarm); }\n#include <opaque_fragment>`)
    o.extra?.(s)
  }
  mat.customProgramCacheKey = () => `farm|${o.wind ?? ''}|${o.leafy ?? ''}|${o.key ?? ''}`
  return mat
}
const WINDY = {
  blade: 'farmW.xyz += windPush(farmW.xyz, 0.085) * uv.y * uv.y * min(1.0, length(instanceMatrix[1].xyz) * 4.5);',
  // Cards stand on y = 0 of their own space: the tip moves most.
  grass: 'farmW.xyz += windPush(farmW.xyz, 0.16) * uv.y * uv.y;',
  tree: 'farmW.xyz += windPush(farmW.xyz, 0.075) * smoothstep(0.5, 6.0, position.y) + vec3(0.0, sin(uTime * 5.0 + farmW.x * 4.0 + farmW.z * 5.0) * 0.012, 0.0);',
}
function windyDepth(map: THREE.Texture | null, w: Weather, kind: 'grass' | 'tree') {
  const d = new THREE.MeshDepthMaterial({ map, alphaTest: 0.4, side: THREE.DoubleSide })
  d.onBeforeCompile = (s) => {
    s.uniforms.uTime = w.time
    s.uniforms.uSunDir = w.sun
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${NOISE}\n${WIND}`).replace('#include <project_vertex>', /* glsl */ `
      vec4 farmW = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        farmW = instanceMatrix * farmW;
      #endif
      farmW = modelMatrix * farmW; ${WINDY[kind]}
      vec4 mvPosition = viewMatrix * farmW; gl_Position = projectionMatrix * mvPosition;`)
  }
  d.customProgramCacheKey = () => `farmdepth|${kind}`
  return d
}

// ---- geometry helpers ------------------------------------------------------------------

/** A plain float copy of a (compressed) mesh geometry, moved into place. */
function plain(g: THREE.BufferGeometry, m: THREE.Matrix4, color: boolean) {
  const out = new THREE.BufferGeometry()
  for (const [n, size] of [['position', 3], ['normal', 3], ['uv', 2]] as const) {
    const a = g.getAttribute(n)
    const arr = new Float32Array(g.getAttribute('position').count * size)
    if (a) for (let i = 0; i < a.count; i++) for (let k = 0; k < size; k++) arr[i * size + k] = a.getComponent(i, k)
    out.setAttribute(n, new THREE.BufferAttribute(arr, size))
  }
  if (color) {
    const a = g.getAttribute('color')
    const n = g.getAttribute('position').count
    const arr = new Float32Array(n * 3).fill(1)
    if (a) for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) arr[i * 3 + k] = a.getComponent(i, k)
    out.setAttribute('color', new THREE.BufferAttribute(arr, 3))
  }
  out.setIndex(g.index ? Array.from(g.index.array) : Array.from({ length: g.getAttribute('position').count }, (_, i) => i))
  out.applyMatrix4(m)
  return out
}

/** All the meshes under a named node, as [geometry in the node's own space, material]. */
export function parts(model: Gltf, name: string, color = false): [THREE.BufferGeometry, THREE.MeshStandardMaterial][] {
  const node = model.scene.getObjectByName(name)
  if (!node) throw new Error(`Farm model "${name}" is missing`)
  model.scene.updateMatrixWorld(true)
  const out: [THREE.BufferGeometry, THREE.MeshStandardMaterial][] = []
  node.traverse((o) => {
    const mesh = o as THREE.Mesh
    if (mesh.isMesh) out.push([plain(mesh.geometry, mesh.matrixWorld, color), mesh.material as THREE.MeshStandardMaterial])
  })
  return out
}

export const place = (x: number, y: number, z: number, ry = 0, s = 1, rx = 0, rz = 0) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(s, s, s))

/** Collects everything that never moves and joins it per material, so the whole village draws quickly. */
class Batch {
  private sets = new Map<THREE.MeshStandardMaterial, THREE.BufferGeometry[]>()
  add(p: [THREE.BufferGeometry, THREE.MeshStandardMaterial][], m: THREE.Matrix4) {
    for (const [g, mat] of p) {
      const list = this.sets.get(mat) ?? []
      list.push(g.clone().applyMatrix4(m))
      this.sets.set(mat, list)
    }
  }
  build(w: Weather) {
    const group = new THREE.Group()
    for (const [mat, list] of this.sets) {
      const g = mergeGeometries(list)
      if (!g) continue
      mat.vertexColors = true
      const mesh = new THREE.Mesh(g, weather(mat, w))
      mesh.castShadow = mesh.receiveShadow = true
      group.add(mesh)
    }
    return group
  }
}

// ---- land ------------------------------------------------------------------------------

const waves = (x: number, z: number) => Math.sin(x * 0.045 + 1.3) * Math.cos(z * 0.052 - 0.4) + 0.45 * Math.sin(x * 0.11 - z * 0.08) + 0.2 * Math.sin(x * 0.21 + z * 0.19 + 2)
/** Height of the land: flat on the farm, rolling fields around it, wooded hills all along the horizon. */
export function landHeight(x: number, z: number) {
  const r = Math.hypot(x, (z + 1) * 1.1)
  const road = smooth(2, 13, Math.abs(z - LAYOUT.road))
  const gentle = smooth(19, 42, r) * (waves(x, z) * 1.1 + 0.8) * road
  const hills = smooth(52, 120, r) * (13 + waves(x * 0.7, z * 0.7) * 5) * (z > 0 ? 0.8 : 1)
  return gentle + hills * (0.35 + 0.65 * road)
}

const MASK = 768
const MASK_SPAN = 84
/** Painted map of the farm: red = dirt path, green = dug soil, blue = shade next to walls. */
function paintMask() {
  const cv = document.createElement('canvas')
  cv.width = cv.height = MASK
  const c = cv.getContext('2d', { willReadFrequently: true })!
  const s = MASK / MASK_SPAN
  const X = (x: number) => (x + MASK_SPAN / 2) * s
  const Z = (z: number) => (z + 2 + MASK_SPAN / 2) * s
  c.fillStyle = '#000'
  c.fillRect(0, 0, MASK, MASK)
  c.globalCompositeOperation = 'lighter'
  c.lineCap = c.lineJoin = 'round'
  // Soft edges: draw each stroke several times, thinner and thinner.
  const stroke = (color: [number, number, number], width: number, pts: [number, number][], soft = 0.9) => {
    const n = 8
    c.strokeStyle = `rgb(${color.map((v) => Math.ceil(v / n)).join(',')})`
    for (let i = 0; i < n; i++) {
      c.lineWidth = (width + soft * (1 - (2 * i) / n)) * s
      c.beginPath()
      pts.forEach(([x, z], k) => (k ? c.lineTo(X(x), Z(z)) : c.moveTo(X(x), Z(z))))
      c.stroke()
    }
  }
  const spot = (color: [number, number, number], x: number, z: number, r: number) => {
    const g = c.createRadialGradient(X(x), Z(z), 0, X(x), Z(z), r * s)
    g.addColorStop(0, `rgb(${color.join(',')})`)
    g.addColorStop(0.45, `rgb(${color.map((v) => Math.round(v * 0.7)).join(',')})`)
    g.addColorStop(1, 'rgb(0,0,0)')
    c.fillStyle = g
    c.fillRect(X(x - r), Z(z - r), 2 * r * s, 2 * r * s)
  }
  const box = (x: number, z: number, w: number, d: number, ry: number, k: number, soft = 1.1) => {
    c.save()
    c.translate(X(x), Z(z))
    c.rotate(-ry)
    for (let i = 0; i < 8; i++) {
      const e = soft * (1 - i / 8)
      c.fillStyle = `rgb(0,0,${Math.ceil(k / 8)})`
      c.fillRect((-w / 2 - e) * s, (-d / 2 - e) * s, (w + 2 * e) * s, (d + 2 * e) * s)
    }
    c.restore()
  }
  const { barn, house, store, well, coop, truck, road, bakery, dairy, weaver, kitchen } = LAYOUT
  const dirt: [number, number, number] = [235, 0, 0]
  const worn: [number, number, number] = [120, 0, 0]
  stroke(dirt, 3.7, [[-60, road], [60, road]])
  stroke(dirt, 1.7, [[store.x - 0.8, store.z + 2], [truck.x, road - 0.8]])
  stroke(worn, 1.1, [[store.x - 0.8, store.z + 1.4], [9.2, 0], [well.x - 0.2, well.z + 1.5], [8, -6.4], [house.x - 0.6, house.z + 2.8]])
  stroke(worn, 1.3, [[8, -6.4], [0.5, -6.6], [barn.x + 2, barn.z + 4.4], [barn.x + 1, barn.z + 3.4]])
  stroke(worn, 1.1, [[barn.x + 2, barn.z + 4.4], [-8.7, -4.2], [-8.8, 0], [-8.7, 5], [-8.6, road - 1]])
  stroke(worn, 1, [[weaver.x - 1.6, weaver.z + 2.4], [well.x + 0.8, well.z + 1.6]])
  spot([200, 0, 0], well.x, well.z, 2.3)
  spot([200, 0, 0], barn.x + 1.4, barn.z + 4, 3)
  spot([150, 0, 0], store.x - 0.6, store.z + 1.3, 3)
  spot([110, 0, 0], coop.x, coop.z + 1, 1.6)
  for (const k of [bakery, dairy, weaver, kitchen]) {
    spot([170, 0, 0], k.pad.x, k.pad.z, 1.7)
    spot([190, 0, 0], k.x + Math.sin(k.ry) * 2, k.z + Math.cos(k.ry) * 2, 2.6)
  }
  spot([170, 0, 0], -20, 2, 2.6)
  for (const f of LAYOUT.crops) {
    c.fillStyle = 'rgb(0,28,0)'
    for (let i = 0; i < 6; i++) {
      const e = 0.6 - i * 0.15
      c.fillRect(X(f.x - f.w / 2 - e), Z(f.z - f.d / 2 - e), (f.w + 2 * e) * s, (f.d + 2 * e) * s)
    }
  }
  box(barn.x, barn.z, 5.2, 6.2, barn.ry, 230)
  box(house.x, house.z, 4.6, 3.6, house.ry, 230)
  box(store.x, store.z, 3.4, 2.6, store.ry, 210)
  box(coop.x, coop.z, 1.6, 1.1, coop.ry, 180, 0.6)
  box(dairy.x, dairy.z, 3.7, 2.9, dairy.ry, 220)
  box(kitchen.x, kitchen.z, 4.6, 3.6, kitchen.ry, 220)
  box(weaver.x, weaver.z, 4.3, 3.1, weaver.ry, 220)
  spot([0, 0, 255], bakery.x, bakery.z, 3)
  box(bakery.x + Math.cos(bakery.ry) * 2.35, bakery.z - Math.sin(bakery.ry) * 2.35, 2.3, 2.3, bakery.ry, 220)
  spot([0, 0, 230], well.x, well.z, 1.7)
  spot([0, 0, 230], LAYOUT.silo.x, LAYOUT.silo.z, 2.2)
  for (const h of LAYOUT.village) box(h.x, h.z, 4.6, 3.6, h.ry, 210)
  const data = c.getImageData(0, 0, MASK, MASK).data
  const tex = new THREE.CanvasTexture(cv)
  tex.flipY = false
  tex.anisotropy = 4
  const at = (x: number, z: number, ch: number) => {
    const i = Math.floor(X(x))
    const j = Math.floor(Z(z))
    return i < 0 || j < 0 || i >= MASK || j >= MASK ? 0 : data[(j * MASK + i) * 4 + ch] / 255
  }
  return { tex, at }
}

function makeGround(a: Assets, mask: THREE.Texture, wet: THREE.DataTexture, w: Weather, q: Quality) {
  const n = q === 'low' ? 110 : 180
  const g = new THREE.PlaneGeometry(300, 300, n, n)
  g.rotateX(-Math.PI / 2)
  const p = g.getAttribute('position') as THREE.BufferAttribute
  for (let i = 0; i < p.count; i++) {
    // Squeeze the grid towards the farm: fine land nearby, coarse hills far away.
    const x = Math.sign(p.getX(i)) * Math.pow(Math.abs(p.getX(i)) / 150, 1.7) * 150
    const z = Math.sign(p.getZ(i)) * Math.pow(Math.abs(p.getZ(i)) / 150, 1.7) * 150
    p.setXYZ(i, x, landHeight(x, z), z)
  }
  g.computeVertexNormals()
  for (const t of ['grass', 'grass_n', 'soil', 'soil_n', 'path'] as const) a.tex[t].anisotropy = q === 'low' ? 2 : 8
  const mat = new THREE.MeshStandardMaterial({ map: a.tex.grass, normalMap: a.tex.grass_n, roughness: 0.96, normalScale: new THREE.Vector2(0.9, 0.9) })
  weather(mat, w, {
    key: 'ground',
    extra: (s) => {
      Object.assign(s.uniforms, { uMask: { value: mask }, uWet: { value: wet }, uSoil: { value: a.tex.soil }, uSoilN: { value: a.tex.soil_n }, uPath: { value: a.tex.path } })
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>
          uniform sampler2D uMask, uWet, uSoil, uSoilN, uPath; float gSoil, gPath, gWet, gFurrow;`).replace('void main() {', `${TURF}\nvoid main() {`)
        .replace('#include <map_fragment>', /* glsl */ `
          vec2 gp = vFarm.xz;
          vec3 mk = texture2D(uMask, (gp + vec2(${(MASK_SPAN / 2).toFixed(1)}, ${(MASK_SPAN / 2 + 2).toFixed(1)})) / ${MASK_SPAN.toFixed(1)}).rgb;
          vec2 ed = abs(gp + vec2(0.0, 2.0)) - ${(MASK_SPAN / 2 - 1).toFixed(1)};
          if (max(ed.x, ed.y) > 0.0) { mk = vec3(ed.y < 0.0 ? smoothstep(2.3, 1.4, abs(gp.y - ${LAYOUT.road.toFixed(1)})) * 0.92 : 0.0, 0.0, 0.0); }
          float big = fNoise(gp * 0.09), mid = fNoise(gp * 0.55), fine = fNoise(gp * 3.1);
          vec3 g1 = texture2D(map, gp * 0.21).rgb, g2 = texture2D(map, gp.yx * 0.067 + 0.37).rgb;
          // The photo gives the detail, the shared turf colour the tone (the blades use the same).
          vec3 photo = mix(g1, g2, 0.42);
          float detail = dot(photo, vec3(0.3, 0.59, 0.11)) / 0.062;
          vec3 col = turfColor(gp) * mix(0.55, 0.9, smoothstep(22.0, 40.0, length(gp))) * clamp(detail, 0.35, 1.9);
          // Far hills read as woodland.
          float far = smoothstep(48.0, 85.0, length(gp));
          col = mix(col, col * vec3(0.5, 0.62, 0.5), far);
          gPath = smoothstep(0.28, 0.62, mk.r + (mid - 0.5) * 0.35 + (fine - 0.5) * 0.3) * step(0.02, mk.r);
          gSoil = smoothstep(0.35, 0.65, mk.g + (fine - 0.5) * 0.35) * step(0.02, mk.g);
          vec3 path = texture2D(uPath, gp * 0.33).rgb * (0.78 + 0.35 * mid);
          float ruts = smoothstep(0.2, 0.0, abs(abs(abs(gp.y - ${LAYOUT.road.toFixed(1)}) - 0.9) - 0.5)); path *= 1.0 - 0.24 * ruts;
          float inRow = cos(gp.y * 6.28318 * 2.0); gFurrow = inRow * gSoil;
          vec3 soil = texture2D(uSoil, gp * 0.36).rgb * (1.0 + 0.24 * inRow);
          vec2 fuv = (gp - vec2(${FX0.toFixed(1)}, ${FZ0.toFixed(1)})) / vec2(${FW.toFixed(1)}, ${FH.toFixed(1)});
          vec2 fin = min(fuv, 1.0 - fuv) * vec2(${FW.toFixed(1)}, ${FH.toFixed(1)});
          float inField = smoothstep(-0.35, 0.15, min(fin.x, fin.y) + (mid - 0.5) * 0.5);
          vec3 fieldTex = texture2D(uWet, clamp(fuv, 0.0, 1.0)).rgb;
          gWet = inField * smoothstep(0.15, 0.7, fieldTex.r + (fine - 0.5) * 0.3);
          // Grazed lawn: worn turf with bare earth showing through, greener where it is growing.
          float bare = smoothstep(0.42, 0.72, mid * 0.5 + fNoise(gp * 1.7) * 0.5 + (detail - 1.0) * 0.1) * (1.0 - smoothstep(0.1, 0.6, fieldTex.g));
          vec3 earth = texture2D(uSoil, gp * 0.36).rgb * 0.95;
          vec3 turf = mix(col * vec3(1.12, 0.98, 0.95), vec3(0.06, 0.11, 0.02) * clamp(detail, 0.4, 1.6), smoothstep(0.05, 0.6, fieldTex.g));
          vec3 pasture = mix(turf, earth, bare * 0.72) * mix(vec3(1.0), vec3(0.62, 0.6, 0.58), gWet);
          col = mix(mix(mix(col, path, gPath), pasture, inField), soil, gSoil);
          col *= 1.0 - 0.62 * mk.b;
          diffuseColor.rgb *= col;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness - 0.3 * gWet;')
        .replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace('texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;', `mix(texture2D(normalMap, vFarm.xz * 0.21).xyz, texture2D(uSoilN, vFarm.xz * 0.36).xyz, max(gSoil, gPath * 0.7)) * 2.0 - 1.0;
            mapN.y += sin(vFarm.z * 12.56636) * 0.55 * gSoil;`))
    },
  })
  // World-space texture coordinates, so the normal map lines up with the shader above.
  const uv = g.getAttribute('uv') as THREE.BufferAttribute
  for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) * 0.21, p.getZ(i) * 0.21)
  const mesh = new THREE.Mesh(g, mat)
  mesh.receiveShadow = true
  return mesh
}

/** Pictures of a real plant on a few cards that lean outwards, so a tuft looks full from above too. */
export function plantCards(w: number, h: number, n = 3, lean = 0.55) {
  const list: THREE.BufferGeometry[] = []
  for (let i = 0; i < n; i++) {
    const g = new THREE.PlaneGeometry(w, h, 1, 2)
    const uv = g.getAttribute('uv') as THREE.BufferAttribute
    for (let k = 0; k < uv.count; k++) uv.setY(k, 0.09 + uv.getY(k) * 0.9) // skip the flat leaves at the foot
    g.translate(0, h / 2 - 0.02, 0)
    g.rotateX(lean)
    g.translate(0, 0, 0.03)
    g.rotateY((i * Math.PI * 2) / n + 0.2)
    list.push(g)
  }
  const g = mergeGeometries(list)!
  const nrm = g.getAttribute('normal') as THREE.BufferAttribute
  for (let i = 0; i < nrm.count; i++) nrm.setXYZ(i, 0, 1, 0) // lit like the ground they grow on
  return g
}
export function plantMaterial(map: THREE.Texture, w: Weather, tint = '#ffffff') {
  const m = new THREE.MeshStandardMaterial({ map, color: tint, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.85 })
  m.alphaToCoverage = true
  return weather(m, w, { wind: 'grass', leafy: true }) as THREE.MeshStandardMaterial
}
export const plantDepth = (map: THREE.Texture, w: Weather) => windyDepth(map, w, 'grass')

function scatter(scene: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, spots: THREE.Matrix4[], colors?: THREE.Color[], shadow?: THREE.Material | false) {
  const m = new THREE.InstancedMesh(geo, mat, Math.max(1, spots.length))
  spots.forEach((s, i) => m.setMatrixAt(i, s))
  colors?.forEach((c, i) => m.setColorAt(i, c))
  m.count = spots.length
  m.receiveShadow = true
  m.castShadow = shadow !== false
  if (shadow) m.customDepthMaterial = shadow
  m.computeBoundingSphere()
  scene.add(m)
  return m
}

// ---- everything together ---------------------------------------------------------------

export interface ShopView { group: THREE.Group; plot: THREE.Group; spin: { o: THREE.Object3D; axis: 'x' | 'y' | 'z'; speed: number }[]; chimney: THREE.Vector3; badge: THREE.Vector3 }
export interface World { shops: Record<Shop, ShopView>; tractor: THREE.Group; setLight: (l: Light, to?: Light, k?: number) => void; group: THREE.Group; wheel: THREE.Object3D; wet: THREE.DataTexture; sun: THREE.DirectionalLight; sky: THREE.Mesh; weather: Weather; update: (t: number) => void }

export function buildWorld(a: Assets, scene: THREE.Scene, q: Quality): World {
  const r = rng(11)
  const group = new THREE.Group()
  scene.add(group)
  const w: Weather = { time: { value: 0 }, sun: { value: new THREE.Vector3(-0.72, 0.6, 0.2).normalize() } }
  const low = q === 'low'

  // Sunlight and sky.
  const sun = new THREE.DirectionalLight('#ffe2b4', 6.4)
  sun.position.copy(w.sun.value).multiplyScalar(60).add(new THREE.Vector3(0, 0, -3))
  sun.target.position.set(0, 0, -3)
  sun.castShadow = true
  sun.shadow.mapSize.setScalar(q === 'high' ? 4096 : low ? 1536 : 2048)
  const cam = sun.shadow.camera
  const reach = low ? 23 : 28
  Object.assign(cam, { left: -reach, right: reach, top: reach * 0.82, bottom: -reach * 0.72, near: 10, far: 110 })
  sun.shadow.bias = -0.0004
  sun.shadow.normalBias = 0.035
  sun.shadow.radius = q === 'high' ? 3 : 2
  scene.add(sun, sun.target)
  a.hdr.mapping = THREE.EquirectangularReflectionMapping
  scene.environment = a.hdr
  scene.environmentIntensity = 0.42
  scene.fog = new THREE.Fog('#b9cbd6', 62, 190)
  const dome = new THREE.SphereGeometry(230, 48, 20, 0, Math.PI * 2, 0, Math.PI / 2)
  const sky = new THREE.Mesh(dome, new THREE.MeshBasicMaterial({ map: a.tex.sky, side: THREE.BackSide, fog: false, toneMapped: false, depthWrite: false }))
  sky.position.y = -14
  scene.add(sky)
  scene.background = new THREE.Color('#b9cbd6')

  // Ground.
  const mask = paintMask()
  const wet = new THREE.DataTexture(new Uint8Array(FW * FH * 4), FW, FH)
  wet.magFilter = wet.minFilter = THREE.LinearFilter
  wet.needsUpdate = true
  group.add(makeGround(a, mask.tex, wet, w, q))

  // Buildings, fences and things lying around: all joined into a few meshes.
  const still = new Batch()
  const B = (name: string, m: THREE.Matrix4) => still.add(parts(a.models.buildings, name, true), m)
  const P = (name: string, x: number, z: number, o: { y?: number; ry?: number; s?: number; rx?: number; rz?: number } = {}) => still.add(parts(a.models.props, name, true), place(x, o.y ?? 0, z, o.ry ?? 0, o.s ?? 1, o.rx ?? 0, o.rz ?? 0))
  const L = LAYOUT
  for (const k of ['barn', 'house', 'store', 'coop', 'well'] as const) B(k, place(L[k].x, 0, L[k].z, L[k].ry))
  B('pump', place(L.pump.x, 0, L.pump.z, L.pump.ry))
  for (const h of L.village) B(h.kind, place(h.x, landHeight(h.x, h.z) - 0.12, h.z, h.ry, h.s ?? 1))
  const fence = (x0: number, z0: number, x1: number, z1: number) => {
    const len = Math.hypot(x1 - x0, z1 - z0)
    const n = Math.max(1, Math.round(len / 2))
    const ry = -Math.atan2(z1 - z0, x1 - x0)
    for (let i = 0; i < n; i++) {
      const k = (i + 0.5) / n
      const x = x0 + (x1 - x0) * k
      const z = z0 + (z1 - z0) * k
      const m = place(x, landHeight(x, z), z, ry + r(-0.015, 0.015), 1, 0, r(-0.012, 0.012))
      m.scale(new THREE.Vector3(len / n / 2, r(0.94, 1.04), 1))
      B('fence', m)
    }
  }
  const { yard: Y, paddock: K } = L
  const [fx0, fx1, fz0, fz1] = [FX0 - 0.45, FX0 + FW + 0.45, FZ0 - 0.45, FZ0 + FH + 0.45]
  fence(fx0, fz0, L.coop.x - 1.1, fz0)
  fence(L.coop.x + 1.1, fz0, fx1, fz0)
  fence(fx0, fz1, fx1, fz1)
  fence(fx0, fz0, fx0, fz1)
  fence(fx1, fz0, fx1, fz1 - 1.9)
  B('gate', place(fx1 + 0.55, 0, fz1 - 0.35, 0.9))
  // Around the yard, open at the drive.
  fence(Y.x0, Y.z1, L.truck.x - 2.6, Y.z1)
  fence(L.truck.x + 2.2, Y.z1, Y.x1, Y.z1)
  fence(Y.x0, Y.z0, Y.x1, Y.z0)
  fence(Y.x0, Y.z0, Y.x0, Y.z1)
  fence(Y.x1, Y.z0, Y.x1, Y.z1)
  // Paddock for the horse and the pigs.
  fence(K.x0, Y.z1, Y.x0, Y.z1)
  fence(K.x0, K.z0, Y.x0, K.z0)
  fence(K.x0, K.z0, K.x0, Y.z1)
  B('trough', place(-18, 0, K.z0 + 1, 0.05))
  still.add(parts(a.models.factories, 'silo', true), place(L.silo.x, 0, L.silo.z, L.silo.ry))
  // Hay by the barn and out on the meadow.
  for (const [x, z, y, ry] of [[-3.1, -9.5, 0, 0.5], [-3.3, -10.7, 0, 0.35], [-3.2, -10.1, 0.87, 0.45], [26, 13, 0, 0.8], [27.5, 16.6, 0, -0.4], [8.3, 14.6, 0, 1.9], [-17, 14, 0, 0.6], [-22.5, 17.5, 0, 2.2]]) B('bale', place(x, y + landHeight(x, z), z, ry))
  for (const [x, z, y, ry] of [[-8.3, -5.6, 0, 0.3], [-19.4, K.z0 + 0.8, 0, 0.9], [-19.4, K.z0 + 0.85, 0.4, 0.7]]) B('sqbale', place(x, y, z, ry))
  P('wine_barrel_01', L.store.x + 1.45, L.store.z + 2)
  P('wine_barrel_01', L.store.x + 2.1, L.store.z + 1.4, { ry: 1.3 })
  P('wine_barrel_01', L.house.x + 2.75, L.house.z + 1.2, { ry: 0.4 })
  P('wooden_ladder', L.barn.x + 3.5, L.barn.z + 1.4, { ry: 1.1 })
  P('hand_truck', L.store.x - 2.3, L.store.z + 0.3, { ry: 0.6 })
  P('old_tyre', L.barn.x - 2.2, L.barn.z + 4.1, { rx: -0.25 })
  P('old_tyre', L.barn.x - 2.5, L.barn.z + 3.9, { y: 0.02, rx: -Math.PI / 2 })
  P('watering_can_metal_01', L.well.x - 1.15, L.well.z + 0.75, { ry: 2 })
  P('wooden_bucket_01', L.well.x + 1.1, L.well.z + 0.65)
  P('wooden_crate_01', L.barn.x + 3.4, L.barn.z + 3.1, { s: 1.5, ry: 0.2 })
  P('wooden_crate_01', L.barn.x + 3.5, L.barn.z + 3.1, { s: 1.5, y: 0.28, ry: 0.5 })
  P('wicker_basket_01', L.house.x - 1.5, L.house.z + 2.9, { s: 1.4 })
  P('wooden_lantern_01', L.house.x + 0.95, L.house.z + 3)
  for (const [x, z, s] of [[5.2, -8.4, 1.3], [15.4, 1.2, 1.2], [-15.6, -6.6, 1.4]]) P('tree_stump_01', x, z, { s })
  for (let i = 0; i < (low ? 16 : 34); i++) {
    const [x, z] = [r(-36, 36), r(-27, 23)]
    if (blocked(x, z, 1.1) || mask.at(x, z, 0) > 0.2) continue
    P(i % 3 ? 'rock_07' : 'rock_09', x, z, { y: landHeight(x, z) - 0.06, ry: r(0, 6), s: r(0.7, 1.9) })
  }
  group.add(still.build(w))

  // Workshops: each its own group, because some are only built during a level.
  const F = (name: string) => parts(a.models.factories, name, true)
  const shops = {} as Record<Shop, ShopView>
  const moving = (name: string, x: number, y: number, z: number) => {
    const o = new THREE.Group()
    for (const [g, m] of F(name)) {
      m.vertexColors = true
      const mesh = new THREE.Mesh(g, weather(m, w))
      mesh.castShadow = mesh.receiveShadow = true
      o.add(mesh)
    }
    o.position.set(x, y, z)
    return o
  }
  const shop = (k: Shop, spin: ShopView['spin'], chimney: [number, number, number], extra: [string, THREE.Matrix4][] = [], size = 3.4, body = F(k)) => {
    const at = place(L[k].x, 0, L[k].z, L[k].ry)
    const batch = new Batch()
    batch.add(body, k === 'kitchen' ? place(0, 0, 0, 0, 0.84) : new THREE.Matrix4())
    for (const [n, m] of extra) batch.add(k === 'kitchen' ? parts(a.models.props, n, true) : F(n), m)
    const g = new THREE.Group()
    g.add(batch.build(w), ...spin.map((s) => s.o))
    g.applyMatrix4(at)
    // The empty plot: stacked timber, crates and a sign.
    const site = new Batch()
    const prop = (n: string, m: THREE.Matrix4) => site.add(parts(a.models.props, n, true), m)
    for (let i = 0; i < 3; i++) site.add(parts(a.models.buildings, 'gate', true), place(-0.6, 0.12 + i * 0.09, -0.4, 0.1 * i, 1, -Math.PI / 2).multiply(place(0, -0.6, 0)))
    prop('wooden_crate_01', place(1.2, 0, -0.5, 0.3, 1.6))
    prop('wooden_crate_01', place(1.3, 0.3, -0.5, 0.7, 1.5))
    prop('wooden_ladder', place(-1.7, 0.1, -0.9, 0.2, 1, -1.4))
    prop('wooden_bucket_01', place(0.6, 0, 0.5, 0, 1.1))
    site.add(parts(a.models.buildings, 'sign', true), place(0, 0, 1.2, 0, 1.15))
    const plot = new THREE.Group()
    plot.add(site.build(w))
    plot.applyMatrix4(at)
    plot.visible = false
    group.add(g, plot)
    shops[k] = { group: g, plot, spin, chimney: new THREE.Vector3(...chimney).applyMatrix4(at), badge: new THREE.Vector3(0, size, 0.6).applyMatrix4(at) }
  }
  shop('bakery', [{ o: moving('bakery_sails', 0, 4.45, 1.55), axis: 'z', speed: -1.5 }], [2.7, 4.2, -0.65], [], 5)
  shop('dairy', [{ o: moving('dairy_churn', -0.1, 0.8, 1.95), axis: 'x', speed: 4.2 }], [1.35, 1.7, 1.95], [], 4.5)
  shop('weaver', [{ o: moving('weaver_wheel', 2.98, 0.95, 0), axis: 'x', speed: 5.5 }, { o: moving('spool', -0.36 + 0.65, 0.55, 2), axis: 'y', speed: 7 }, { o: moving('spool', 0.65 + 0.36, 0.55, 2), axis: 'y', speed: -7 }], [1.55, 4.9, -1], [['spool_stand', place(0.65, 0, 2)]], 4.6)
  shop('kitchen', [], [1.25, 4.2, -0.45], [['wine_barrel_01', place(-1.9, 0, 2.2)], ['wine_barrel_01', place(-1.25, 0, 2.35, 1)], ['wicker_basket_01', place(1.5, 0, 2.2, 0.4, 1.5)], ['wooden_crate_01', place(2, 0, 2.1, 0.2, 1.5)], ['wooden_lantern_01', place(0.9, 0, 2.2)]], 4.4, parts(a.models.buildings, 'home_b', true))

  // The tractor, pulling its plough round the fields.
  const tractor = new THREE.Group()
  tractor.add(moving('tractor_body', 0, 0, 0), moving('plough', 0, 0, -1.15))
  for (const [n, x, y, z] of [['tractor_wheel_b', -0.64, 0.78, -0.62], ['tractor_wheel_b', 0.64, 0.78, -0.62], ['tractor_wheel_f', -0.5, 0.42, 1.35], ['tractor_wheel_f', 0.5, 0.42, 1.35]] as const) {
    const o = moving(n, x, y, z)
    o.userData.r = y
    tractor.add(o)
  }
  scene.add(tractor)

  // The wind pump's wheel turns.
  const wheel = new THREE.Group()
  for (const [g, m] of parts(a.models.buildings, 'pump_wheel', true)) {
    const x = new THREE.Mesh(g, m)
    x.castShadow = true
    wheel.add(x)
  }
  const wheelBase = new THREE.Group()
  wheelBase.position.set(L.pump.x, 6.52, L.pump.z)
  wheelBase.rotation.y = L.pump.ry
  wheel.position.z = 0.36
  wheelBase.add(wheel)
  group.add(wheelBase)

  // Water in the well.
  const water = new THREE.Mesh(new THREE.CircleGeometry(0.58, 24), new THREE.MeshStandardMaterial({ color: '#16343a', roughness: 0.04, metalness: 0.1 }))
  water.rotation.x = -Math.PI / 2
  water.position.set(L.well.x, 0.5, L.well.z)
  group.add(water)

  // Trees: a few big ones in the yard, a wood all round the village.
  const kinds = ['oak', 'elm'] as const
  const near = { oak: [] as THREE.Matrix4[], elm: [] as THREE.Matrix4[], bush: [] as THREE.Matrix4[] }
  const far = { oak: [] as THREE.Matrix4[], elm: [] as THREE.Matrix4[] }
  const tints = { oak: [] as THREE.Color[], elm: [] as THREE.Color[], bush: [] as THREE.Color[], farOak: [] as THREE.Color[], farElm: [] as THREE.Color[] }
  const green = () => new THREE.Color().setHSL(r(0.2, 0.29), r(0.28, 0.5), r(0.42, 0.6))
  for (const [k, x, z, s] of L.trees) {
    near[k].push(place(x, landHeight(x, z) - 0.05, z, r(0, 6.28), s))
    tints[k].push(green())
  }
  const taken: [number, number][] = L.trees.map(([, x, z]) => [x, z])
  const want = low ? 170 : q === 'medium' ? 300 : 420
  for (let i = 0, tries = 0; i < want && tries < 6000; tries++) {
    // Denser with distance: open meadow by the farm, then the wood.
    const ang = r(0, Math.PI * 2)
    const d = 27 + Math.pow(r(), 0.75) * 80
    const [x, z] = [Math.cos(ang) * d * 1.08, Math.sin(ang) * d - 2]
    if (blocked(x, z, 3.4) || (z > 9 && Math.abs(x) < 36 && z < 36) || Math.abs(z - L.road) < 4.5) continue
    const gap = d < 45 ? 4.2 : 5.4
    if (taken.some(([tx, tz]) => Math.hypot(tx - x, tz - z) < gap)) continue
    taken.push([x, z])
    const k = r() < 0.6 ? 'oak' : 'elm'
    const close = d < (q === 'high' ? 40 : low ? 0 : 32)
    ;(close ? near : far)[k].push(place(x, landHeight(x, z) - 0.15, z, r(0, 6.28), r(0.72, 1.2) * (k === 'elm' ? 1.15 : 1)))
    ;(close ? tints[k] : k === 'oak' ? tints.farOak : tints.farElm).push(green())
    i++
  }
  for (const [x, z, s] of L.bushes) {
    near.bush.push(place(x, landHeight(x, z) - 0.05, z, r(0, 6), s))
    tints.bush.push(green())
  }
  for (let i = 0; i < (low ? 50 : 130); i++) {
    const [x, z] = [r(-42, 42), r(-33, 26)]
    if (blocked(x, z, 1.3) || mask.at(x, z, 0) > 0.08 || (Math.abs(x) < 17.5 && z < 9 && z > -15)) continue
    near.bush.push(place(x, landHeight(x, z) - 0.08, z, r(0, 6), r(0.6, 1.35)))
    tints.bush.push(green())
  }
  const T = a.models.trees
  const leaf = new THREE.MeshStandardMaterial({ map: a.tex.leaf, vertexColors: true, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.8 })
  leaf.alphaToCoverage = true
  weather(leaf, w, { wind: 'tree', leafy: true })
  const leafDepth = windyDepth(a.tex.leaf, w, 'tree')
  for (const k of kinds) {
    const [trunk, bark] = parts(T, `${k}_trunk`)[0]
    weather(bark, w)
    // Only the trunks close by need shadows.
    scatter(group, trunk, bark, near[k])
    scatter(group, trunk, bark, far[k], undefined, q === 'high' ? undefined : false)
    scatter(group, parts(T, `${k}_leaves`, true)[0][0], leaf, near[k], tints[k], leafDepth)
    scatter(group, parts(T, `${k}_far`, true)[0][0], leaf, far[k], k === 'oak' ? tints.farOak : tints.farElm, false)
  }
  scatter(group, parts(T, 'bush', true)[0][0], leaf, near.bush, tints.bush, leafDepth)

  // Grass blades everywhere, with taller scanned tufts and flowers between them.
  lawn(group, w, q, mask.at, landHeight)
  const spots: THREE.Matrix4[] = []
  const tone: THREE.Color[] = []
  const flowers = { dandelion: [] as THREE.Matrix4[], flower: [] as THREE.Matrix4[] }
  for (let i = 0; i < (q === 'high' ? 3600 : low ? 700 : 2000); i++) {
    const d = Math.sqrt(r()) * (low ? 24 : 36)
    const ang = r(0, 6.28)
    const [x, z] = [Math.cos(ang) * d * 1.12, Math.sin(ang) * d * 0.9 - 1]
    if (mask.at(x, z, 0) > 0.16 || mask.at(x, z, 1) > 0.05 || mask.at(x, z, 2) > 0.75) continue
    if (x > FX0 - 0.3 && x < FX0 + FW + 0.3 && z > FZ0 - 0.3 && z < FZ0 + FH + 0.3) continue
    const m = place(x, landHeight(x, z), z, r(0, 6.28), r(0.5, 1) * (d > 18 ? 1.2 : 0.8))
    if (r() < 0.14) flowers[r() < 0.6 ? 'dandelion' : 'flower'].push(m)
    else {
      spots.push(m)
      tone.push(new THREE.Color().setHSL(r(0.17, 0.25), r(0.28, 0.45), r(0.3, 0.46)))
    }
  }
  scatter(group, plantCards(0.46, 0.34), plantMaterial(a.tex.tuft, w), spots, tone, false)
  for (const k of ['dandelion', 'flower'] as const) scatter(group, plantCards(0.7, 0.35), plantMaterial(a.tex[k], w), flowers[k], undefined, false)

  // Crops in rows on the neighbours' land.
  for (const f of L.crops) {
    const list: THREE.Matrix4[] = []
    const cols: THREE.Color[] = []
    const step = low ? 0.62 : 0.42
    for (let z = -f.d / 2; z <= f.d / 2; z += 0.55)
      for (let x = -f.w / 2; x <= f.w / 2; x += step) {
        const [px, pz] = [f.x + x + r(-0.08, 0.08), f.z + z + r(-0.05, 0.05)]
        const m = place(px, landHeight(px, pz), pz, r(-0.4, 0.4), r(0.85, 1.15))
        m.scale(new THREE.Vector3(1, f.tall, 1))
        list.push(m)
        cols.push(new THREE.Color(f.color).offsetHSL(r(-0.012, 0.012), 0, r(-0.07, 0.05)))
      }
    scatter(group, plantCards(0.6, 0.42, 3, 0.25), plantMaterial(a.tex.tuft, w), list, cols, false)
  }

  // Three.js would work out these matrices every frame; nothing here moves.
  group.traverse((o) => {
    o.updateMatrix()
    o.matrixAutoUpdate = o === wheel || Object.values(shops).some((s) => s.group === o || s.spin.some((p) => p.o === o))
  })
  group.updateMatrixWorld(true)
  // Time of day.
  const LIGHTS: Record<Light, { sun: string; power: number; dir: [number, number, number]; env: number; fog: string; sky: string }> = {
    morning: { sun: '#ffd9a0', power: 6, dir: [-0.8, 0.48, 0.3], env: 0.46, fog: '#c9d2d0', sky: '#fff0dc' },
    noon: { sun: '#fff0d6', power: 6.4, dir: [-0.5, 0.8, 0.28], env: 0.48, fog: '#b9cbd6', sky: '#ffffff' },
    evening: { sun: '#ffb468', power: 6.6, dir: [0.84, 0.42, 0.3], env: 0.4, fog: '#d9b998', sky: '#ffd2a0' },
    cloudy: { sun: '#e6e9ea', power: 3.3, dir: [-0.6, 0.72, 0.1], env: 0.82, fog: '#aebbc2', sky: '#c3ccd2' },
  }
  const c1 = new THREE.Color()
  const v1 = new THREE.Vector3()
  /** `to` and `k` (0..1) fade towards another light, for passing showers. */
  const setLight = (from: Light, to = from, k = 0) => {
    const l = LIGHTS[from]
    const m = LIGHTS[to]
    const mix = (x: number, y: number) => x + (y - x) * k
    w.sun.value.set(...l.dir).lerp(v1.set(...m.dir), k).normalize()
    sun.position.copy(w.sun.value).multiplyScalar(60).add(sun.target.position)
    sun.color.set(l.sun).lerp(c1.set(m.sun), k)
    sun.intensity = mix(l.power, m.power)
    scene.environmentIntensity = mix(l.env, m.env)
    ;(scene.fog as THREE.Fog).color.set(l.fog).lerp(c1.set(m.fog), k)
    ;(sky.material as THREE.MeshBasicMaterial).color.set(l.sky).lerp(c1.set(m.sky), k)
  }
  setLight('noon')
  return {
    shops, tractor, setLight, group, wheel, wet, sun, sky, weather: w,
    update(t) {
      w.time.value = t
      sky.rotation.y = 1.2 + t * 0.0025
      wheel.rotation.z = -t * 1.6 - Math.sin(t * 0.4) * 0.8
    },
  }
}

/** Is there a building, crop or field here? */
function blocked(x: number, z: number, pad: number) {
  const L = LAYOUT
  const near = (p: { x: number; z: number }, d: number) => Math.hypot(x - p.x, z - p.z) < d + pad
  if (near(L.barn, 3.8) || near(L.house, 3) || near(L.store, 2.2) || near(L.well, 1) || near(L.coop, 1) || near(L.pump, 1) || L.deer.some(([, dx, dz]) => near({ x: dx, z: dz }, 1.6)) || near(L.silo, 1.5) || near(L.bakery, 4.2) || near(L.dairy, 3.6) || near(L.weaver, 3.6) || near(L.kitchen, 3.2)) return true
  if (L.village.some((h) => near(h, 3.2))) return true
  if (L.crops.some((f) => Math.abs(x - f.x) < f.w / 2 + pad && Math.abs(z - f.z) < f.d / 2 + pad)) return true
  if (x > FX0 - pad && x < FX0 + FW + pad && z > FZ0 - pad && z < FZ0 + FH + pad) return true
  return Math.abs(z - L.road) < 2.2 + pad
}
