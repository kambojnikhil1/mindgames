import type { GameManifest } from '../../platform/types'

const farm: GameManifest = {
  key: 'farm',
  name: 'Mind your Farm',
  emoji: '🐔',
  tagline: 'Village to smart farm · 64 stages',
  description: 'Start with two hens in a real-looking 3D village and build a smart farm: raise animals, run four workshops, cage and sell wild visitors, and let sprinklers, robots, belts and a self-driving truck do the work over 64 stages.',
  category: 'kids',
  tags: ['farm', 'automation', 'robots', 'animals', '3d', 'time management', 'chickens', 'levels'],
  status: 'beta',
  added: '2026-12-26',
  colors: ['#4ade80', '#0ea5e9'],
  path: '/farm',
  load: () => import('./Farm'),
  preview: () => import('./preview'),
  kids: true,
  idleMinutes: 3,
  // Everything in public/farm, so the farm also works offline.
  offlineFiles: ['/farm/buildings.glb', '/farm/butterfly.glb', '/farm/cover.webp', '/farm/cow.glb', '/farm/dandelion.webp', '/farm/doe.glb', '/farm/dog.glb', '/farm/factories.glb', '/farm/flower.webp', '/farm/fox.glb', '/farm/grass.webp', '/farm/grass_n.webp', '/farm/hen.glb', '/farm/horse.glb', '/farm/leaf.webp', '/farm/path.webp', '/farm/pig.glb', '/farm/props.glb', '/farm/rabbit.glb', '/farm/raven.glb', '/farm/rooster.glb', '/farm/sheep.glb', '/farm/sky.hdr', '/farm/sky.webp', '/farm/soil.webp', '/farm/soil_n.webp', '/farm/stag.glb', '/farm/trees.glb', '/farm/truck-map.webp', '/farm/truck.glb', '/farm/tuft.webp', '/farm/map.webp', '/farm/village-1.webp', '/farm/village-2.webp', '/farm/village-3.webp', '/farm/village-4.webp', '/farm/village-5.webp', '/farm/village-6.webp', '/farm/village-7.webp', '/farm/village-8.webp', '/farm/snd/ambience.mp3', '/farm/snd/baa.mp3', '/farm/snd/bark.mp3', '/farm/snd/bell.mp3', '/farm/snd/cluck1.mp3', '/farm/snd/cluck2.mp3', '/farm/snd/cluck3.mp3', '/farm/snd/coin.mp3', '/farm/snd/coins.mp3', '/farm/snd/crow.mp3', '/farm/snd/dairy.mp3', '/farm/snd/door.mp3', '/farm/snd/drive.mp3', '/farm/snd/growl.mp3', '/farm/snd/hammer.mp3', '/farm/snd/horn.mp3', '/farm/snd/mill.mp3', '/farm/snd/moo.mp3', '/farm/snd/music.mp3', '/farm/snd/pig.mp3', '/farm/snd/pop.mp3', '/farm/snd/rain.mp3', '/farm/snd/raven.mp3', '/farm/snd/splash1.mp3', '/farm/snd/splash2.mp3', '/farm/snd/start.mp3', '/farm/snd/tractor.mp3', '/farm/snd/weaver.mp3', '/farm/snd/whinny.mp3', '/farm/snd/yelp.mp3'],
  howToPlay: [
    'Tap the lawn to water it: grass grows where the water lands. The well refills by itself.',
    'Hens, sheep, cows and pigs eat the grass and leave eggs, wool, milk and truffles. Tap those to send them to the store.',
    'Tap the bakery, weaving mill, dairy or pie kitchen to turn goods from the store into cakes, cloth, cheese and pies, worth much more.',
    'Tap the store to see everything on the shelves, fill villagers’ orders and buy more shelves.',
    'Tap the truck to load it. It brings back coins for more animals and new workshops.',
    'Foxes, ravens, rabbits and wild boars visit. Tap one until it is caged, tap the cage, then sell the animal from the truck. You can sell your own animals too.',
    'A workshop you have once stays on your farm for every later stage.',
    '🔧 opens upgrades: sprinklers water by themselves, robots collect, belts run the workshops and the truck drives itself. Buy them with points, or hire one for the day with coins.',
    'Reach the goals to win the level. Faster means more stars, and stars bring points for upgrades.',
    'Drag to look around, scroll or pinch to zoom. The 1× button changes the game speed; ☰ pauses.',
  ],
  xpHelp: 'Every level you win gives 25 XP. Your best farm points and Market rush add more.',
  xp: (s) => s.plays * 25 + Math.round((s.modes.campaign?.best_high ?? 0) / 20) + Math.round((s.modes.rush?.best_high ?? 0) / 50),
  summary: (s) => [
    ['Farm points', String(s.modes.campaign?.best_high ?? 0)],
    ['Best Market rush', s.modes.rush?.best_high ? `🪙 ${s.modes.rush.best_high}` : '-'],
  ],
  leaderboard: {
    kind: 'score',
    rank: 'score_desc',
    scoreLabel: 'Points',
    modes: () => [{ key: 'campaign', label: 'Farm points' }, { key: 'rush', label: 'Market rush' }],
    note: 'Farm points: your best result on every level, added up. Market rush: coins earned in five minutes.',
  },
}
export default farm
