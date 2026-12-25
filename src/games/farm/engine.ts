// The rules of "Mind your Farm", without any graphics: animals, grass, goods, workshops, truck, foxes, goals.
// The scene draws this state and plays the `events`; tests can run it on its own.
import { ANIMALS, BEASTS, DIFFICULTY, GOODS, GOOD_KEYS, HIRE, KINDS, MACHINES, NO_UPGRADES, RESALE, SPACE, UPGRADES, WILD, WILDS, SHELF, shelfCost, SHOPS, SHOP_KEYS, VILLAGERS, type Beast, type Difficulty, type Good, type Kind, type Level, type Machine, type Mode, type Shop, type Upgrades, type Wild } from './data'
import { FH, FW, FX0, FZ0, LAYOUT } from './layout'

export interface Cell { x: number; z: number; amount: number; target: number; wet: number }
export interface Animal {
  id: number; kind: Kind; x: number; y: number; z: number; yaw: number; speed: number
  state: 'drop' | 'wander' | 'seek' | 'eat' | 'lay' | 'leave'
  tx: number; tz: number; going: boolean; cell: Cell | null; t: number; wait: number; food: number; egg: number; vy: number; hungry: number
}
export interface Item { id: number; good: Good; x: number; z: number; age: number; from: 'animal' | 'shop' }
export interface Work { built: boolean; running: number; time: number; count: number; rest?: number }
/** A wild animal on the farm. `hen`: a fox carrying one. `loot`: what a raven carries. `t`: seconds spent eating, or left in the cage. */
export interface Fox { id: number; kind: Wild; x: number; y: number; z: number; yaw: number; speed: number; taps: number; state: 'hunt' | 'flee' | 'caged'; gone: boolean; hen: boolean; loot: Good | null; cell: Cell | null; t: number; stun: number; tx: number; tz: number }
/** A robot that collects goods. */
export interface Robot { x: number; z: number; yaw: number; speed: number; item: number }
export interface Dog { x: number; z: number; yaw: number; speed: number; item: number }

/** A villager's order: goods from the store for a good price, while it lasts. */
export interface Order { id: number; who: string; wants: [Good, number][]; pay: number; left: number; time: number }

export type FarmEvent =
  | { type: 'water'; cell: Cell }
  | { type: 'item'; item: Item }
  | { type: 'gone'; item: Item }
  | { type: 'collect'; item: Item; byDog: boolean }
  | { type: 'land'; animal: Animal }
  | { type: 'left'; animal: Animal }
  | { type: 'buy' | 'hungry'; animal: Animal }
  | { type: 'build' | 'work' | 'made'; shop: Shop }
  | { type: 'depart' }
  | { type: 'paid'; coins: number }
  | { type: 'fox' | 'foxhit' | 'foxaway' | 'foxgrab' | 'foxdrop' | 'foxgone' | 'caged' | 'penned' | 'loose'; fox: Fox }
  | { type: 'sprinkle'; cell: Cell }
  | { type: 'belt'; shop: Shop; good: Good; n: number; home: boolean }
  | { type: 'machine'; machine: Machine }
  | { type: 'sold'; animal: Animal }
  | { type: 'order' | 'orderdone' | 'ordergone'; order: Order }
  | { type: 'rain'; on: boolean }
  | { type: 'wanted'; good: Good }
  | { type: 'shelf' }
  | { type: 'bark' }
  | { type: 'end'; won: boolean }
  | { type: 'say'; text: string }

export const CAGE = 30 // seconds a cage holds before the animal gets out
export const LIFE = 45 // seconds goods stay on the ground
const FIELD = { x0: FX0 + 0.4, x1: FX0 + FW - 0.4, z0: FZ0 + 0.4, z1: FZ0 + FH - 0.4 }
const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))

export class FarmGame {
  level: Level
  mode: Mode
  difficulty: Difficulty
  up: Upgrades
  time = 0
  coins: number
  earned = 0
  water: number
  cells: Cell[] = []
  animals: Animal[] = []
  items: Item[] = []
  store = Object.fromEntries(GOOD_KEYS.map((g) => [g, 0])) as Record<Good, number>
  /** Everything gathered so far, for the goals. */
  made = Object.fromEntries(GOOD_KEYS.map((g) => [g, 0])) as Record<Good, number>
  shops = Object.fromEntries(SHOP_KEYS.map((s) => [s, { built: false, running: -1, time: 1, count: 0 }])) as Record<Shop, Work>
  /** Seconds into the truck's trip; below 0 = at home. */
  trip = -1
  load = Object.fromEntries(GOOD_KEYS.map((g) => [g, 0])) as Record<Good, number>
  /** Animals on the truck. */
  cargo = Object.fromEntries(BEASTS.map((b) => [b, 0])) as Record<Beast, number>
  /** Caged wild animals waiting to be sold. */
  pens = Object.fromEntries(WILDS.map((b) => [b, 0])) as Record<Wild, number>
  caught = 0
  /** Machines hired for today, and ones the player switched off. */
  hired = new Set<Machine>()
  off = new Set<Machine>()
  robots: Robot[] = []
  /** What the load on the truck brings in. */
  value = 0
  orders: Order[] = []
  served = 0
  chased = 0
  /** Seconds of rain left. */
  rain = 0
  wanted: Good | null = null
  wantedLeft = 0
  shelves = 0
  foxes: Fox[] = []
  dog: Dog | null = null
  lost = 0
  over: 'won' | 'lost' | null = null
  events: FarmEvent[] = []
  private id = 1
  private refill = 0
  private mine: Upgrades
  private sprinkleIn = 2
  private idle = 0
  private foxIn: number
  private orderIn: number
  private rainIn: number
  private random: () => number

