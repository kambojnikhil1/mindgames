// Everything you can tune about the game: goods, animals, workshops, upgrades, difficulty and levels.
export type Good = 'egg' | 'cake' | 'wool' | 'cloth' | 'milk' | 'cheese'
export type Kind = 'hen' | 'sheep' | 'cow'
export type Shop = 'bakery' | 'weaver' | 'dairy'
export type Difficulty = 'easy' | 'normal' | 'hard'

export const GOODS: Record<Good, { name: string; many: string; icon: string; price: number }> = {
  egg: { name: 'egg', many: 'eggs', icon: '🥚', price: 10 },
  cake: { name: 'cake', many: 'cakes', icon: '🎂', price: 30 },
  wool: { name: 'wool', many: 'wool', icon: '🧶', price: 45 },
  cloth: { name: 'cloth', many: 'cloth', icon: '🧵', price: 100 },
  milk: { name: 'milk', many: 'milk', icon: '🥛', price: 100 },
  cheese: { name: 'cheese', many: 'cheese', icon: '🧀', price: 220 },
}
export const GOOD_KEYS = Object.keys(GOODS) as Good[]

/** `every`: seconds between goods when fed. `appetite`: how much hungrier per second. `reach`: body size. */
export const ANIMALS: Record<Kind, { name: string; many: string; icon: string; price: number; gives: Good; every: number; appetite: number; bite: number; speed: number; reach: number }> = {
  hen: { name: 'hen', many: 'hens', icon: '🐔', price: 40, gives: 'egg', every: 13, appetite: 0.04, bite: 0.3, speed: 1, reach: 0.3 },
  sheep: { name: 'sheep', many: 'sheep', icon: '🐑', price: 180, gives: 'wool', every: 20, appetite: 0.034, bite: 0.4, speed: 0.85, reach: 0.6 },
  cow: { name: 'cow', many: 'cows', icon: '🐄', price: 450, gives: 'milk', every: 26, appetite: 0.03, bite: 0.5, speed: 0.75, reach: 0.95 },
}
export const KINDS = Object.keys(ANIMALS) as Kind[]

export const SHOPS: Record<Shop, { name: string; icon: string; from: Good; to: Good; time: number; cost: number }> = {
  bakery: { name: 'Windmill bakery', icon: '🥧', from: 'egg', to: 'cake', time: 9, cost: 120 },
  weaver: { name: 'Weaving mill', icon: '🧵', from: 'wool', to: 'cloth', time: 11, cost: 350 },
  dairy: { name: 'Dairy', icon: '🧀', from: 'milk', to: 'cheese', time: 13, cost: 700 },
}
export const SHOP_KEYS = Object.keys(SHOPS) as Shop[]

export type UpgradeKey = 'well' | 'soil' | 'store' | 'truck' | Shop | 'dog'
export type Upgrades = Record<UpgradeKey, number>
export const NO_UPGRADES: Upgrades = { well: 0, soil: 0, store: 0, truck: 0, bakery: 0, weaver: 0, dairy: 0, dog: 0 }
export const UPGRADES: Record<UpgradeKey, { name: string; icon: string; costs: number[]; effect: string[] }> = {
  well: { name: 'Well', icon: '💧', costs: [200, 600, 1400], effect: ['5 buckets', '7 buckets, fills faster', '9 buckets, fills faster', '12 buckets, fills twice as fast'] },
  soil: { name: 'Rich soil', icon: '🌱', costs: [250, 700, 1500], effect: ['Normal grass', 'Grass feeds 20% more', 'Grass feeds 45% more', 'Grass feeds 80% more'] },
  store: { name: 'Store', icon: '🏚️', costs: [150, 450, 1100], effect: ['Holds 30', 'Holds 45', 'Holds 70', 'Holds 110'] },
  truck: { name: 'Truck', icon: '🚚', costs: [250, 700, 1600], effect: ['Carries 10', 'Carries 15, faster', 'Carries 22, faster', 'Carries 34, twice as fast'] },
  bakery: { name: 'Bakery', icon: '🎂', costs: [250, 650, 1300], effect: ['2 cakes at once', '3 at once, faster', '4 at once, faster', '6 at once, fastest'] },
  weaver: { name: 'Weaving mill', icon: '🧵', costs: [350, 850, 1700], effect: ['2 cloths at once', '3 at once, faster', '4 at once, faster', '6 at once, fastest'] },
  dairy: { name: 'Dairy', icon: '🧀', costs: [450, 1000, 2000], effect: ['2 cheeses at once', '3 at once, faster', '4 at once, faster', '6 at once, fastest'] },
  dog: { name: 'Sheepdog', icon: '🐕', costs: [400, 1000, 2200], effect: ['No dog', 'Chases foxes away', 'Also fetches goods', 'Faster at both'] },
}
export const UPGRADE_KEYS = Object.keys(UPGRADES) as UpgradeKey[]

