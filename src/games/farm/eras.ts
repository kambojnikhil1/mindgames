import { MACHINES, type Upgrades } from './data'

/** How far the farm has come, from the machines it owns. */
export const ERAS = [
  { name: 'Village farm', icon: '🏡', from: 0 },
  { name: 'Growing farm', icon: '🚜', from: 1 },
  { name: 'Modern farm', icon: '🏭', from: 5 },
  { name: 'Smart farm', icon: '🤖', from: 10 },
]
export const machinePoints = (up: Upgrades) => MACHINES.reduce((a, m) => a + up[m], 0)
export const eraOf = (up: Upgrades) => ERAS.filter((e) => machinePoints(up) >= e.from).length - 1
