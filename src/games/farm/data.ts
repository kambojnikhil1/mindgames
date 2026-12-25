// Everything you can tune about the game: goods, animals, workshops, upgrades, difficulty and levels.
export type Good = 'egg' | 'cake' | 'wool' | 'cloth' | 'milk' | 'cheese' | 'truffle' | 'pie'
export type Kind = 'hen' | 'sheep' | 'cow' | 'pig'
export type Shop = 'bakery' | 'weaver' | 'dairy' | 'kitchen'
export type Difficulty = 'easy' | 'normal' | 'hard'

export const GOODS: Record<Good, { name: string; many: string; icon: string; price: number }> = {
  egg: { name: 'egg', many: 'eggs', icon: '🥚', price: 10 },
  cake: { name: 'cake', many: 'cakes', icon: '🎂', price: 30 },
  wool: { name: 'wool', many: 'wool', icon: '🧶', price: 45 },
  cloth: { name: 'cloth', many: 'cloth', icon: '🧵', price: 100 },
  milk: { name: 'milk', many: 'milk', icon: '🥛', price: 100 },
  cheese: { name: 'cheese', many: 'cheese', icon: '🧀', price: 220 },
  truffle: { name: 'truffle', many: 'truffles', icon: '🍄', price: 210 },
  pie: { name: 'truffle pie', many: 'truffle pies', icon: '🥧', price: 440 },
}
export const GOOD_KEYS = Object.keys(GOODS) as Good[]

/** `every`: seconds between goods when fed. `appetite`: how much hungrier per second. `reach`: body size. */
export const ANIMALS: Record<Kind, { name: string; many: string; icon: string; price: number; gives: Good; every: number; appetite: number; bite: number; speed: number; reach: number }> = {
  hen: { name: 'hen', many: 'hens', icon: '🐔', price: 40, gives: 'egg', every: 13, appetite: 0.04, bite: 0.3, speed: 1, reach: 0.3 },
  sheep: { name: 'sheep', many: 'sheep', icon: '🐑', price: 180, gives: 'wool', every: 20, appetite: 0.034, bite: 0.4, speed: 0.85, reach: 0.6 },
  cow: { name: 'cow', many: 'cows', icon: '🐄', price: 450, gives: 'milk', every: 26, appetite: 0.03, bite: 0.5, speed: 0.75, reach: 0.95 },
  pig: { name: 'pig', many: 'pigs', icon: '🐖', price: 1000, gives: 'truffle', every: 30, appetite: 0.032, bite: 0.5, speed: 0.8, reach: 0.65 },
}
export const KINDS = Object.keys(ANIMALS) as Kind[]

export const SHOPS: Record<Shop, { name: string; icon: string; from: Good; to: Good; time: number; cost: number }> = {
  bakery: { name: 'Windmill bakery', icon: '🎂', from: 'egg', to: 'cake', time: 9, cost: 120 },
  weaver: { name: 'Weaving mill', icon: '🧵', from: 'wool', to: 'cloth', time: 11, cost: 350 },
  dairy: { name: 'Dairy', icon: '🧀', from: 'milk', to: 'cheese', time: 13, cost: 700 },
  kitchen: { name: 'Pie kitchen', icon: '🥧', from: 'truffle', to: 'pie', time: 15, cost: 1400 },
}
export const SHOP_KEYS = Object.keys(SHOPS) as Shop[]

