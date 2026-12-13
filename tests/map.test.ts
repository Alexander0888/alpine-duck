import { expect, it } from 'vitest'
import { sites, dist, start } from '../src/game/config'
import { World, landscape, inHay } from '../src/game/world'
import { Navigation } from '../src/game/navigation'
import { ground } from '../src/game/terrain'
it('populates the five districts', () => {
  const counts: Record<string, number> = {}
  landscape.boxes.forEach((b) => (counts[b.kind] = (counts[b.kind] || 0) + 1))
  expect(counts.house).toBe(18)
  expect(counts.farm).toBe(8)
  expect(counts.pine + counts.fruit + counts.tree).toBeGreaterThan(150)
  expect(counts.hay).toBeGreaterThanOrEqual(20)
})
it.each(sites.map((s, i) => [i, s] as const))(
  'walks the entire ground route and both aisles at barn %d',
  (i, s) => {
    const world = new World(i),
      nav = new Navigation(world, false),
      p = { ...start }
    expect(dist(s, p)).toBeGreaterThan(120)
    const path = nav.path(p, { x: s.x, z: s.z + 6 })
    expect(path.length).toBeGreaterThan(75)
    for (const t of path) {
      for (let j = 0; j < 10; j++) world.move(p, (t.x - p.x) / (10 - j), (t.z - p.z) / (10 - j), 0.21)
    }
    expect(dist(p, { x: s.x, z: s.z + 6 })).toBeLessThan(0.1)
    for (const sign of [-1, 1]) {
      const q = { ...p }
      for (const [x, z] of [
        [0, 0.96],
        [sign * 1.88, 0.96],
        [sign * 1.88, -2.38],
        [0, -2.38],
      ]) {
        const dx = (s.x + x - q.x) / 120,
          dz = (s.z + z - q.z) / 120
        for (let j = 0; j < 120; j++) world.move(q, dx, dz, 0.21)
        expect(dist(q, { x: s.x + x, z: s.z + z })).toBeLessThan(0.01)
      }
      expect(inHay(q, i)).toBe(true)
      expect(ground(q.x, q.z)).toBeCloseTo(ground(s.x, s.z))
    }
  },
)
