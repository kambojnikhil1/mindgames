// Everything you can tune about the game: goods, animals, workshops, upgrades, difficulty and levels.
export type Good = 'egg' | 'cake' | 'wool' | 'cloth' | 'milk' | 'cheese' | 'truffle' | 'pie'
export type Kind = 'hen' | 'sheep' | 'cow' | 'pig'
export type Shop = 'bakery' | 'weaver' | 'dairy' | 'kitchen'
/** Visitors from the wood. Tap them until they are caged, then sell them. */
export type Wild = 'fox' | 'rabbit' | 'raven' | 'boar'
/** Anything alive that can ride to market. */
export type Beast = Kind | Wild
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

/** `taps`: more or fewer than the difficulty asks for. `from`: first level (counted from 0) they turn up. */
export const WILD: Record<Wild, { name: string; many: string; icon: string; price: number; taps: number; speed: number; from: number; does: string }> = {
  fox: { name: 'fox', many: 'foxes', icon: '🦊', price: 90, taps: 0, speed: 1.35, from: 0, does: 'steals hens' },
  raven: { name: 'raven', many: 'ravens', icon: '🐦‍⬛', price: 50, taps: -1, speed: 2.3, from: 9, does: 'steals goods from the ground' },
  rabbit: { name: 'rabbit', many: 'rabbits', icon: '🐇', price: 40, taps: -1, speed: 2, from: 13, does: 'eats your grass' },
  boar: { name: 'wild boar', many: 'wild boars', icon: '🐗', price: 240, taps: 2, speed: 1.1, from: 25, does: 'digs up your grass' },
}
export const WILDS = Object.keys(WILD) as Wild[]
/** Places an animal takes up on the truck. One good takes one. */
export const SPACE: Record<Beast, number> = { hen: 1, sheep: 2, cow: 4, pig: 3, fox: 2, raven: 1, rabbit: 1, boar: 3 }
export const BEASTS = [...KINDS, ...WILDS] as Beast[]
export const beast = (b: Beast): { name: string; many: string; icon: string } => (b in WILD ? WILD[b as Wild] : ANIMALS[b as Kind])
/** Your own animals sell for part of what they cost. */
export const RESALE = 0.6

export const SHOPS: Record<Shop, { name: string; icon: string; from: Good; to: Good; time: number; cost: number }> = {
  bakery: { name: 'Windmill bakery', icon: '🎂', from: 'egg', to: 'cake', time: 9, cost: 120 },
  weaver: { name: 'Weaving mill', icon: '🧵', from: 'wool', to: 'cloth', time: 11, cost: 350 },
  dairy: { name: 'Dairy', icon: '🧀', from: 'milk', to: 'cheese', time: 13, cost: 700 },
  kitchen: { name: 'Pie kitchen', icon: '🥧', from: 'truffle', to: 'pie', time: 15, cost: 1400 },
}
export const SHOP_KEYS = Object.keys(SHOPS) as Shop[]