  constructor(level: Level, mode: Mode, difficulty: Difficulty, up: Upgrades = NO_UPGRADES, random: () => number = Math.random) {
    this.level = level
    this.mode = mode
    this.difficulty = difficulty
    this.mine = up
    this.up = up
    this.random = random
    this.coins = level.coins
    this.water = this.maxWater
    for (let z = 0; z < FH; z++) for (let x = 0; x < FW; x++) this.cells.push({ x: FX0 + x + 0.5, z: FZ0 + z + 0.5, amount: 0, target: 0, wet: 0 })
    // A little grass to begin with.
    for (const [cx, cz] of [[4, 3], [9, 5]]) this.wet(cz * FW + cx, 0.8)
    for (const c of this.cells) c.amount = c.target
    for (const s of level.have ?? []) this.shops[s].built = true
    for (const k of Object.keys(level.start) as Kind[]) for (let i = 0; i < level.start[k]!; i++) this.add(k, false)
    this.equip()
    this.foxIn = this.nextFox() * 0.8
    this.orderIn = level.orders ? 6 : Infinity
    this.rainIn = level.rain ? level.rain * this.rnd(0.35, 0.7) : Infinity
    if (level.wanted) this.newWanted()
  }

  // ---- numbers that depend on upgrades and difficulty ----
  get diff() { return DIFFICULTY[this.difficulty] }
  get maxWater() { return [5, 7, 9, 12][this.up.well] }
  get capacity() { return [30, 45, 70, 110][this.up.store] + this.shelves * SHELF }
  /** What one of these sells for right now. */
  price(g: Good) { return Math.round(GOODS[g].price * (g === this.wanted ? 1.5 : 1) * (this.up.auto > 2 ? 1.15 : 1)) }
  worth(b: Beast) { return Math.round(b in WILD ? WILD[b as Wild].price * [1, 1, 1.25, 1.5][this.up.cage] : ANIMALS[b as Kind].price * RESALE) }
  /** Everything this level can bring forth. */
  get goods(): Good[] {
    const l = this.level
    const raw = KINDS.filter((k) => l.buy.includes(k) || l.start[k]).map((k) => ANIMALS[k].gives)
    const made = SHOP_KEYS.filter((s) => (l.have?.includes(s) || l.build?.includes(s)) && raw.includes(SHOPS[s].from)).map((s) => SHOPS[s].to)
    return GOOD_KEYS.filter((g) => raw.includes(g) || made.includes(g) || this.store[g] > 0)
  }
  get truckSize() { return [10, 15, 22, 34][this.up.truck] }
  get tripTime() { return [12, 10, 8, 6][this.up.truck] }
  get used() { return GOOD_KEYS.reduce((a, g) => a + this.store[g], 0) }
  get limit() { return this.mode === 'rush' ? 300 : this.mode === 'free' ? 0 : Math.round(this.level.time[2] * this.diff.limit) }
  batch(s: Shop) { return [2, 3, 4, 6][this.up[s]] }
  shopTime(s: Shop) { return SHOPS[s].time * [1, 0.85, 0.7, 0.55][this.up[s]] * (this.up.line > 2 ? 0.75 : 1) }
  count(k: Kind) { return this.animals.filter((a) => a.kind === k && a.state !== 'leave').length }
  progress(i: number) {
    const g = this.level.goals[i]
    return Math.min(g.n, g.kind === 'coins' ? this.coins : g.kind === 'good' ? this.made[g.good] : g.kind === 'orders' ? this.served : g.kind === 'catch' ? this.caught : this.count(g.animal))
  }
  get stars() { return this.time <= this.level.time[0] ? 3 : this.time <= this.level.time[1] ? 2 : 1 }

  // ---- upgrades and machines ----
  /** Works out what is on the farm: your own upgrades, what the level lends, and what is hired. */
  private equip() {
    const up = { ...this.mine }
    for (const m of MACHINES) up[m] = Math.max(up[m], this.level.tech?.[m] ?? 0, this.hired.has(m) ? 1 : 0)
    this.up = up
    if (up.dog && !this.dog) this.dog = { x: 3, z: FZ0 - 0.9, yaw: 0, speed: 0, item: 0 }
    while (this.robots.length < up.picker) this.robots.push({ x: FX0 + FW - 0.8, z: FZ0 + 1 + this.robots.length * 1.2, yaw: -1.2, speed: 0, item: 0 })
  }
  /** An upgrade was bought during the day. */
  upgrade(up: Upgrades) {
    this.mine = up
    this.equip()
  }
  hire(m: Machine) {
    if (this.over || this.up[m]) return
    if (this.coins < HIRE[m]) return this.say(`${UPGRADES[m].name} for a day: 🪙${HIRE[m]}.`)
    this.coins -= HIRE[m]
    this.hired.add(m)
    this.equip()
    this.emit({ type: 'machine', machine: m })
  }
  /** How good a machine is now; 0 when there is none or it is switched off. */
  tech(m: Machine) { return this.off.has(m) ? 0 : this.up[m] }

