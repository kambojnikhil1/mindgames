// Farm sounds: recorded animals, water, engines and birds, played through one mixer with separate volumes.
const base = `${import.meta.env.BASE_URL}farm/snd/`
const NAMES = ['cluck1', 'cluck2', 'cluck3', 'crow', 'pop', 'yelp', 'moo', 'baa', 'pig', 'whinny', 'growl', 'bark', 'splash1', 'splash2', 'coin', 'coins', 'start', 'drive', 'horn', 'door', 'raven', 'bell', 'rain', 'hammer', 'mill', 'dairy', 'weaver', 'tractor', 'ambience', 'music'] as const
export type SoundName = (typeof NAMES)[number]
export interface Volumes { effects: number; ambience: number; music: number }

export class FarmSound {
  private ctx: AudioContext | null = null
  private bus: Record<keyof Volumes, GainNode> | null = null
  private buffers = new Map<SoundName, AudioBuffer>()
  private loops = new Map<SoundName, { gain: GainNode; src: AudioBufferSourceNode }>()
  private last = new Map<SoundName, number>()
  private vol: Volumes

  /** Create this from a click: browsers only allow sound after one. */
  constructor(vol: Volumes) {
    this.vol = vol
    try {
      const ctx = new AudioContext()
      this.ctx = ctx
      const bus = () => {
        const g = ctx.createGain()
        g.connect(ctx.destination)
        return g
      }
      this.bus = { effects: bus(), ambience: bus(), music: bus() }
      this.volumes(vol)
      void ctx.resume()
      for (const n of NAMES) void this.fetch(n)
    } catch {
      this.ctx = null // no sound on this device
    }
  }
  private async fetch(n: SoundName) {
    try {
      const data = await (await fetch(`${base}${n}.mp3`)).arrayBuffer()
      const b = await this.ctx!.decodeAudioData(data)
      this.buffers.set(n, b)
      if (n === 'ambience') this.loop('ambience', 0.8, 'ambience')
      if (n === 'music') this.loop('music', 0.5, 'music')
    } catch {
      // A missing sound is not worth stopping the game for.
    }
  }
  volumes(v: Volumes) {
    this.vol = v
    if (!this.ctx || !this.bus) return
    for (const k of ['effects', 'ambience', 'music'] as const) this.bus[k].gain.setTargetAtTime((v[k] / 100) ** 1.5, this.ctx.currentTime, 0.05)
  }
  /** `pan`: -1 left to 1 right. The same sound is not repeated within `gap` seconds. */
  play(n: SoundName, vol = 1, pan = 0, rate = 1, gap = 0.05) {
    const b = this.buffers.get(n)
    if (!this.ctx || !this.bus || !b || !this.vol.effects || this.ctx.state !== 'running') return
    const t = this.ctx.currentTime
    if (t - (this.last.get(n) ?? -9) < gap) return
    this.last.set(n, t)
    const src = this.ctx.createBufferSource()
    src.buffer = b
    src.playbackRate.value = rate * (0.95 + Math.random() * 0.1)
    const g = this.ctx.createGain()
    g.gain.value = vol
    const p = this.ctx.createStereoPanner()
    p.pan.value = Math.max(-0.8, Math.min(0.8, pan))
    src.connect(g).connect(p).connect(this.bus.effects)
    src.start()
  }
  /** Starts, changes or (volume 0) stops a sound that keeps running. */
  loop(n: SoundName, vol: number, bus: keyof Volumes = 'effects') {
    const b = this.buffers.get(n)
    if (!this.ctx || !this.bus || !b) return
    let l = this.loops.get(n)
    if (!l) {
      if (!vol) return
      const src = this.ctx.createBufferSource()
      src.buffer = b
      src.loop = true
      const gain = this.ctx.createGain()
      gain.gain.value = 0
      src.connect(gain).connect(this.bus[bus])
      src.start()
      l = { gain, src }
      this.loops.set(n, l)
    }
    l.gain.gain.setTargetAtTime(vol, this.ctx.currentTime, 0.25)
    if (vol) return
    l.src.stop(this.ctx.currentTime + 1.5)
    this.loops.delete(n)
  }
  pause(p: boolean) {
    if (p) void this.ctx?.suspend()
    else void this.ctx?.resume()
  }
  dispose() {
    void this.ctx?.close().catch(() => undefined)
    this.ctx = null
  }
}
