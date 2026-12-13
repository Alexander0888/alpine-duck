import { expect, it } from 'vitest'
import { sites, start } from '../src/game/config'
import { ground } from '../src/game/terrain'
import { World } from '../src/game/world'
it.each(sites.map((s, i) => [i, s] as const))('hides the door at site %d from spawn', (i, s) => {
  const world = new World(i)
  const door = { x: s.x - 1.64, z: s.z + 3.86, y: ground(s.x, s.z) + 1.32 }
  expect(world.cast({ ...start, y: ground(start.x, start.z) + 1.75 }, door, true)).toBeLessThan(1)
})