  private rnd(a: number, b: number) { return a + this.random() * (b - a) }
  private nextFox() { return this.level.fox ? (this.level.fox / this.diff.fox) * this.rnd(0.75, 1.25) : Infinity }
  private emit(e: FarmEvent) { this.events.push(e) }
  private say(text: string) { this.emit({ type: 'say', text }) }

  // ---- what the player can do ----
  /** One bucket waters the square and the ones around it. */
  pour(i: number) {
    if (this.over) return false
    if (this.water < 1) { this.say('The well is empty. It refills in a moment 💧'); return false }
    this.water--
    this.emit({ type: 'water', cell: this.cells[i] })
    this.wet(i, 1)
    return true
  }
  private wet(i: number, k: number) {
    const cx = i % FW
    const cz = Math.floor(i / FW)
    for (let z = cz - 1; z <= cz + 1; z++) for (let x = cx - 1; x <= cx + 1; x++) {
      if (x < 0 || z < 0 || x >= FW || z >= FH) continue
      const c = this.cells[z * FW + x]
      c.target = Math.max(c.target, k * (x === cx && z === cz ? 1 : x === cx || z === cz ? 0.92 : 0.7))
      c.wet = 1
    }
  }
  /** How much a bucket would add around this square. */
  thirst(i: number) {
    const cx = i % FW
    const cz = Math.floor(i / FW)
    let s = 0
    for (let z = Math.max(0, cz - 1); z <= Math.min(FH - 1, cz + 1); z++) for (let x = Math.max(0, cx - 1); x <= Math.min(FW - 1, cx + 1); x++) s += Math.max(0, 0.85 - this.cells[z * FW + x].target)
    return s
  }
  buy(k: Kind) {
    if (this.over || !this.level.buy.includes(k)) return
    const a = ANIMALS[k]
    if (this.coins < a.price) return this.say(`A ${a.name} costs 🪙${a.price}. Send something to market first!`)
    if (this.animals.length >= 26) return this.say('The lawn is full!')
    this.coins -= a.price
    this.emit({ type: 'buy', animal: this.add(k, true) })
  }
  collect(id: number, byDog = false) {
    if (this.over) return
    const i = this.items.findIndex((x) => x.id === id)
    if (i < 0) return
    if (this.used >= this.capacity) { if (!byDog) this.say('The store is full. Send the truck to market!'); return }
    const item = this.items.splice(i, 1)[0]
    this.store[item.good]++
    this.made[item.good]++
    this.emit({ type: 'collect', item, byDog })
  }
  build(s: Shop) {
    if (this.over || this.shops[s].built || !this.level.build?.includes(s)) return
    const c = SHOPS[s]
    if (this.coins < c.cost) return this.say(`The ${c.name.toLowerCase()} costs 🪙${c.cost}.`)
    this.coins -= c.cost
    this.shops[s].built = true
    this.emit({ type: 'build', shop: s })
  }
  work(s: Shop, byLine = false) {
    const w = this.shops[s]
    if (this.over || !w.built) return
    const { from, name } = SHOPS[s]
    if (w.running >= 0) return this.say(`The ${name.toLowerCase()} is already working.`)
    if (!this.store[from]) return this.say(`The ${name.toLowerCase()} needs ${GOODS[from].many} ${GOODS[from].icon} from your store.`)
    w.count = Math.min(this.batch(s), this.store[from])
    this.store[from] -= w.count
    w.running = 0
    w.time = this.shopTime(s)
    this.emit({ type: 'work', shop: s })
    if (byLine) this.emit({ type: 'belt', shop: s, good: from, n: w.count, home: false })
  }
  sell(load: Partial<Record<Good, number>>, herd: Partial<Record<Beast, number>> = {}) {
    if (this.over || this.trip >= 0) return
    let room = this.truckSize
    let n = 0
    this.value = 0
    for (const g of GOOD_KEYS) {
      const k = Math.min(load[g] ?? 0, this.store[g], room)
      this.load[g] = k
      this.store[g] -= k
      room -= k
      this.value += k * this.price(g)
      n += k
    }
    for (const b of BEASTS) {
      const have = b in WILD ? this.pens[b as Wild] : this.count(b as Kind)
      const k = Math.max(0, Math.min(herd[b] ?? 0, have, Math.floor(room / SPACE[b])))
      this.cargo[b] = k
      room -= k * SPACE[b]
      this.value += k * this.worth(b)
      n += k
      if (b in WILD) this.pens[b as Wild] -= k
      else for (let i = 0; i < k; i++) {
        // The ones that have given the least lately go first.
        const a = this.animals.filter((x) => x.kind === b && x.state !== 'leave').sort((x, y) => x.egg - y.egg)[0]
        this.animals.splice(this.animals.indexOf(a), 1)
        this.emit({ type: 'sold', animal: a })
      }
    }
    if (!n) return
    this.trip = 0
    this.idle = 0
    this.emit({ type: 'depart' })
  }
  /** What the self-driving truck takes: the most valuable first, but not what the workshops and orders still need. */
  private autoLoad() {
    const crowded = this.used > this.capacity * 0.8
    const spare = { ...this.store }
    for (const o of this.orders) for (const [g, n] of o.wants) spare[g] = Math.max(0, spare[g] - n)
    if (!crowded) for (const s of SHOP_KEYS) if (this.shops[s].built) spare[SHOPS[s].from] = Math.max(0, spare[SHOPS[s].from] - this.batch(s) * 2)
    const load: Partial<Record<Good, number>> = {}
    const herd: Partial<Record<Beast, number>> = {}
    let room = this.truckSize
    for (const w of WILDS) { const k = Math.min(this.pens[w], Math.floor(room / SPACE[w])); herd[w] = k; room -= k * SPACE[w] }
    for (const g of [...GOOD_KEYS].sort((a, b) => this.price(b) - this.price(a))) { const k = Math.min(room, spare[g]); load[g] = k; room -= k }
    return { load, herd, n: this.truckSize - room }
  }
  private runMachines(dt: number) {
    const water = this.tech('sprinkler')
    if (water && (this.sprinkleIn -= dt) <= 0) {
      this.sprinkleIn = [0, 5.5, 3.6, 2.6][water]
      let best = -1
      let most = 2.2
      for (let i = 0; i < this.cells.length; i++) { const t = this.thirst(i); if (t > most) { most = t; best = i } }
      if (best >= 0) { this.wet(best, 1); this.emit({ type: 'sprinkle', cell: this.cells[best] }) }
    }
    if (this.tech('line')) for (const s of SHOP_KEYS) {
      const w = this.shops[s]
      // Waits a moment for a full batch.
      if (w.built && w.running < 0 && this.store[SHOPS[s].from] && (this.store[SHOPS[s].from] >= this.batch(s) || (w.rest = (w.rest ?? 0) + dt) > 4)) { w.rest = 0; this.work(s, true) }
    }
    const truck = this.tech('auto')
    if (truck > 1) for (const o of [...this.orders]) if (this.canServe(o)) this.serve(o.id)
    if (truck && this.trip < 0) {
      this.idle += dt
      if (this.idle > 2) {
        const { load, herd, n } = this.autoLoad()
        if (n >= this.truckSize || (n && this.idle > 22)) this.sell(load, herd)
      }
    }
    if (this.tech('picker')) this.robots.forEach((r) => this.updateRobot(r, dt))
  }
  private updateRobot(r: Robot, dt: number) {
    let it = this.items.find((i) => i.id === r.item)
    if (!it && this.used < this.capacity) it = this.items.filter((i) => i.age > 1.2 && !this.robots.some((o) => o !== r && o.item === i.id)).sort((a, b) => Math.hypot(a.x - r.x, a.z - r.z) - Math.hypot(b.x - r.x, b.z - r.z))[0]
    r.item = it?.id ?? 0
    if (!it) { r.speed = 0; return }
    this.walk(r, it.x, it.z, [0, 2, 2.5, 3.1][this.up.picker], dt, 7)
    if (Math.hypot(it.x - r.x, it.z - r.z) < 0.35) { if (this.used < this.capacity) this.collect(it.id, true); r.item = 0 }
  }
  canServe(o: Order) { return o.wants.every(([g, n]) => this.store[g] >= n) }
  /** Hands the goods over from the store. */
  serve(id: number) {
    const o = this.orders.find((x) => x.id === id)
    if (!o || this.over || !this.canServe(o)) return
    for (const [g, n] of o.wants) this.store[g] -= n
    this.orders.splice(this.orders.indexOf(o), 1)
    this.served++
    this.coins += o.pay
    this.earned += o.pay
    this.emit({ type: 'orderdone', order: o })
    this.check()
  }
  get shelfPrice() { return shelfCost(this.shelves) }
  addShelf() {
    if (this.over) return
    if (this.coins < this.shelfPrice) return this.say(`A new shelf costs 🪙${this.shelfPrice}.`)
    this.coins -= this.shelfPrice
    this.shelves++
    this.emit({ type: 'shelf' })
  }
  private newWanted() {
    const list = this.goods.filter((g) => g !== this.wanted)
    if (!list.length) return
    this.wanted = list[Math.floor(this.random() * list.length)]
    this.wantedLeft = this.rnd(50, 75)
    this.emit({ type: 'wanted', good: this.wanted })
  }
  /** Asks for things the farm can make now: animals and workshops it already has. */
  private newOrder() {
    const can = this.goods.filter((g) => this.store[g] > 1 || KINDS.some((k) => ANIMALS[k].gives === g && this.count(k)) || SHOP_KEYS.some((s) => SHOPS[s].to === g && this.shops[s].built && KINDS.some((k) => ANIMALS[k].gives === SHOPS[s].from && this.count(k))))
    if (!can.length) return
    const wants: Order['wants'] = []
    const kinds = can.length > 1 && this.random() < 0.45 ? 2 : 1
    let worth = 0
    for (let i = 0; i < kinds; i++) {
      const g = can.splice(Math.floor(this.random() * can.length), 1)[0]
      const p = GOODS[g].price
      const n = Math.max(1, Math.round((p <= 10 ? this.rnd(3, 7) : p <= 45 ? this.rnd(2, 4.4) : p <= 110 ? this.rnd(1, 3.2) : this.rnd(0.6, 2.2)) / (kinds > 1 ? 1.4 : 1)))
      wants.push([g, n])
      worth += p * n
    }
    const time = 95 * (this.difficulty === 'easy' ? 1.5 : this.difficulty === 'hard' ? 0.8 : 1)
    const busy = this.orders.map((o) => o.who)
    const names = VILLAGERS.filter((v) => !busy.includes(v))
    const order: Order = { id: this.id++, who: names[Math.floor(this.random() * names.length)], wants, pay: Math.ceil((worth * 1.6 + 10) / 5) * 5, left: time, time }
    this.orders.push(order)
    this.emit({ type: 'order', order })
  }
  /** Tap a wild animal: a few taps and it is in a cage. Tap the cage to carry it to the store. */
  scare(id: number) {
    const f = this.foxes.find((x) => x.id === id)
    if (!f || this.over) return
    if (f.state === 'caged') return this.pen(f)
    if (f.state === 'flee' && !f.hen && !f.loot) return
    f.taps--
    f.stun = 0.45
    this.emit({ type: 'foxhit', fox: f })
    if (f.taps > 0) return
    if (f.hen) this.dropHen(f)
    if (f.loot) { this.drop(f.loot, clamp(f.x, FIELD.x0, FIELD.x1), clamp(f.z, FIELD.z0, FIELD.z1), 'animal'); f.loot = null }
    f.state = 'caged'
    f.t = CAGE
    f.stun = f.speed = 0
    f.cell = null
    this.caught++
    this.chased++
    this.emit({ type: 'caged', fox: f })
  }
  private pen(f: Fox) {
    this.pens[f.kind]++
    this.foxes.splice(this.foxes.indexOf(f), 1)
    this.emit({ type: 'penned', fox: f })
  }
  private chase(f: Fox) {
    if (f.hen) this.dropHen(f)
    f.state = 'flee'
    f.stun = 0
    this.chased++
    this.exit(f)
    this.emit({ type: 'foxaway', fox: f })
  }
  private dropHen(f: Fox) {
    f.hen = false
    const a = this.add('hen', false)
    a.x = clamp(f.x, FIELD.x0, FIELD.x1)
    a.z = clamp(f.z, FIELD.z0, FIELD.z1)
    a.food = 0.5
    this.emit({ type: 'foxdrop', fox: f })
  }
  private exit(f: Fox) {
    f.tx = f.x < 0 ? -20 : 20
    f.tz = clamp(f.z * 1.6, -9, 7)
  }

