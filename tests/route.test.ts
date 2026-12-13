import { it, expect } from 'vitest'
import { Game } from '../src/game/game'
it('finishes a complete attempt from the meadow using only WASD and flight', () => {
  const g = new Game(4)
  g.reset()
  for (const [keys, n] of [
    ['d', 1512],
    ['', 24],
    ['wf', 300],
    ['w', 372],
    ['', 24],
    ['d', 22],
    ['', 24],
    ['w', 38],
    ['', 24],
    ['a', 22],
    ['', 155],
  ] as const) {
    g.input.x = +keys.includes('d') - +keys.includes('a')
    g.input.z = +keys.includes('w')
    g.input.space = keys.includes('f')
    for (let i = 0; i < n; i++) g.tick()
    expect(g.world.blocked(g.player, 0.21, g.player.y)).toBe(false)
  }
  expect(g.stage).toBe('win')
})