/** Helpers that work by themselves. Bought for good with points, or hired for one day with coins. */
export type Machine = 'dog' | 'sprinkler' | 'picker' | 'line' | 'auto'
export const MACHINES: Machine[] = ['dog', 'sprinkler', 'picker', 'line', 'auto']
export const HIRE: Record<Machine, number> = { dog: 80, sprinkler: 140, picker: 180, line: 220, auto: 150 }
export type UpgradeKey = 'well' | 'soil' | 'store' | 'truck' | Shop | 'cage' | Machine
export type Upgrades = Record<UpgradeKey, number>
export const NO_UPGRADES: Upgrades = { well: 0, soil: 0, store: 0, truck: 0, bakery: 0, weaver: 0, dairy: 0, kitchen: 0, cage: 0, dog: 0, sprinkler: 0, picker: 0, line: 0, auto: 0 }
export const UPGRADES: Record<UpgradeKey, { name: string; icon: string; costs: number[]; effect: string[] }> = {
  well: { name: 'Well', icon: '💧', costs: [200, 600, 1400], effect: ['5 buckets', '7 buckets, fills faster', '9 buckets, fills faster', '12 buckets, fills twice as fast'] },
  soil: { name: 'Rich soil', icon: '🌱', costs: [250, 700, 1500], effect: ['Normal grass', 'Grass feeds 20% more', 'Grass feeds 45% more', 'Grass feeds 80% more'] },
  store: { name: 'Store', icon: '🏚️', costs: [150, 450, 1100], effect: ['Holds 30', 'Holds 45', 'Holds 70', 'Holds 110'] },
  truck: { name: 'Truck', icon: '🚚', costs: [250, 700, 1600], effect: ['Carries 10', 'Carries 15, faster', 'Carries 22, faster', 'Carries 34, twice as fast'] },
  bakery: { name: 'Bakery', icon: '🎂', costs: [250, 650, 1300], effect: ['2 cakes at once', '3 at once, faster', '4 at once, faster', '6 at once, fastest'] },
  weaver: { name: 'Weaving mill', icon: '🧵', costs: [350, 850, 1700], effect: ['2 cloths at once', '3 at once, faster', '4 at once, faster', '6 at once, fastest'] },
  dairy: { name: 'Dairy', icon: '🧀', costs: [450, 1000, 2000], effect: ['2 cheeses at once', '3 at once, faster', '4 at once, faster', '6 at once, fastest'] },
  kitchen: { name: 'Pie kitchen', icon: '🥧', costs: [550, 1200, 2400], effect: ['2 pies at once', '3 at once, faster', '4 at once, faster', '6 at once, fastest'] },
  cage: { name: 'Cages', icon: '🪤', costs: [200, 600, 1300], effect: ['Tap wild animals to cage them', 'One tap less', 'Wild animals sell for 25% more', 'They sell for 50% more, and cages go to the store by themselves'] },
  dog: { name: 'Sheepdog', icon: '🐕', costs: [400, 1000, 2200], effect: ['No dog', 'Chases foxes away', 'Also fetches goods', 'Faster at both'] },
  sprinkler: { name: 'Sprinklers', icon: '💦', costs: [500, 1300, 2600], effect: ['You water by hand', 'Water the driest grass by themselves', 'Water more often', 'Water twice as often'] },
  picker: { name: 'Picker robots', icon: '🤖', costs: [600, 1500, 3000], effect: ['You collect by hand', 'One robot collects eggs, wool and all goods', 'Two robots, faster', 'Three robots, fastest'] },
  line: { name: 'Factory line', icon: '🏭', costs: [700, 1700, 3200], effect: ['You start the workshops', 'Belts feed the workshops and start them', 'Finished goods ride the belt to the store', 'Workshops run a quarter faster'] },
  auto: { name: 'Self-driving truck', icon: '🛻', costs: [500, 1400, 2800], effect: ['You load the truck', 'Loads itself and drives to market', 'Also fills villagers’ orders', 'Goods sell for 15% more'] },
}
export const UPGRADE_KEYS = Object.keys(UPGRADES) as UpgradeKey[]

export const DIFFICULTY: Record<Difficulty, { name: string; note: string; limit: number; fox: number; taps: number; hunger: number; points: number; patience: number }> = {
  easy: { name: 'Easy', note: 'No time limit, few foxes', limit: 0, fox: 0.5, taps: 2, hunger: 0.8, points: 0.7, patience: 0 },
  normal: { name: 'Normal', note: 'Time limit, some foxes', limit: 1, fox: 1, taps: 3, hunger: 1, points: 1, patience: 50 },
  hard: { name: 'Hard', note: 'Tight time, hungry animals, many foxes', limit: 0.6, fox: 1.6, taps: 4, hunger: 1.2, points: 1.6, patience: 30 },
}

