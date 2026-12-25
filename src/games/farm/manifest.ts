import type { GameManifest } from '../../platform/types'

const farm: GameManifest = {
  key: 'farm',
  name: 'Mind your Farm',
  emoji: '🐔',
  tagline: '3D farm · demo level',
  description: 'Run a little 3D farm against the clock: water the grass, feed your hens, collect eggs and send the truck to market.',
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
  howToPlay: [
    'Tap the field to water it: grass grows where the water lands. The well refills by itself.',
    'Hens walk to the grass and eat. Well-fed hens lay eggs.',
    'Tap eggs to send them to the store, then tap Sell to send the truck to market.',
    'Buy more hens with your coins. Reach the coin goal to finish the day. Faster means more stars.',
  ],
}
export default farm
