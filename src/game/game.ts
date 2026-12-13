import { B, angle, dist, random, sites, type Point, type Pair } from './config'
import { ground } from './terrain'
import { World, inBarn, inHay } from './world'
import { Navigation } from './navigation'
import { Duck, type Input } from './player'
import { Corks, Hunter, type Sound } from './hunters'
const pastures: Pair[] = [
  [-94, 29],
  [-87, 24],
  [-71, 36],
  [-44, 39],
  [-101, -46],
  [-78, -56],
  [-69, -41],
  [-98, -57],
  [-101, 57],
  [-32, 52],
]
export class Cow {
  x: number
  z: number
  home: Point
  heading: number
  target = 0
  phase = 0
  pace = 0
  grazing = 0
  wait = 0
  constructor(
    public id: number,
    w: World,
    private rnd = random(1977 + id),
  ) {
    const [x, z] = pastures[id]
    this.home = { x, z }
    this.x = x
    this.z = z
    for (let j = 0; j < 80 && w.blocked(this, 1.52, -Infinity, true); j++) {
      this.x = x + this.rnd() * 10 - 5
      this.z = z + this.rnd() * 10 - 5
    }
    this.heading = this.target = id * 2.4
    this.wait = 2 + this.rnd() * 4
  }
  step(world: World, dt: number, herd: Cow[]) {
    this.wait -= dt
    if (this.wait < -4) {
      this.wait = 2 + this.rnd() * 7
      this.target = this.rnd() * 6.28
    }
    const active = this.wait <= 0
    this.heading += angle(this.heading, this.target) * dt * 1.46
    this.grazing += ((this.wait > 1 ? 1 : 0) - this.grazing) * dt * 2.68
    this.pace += ((active ? 1 : 0) - this.pace) * dt * 3.6
    if (!active) return
    const s = 0.56 * dt,
      next = { x: this.x + Math.sin(this.heading) * s, z: this.z + Math.cos(this.heading) * s }
    if (
      world.blocked(next, 1.45) ||
      herd.some((c) => c !== this && dist(c, next) < 2.85) ||
      dist(next, this.home) > 6
    ) {
      this.target = Math.atan2(this.home.x - this.x, this.home.z - this.z) + this.rnd() - 0.5
      this.wait = 2
      return
    }
    this.x = next.x
    this.z = next.z
    this.phase += s * 4.14
  }
}
export type Stage = 'menu' | 'guide' | 'playing' | 'paused' | 'win' | 'lost'
export class Game {
  world!: World
  nav!: Navigation
  player = new Duck()
  hunters: Hunter[] = []
  cows: Cow[] = []
  pool = new Corks()
  stage: Stage = 'menu'
  attempts = 0
  elapsed = 0
  hidden = 0
  discovered = false
  hints = 0
  offer = 0
  notice = ''
  until = 0
  flapping = 0
  input: Input = { x: 0, z: 0, yaw: 0, space: false }
  sound: Sound = () => {}
  get site() {
    return this.world.site
  }
  get inside() {
    return inBarn(this.player, this.site)
  }
  constructor(site = Math.floor(Math.random() * sites.length)) {
    this.reset(site)
    this.stage = 'menu'
  }
  newGame() {
    this.reset((this.site + 1 + Math.floor(Math.random() * (sites.length - 1))) % sites.length)
  }
  reset(index = this.site) {
    if (!this.world || index !== this.site) {
      this.world = new World(index)
      this.nav = new Navigation(this.world)
      this.attempts = 0
    }
    this.elapsed = this.hints = this.offer = this.hidden = this.flapping = 0
    this.discovered = false
    this.attempts++
    this.player = new Duck()
    this.pool = new Corks()
    this.hunters = Array.from({ length: B.count }, (_, i) => new Hunter(i, this.nav))
    this.cows = pastures.map((_, i) => new Cow(i, this.world))
    this.input = { x: 0, z: 0, space: false, yaw: 0 }
    this.stage = 'playing'
    this.message('Ищи знак утки на двери амбара. Внутри спрячься за сеном.', 7)
  }
  message(text: string, duration = 5) {
    this.notice = text
    this.until = this.elapsed + duration
  }
  hint() {
    if (this.stage !== 'playing' || this.discovered || this.elapsed < B.hint) return
    this.hints = Math.max(this.hints, 1)
    if (this.elapsed >= B.hint + B.secondHint && this.offer === 2) this.hints = 2
    const s = sites[this.site]
    this.message(this.hints === 2 ? s.clue : s.hint, 9)
  }
  tick(dt = B.step) {
    if (this.stage !== 'playing') return
    this.elapsed += dt
    const p = this.player,
      feet = p.alt === 0,
      phase = p.phase
    p.step(this.world, this.input, dt)
    if (!feet && p.alt === 0) this.sound('land', p)
    if (p.alt > 0) {
      this.flapping -= dt
      if (this.flapping <= 0) {
        this.sound('flap', p)
        this.flapping = 0.235
      }
    } else if (Math.floor(phase / Math.PI) !== Math.floor(p.phase / Math.PI)) this.sound('step', p)
    for (const h of this.hunters) h.tick(p, this.pool, dt, this.sound)
    for (const c of this.cows) c.step(this.world, dt, this.cows)
    this.pool.tick(this.world, p, dt, this.sound)
    if (p.health <= 0) {
      this.stage = 'lost'
      this.sound('lost', p)
      return
    }
    if (this.elapsed >= this.until) this.notice = ''
    const s = sites[this.site]
    if (
      !this.discovered &&
      (this.inside ||
        (dist(s, p) < 12 &&
          p.z > s.z + 3.7 &&
          this.world.cast(
            { x: p.x, y: p.y + 0.39, z: p.z },
            { x: s.x - 1.64, y: ground(s.x, s.z) + 1.29, z: s.z + 3.85 },
            true,
          ) === 1))
    ) {
      this.discovered = true
      this.message('Это он! Обойди большой тюк и останься за ним на земле.')
    }
    if (!this.discovered) {
      if (this.elapsed >= B.hint && !this.offer) {
        this.message('Нажми H, если нужна подсказка', 8)
        this.offer = 1
      }
      if (this.elapsed >= B.hint + B.secondHint && this.offer === 1 && this.hints === 1) {
        this.message('Нажми H для второй подсказки', 8)
        this.offer = 2
      }
    }
    const hidden = this.inside && p.alt === 0 && inHay(p, this.site) && !this.hunters.some((h) => h.seen)
    this.hidden = hidden ? this.hidden + dt : 0
    if (this.hidden >= B.hide - 1e-7) {
      this.stage = 'win'
      this.sound('win', p)
    }
  }
}