  // ---- animals ----
  private add(kind: Kind, drop: boolean) {
    const a: Animal = {
      id: this.id++, kind, x: this.rnd(FIELD.x0 + 1.5, FIELD.x1 - 1.5), y: drop ? (kind === 'hen' ? 6 : 2.2) : 0, z: this.rnd(FIELD.z0 + 1, FIELD.z1 - 1), yaw: this.rnd(-1.4, 1.4), speed: 0,
      state: drop ? 'drop' : 'wander', tx: 0, tz: 0, going: false, cell: null, t: 0, wait: this.rnd(0.5, 2), food: 0.75, egg: drop ? 0 : this.rnd(0, 0.4), vy: 0, hungry: 0,
    }
    this.animals.push(a)
    return a
  }
  private grassFor(a: Animal) {
    let best: Cell | null = null
    let bd = Infinity
    for (const c of this.cells) {
      if (c.amount < 0.22 || (a.kind !== 'hen' && (c.x < FX0 + 1 || c.x > FX0 + FW - 1))) continue
      if (this.animals.some((o) => o !== a && o.cell === c)) continue
      // Prefer good grass that is close.
      const d = Math.hypot(c.x - a.x, c.z - a.z) + (1 - c.amount) * 1.5
      if (d < bd) { bd = d; best = c }
    }
    return best
  }
  /** Walks towards a point; true on arrival. */
  private walk(a: { x: number; z: number; yaw: number; speed: number }, tx: number, tz: number, speed: number, dt: number, turn = 6) {
    const dx = tx - a.x
    const dz = tz - a.z
    const d = Math.hypot(dx, dz)
    if (d < 0.07) { a.speed = 0; return true }
    const off = angle(Math.atan2(dx, dz) - a.yaw)
    a.yaw += clamp(off, -turn * dt, turn * dt)
    // Animals walk where they look, and slow down to turn.
    a.speed = speed * Math.max(0.12, Math.cos(clamp(off, -1.5, 1.5)))
    const step = Math.min(d, a.speed * dt)
    const k = Math.abs(off) < 0.6 || d < 0.5 ? 1 : 0.5
    a.x += (Math.sin(a.yaw) * (1 - k) + (dx / d) * k) * step
    a.z += (Math.cos(a.yaw) * (1 - k) + (dz / d) * k) * step
    return false
  }