export type UpgradeKey = 'well' | 'soil' | 'store' | 'truck' | Shop | 'dog'
export type Upgrades = Record<UpgradeKey, number>
export const NO_UPGRADES: Upgrades = { well: 0, soil: 0, store: 0, truck: 0, bakery: 0, weaver: 0, dairy: 0, kitchen: 0, dog: 0 }
export const UPGRADES: Record<UpgradeKey, { name: string; icon: string; costs: number[]; effect: string[] }> = {
  well: { name: 'Well', icon: '💧', costs: [200, 600, 1400], effect: ['5 buckets', '7 buckets, fills faster', '9 buckets, fills faster', '12 buckets, fills twice as fast'] },
  soil: { name: 'Rich soil', icon: '🌱', costs: [250, 700, 1500], effect: ['Normal grass', 'Grass feeds 20% more', 'Grass feeds 45% more', 'Grass feeds 80% more'] },
  store: { name: 'Store', icon: '🏚️', costs: [150, 450, 1100], effect: ['Holds 30', 'Holds 45', 'Holds 70', 'Holds 110'] },
  truck: { name: 'Truck', icon: '🚚', costs: [250, 700, 1600], effect: ['Carries 10', 'Carries 15, faster', 'Carries 22, faster', 'Carries 34, twice as fast'] },
  bakery: { name: 'Bakery', icon: '🎂', costs: [250, 650, 1300], effect: ['2 cakes at once', '3 at once, faster', '4 at once, faster', '6 at once, fastest'] },
  weaver: { name: 'Weaving mill', icon: '🧵', costs: [350, 850, 1700], effect: ['2 cloths at once', '3 at once, faster', '4 at once, faster', '6 at once, fastest'] },
  dairy: { name: 'Dairy', icon: '🧀', costs: [450, 1000, 2000], effect: ['2 cheeses at once', '3 at once, faster', '4 at once, faster', '6 at once, fastest'] },
  kitchen: { name: 'Pie kitchen', icon: '🥧', costs: [550, 1200, 2400], effect: ['2 pies at once', '3 at once, faster', '4 at once, faster', '6 at once, fastest'] },
  dog: { name: 'Sheepdog', icon: '🐕', costs: [400, 1000, 2200], effect: ['No dog', 'Chases foxes away', 'Also fetches goods', 'Faster at both'] },
}
export const UPGRADE_KEYS = Object.keys(UPGRADES) as UpgradeKey[]

export const DIFFICULTY: Record<Difficulty, { name: string; note: string; limit: number; fox: number; taps: number; hunger: number; points: number; patience: number }> = {
  easy: { name: 'Easy', note: 'No time limit, few foxes', limit: 0, fox: 0.5, taps: 2, hunger: 0.8, points: 0.7, patience: 0 },
  normal: { name: 'Normal', note: 'Time limit, some foxes', limit: 1, fox: 1, taps: 3, hunger: 1, points: 1, patience: 50 },
  hard: { name: 'Hard', note: 'Tight time, hungry animals, many foxes', limit: 0.6, fox: 1.6, taps: 4, hunger: 1.2, points: 1.6, patience: 30 },
}

export type Light = 'morning' | 'noon' | 'evening' | 'cloudy'
export type Goal = { kind: 'coins'; n: number } | { kind: 'good'; good: Good; n: number } | { kind: 'animal'; animal: Kind; n: number } | { kind: 'orders'; n: number }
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
  /** Average seconds between orders from villagers; 0 = none. */
  orders?: number
  /** Average seconds between showers. */
  rain?: number
  /** One good at a time sells for half as much again. */
  wanted?: boolean
  goals: Goal[]
  /** Seconds for three stars, two stars, and the time limit on Normal. */
  time: [number, number, number]
}

const coins = (n: number): Goal => ({ kind: 'coins', n })
const make = (good: Good, n: number): Goal => ({ kind: 'good', good, n })
const serve = (n: number): Goal => ({ kind: 'orders', n })
const own = (animal: Kind, n: number): Goal => ({ kind: 'animal', animal, n })