export const DIFFICULTY: Record<Difficulty, { name: string; note: string; limit: number; fox: number; taps: number; hunger: number; points: number; patience: number }> = {
  easy: { name: 'Easy', note: 'No time limit, few foxes', limit: 0, fox: 0.5, taps: 2, hunger: 0.8, points: 0.7, patience: 0 },
  normal: { name: 'Normal', note: 'Time limit, some foxes', limit: 1, fox: 1, taps: 3, hunger: 1, points: 1, patience: 50 },
  hard: { name: 'Hard', note: 'Tight time, hungry animals, many foxes', limit: 0.6, fox: 1.6, taps: 4, hunger: 1.2, points: 1.6, patience: 30 },
}

export type Light = 'morning' | 'noon' | 'evening' | 'cloudy'
export type Goal = { kind: 'coins'; n: number } | { kind: 'good'; good: Good; n: number } | { kind: 'animal'; animal: Kind; n: number }
export interface Level {
  name: string
  hint?: string
  light: Light
  coins: number
  start: Partial<Record<Kind, number>>
  /** Animals you can buy. */
  buy: Kind[]
  /** Workshops that are there from the start, and ones you can build. */
  have?: Shop[]
  build?: Shop[]
  /** Average seconds between foxes; 0 = none. */
  fox?: number
  goals: Goal[]
  /** Seconds for three stars, two stars, and the time limit on Normal. */
  time: [number, number, number]
}

const coins = (n: number): Goal => ({ kind: 'coins', n })
const make = (good: Good, n: number): Goal => ({ kind: 'good', good, n })
const own = (animal: Kind, n: number): Goal => ({ kind: 'animal', animal, n })

export const SEASONS = [
  { name: 'The hen yard', icon: '🐔', from: 0 },
  { name: 'Wool and weaving', icon: '🐑', from: 8 },
  { name: 'Cow country', icon: '🐄', from: 16 },
]