  private updateAnimal(a: Animal, dt: number) {
    const A = ANIMALS[a.kind]
    a.t += dt
    if (a.state === 'drop') {
      a.vy = a.kind === 'hen' ? Math.max(-5, a.vy - 12 * dt) : a.vy - 9 * dt
      a.y += a.vy * dt
      if (a.y <= 0) { a.y = 0; a.state = 'wander'; a.t = 0; this.emit({ type: 'land', animal: a }) }
      return
    }
    if (a.state === 'leave') {
      const gate = { x: FX0 + FW + 0.6, z: FZ0 + FH - 0.9 }
      if (a.x < gate.x - 0.1 && !a.going) this.walk(a, gate.x, gate.z, A.speed * 1.2, dt)
      else { a.going = true; if (this.walk(a, 24, 9.4, A.speed * 1.4, dt)) a.t = -1 }
      return
    }
    a.food = Math.max(0, a.food - dt * A.appetite * this.diff.hunger)
    if (a.food <= 0.001) {
      if (!a.hungry) this.emit({ type: 'hungry', animal: a })
      a.hungry += dt
      if (this.diff.patience && this.mode !== 'free' && a.hungry > this.diff.patience) {
        a.state = 'leave'
        a.going = false
        a.cell = null
        this.lost++
        this.emit({ type: 'left', animal: a })
        return
      }
    } else a.hungry = 0
    if (a.food > 0.2) a.egg += dt / A.every
    if (a.egg >= 1 && a.state !== 'eat' && a.state !== 'lay') { a.state = 'lay'; a.t = 0; a.speed = 0 }
    if (a.state === 'lay') {
      if (a.t < 1.1) return
      a.egg = 0
      a.state = 'wander'
      a.going = false
      a.cell = null
      a.t = 0
      const b = A.reach + 0.15
      this.drop(A.gives, clamp(a.x - Math.sin(a.yaw) * b, FIELD.x0, FIELD.x1), clamp(a.z - Math.cos(a.yaw) * b, FIELD.z0, FIELD.z1), 'animal')
      return
    }
    if (a.state === 'eat' && a.cell) {
      a.speed = 0
      const eat = Math.min(a.cell.amount, dt * A.bite)
      a.cell.amount -= eat
      a.cell.target = a.cell.amount
      a.food = Math.min(1, a.food + eat * [1, 1.2, 1.45, 1.8][this.up.soil] * (a.kind === 'hen' ? 1.1 : a.kind === 'sheep' ? 0.75 : 0.55))
      if (a.food >= 1 || a.cell.amount < 0.04) { a.cell = null; a.state = 'wander'; a.going = false; a.t = 0 }
      return
    }
    if (a.food < 0.65 && a.state !== 'seek') {
      const c = this.grassFor(a)
      if (c) {
        a.cell = c
        a.state = 'seek'
        a.going = true
        // Stand so that the mouth, not the middle, reaches the grass.
        const d = Math.hypot(c.x - a.x, c.z - a.z) || 1
        const back = a.kind === 'hen' ? 0.25 : A.reach * 0.95
        a.tx = clamp(c.x - ((c.x - a.x) / d) * back, FIELD.x0, FIELD.x1)
        a.tz = clamp(c.z - ((c.z - a.z) / d) * back, FIELD.z0, FIELD.z1)
      }
    }
    if (a.state === 'seek' && (!a.cell || a.cell.amount < 0.1)) { a.cell = null; a.state = 'wander'; a.going = false }
    if (!a.going) {
      a.speed = 0
      if (a.t > a.wait) {
        a.going = true
        a.t = 0
        a.wait = this.rnd(1.5, 5) * (a.kind === 'hen' ? 0.8 : 1.4)
        a.tx = clamp(a.x + this.rnd(-3.5, 3.5), FIELD.x0 + A.reach, FIELD.x1 - A.reach)
        a.tz = clamp(a.z + this.rnd(-3, 3), FIELD.z0 + A.reach, FIELD.z1 - A.reach)
      }
    } else {
      const seek = a.state === 'seek'
      if (this.walk(a, a.tx, a.tz, A.speed * (seek ? 1.25 : 0.7), dt, a.kind === 'hen' ? 7 : 2.6) || (!seek && a.t > 9)) {
        a.going = false
        a.t = 0
        if (seek && a.cell) a.state = 'eat'
      }
    }
    // Keep some room between bodies.
    for (const o of this.animals) {
      if (o === a || o.state === 'drop' || o.state === 'leave') continue
      const dx = a.x - o.x
      const dz = a.z - o.z
      const l = Math.hypot(dx, dz)
      const r = (A.reach + ANIMALS[o.kind].reach) * 0.85
      if (l > 0.001 && l < r && ANIMALS[o.kind].reach >= A.reach * 0.9) {
        a.x = clamp(a.x + (dx / l) * dt * 0.7, FIELD.x0, FIELD.x1)
        a.z = clamp(a.z + (dz / l) * dt * 0.7, FIELD.z0, FIELD.z1)
      }
    }
  }