export const SEASONS = [
  { name: 'The hen yard', icon: '🐔', from: 0 },
  { name: 'Wool and weaving', icon: '🐑', from: 8 },
  { name: 'Cow country', icon: '🐄', from: 16 },
  { name: 'Truffle woods', icon: '🐖', from: 24 },
  { name: 'Village orders', icon: '📜', from: 32 },
  { name: 'Golden valley', icon: '🌻', from: 40 },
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
  { name: 'Mixed meadow', light: 'cloudy', coins: 150, start: { hen: 3 }, buy: ['hen', 'sheep'], fox: 45, wanted: true, goals: [make('egg', 15), make('wool', 6)], time: [180, 260, 475] },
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

  { name: 'The truffle nose', hint: 'Pigs dig up truffles, worth 210 coins each. They cost a lot, so sell well first.', light: 'morning', coins: 400, start: { hen: 2, pig: 1 }, buy: ['hen', 'pig'], wanted: true, goals: [make('truffle', 7)], time: [190, 270, 500] },
  { name: 'Summer rain', hint: 'When it rains, the whole lawn grows by itself. Save your water and buy animals.', light: 'cloudy', coins: 300, start: { hen: 3, sheep: 1 }, buy: ['hen', 'sheep', 'cow'], have: ['bakery'], rain: 45, fox: 45, wanted: true, goals: [make('cake', 10), make('milk', 6)], time: [250, 360, 660] },
  { name: 'Pie weather', hint: 'Tap the pie kitchen, behind the hen house, to bake truffles into pies.', light: 'evening', coins: 300, start: { pig: 2 }, buy: ['hen', 'pig'], have: ['kitchen'], fox: 50, wanted: true, goals: [make('pie', 8)], time: [180, 260, 490] },
  { name: 'Saving for a pig', light: 'noon', coins: 300, start: { hen: 3, sheep: 1 }, buy: ['hen', 'sheep', 'pig'], build: ['bakery', 'weaver'], fox: 42, wanted: true, goals: [own('pig', 2), make('truffle', 4)], time: [330, 480, 870] },
  { name: 'Mud season', light: 'cloudy', coins: 300, start: { cow: 1, pig: 1 }, buy: ['hen', 'cow', 'pig'], build: ['dairy'], rain: 40, fox: 40, wanted: true, goals: [make('cheese', 6), make('truffle', 8)], time: [300, 430, 790] },
  { name: 'Open the kitchen', light: 'morning', coins: 500, start: { sheep: 1, pig: 1 }, buy: ['hen', 'sheep', 'pig'], build: ['weaver', 'kitchen'], fox: 38, wanted: true, goals: [make('pie', 6)], time: [400, 570, 1040] },
  { name: 'Four pens', light: 'noon', coins: 400, start: { hen: 2, sheep: 1 }, buy: ['hen', 'sheep', 'cow', 'pig'], build: ['bakery', 'weaver', 'dairy'], fox: 36, rain: 70, wanted: true, goals: [own('hen', 4), own('sheep', 3), own('cow', 2), own('pig', 2)], time: [290, 420, 770] },
  { name: 'Truffle auction', light: 'evening', coins: 400, start: { hen: 2, cow: 1 }, buy: ['hen', 'cow', 'pig'], build: ['bakery', 'dairy', 'kitchen'], fox: 32, wanted: true, goals: [coins(5000)], time: [890, 1290, 2360] },

  { name: 'A knock at the gate', hint: 'Villagers bring orders. Tap the store to see them and hand over the goods. They pay well.', light: 'morning', coins: 80, start: { hen: 4 }, buy: ['hen'], have: ['bakery'], orders: 16, wanted: true, goals: [serve(6)], time: [130, 190, 340] },
  { name: 'Wool for winter', light: 'cloudy', coins: 200, start: { hen: 3, sheep: 2 }, buy: ['hen', 'sheep'], have: ['weaver'], orders: 18, rain: 60, fox: 45, wanted: true, goals: [serve(8), make('cloth', 4)], time: [180, 250, 460] },
  { name: 'Busy counter', light: 'noon', coins: 250, start: { hen: 3, sheep: 1 }, buy: ['hen', 'sheep', 'cow'], have: ['bakery'], build: ['weaver'], orders: 15, fox: 40, wanted: true, goals: [serve(11)], time: [240, 340, 630] },
  { name: 'Wedding cakes', light: 'evening', coins: 200, start: { hen: 4 }, buy: ['hen', 'cow'], have: ['bakery'], orders: 20, fox: 36, wanted: true, goals: [make('cake', 24), serve(4)], time: [290, 420, 770] },
  { name: 'The milk queue', light: 'morning', coins: 300, start: { hen: 2, cow: 2 }, buy: ['hen', 'cow'], build: ['bakery', 'dairy'], orders: 17, rain: 60, fox: 40, wanted: true, goals: [serve(8), make('cheese', 4)], time: [220, 320, 590] },
  { name: 'Inn on the hill', light: 'cloudy', coins: 400, start: { hen: 3, pig: 1 }, buy: ['hen', 'sheep', 'pig'], build: ['bakery', 'kitchen'], orders: 18, fox: 36, wanted: true, goals: [serve(10), make('truffle', 6)], time: [230, 330, 600] },
  { name: 'Market square', light: 'noon', coins: 300, start: { hen: 3, sheep: 1 }, buy: ['hen', 'sheep', 'cow'], build: ['bakery', 'weaver', 'dairy'], orders: 15, fox: 32, wanted: true, goals: [serve(10), coins(2500)], time: [500, 720, 1320] },
  { name: 'Everyone’s baker', light: 'evening', coins: 400, start: { hen: 3, sheep: 1, cow: 1 }, buy: ['hen', 'sheep', 'cow', 'pig'], build: ['bakery', 'weaver', 'dairy'], orders: 13, rain: 70, fox: 30, wanted: true, goals: [serve(20)], time: [390, 570, 1040] },

  { name: 'Sunflower morning', light: 'morning', coins: 500, start: { hen: 3, sheep: 1, cow: 1 }, buy: KINDS, build: ['bakery', 'weaver', 'dairy', 'kitchen'], orders: 24, rain: 60, fox: 36, wanted: true, goals: [coins(5000)], time: [700, 1010, 1840] },
  { name: 'Full shelves', hint: 'Tap the store to buy more shelves when it gets crowded.', light: 'noon', coins: 300, start: { hen: 4, sheep: 2 }, buy: ['hen', 'sheep', 'cow'], have: ['bakery', 'weaver'], orders: 24, fox: 32, wanted: true, goals: [make('egg', 60), make('cloth', 10)], time: [260, 380, 690] },
  { name: 'Fox moon', hint: 'The foxes are hungry tonight. Keep an eye on the hens!', light: 'evening', coins: 200, start: { hen: 6 }, buy: ['hen', 'sheep'], have: ['bakery'], fox: 14, wanted: true, goals: [make('cake', 20), own('hen', 8)], time: [360, 520, 950] },
  { name: 'Cheese and pies', light: 'cloudy', coins: 500, start: { cow: 1, pig: 1 }, buy: KINDS, build: ['dairy', 'kitchen'], orders: 26, rain: 50, fox: 34, wanted: true, goals: [make('cheese', 10), make('pie', 6)], time: [480, 690, 1270] },
  { name: 'The great flock', light: 'morning', coins: 300, start: { hen: 3, sheep: 1 }, buy: ['hen', 'sheep', 'cow'], build: ['bakery', 'weaver'], orders: 24, fox: 28, wanted: true, goals: [own('hen', 9), own('sheep', 7), make('cloth', 10)], time: [600, 870, 1600] },
  { name: 'Royal visit', light: 'noon', coins: 500, start: { hen: 3, sheep: 1, cow: 1 }, buy: KINDS, build: ['bakery', 'weaver', 'dairy', 'kitchen'], orders: 16, fox: 28, wanted: true, goals: [serve(12), make('pie', 4)], time: [750, 1080, 1990] },
  { name: 'Golden harvest', light: 'evening', coins: 500, start: { hen: 3, sheep: 1, cow: 1 }, buy: KINDS, build: ['bakery', 'weaver', 'dairy', 'kitchen'], orders: 20, rain: 60, fox: 26, wanted: true, goals: [make('cake', 10), make('cloth', 8), make('cheese', 8), make('pie', 6)], time: [1020, 1460, 2680] },
  { name: 'Master of the valley', light: 'evening', coins: 500, start: { hen: 3, sheep: 1 }, buy: KINDS, build: ['bakery', 'weaver', 'dairy', 'kitchen'], orders: 20, rain: 70, fox: 24, wanted: true, goals: [serve(10), coins(10000)], time: [1020, 1470, 2690] },
]