export const LEVELS: Level[] = [
  { name: 'First eggs', hint: 'Tap the lawn to water it. Hens eat the grass and lay eggs. Tap the eggs to collect them.', light: 'morning', coins: 40, start: { hen: 2 }, buy: ['hen'], goals: [make('egg', 6)], time: [45, 65, 150] },
  { name: 'To market', hint: 'Tap the truck to load it. It brings back coins, and coins buy more hens.', light: 'noon', coins: 40, start: { hen: 2 }, buy: ['hen'], goals: [coins(120)], time: [135, 200, 365] },
  { name: 'A bigger flock', light: 'evening', coins: 60, start: { hen: 2 }, buy: ['hen'], goals: [own('hen', 5), make('egg', 12)], time: [65, 95, 175] },
  { name: 'Red tail', hint: 'A fox! Tap it a few times before it reaches your hens.', light: 'cloudy', coins: 60, start: { hen: 3 }, buy: ['hen'], fox: 34, goals: [make('egg', 22)], time: [90, 130, 235] },
  { name: 'The windmill', hint: 'Tap the windmill bakery to turn eggs from your store into cakes.', light: 'morning', coins: 40, start: { hen: 3 }, buy: ['hen'], have: ['bakery'], goals: [make('cake', 8)], time: [70, 100, 180] },
  { name: 'Build it yourself', hint: 'Tap the empty plot to build the bakery. Cakes sell for three times the price of eggs.', light: 'noon', coins: 60, start: { hen: 3 }, buy: ['hen'], build: ['bakery'], fox: 55, goals: [coins(350)], time: [155, 225, 410] },
  { name: 'Baker’s order', light: 'evening', coins: 100, start: { hen: 2 }, buy: ['hen'], have: ['bakery'], fox: 45, goals: [own('hen', 6), make('cake', 14)], time: [130, 190, 345] },
  { name: 'Harvest fair', light: 'noon', coins: 100, start: { hen: 3 }, buy: ['hen'], build: ['bakery'], fox: 40, goals: [make('egg', 25), coins(700)], time: [215, 315, 575] },

  { name: 'New neighbours', hint: 'Sheep give wool, which sells for much more than eggs. They eat more too.', light: 'morning', coins: 120, start: { hen: 2, sheep: 1 }, buy: ['hen', 'sheep'], goals: [make('wool', 5)], time: [90, 130, 240] },
  { name: 'Mixed meadow', light: 'cloudy', coins: 150, start: { hen: 3 }, buy: ['hen', 'sheep'], fox: 45, goals: [make('egg', 15), make('wool', 6)], time: [180, 260, 475] },
  { name: 'Spinning wheels', hint: 'Tap the weaving mill to turn wool into cloth.', light: 'noon', coins: 150, start: { sheep: 2 }, buy: ['hen', 'sheep'], have: ['weaver'], goals: [make('cloth', 8)], time: [115, 170, 310] },
  { name: 'Wool money', light: 'evening', coins: 150, start: { hen: 2, sheep: 1 }, buy: ['hen', 'sheep'], build: ['bakery', 'weaver'], fox: 50, goals: [coins(1200)], time: [270, 395, 725] },
  { name: 'Village feast', light: 'morning', coins: 200, start: { hen: 3, sheep: 1 }, buy: ['hen', 'sheep'], have: ['bakery'], fox: 45, goals: [make('cake', 16), make('wool', 9)], time: [150, 220, 405] },
  { name: 'The tailor calls', light: 'cloudy', coins: 200, start: { sheep: 2 }, buy: ['hen', 'sheep'], build: ['weaver'], fox: 38, goals: [make('cloth', 8)], time: [210, 305, 555] },
  { name: 'Growing herd', light: 'noon', coins: 200, start: { hen: 2, sheep: 1 }, buy: ['hen', 'sheep'], build: ['bakery', 'weaver'], fox: 42, goals: [own('sheep', 5), own('hen', 5), make('cloth', 5)], time: [225, 325, 595] },
  { name: 'Autumn market', light: 'evening', coins: 200, start: { hen: 3, sheep: 1 }, buy: ['hen', 'sheep'], build: ['bakery', 'weaver'], fox: 36, goals: [coins(2500)], time: [320, 470, 860] },

  { name: 'Hello, Daisy', hint: 'Cows need plenty of grass. Their milk is worth 100 coins.', light: 'morning', coins: 200, start: { hen: 2, cow: 1 }, buy: ['hen', 'cow'], goals: [make('milk', 7)], time: [160, 230, 420] },
  { name: 'Milk round', light: 'noon', coins: 300, start: { hen: 3, sheep: 1 }, buy: ['hen', 'sheep', 'cow'], have: ['bakery'], fox: 42, goals: [make('milk', 6), make('cake', 6)], time: [205, 295, 540] },
  { name: 'Say cheese', hint: 'Tap the dairy to turn milk into cheese.', light: 'evening', coins: 300, start: { cow: 2 }, buy: ['hen', 'cow'], have: ['dairy'], fox: 50, goals: [make('cheese', 9)], time: [150, 215, 395] },
  { name: 'Three trades', light: 'cloudy', coins: 300, start: { hen: 2, sheep: 1 }, buy: ['hen', 'sheep', 'cow'], build: ['bakery', 'weaver', 'dairy'], fox: 40, goals: [coins(3500)], time: [435, 635, 1165] },
  { name: 'Grand order', light: 'morning', coins: 400, start: { sheep: 1, cow: 1 }, buy: ['hen', 'sheep', 'cow'], build: ['weaver', 'dairy'], fox: 38, goals: [make('cloth', 6), make('cheese', 6)], time: [290, 425, 780] },
  { name: 'Full pasture', light: 'noon', coins: 400, start: { hen: 2 }, buy: ['hen', 'sheep', 'cow'], build: ['bakery', 'weaver', 'dairy'], fox: 34, goals: [own('hen', 5), own('sheep', 4), own('cow', 3)], time: [245, 360, 655] },
  { name: 'The big banquet', light: 'evening', coins: 400, start: { hen: 3, sheep: 1 }, buy: ['hen', 'sheep', 'cow'], build: ['bakery', 'weaver', 'dairy'], fox: 32, goals: [make('cake', 8), make('cloth', 6), make('cheese', 6)], time: [375, 550, 1005] },
  { name: 'Farm of the year', light: 'evening', coins: 400, start: { hen: 3, sheep: 1 }, buy: ['hen', 'sheep', 'cow'], build: ['bakery', 'weaver', 'dairy'], fox: 28, goals: [coins(8000)], time: [580, 840, 1540] },
]

export type Mode = 'level' | 'rush' | 'free'
const all = { buy: KINDS, build: SHOP_KEYS }
/** Five minutes to earn as much as you can. */
export const RUSH: Level = { name: 'Market rush', light: 'noon', coins: 150, start: { hen: 3 }, ...all, fox: 40, goals: [], time: [300, 300, 300] }
export const FREE: Level = { name: 'Free farm', light: 'morning', coins: 400, start: { hen: 3, sheep: 1 }, ...all, fox: 60, goals: [], time: [0, 0, 0] }

/** Points for winning a level. */
export const levelPoints = (i: number, stars: number, d: Difficulty) => Math.round((100 + i * 25) * (0.5 + stars * 0.5) * DIFFICULTY[d].points / 5) * 5