  private drop(good: Good, x: number, z: number, from: Item['from']) {
    const item: Item = { id: this.id++, good, x, z, age: 0, from }
    this.items.push(item)
    this.emit({ type: 'item', item })
  }

  // ---- foxes and the dog ----
  /** Lets one more wild animal in, if there is something here for it. */
  private spawnWild() {
    if (this.foxes.filter((f) => f.state !== 'caged').length >= 3) return
    const grass = this.cells.some((c) => c.amount > 0.4)
    const list = (this.level.wild ?? ['fox']).filter((w) => (w === 'fox' ? this.count('hen') : w === 'raven' ? this.items.length : grass))
    if (!list.length) return
    // Foxes come most often.
    const kind = list.includes('fox') && this.random() < 0.5 ? 'fox' : list[Math.floor(this.random() * list.length)]
    const left = this.random() < 0.5
    const f: Fox = { id: this.id++, kind, x: left ? -17 : 17, y: kind === 'raven' ? 4 : 0, z: this.rnd(-7, 5), yaw: left ? Math.PI / 2 : -Math.PI / 2, speed: 0, taps: Math.max(1, this.diff.taps + WILD[kind].taps - (this.up.cage ? 1 : 0)), state: 'hunt', gone: false, hen: false, loot: null, cell: null, t: 0, stun: 0, tx: 0, tz: 0 }
    this.foxes.push(f)
    this.emit({ type: 'fox', fox: f })
  }
  private updateFox(f: Fox, dt: number) {
    if (f.state === 'caged') {
      f.y = Math.max(0, f.y - dt * 6)
      f.t -= dt
      if (this.up.cage > 2 && f.t < CAGE - 1.5) return this.pen(f)
      if (f.t > 0) return
      f.state = 'flee'
      this.exit(f)
      this.emit({ type: 'loose', fox: f })
      return
    }
    if (f.stun > 0) { f.stun -= dt; f.speed = 0; return }
    const { speed } = WILD[f.kind]
    if (f.state === 'hunt' && f.kind === 'raven') {
      const it = [...this.items].sort((a, b) => Math.hypot(a.x - f.x, a.z - f.z) - Math.hypot(b.x - f.x, b.z - f.z))[0]
      f.t += dt
      if (!it || f.t > 25) { f.state = 'flee'; this.exit(f); return }
      const d = Math.hypot(it.x - f.x, it.z - f.z)
      f.y = 0.35 + Math.min(1.9, d * 0.5)
      this.walk(f, it.x, it.z, speed, dt, 5)
      if (d > 0.3) return
      this.items.splice(this.items.indexOf(it), 1)
      this.emit({ type: 'gone', item: it })
      f.loot = it.good
      f.taps = Math.max(1, f.taps)
      f.state = 'flee'
      this.exit(f)
      this.emit({ type: 'foxgrab', fox: f })
    } else if (f.state === 'hunt' && f.kind !== 'fox') {
      if (!f.cell || f.cell.amount < 0.08) f.cell = [...this.cells].sort((a, b) => Math.hypot(a.x - f.x, a.z - f.z) - a.amount * 9 - (Math.hypot(b.x - f.x, b.z - f.z) - b.amount * 9))[0]
      if (f.cell.amount < 0.08 || f.t > (f.kind === 'boar' ? 16 : 11)) { f.state = 'flee'; f.cell = null; this.exit(f); return }
      if (!this.walk(f, f.cell.x, f.cell.z, speed, dt, 5)) return
      f.t += dt
      f.cell.amount = Math.max(0, f.cell.amount - dt * (f.kind === 'boar' ? 0.5 : 0.28))
      f.cell.target = f.cell.amount
    } else if (f.state === 'hunt') {
      let prey: Animal | null = null
      let bd = Infinity
      for (const a of this.animals) {
        if (a.kind !== 'hen' || a.state === 'drop' || a.state === 'leave') continue
        const d = Math.hypot(a.x - f.x, a.z - f.z)
        if (d < bd) { bd = d; prey = a }
      }
      if (!prey) { f.state = 'flee'; this.exit(f); return }
      this.walk(f, prey.x, prey.z, 1.35, dt, 5)
      if (bd < 0.45) {
        this.animals.splice(this.animals.indexOf(prey), 1)
        f.hen = true
        f.taps = Math.max(2, f.taps)
        f.state = 'flee'
        this.exit(f)
        this.emit({ type: 'foxgrab', fox: f })
      }
    } else {
      if (f.kind === 'raven') f.y = Math.min(5, f.y + dt * (f.loot ? 0.35 : 1.6))
      if (this.walk(f, f.tx, f.tz, f.hen ? 1.7 : f.loot ? 1.9 : 3.6, dt, 6)) f.gone = true
    }
  }
  private updateDog(d: Dog, dt: number) {
    const fast = [2.6, 2.6, 2.9, 3.8][this.tech('dog')]
    const fox = this.tech('dog') && this.foxes.find((f) => f.kind !== 'raven' && (f.state === 'hunt' || f.hen))
    if (fox) {
      d.item = 0
      this.walk(d, fox.x, fox.z, fast, dt, 8)
      if (Math.hypot(fox.x - d.x, fox.z - d.z) < 0.9) { this.emit({ type: 'bark' }); this.chase(fox) }
      return
    }
    if (this.tech('dog') > 1 && this.used < this.capacity) {
      let it = this.items.find((i) => i.id === d.item)
      if (!it) it = this.items.filter((i) => i.age > 3).sort((a, b) => Math.hypot(a.x - d.x, a.z - d.z) - Math.hypot(b.x - d.x, b.z - d.z))[0]
      if (it) {
        d.item = it.id
        this.walk(d, it.x, it.z, fast * 0.8, dt, 8)
        if (Math.hypot(it.x - d.x, it.z - d.z) < 0.35) this.collect(it.id, true)
        return
      }
    }
    if (!this.walk(d, 3, FZ0 - 0.9, 1.4, dt, 5)) return
    d.yaw += angle(0.25 - d.yaw) * Math.min(1, dt * 3)
  }