export type Light = 'morning' | 'noon' | 'evening' | 'cloudy'
export type Goal = { kind: 'coins'; n: number } | { kind: 'good'; good: Good; n: number } | { kind: 'animal'; animal: Kind; n: number } | { kind: 'orders'; n: number } | { kind: 'catch'; n: number }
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
  /** Machines that help on this level even if you do not own them. */
  tech?: Partial<Record<Machine, number>>
  /** Wild animals that turn up. */
  wild?: Wild[]
  /** Average seconds between wild animals; 0 = none. */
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
const cage = (n: number): Goal => ({ kind: 'catch', n })
const own = (animal: Kind, n: number): Goal => ({ kind: 'animal', animal, n })

export const SEASONS = [
  { name: 'The hen yard', icon: '🐔', from: 0 },
  { name: 'Wool and weaving', icon: '🐑', from: 8 },
  { name: 'Cow country', icon: '🐄', from: 16 },
  { name: 'Truffle woods', icon: '🐖', from: 24 },
  { name: 'Village orders', icon: '📜', from: 32 },
  { name: 'Golden valley', icon: '🌻', from: 40 },
  { name: 'Machine age', icon: '⚙️', from: 48 },
  { name: 'Smart farm', icon: '🤖', from: 56 },
]

const PLAN: Level[] = [
  { name: 'First eggs', hint: 'Tap the lawn to water it. Hens eat the grass and lay eggs. Tap the eggs to collect them.', light: 'morning', coins: 40, start: { hen: 2 }, buy: ['hen'], goals: [make('egg', 6)], time: [45, 65, 150] },
  { name: 'To market', hint: 'Tap the truck to load it. It brings back coins, and coins buy more hens.', light: 'noon', coins: 40, start: { hen: 2 }, buy: ['hen'], goals: [coins(120)], time: [135, 200, 365] },
  { name: 'A bigger flock', light: 'evening', coins: 60, start: { hen: 2 }, buy: ['hen'], goals: [own('hen', 5), make('egg', 12)], time: [65, 95, 175] },
  { name: 'Red tail', hint: 'A fox! Tap it until it is in a cage. Then tap the cage: you can sell the fox at the market.', light: 'cloudy', coins: 60, start: { hen: 3 }, buy: ['hen'], fox: 34, goals: [make('egg', 22)], time: [90, 130, 235] },
  { name: 'The windmill', hint: 'Tap the empty plot to build the windmill bakery, then tap it again to bake eggs into cakes. It stays on your farm for good.', light: 'morning', coins: 160, start: { hen: 3 }, buy: ['hen'], build: ['bakery'], goals: [make('cake', 8)], time: [70, 100, 180] },
  { name: 'Cakes for sale', hint: 'Cakes sell for three times the price of eggs.', light: 'noon', coins: 60, start: { hen: 3 }, buy: ['hen'], build: ['bakery'], fox: 55, goals: [coins(350)], time: [110, 160, 295] },
  { name: 'Baker’s order', light: 'evening', coins: 100, start: { hen: 2 }, buy: ['hen'], have: ['bakery'], fox: 45, goals: [own('hen', 6), make('cake', 14)], time: [130, 190, 345] },
  { name: 'Harvest fair', light: 'noon', coins: 100, start: { hen: 3 }, buy: ['hen'], build: ['bakery'], fox: 40, goals: [make('egg', 25), coins(700)], time: [160, 230, 425] },

  { name: 'New neighbours', hint: 'Sheep give wool, which sells for much more than eggs. They eat more too.', light: 'morning', coins: 120, start: { hen: 2, sheep: 1 }, buy: ['hen', 'sheep'], goals: [make('wool', 5)], time: [110, 155, 285] },
  { name: 'Mixed meadow', light: 'cloudy', coins: 150, start: { hen: 3 }, buy: ['hen', 'sheep'], fox: 45, wanted: true, goals: [make('egg', 15), make('wool', 6)], time: [165, 235, 430] },
  { name: 'Spinning wheels', hint: 'Tap the weaving mill to turn wool into cloth.', light: 'noon', coins: 150, start: { sheep: 2 }, buy: ['hen', 'sheep'], have: ['weaver'], goals: [make('cloth', 8)], time: [130, 190, 345] },
  { name: 'Wool money', light: 'evening', coins: 150, start: { hen: 2, sheep: 1 }, buy: ['hen', 'sheep'], build: ['bakery', 'weaver'], fox: 50, goals: [coins(1200)], time: [210, 310, 570] },
  { name: 'Village feast', light: 'morning', coins: 200, start: { hen: 3, sheep: 1 }, buy: ['hen', 'sheep'], have: ['bakery'], fox: 45, goals: [make('cake', 16), make('wool', 9)], time: [155, 225, 415] },
  { name: 'The tailor calls', light: 'cloudy', coins: 200, start: { sheep: 2 }, buy: ['hen', 'sheep'], build: ['weaver'], fox: 38, goals: [make('cloth', 8)], time: [135, 200, 360] },
  { name: 'Growing herd', light: 'noon', coins: 200, start: { hen: 2, sheep: 1 }, buy: ['hen', 'sheep'], build: ['bakery', 'weaver'], fox: 42, goals: [own('sheep', 5), own('hen', 5), make('cloth', 5)], time: [145, 210, 385] },
  { name: 'Autumn market', light: 'evening', coins: 200, start: { hen: 3, sheep: 1 }, buy: ['hen', 'sheep'], build: ['bakery', 'weaver'], fox: 36, goals: [coins(2500)], time: [270, 395, 725] },

  { name: 'Hello, Daisy', hint: 'Cows need plenty of grass. Their milk is worth 100 coins.', light: 'morning', coins: 200, start: { hen: 2, cow: 1 }, buy: ['hen', 'cow'], goals: [make('milk', 7)], time: [175, 250, 455] },
  { name: 'Milk round', light: 'noon', coins: 300, start: { hen: 3, sheep: 1 }, buy: ['hen', 'sheep', 'cow'], have: ['bakery'], fox: 42, goals: [make('milk', 6), make('cake', 6)], time: [210, 300, 555] },
  { name: 'Say cheese', hint: 'Tap the dairy to turn milk into cheese.', light: 'evening', coins: 300, start: { cow: 2 }, buy: ['hen', 'cow'], have: ['dairy'], fox: 50, goals: [make('cheese', 9)], time: [175, 250, 460] },
  { name: 'Three trades', light: 'cloudy', coins: 300, start: { hen: 2, sheep: 1 }, buy: ['hen', 'sheep', 'cow'], build: ['bakery', 'weaver', 'dairy'], fox: 40, goals: [coins(3500)], time: [370, 540, 995] },
  { name: 'Grand order', light: 'morning', coins: 400, start: { sheep: 1, cow: 1 }, buy: ['hen', 'sheep', 'cow'], build: ['weaver', 'dairy'], fox: 38, goals: [make('cloth', 6), make('cheese', 6)], time: [200, 290, 535] },
  { name: 'Full pasture', light: 'noon', coins: 400, start: { hen: 2 }, buy: ['hen', 'sheep', 'cow'], build: ['bakery', 'weaver', 'dairy'], fox: 34, goals: [own('hen', 5), own('sheep', 4), own('cow', 3)], time: [205, 300, 550] },
  { name: 'The big banquet', light: 'evening', coins: 400, start: { hen: 3, sheep: 1 }, buy: ['hen', 'sheep', 'cow'], build: ['bakery', 'weaver', 'dairy'], fox: 32, goals: [make('cake', 8), make('cloth', 6), make('cheese', 6)], time: [375, 550, 1005] },
  { name: 'Farm of the year', light: 'evening', coins: 400, start: { hen: 3, sheep: 1 }, buy: ['hen', 'sheep', 'cow'], build: ['bakery', 'weaver', 'dairy'], fox: 28, goals: [coins(8000)], time: [505, 730, 1335] },

  { name: 'The truffle nose', hint: 'Pigs dig up truffles, worth 210 coins each. They cost a lot, so sell well first.', light: 'morning', coins: 400, start: { hen: 2, pig: 1 }, buy: ['hen', 'pig'], wanted: true, goals: [make('truffle', 7)], time: [205, 290, 540] },
  { name: 'Summer rain', hint: 'When it rains, the whole lawn grows by itself. Save your water and buy animals.', light: 'cloudy', coins: 300, start: { hen: 3, sheep: 1 }, buy: ['hen', 'sheep', 'cow'], have: ['bakery'], rain: 45, fox: 45, wanted: true, goals: [make('cake', 10), make('milk', 6)], time: [250, 360, 660] },
  { name: 'Pie weather', hint: 'Tap the pie kitchen, behind the hen house, to bake truffles into pies.', light: 'evening', coins: 300, start: { pig: 2 }, buy: ['hen', 'pig'], have: ['kitchen'], fox: 50, wanted: true, goals: [make('pie', 8)], time: [180, 260, 490] },
  { name: 'Saving for a pig', light: 'noon', coins: 300, start: { hen: 3, sheep: 1 }, buy: ['hen', 'sheep', 'pig'], build: ['bakery', 'weaver'], fox: 42, wanted: true, goals: [own('pig', 2), make('truffle', 4)], time: [275, 395, 720] },
  { name: 'Mud season', light: 'cloudy', coins: 300, start: { cow: 1, pig: 1 }, buy: ['hen', 'cow', 'pig'], build: ['dairy'], rain: 40, fox: 40, wanted: true, goals: [make('cheese', 6), make('truffle', 8)], time: [250, 360, 665] },
  { name: 'Open the kitchen', light: 'morning', coins: 500, start: { sheep: 1, pig: 1 }, buy: ['hen', 'sheep', 'pig'], build: ['weaver', 'kitchen'], fox: 38, wanted: true, goals: [make('pie', 6)], time: [260, 370, 675] },
  { name: 'Four pens', light: 'noon', coins: 400, start: { hen: 2, sheep: 1 }, buy: ['hen', 'sheep', 'cow', 'pig'], build: ['bakery', 'weaver', 'dairy'], fox: 36, rain: 70, wanted: true, goals: [own('hen', 4), own('sheep', 3), own('cow', 2), own('pig', 2)], time: [220, 315, 580] },
  { name: 'Truffle auction', light: 'evening', coins: 400, start: { hen: 2, cow: 1 }, buy: ['hen', 'cow', 'pig'], build: ['bakery', 'dairy', 'kitchen'], fox: 32, wanted: true, goals: [coins(5000)], time: [800, 1165, 2130] },

  { name: 'A knock at the gate', hint: 'Villagers bring orders. Tap the store to see them and hand over the goods. They pay well.', light: 'morning', coins: 80, start: { hen: 4 }, buy: ['hen'], have: ['bakery'], orders: 16, wanted: true, goals: [serve(6)], time: [135, 200, 360] },
  { name: 'Wool for winter', light: 'cloudy', coins: 200, start: { hen: 3, sheep: 2 }, buy: ['hen', 'sheep'], have: ['weaver'], orders: 18, rain: 60, fox: 45, wanted: true, goals: [serve(8), make('cloth', 4)], time: [200, 275, 510] },
  { name: 'Busy counter', light: 'noon', coins: 250, start: { hen: 3, sheep: 1 }, buy: ['hen', 'sheep', 'cow'], have: ['bakery'], build: ['weaver'], orders: 15, fox: 40, wanted: true, goals: [serve(11)], time: [240, 340, 630] },
  { name: 'Wedding cakes', light: 'evening', coins: 200, start: { hen: 4 }, buy: ['hen', 'cow'], have: ['bakery'], orders: 20, fox: 36, wanted: true, goals: [make('cake', 24), serve(4)], time: [290, 420, 770] },
  { name: 'The milk queue', light: 'morning', coins: 300, start: { hen: 2, cow: 2 }, buy: ['hen', 'cow'], build: ['bakery', 'dairy'], orders: 17, rain: 60, fox: 40, wanted: true, goals: [serve(8), make('cheese', 4)], time: [200, 285, 530] },
  { name: 'Inn on the hill', light: 'cloudy', coins: 400, start: { hen: 3, pig: 1 }, buy: ['hen', 'sheep', 'pig'], build: ['bakery', 'kitchen'], orders: 18, fox: 36, wanted: true, goals: [serve(10), make('truffle', 6)], time: [260, 375, 680] },
  { name: 'Market square', light: 'noon', coins: 300, start: { hen: 3, sheep: 1 }, buy: ['hen', 'sheep', 'cow'], build: ['bakery', 'weaver', 'dairy'], orders: 15, fox: 32, wanted: true, goals: [serve(10), coins(2500)], time: [370, 530, 970] },
  { name: 'Everyone’s baker', light: 'evening', coins: 400, start: { hen: 3, sheep: 1, cow: 1 }, buy: ['hen', 'sheep', 'cow', 'pig'], build: ['bakery', 'weaver', 'dairy'], orders: 13, rain: 70, fox: 30, wanted: true, goals: [serve(20)], time: [455, 665, 1215] },

  { name: 'Sunflower morning', light: 'morning', coins: 500, start: { hen: 3, sheep: 1, cow: 1 }, buy: KINDS, build: ['bakery', 'weaver', 'dairy', 'kitchen'], orders: 24, rain: 60, fox: 36, wanted: true, goals: [coins(5000)], time: [505, 725, 1325] },
  { name: 'Full shelves', hint: 'Tap the store to buy more shelves when it gets crowded.', light: 'noon', coins: 300, start: { hen: 4, sheep: 2 }, buy: ['hen', 'sheep', 'cow'], have: ['bakery', 'weaver'], orders: 24, fox: 32, wanted: true, goals: [make('egg', 60), make('cloth', 10)], time: [260, 380, 690] },
  { name: 'Fox moon', hint: 'The foxes are hungry tonight. Keep an eye on the hens!', light: 'evening', coins: 200, start: { hen: 6 }, buy: ['hen', 'sheep'], have: ['bakery'], fox: 14, wanted: true, goals: [make('cake', 20), own('hen', 8)], time: [360, 520, 950] },
  { name: 'Cheese and pies', light: 'cloudy', coins: 500, start: { cow: 1, pig: 1 }, buy: KINDS, build: ['dairy', 'kitchen'], orders: 26, rain: 50, fox: 34, wanted: true, goals: [make('cheese', 10), make('pie', 6)], time: [335, 480, 885] },
  { name: 'The great flock', light: 'morning', coins: 300, start: { hen: 3, sheep: 1 }, buy: ['hen', 'sheep', 'cow'], build: ['bakery', 'weaver'], orders: 24, fox: 28, wanted: true, goals: [own('hen', 9), own('sheep', 7), make('cloth', 10)], time: [470, 680, 1255] },
  { name: 'Royal visit', light: 'noon', coins: 500, start: { hen: 3, sheep: 1, cow: 1 }, buy: KINDS, build: ['bakery', 'weaver', 'dairy', 'kitchen'], orders: 16, fox: 28, wanted: true, goals: [serve(12), make('pie', 4)], time: [605, 870, 1605] },
  { name: 'Golden harvest', light: 'evening', coins: 500, start: { hen: 3, sheep: 1, cow: 1 }, buy: KINDS, build: ['bakery', 'weaver', 'dairy', 'kitchen'], orders: 20, rain: 60, fox: 26, wanted: true, goals: [make('cake', 10), make('cloth', 8), make('cheese', 8), make('pie', 6)], time: [1020, 1460, 2680] },
  { name: 'Master of the valley', light: 'evening', coins: 500, start: { hen: 3, sheep: 1 }, buy: KINDS, build: ['bakery', 'weaver', 'dairy', 'kitchen'], orders: 20, rain: 70, fox: 24, wanted: true, goals: [serve(10), coins(10000)], time: [845, 1215, 2225] },

  { name: 'The first sprinkler', hint: 'Sprinklers water the driest grass by themselves today. Buy them for good under Upgrades.', light: 'morning', coins: 400, start: { hen: 4, cow: 1 }, buy: KINDS, tech: { sprinkler: 1 }, fox: 40, wanted: true, goals: [make('egg', 40), make('milk', 12)], time: [250, 360, 655] },
  { name: 'Robot on trial', hint: 'A picker robot collects everything for you today.', light: 'noon', coins: 400, start: { hen: 5, sheep: 2 }, buy: KINDS, tech: { picker: 1 }, fox: 38, rain: 70, wanted: true, goals: [make('egg', 60), make('wool', 14)], time: [240, 345, 635] },
  { name: 'The long belt', hint: 'The factory line carries goods to the workshops and starts them.', light: 'cloudy', coins: 400, start: { hen: 4, sheep: 2 }, buy: KINDS, tech: { line: 1 }, fox: 40, wanted: true, goals: [make('cake', 26), make('cloth', 10)], time: [210, 300, 550] },
  { name: 'No driver needed', hint: 'The truck loads itself and drives to market.', light: 'evening', coins: 400, start: { hen: 4, sheep: 2 }, buy: KINDS, tech: { auto: 1 }, fox: 36, rain: 70, wanted: true, goals: [coins(6000)], time: [510, 730, 1335] },
  { name: 'The cage keeper', hint: 'Tap wild animals until they are caged, then tap the cage. Sell them from the truck.', light: 'cloudy', coins: 300, start: { hen: 6, sheep: 1 }, buy: KINDS, tech: { sprinkler: 1 }, fox: 13, wanted: true, goals: [cage(10)], time: [225, 320, 590] },
  { name: 'Double shift', light: 'noon', coins: 600, start: { cow: 2, pig: 1 }, buy: KINDS, tech: { sprinkler: 1, line: 1 }, fox: 36, rain: 60, wanted: true, goals: [make('cheese', 14), make('pie', 6)], time: [250, 360, 660] },
  { name: 'Night watch', hint: 'The sheepdog keeps thieves away while the robot works.', light: 'evening', coins: 400, start: { hen: 7 }, buy: KINDS, tech: { dog: 1, picker: 1 }, fox: 10, wanted: true, goals: [own('hen', 12), make('cake', 24)], time: [300, 430, 780] },
  { name: 'Steam and steel', light: 'morning', coins: 600, start: { hen: 4, sheep: 2, cow: 1 }, buy: KINDS, tech: { sprinkler: 1, line: 1, auto: 1 }, orders: 26, fox: 32, wanted: true, goals: [coins(12000)], time: [465, 670, 1220] },

  { name: 'Robot dawn', light: 'morning', coins: 500, start: { hen: 6, sheep: 3 }, buy: KINDS, tech: { picker: 2 }, fox: 34, rain: 70, wanted: true, goals: [make('egg', 90), make('wool', 24)], time: [345, 495, 905] },
  { name: 'Smart water', light: 'noon', coins: 600, start: { hen: 3, sheep: 1, cow: 1 }, buy: KINDS, tech: { sprinkler: 2 }, orders: 24, fox: 34, wanted: true, goals: [own('cow', 5), own('pig', 3)], time: [265, 380, 695] },
  { name: 'Straight to the shelf', hint: 'Finished goods now ride the belt right into the store.', light: 'cloudy', coins: 600, start: { hen: 4, sheep: 2, cow: 1 }, buy: KINDS, tech: { line: 2 }, fox: 32, rain: 60, wanted: true, goals: [make('cake', 30), make('cloth', 14), make('cheese', 10)], time: [235, 340, 615] },
  { name: 'Orders by radio', hint: 'The truck’s computer fills the villagers’ orders by itself.', light: 'noon', coins: 500, start: { hen: 5, sheep: 2, cow: 1 }, buy: KINDS, tech: { auto: 2, line: 1 }, orders: 11, fox: 32, wanted: true, goals: [serve(20)], time: [505, 725, 1325] },
  { name: 'Wild frontier', light: 'evening', coins: 500, start: { hen: 6, pig: 1 }, buy: KINDS, tech: { sprinkler: 1 }, fox: 10, wanted: true, goals: [cage(16), make('truffle', 10)], time: [305, 435, 800] },
  { name: 'The quiet farm', hint: 'Water, collecting and baking all run by themselves. You are the planner now.', light: 'morning', coins: 800, start: { hen: 3, pig: 2 }, buy: KINDS, tech: { sprinkler: 2, picker: 2, line: 2 }, fox: 30, wanted: true, goals: [make('pie', 20)], time: [420, 600, 1095] },
  { name: 'City contract', light: 'cloudy', coins: 800, start: { hen: 4, sheep: 2, cow: 1 }, buy: KINDS, tech: { sprinkler: 1, picker: 1, line: 2, auto: 2 }, orders: 14, fox: 28, rain: 60, wanted: true, goals: [serve(16), coins(12000)], time: [385, 555, 1015] },
  { name: 'Farm of the future', light: 'evening', coins: 1000, start: { hen: 4, sheep: 2, cow: 1, pig: 1 }, buy: KINDS, tech: { dog: 2, sprinkler: 3, picker: 3, line: 3, auto: 3 }, orders: 18, fox: 24, rain: 70, wanted: true, goals: [coins(25000), make('pie', 12)], time: [450, 645, 1180] },
]

