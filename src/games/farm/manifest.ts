import type { GameManifest } from '../../platform/types'

const farm: GameManifest = {
  key: 'farm',
  name: 'Mind your Farm',
  emoji: '🐔',
  tagline: '3D farm · demo level',
  description: 'Run a real-looking 3D village farm: water the field, feed your hens, collect their eggs and send the truck to market.',
  category: 'kids',
  tags: ['farm', 'animals', '3d', 'time management', 'chickens'],
  status: 'beta',
  added: '2026-12-26',
  colors: ['#4ade80', '#0ea5e9'],
  path: '/farm',
  load: () => import('./Farm'),
  preview: () => import('./preview'),
  kids: true,
  idleMinutes: 3,
  // Everything in public/farm, so the farm also works offline.
  offlineFiles: ['/farm/buildings.glb', '/farm/cover.webp', '/farm/cow.glb', '/farm/dandelion.webp', '/farm/flower.webp', '/farm/grass.webp', '/farm/grass_n.webp', '/farm/hen.glb', '/farm/horse.glb', '/farm/leaf.webp', '/farm/path.webp', '/farm/props.glb', '/farm/rooster.glb', '/farm/sky.hdr', '/farm/sky.webp', '/farm/soil.webp', '/farm/soil_n.webp', '/farm/trees.glb', '/farm/truck.glb', '/farm/tuft.webp'],
  howToPlay: [
    'Tap the field to water it: grass grows where the water lands. The well refills by itself.',
    'Hens walk to the grass and eat. Well-fed hens lay eggs.',
    'Tap eggs to send them to the store, then tap Sell to send the truck to market.',
    'Buy more hens with your coins. Reach the coin goal to finish the day. Faster means more stars.',
    'Drag to look around, scroll or pinch to zoom. Open the menu ☰ to pause or change the graphics quality.',
  ],
}
export default farm