export type Mode = 'level' | 'rush' | 'free'
const all = { buy: KINDS, build: SHOP_KEYS, wanted: true, orders: 28, rain: 75 }
/** Five minutes to earn as much as you can. */
export const RUSH: Level = { name: 'Market rush', light: 'noon', coins: 150, start: { hen: 3 }, ...all, fox: 40, goals: [], time: [300, 300, 300] }
export const FREE: Level = { name: 'Free farm', light: 'morning', coins: 400, start: { hen: 3, sheep: 1 }, ...all, fox: 60, goals: [], time: [0, 0, 0] }

/** Points for winning a level. */
export const levelPoints = (i: number, stars: number, d: Difficulty) => Math.round((100 + i * 25) * (0.5 + stars * 0.5) * DIFFICULTY[d].points / 5) * 5

/** Who places orders. */
export const VILLAGERS = ['Baker Rosa', 'Old Tom', 'The inn', 'Schoolteacher Mia', 'Miller Joe', 'Grandma Lin', 'Doctor Reed', 'The mayor', 'Blacksmith Ana', 'Postman Raj']
/** An extra shelf in the store holds this many more, until the end of the day. */
export const SHELF = 15
export const shelfCost = (have: number) => 80 * (have + 1)

/** Lifetime counts, for badges. */
export type Stats = Record<Good | 'coins' | 'orders' | 'foxes' | 'wins' | 'perfect', number>
export const NO_STATS = Object.fromEntries([...GOOD_KEYS, 'coins', 'orders', 'foxes', 'wins', 'perfect'].map((k) => [k, 0])) as Stats
export const BADGES: { key: string; icon: string; name: string; text: string; stat: keyof Stats; n: number; points: number }[] = [
  { key: 'egg1', icon: '🥚', name: 'Egg basket', text: 'Collect 50 eggs', stat: 'egg', n: 50, points: 50 },
  { key: 'egg2', icon: '🐣', name: 'Egg mountain', text: 'Collect 500 eggs', stat: 'egg', n: 500, points: 300 },
  { key: 'cake', icon: '🎂', name: 'Master baker', text: 'Collect 100 cakes', stat: 'cake', n: 100, points: 200 },
  { key: 'cloth', icon: '🧵', name: 'Fine tailor', text: 'Collect 60 cloth', stat: 'cloth', n: 60, points: 200 },
  { key: 'cheese', icon: '🧀', name: 'Cheese cellar', text: 'Collect 50 cheeses', stat: 'cheese', n: 50, points: 250 },
  { key: 'pie', icon: '🥧', name: 'Pie legend', text: 'Collect 40 truffle pies', stat: 'pie', n: 40, points: 300 },
  { key: 'fox1', icon: '🦊', name: 'Fox watch', text: 'Chase away 10 foxes', stat: 'foxes', n: 10, points: 80 },
  { key: 'fox2', icon: '🛡️', name: 'Guardian of the hens', text: 'Chase away 100 foxes', stat: 'foxes', n: 100, points: 400 },
  { key: 'order1', icon: '📜', name: 'Good neighbour', text: 'Fill 10 orders', stat: 'orders', n: 10, points: 100 },
  { key: 'order2', icon: '🤝', name: 'Heart of the village', text: 'Fill 80 orders', stat: 'orders', n: 80, points: 400 },
  { key: 'coin1', icon: '🪙', name: 'First savings', text: 'Earn 2,000 coins', stat: 'coins', n: 2000, points: 60 },
  { key: 'coin2', icon: '💰', name: 'Rich harvest', text: 'Earn 50,000 coins', stat: 'coins', n: 50000, points: 400 },
  { key: 'win', icon: '🏆', name: 'Hard worker', text: 'Win 25 days', stat: 'wins', n: 25, points: 250 },
  { key: 'star', icon: '🌟', name: 'Perfect days', text: 'Win 15 days with three stars', stat: 'perfect', n: 15, points: 300 },
]