/** Everything met on one level stays for all the later ones: animals to buy, and workshops, already built. */
export const LEVELS: Level[] = PLAN.map((l, i) => {
  const before = PLAN.slice(0, i)
  const have = SHOP_KEYS.filter((s) => l.have?.includes(s) || before.some((b) => b.have?.includes(s) || b.build?.includes(s)))
  return {
    ...l,
    buy: KINDS.filter((k) => l.buy.includes(k) || before.some((b) => b.buy.includes(k))),
    have,
    build: l.build?.filter((s) => !have.includes(s)),
    wild: WILDS.filter((w) => i >= WILD[w].from),
  }
})
/** Workshops that are yours once this many levels are open. */
export const shopsBy = (level: number) => SHOP_KEYS.filter((s) => LEVELS[level].have!.includes(s))

export type Mode = 'level' | 'rush' | 'free'
const all = { wild: WILDS, buy: KINDS, build: SHOP_KEYS, wanted: true, orders: 28, rain: 75 }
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
  { key: 'fox1', icon: '🦊', name: 'Fox watch', text: 'Catch or chase away 10 wild animals', stat: 'foxes', n: 10, points: 80 },
  { key: 'fox2', icon: '🛡️', name: 'Guardian of the hens', text: 'Catch or chase away 100 wild animals', stat: 'foxes', n: 100, points: 400 },
  { key: 'order1', icon: '📜', name: 'Good neighbour', text: 'Fill 10 orders', stat: 'orders', n: 10, points: 100 },
  { key: 'order2', icon: '🤝', name: 'Heart of the village', text: 'Fill 80 orders', stat: 'orders', n: 80, points: 400 },
  { key: 'coin1', icon: '🪙', name: 'First savings', text: 'Earn 2,000 coins', stat: 'coins', n: 2000, points: 60 },
  { key: 'coin2', icon: '💰', name: 'Rich harvest', text: 'Earn 50,000 coins', stat: 'coins', n: 50000, points: 400 },
  { key: 'win', icon: '🏆', name: 'Hard worker', text: 'Win 25 days', stat: 'wins', n: 25, points: 250 },
  { key: 'star', icon: '🌟', name: 'Perfect days', text: 'Win 15 days with three stars', stat: 'perfect', n: 15, points: 300 },
]