  step(dt: number) {
    if (this.over) return
    this.time += dt
    for (const c of this.cells) {
      c.amount += (c.target - c.amount) * Math.min(1, dt * (c.target > c.amount ? 1.1 : 8))
      c.wet = Math.max(0, c.wet - dt * 0.03)
    }
    if (this.water < this.maxWater) {
      this.refill += dt
      if (this.refill > [3.2, 2.6, 2.1, 1.6][this.up.well]) { this.refill = 0; this.water++ }
    }
    for (const a of [...this.animals]) this.updateAnimal(a, dt)
    this.animals = this.animals.filter((a) => !(a.state === 'leave' && a.t < 0))
    for (const it of this.items) it.age += dt
    for (const it of this.items.filter((i) => i.age > LIFE)) { this.items.splice(this.items.indexOf(it), 1); this.emit({ type: 'gone', item: it }) }
    for (const s of SHOP_KEYS) {
      const w = this.shops[s]
      if (w.running < 0) continue
      w.running += dt
      if (w.running < w.time) continue
      w.running = -1
      const { pad } = LAYOUT[s]
      const { to } = SHOPS[s]
      const n = this.tech('line') > 1 ? Math.min(w.count, this.capacity - this.used) : 0
      if (n > 0) {
        this.store[to] += n
        this.made[to] += n
        this.emit({ type: 'belt', shop: s, good: to, n, home: true })
      }
      for (let i = Math.max(0, n); i < w.count; i++) this.drop(to, pad.x - (this.up.line && pad.x < 0 ? 0.95 : 0) + ((i % 3) - 1) * 0.55, pad.z + Math.floor(i / 3) * 0.55, 'shop')
      this.emit({ type: 'made', shop: s })
    }
    if (this.trip >= 0) {
      this.trip += dt
      if (this.trip >= this.tripTime) {
        this.trip = -1
        const pay = this.value
        for (const g of GOOD_KEYS) this.load[g] = 0
        for (const b of BEASTS) this.cargo[b] = 0
        this.coins += pay
        this.earned += pay
        this.emit({ type: 'paid', coins: pay })
      }
    }
    if (this.wanted && (this.wantedLeft -= dt) <= 0) this.newWanted()
    if ((this.orderIn -= dt) <= 0) {
      this.orderIn = this.level.orders! * this.rnd(0.75, 1.25)
      if (this.orders.length < 3) this.newOrder()
    }
    for (const o of [...this.orders]) {
      o.left -= dt
      if (o.left > 0 || this.mode === 'free') continue
      this.orders.splice(this.orders.indexOf(o), 1)
      this.emit({ type: 'ordergone', order: o })
    }
    if (this.rain > 0) {
      this.rain -= dt
      for (const c of this.cells) {
        c.target = Math.min(1, Math.max(c.target, Math.min(0.85, c.target + dt * 0.11)))
        c.wet = Math.min(1, c.wet + dt * 0.25)
      }
      this.water = Math.min(this.maxWater, Math.floor(this.water) + (this.random() < dt * 0.6 ? 1 : 0))
      if (this.rain <= 0) this.emit({ type: 'rain', on: false })
    } else if ((this.rainIn -= dt) <= 0) {
      this.rainIn = this.level.rain! * this.rnd(0.75, 1.25)
      this.rain = 10
      this.emit({ type: 'rain', on: true })
    }
    this.foxIn -= dt
    if (this.foxIn <= 0) {
      this.foxIn = this.nextFox()
      this.spawnWild()
    }
    for (const f of [...this.foxes]) this.updateFox(f, dt)
    for (const f of this.foxes.filter((x) => x.gone)) { if (f.hen) this.lost++; this.foxes.splice(this.foxes.indexOf(f), 1); this.emit({ type: 'foxgone', fox: f }) }
    if (this.dog) this.updateDog(this.dog, dt)
    this.runMachines(dt)
    this.check()
  }

  private check() {
    const { goals } = this.level
    if (goals.length && goals.every((g, i) => this.progress(i) >= g.n)) this.end(true)
    else if (this.limit && this.time >= this.limit) this.end(this.mode === 'rush')
    // Nothing left to earn with: no animals, goods or money.
    else if (this.mode !== 'free' && !this.animals.length && !this.items.length && !this.used && this.trip < 0 && !this.foxes.some((f) => f.hen || f.state === 'caged') && WILDS.every((w) => !this.pens[w]) && SHOP_KEYS.every((s) => this.shops[s].running < 0) && this.coins < Math.min(...this.level.buy.map((k) => ANIMALS[k].price))) this.end(this.mode === 'rush')
  }
  private end(won: boolean) {
    this.over = won ? 'won' : 'lost'
    this.emit({ type: 'end', won })
  }
}
