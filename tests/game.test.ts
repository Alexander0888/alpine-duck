import { expect, it } from 'vitest'
import { B, dist, sites, start } from '../src/game/config'
import { Duck } from '../src/game/player'
import { Corks, Hunter } from '../src/game/hunters'
import { Game } from '../src/game/game'
import { ground } from '../src/game/terrain'
import { World, inBarn, Space } from '../src/game/world'
import { Navigation } from '../src/game/navigation'
import { Follow } from '../src/render/camera'
import { Vector3 } from 'three'
const w = new World(0)
const input = { x: 0, z: 0, space: false, yaw: 0 }
const empty = () => Object.assign(new Space(), { site: 0, fixed: 0 })
function move(duck: Duck, frames: number, keys: Partial<typeof input>, space = w) {
  for (let j = 0; j < frames; j++) duck.step(space, { ...input, ...keys }, B.step)
}
function step(g: Game, n: number) {
  for (let j = 0; j < n; j++) g.tick()
}
function place(g: Game, x: number, z: number) {
  Object.assign(g.player, { x, z, y: ground(x, z), lastClear: { x, z } })
}
it('normalizes diagonal motion, follows the camera and the ground', () => {
  const p = new Duck()
  move(p, 60, { z: 1, x: 1 })
  expect(p.speed).toBeCloseTo(B.run)
  expect(p.x).toBeCloseTo(start.z - p.z)
  expect(p.y).toBeCloseTo(ground(p.x, p.z))
  move(p, 60, { z: 1, yaw: Math.PI / 2 })
  expect(p.vx).toBeCloseTo(5)
})
it('flies at 1.5x for 300 ticks, descends, cools down and cannot repeat on hold', () => {
  const p = new Duck(),
    air = { z: 1, space: true },
    world = empty()
  move(p, 299, air, world)
  expect(p.flying).toBe(true)
  expect(p.speed).toBeCloseTo(B.run * 1.5)
  expect(p.alt).toBe(3.5)
  move(p, 1, air, world)
  expect(p.flying).toBe(false)
  expect(p.fuel).toBe(0)
  expect(p.meters).toBeGreaterThan(37)
  expect(p.meters).toBeLessThanOrEqual(37.5)
  move(p, 40, { space: true }, world)
  expect(p.alt).toBe(0)
  move(p, 120, { space: true }, world)
  expect(p.fuel).toBe(0)
  move(p, 300, { space: true }, world)
  expect(p.fuel).toBeCloseTo(2.5)
  move(p, 300, { space: true }, world)
  expect(p.fuel).toBeCloseTo(5)
  expect(p.flights).toBe(1)
  move(p, 1, {}, world)
  move(p, 120, { space: true }, world)
  move(p, 40, {}, world)
  expect(p.alt).toBe(0)
  expect(p.fuel).toBeCloseTo(3)
  move(p, 3, { space: true }, world)
  expect(p.flights).toBe(3)
})
it('crosses a low fence by air, slides off it, and respects tall walls and boundaries', () => {
  const world = empty(),
    p = new Duck(),
    q = new Duck()
  world.add('rail', 0, 107, 7, 0.16, 1)
  world.add('house', 0, 92, 10, 8, 8)
  move(p, 110, { z: 1 }, world)
  expect(p.z).toBeGreaterThan(107)
  move(q, 42, { z: 1, space: true }, world)
  move(q, 120, {}, world)
  expect(q.alt).toBe(0)
  expect(world.blocked(q, B.duckRadius)).toBe(false)
  move(p, 240, { z: 1, space: true }, world)
  expect(p.z).toBeGreaterThan(96)
  expect(p.z).toBeLessThan(97)
  const edge = new Duck()
  edge.z = 148
  move(edge, 120, { space: true, z: -1 }, world)
  expect(edge.z).toBeLessThanOrEqual(150)
})
it('stops swept corks at thin obstacles, but not leaves', () => {
  const p = new Duck(),
    world = empty(),
    pool = new Corks()
  const a = { x: 0, z: p.z - 4, y: p.y }
  world.add('rail', 0, p.z - 2, 6, 0.08, 2)
  pool.launch(a, p)
  pool.tick(world, p, 0.48, () => {})
  expect(p.health).toBe(3)
  expect(pool.items[0].live).toBe(false)
  const shrub = empty()
  shrub.add('bush', 0, p.z - 2, 6, 0.25, 2)
  expect(shrub.cast({ ...a, y: a.y + 0.7 }, { x: 0, y: p.y + 0.3, z: p.z }, true)).toBeLessThan(1)
  pool.launch(a, p)
  pool.launch(a, p)
  pool.tick(shrub, p, 0.48, () => {})
  expect(p.health).toBe(2)
  move(p, 119, {})
  expect(p.hurt()).toBe(false)
  move(p, 1, {})
  expect(p.hurt()).toBe(true)
})
it('corks keep their original direction, expire and allow dodging', () => {
  const p = new Duck(),
    pool = new Corks(),
    field = empty()
  pool.launch({ x: 0, y: p.y, z: p.z - 20 }, p)
  const c = pool.items[0]
  expect(Math.hypot(c.vx, c.vy, c.vz)).toBeCloseTo(10)
  p.x = 4
  for (let j = 0; j < 215; j++) pool.tick(field, p, B.step, () => {})
  expect(c.x).toBe(0)
  expect(p.health).toBe(3)
  expect(c.live).toBe(false)
})
it('gives the player a safe start and maintains working patrols', () => {
  const g = new Game(2)
  g.reset()
  const before = g.hunters.map((h) => ({ x: h.x, z: h.z }))
  for (let i = 0; i < 1800; i++) {
    g.tick()
    if (i % 30 === 0)
      for (const h of g.hunters) {
        expect(g.world.blocked(h, 0.31)).toBe(false)
        expect(inBarn(h, g.site)).toBe(false)
      }
  }
  expect(g.player.health).toBe(3)
  g.hunters.forEach((h, i) => expect(dist(h, before[i])).toBeGreaterThan(4))
})
it('warns before launching, investigates only the last sighting, searches, then returns', () => {
  const field = empty()
  field.site = 0
  const p = new Duck(),
    pool = new Corks(),
    h = new Hunter(0, new Navigation(field))
  Object.assign(h, { x: 0, z: 104, y: ground(0, 104), heading: 0 })
  const events: string[] = []
  const frames = (n: number) => {
    for (let i = 0; i < n; i++) h.tick(p, pool, B.step, (e) => events.push(e))
  }
  frames(25)
  expect(h.mode).toBe('warn')
  expect(events).toContain('warn')
  expect(events).not.toContain('pop')
  frames(48)
  expect(events).toContain('pop')
  field.add('hay', 0, 115, 9, 2, 2.25)
  p.z = 118
  p.y = ground(0, p.z)
  frames(1)
  expect(h.mode).toBe('inspect')
  expect(h.last.z).toBe(112)
  p.z = 148
  p.x = -72
  frames(240)
  expect(h.mode).toBe('search')
  frames(470)
  expect(['return', 'patrol']).toContain(h.mode)
})
it('freezes all timers on pause and retains the barn across losses only', () => {
  const g = new Game(3)
  g.reset()
  g.input.space = true
  step(g, 8)
  g.pool.launch(g.hunters[0], g.player)
  const data = () =>
    JSON.stringify([g.player, g.pool.items, g.elapsed, g.hunters.map((h) => [h.x, h.z, h.mode, h.timer])])
  const before = data()
  g.stage = 'paused'
  step(g, 300)
  expect(data()).toBe(before)
  g.stage = 'playing'
  g.input.space = false
  for (let j = 0; j < 3; j++) {
    const p = g.player
    g.pool.launch({ x: p.x, y: p.y - 1.09, z: p.z - 0.3 }, p)
    step(g, 121)
  }
  expect(g.stage).toBe('lost')
  g.reset()
  expect(g.site).toBe(3)
  expect(g.player.health).toBe(3)
  for (let i = 0; i < 12; i++) {
    const prev = g.site
    g.newGame()
    expect(g.site).not.toBe(prev)
    expect(g.hunters.length).toBe(6)
    expect(g.attempts).toBe(1)
  }
})
it.each(sites.map((s, i) => [i, s] as const))(
  'requires hiding on foot, clears progress, offers correct clues and frames the duck at site %d',
  (i, s) => {
    const g = new Game(i)
    g.reset()
    g.elapsed = 119
    g.hint()
    expect(g.hints).toBe(0)
    step(g, 61)
    g.hint()
    expect(g.notice).toBe(s.hint)
    g.elapsed = 210
    g.tick()
    g.hint()
    expect(g.notice).toBe(s.clue)
    place(g, s.x, s.z + 2)
    step(g, 150)
    expect(g.stage).toBe('playing')
    expect(g.hidden).toBe(0)
    const f = new Follow()
    for (const [x, z] of [
      [0, 2],
      [1.88, 0.86],
      [-1.88, -0.8],
      [0, -2.34],
    ]) {
      place(g, s.x + x, s.z + z)
      for (let j = 0; j < 8; j++) {
        g.input.yaw = (j * Math.PI) / 4
        f.update(g, 0.4, 1, null)
        f.cam.updateMatrixWorld()
        expect(g.world.blocked(f.cam.position, 0.018, f.cam.position.y)).toBe(false)
        const ndc = new Vector3(g.player.x, g.player.y + 0.23, g.player.z).project(f.cam)
        expect(Math.abs(ndc.y)).toBeLessThan(0.8)
      }
    }
    Object.assign(g.player, { alt: 1 })
    step(g, 5)
    expect(g.hidden).toBe(0)
    g.player.alt = 0
    step(g, 119)
    expect(g.stage).toBe('playing')
    place(g, s.x + 1.93, s.z - 2.32)
    g.tick()
    expect(g.hidden).toBe(0)
    place(g, s.x, s.z - 2.32)
    step(g, 119)
    expect(g.stage).toBe('playing')
    g.tick()
    expect(g.stage).toBe('win')
  },
)
